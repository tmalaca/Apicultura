import { describe, expect, it } from 'vitest'
import {
  availableMonths,
  byApiary,
  byCategory,
  dailySeries,
  expensesInRange,
  expensesList,
  honeycombShares,
  monthComparison,
  monthPace,
  monthRange,
  monthlySeries,
  periodSummary,
  searchExpenses,
  sortExpenses,
  sumTotals,
  topSuppliers,
  yearRange
} from '../../src/core/analytics'
import { DEFAULT_CATEGORIES, ensureCategories, foldLabel, hexQuickCategories, resolveCategoryName } from '../../src/core/categories'
import { createExpense, pendingCount, sameContent, updateExpense } from '../../src/core/expenses'
import { byId, makeExpense, nextId } from './helpers'

describe('expense helpers', () => {
  it('creates valid expenses and rejects broken ones', () => {
    const e = createExpense(
      { date: '2026-12-29', category: ' Açúcar ', description: '  saco   de açúcar ', quantity: 25, unitPrice: 1.02, total: null },
      { id: 'x', now: '2026-12-29T10:00:00.000Z' }
    )
    expect(e).toMatchObject({ id: 'x', description: 'saco de açúcar', quantity: 25, total: 25.5 })
    expect(() => createExpense({ date: '2026-12-29', category: 'Açúcar', total: 0 }, { id: 'y', now: 'n' })).toThrow(/maior que zero/)
    expect(() => createExpense({ date: '2026-02-30', category: 'Açúcar', total: 5 }, { id: 'y', now: 'n' })).toThrow(/data/i)
    expect(() => createExpense({ date: '2026-12-29', category: '', total: 5 }, { id: 'y', now: 'n' })).toThrow(/categoria/i)
  })

  it('keeps fields on partial updates and bumps updatedAt', () => {
    const e = makeExpense({ id: 'a', total: 25, description: 'Açúcar', notes: 'nota' })
    const updated = updateExpense(e, { total: 30 }, '2026-12-29T13:00:00.000Z')
    expect(updated).toMatchObject({ total: 30, description: 'Açúcar', notes: 'nota', updatedAt: '2026-12-29T13:00:00.000Z' })
    expect(sameContent(e, updated)).toBe(false)
    expect(sameContent(e, { ...e, updatedAt: 'outro' })).toBe(true)
  })

  it('counts pending synced changes', () => {
    const a = makeExpense({ id: 'a' })
    const b = makeExpense({ id: 'b' })
    expect(pendingCount(byId(a), byId(a), {})).toBe(0)
    expect(pendingCount(byId(a), byId(a, b), {})).toBe(1)
    expect(pendingCount(byId(a, b), byId(a), { b: 'now' })).toBe(1)
    expect(pendingCount(byId(a), byId(a), { b: 'now' })).toBe(0)
    expect(pendingCount(byId(a), byId({ ...a, total: 99 }), {})).toBe(1)
  })
})

describe('categories', () => {
  it('has six quick beekeeping shortcuts around a sugar centre', () => {
    const { center, around } = hexQuickCategories(DEFAULT_CATEGORIES)
    expect(center.name).toBe('Açúcar')
    expect(around.map((c) => c.name)).toEqual(['Alimentação', 'Medicamentos', 'Cera', 'Material', 'Rainhas e enxames'])
    expect(DEFAULT_CATEGORIES.filter((c) => c.quick)).toHaveLength(6)
  })

  it('matches category names typed in Excel regardless of case or accents', () => {
    expect(resolveCategoryName('ACUCAR', DEFAULT_CATEGORIES)).toBe('Açúcar')
    expect(resolveCategoryName('  medicamentos ', DEFAULT_CATEGORIES)).toBe('Medicamentos')
    expect(resolveCategoryName('Pólen', DEFAULT_CATEGORIES)).toBe('Pólen')
    expect(foldLabel('  Açúcar  Cru ')).toBe('acucar cru')
  })

  it('adds unknown categories without duplicates', () => {
    const withNew = ensureCategories(DEFAULT_CATEGORIES, ['Pólen', 'pólen', 'Açúcar', ''], () => 'z')
    expect(withNew).toHaveLength(DEFAULT_CATEGORIES.length + 1)
    expect(withNew[withNew.length - 1]).toMatchObject({ name: 'Pólen', id: 'cat-z', quick: false })
  })
})

describe('analytics', () => {
  const e1 = makeExpense({ id: '1', date: '2026-12-01', category: 'Açúcar', total: 25, supplier: 'AgroLoja' })
  const e2 = makeExpense({ id: '2', date: '2026-12-01', category: 'Medicamentos', description: 'Apivar', total: 18.5, supplier: 'apícola' })
  const e3 = makeExpense({ id: '3', date: '2026-12-20', category: 'Açúcar', total: 6.5, supplier: 'AgroLoja' })
  const e4 = makeExpense({ id: '4', date: '2026-11-10', category: 'Cera', description: 'Lâminas', total: 12 })
  const all = byId(e1, e2, e3, e4)

  it('filters ranges and sums', () => {
    const list = expensesList(all)
    expect(list.map((e) => e.id)).toEqual(['3', '2', '1', '4'])
    expect(expensesInRange(list, monthRange('2026-12')).map((e) => e.id).sort()).toEqual(['1', '2', '3'])
    expect(expensesInRange(list, yearRange(2026))).toHaveLength(4)
    expect(sumTotals(list)).toBe(62)
  })

  it('groups by category with shares', () => {
    const cats = byCategory(expensesInRange(Object.values(all), monthRange('2026-12')))
    expect(cats[0]).toMatchObject({ category: 'Açúcar', total: 31.5, count: 2 })
    expect(cats[0].share).toBeCloseTo(31.5 / 50)
    expect(cats[1]).toMatchObject({ category: 'Medicamentos', total: 18.5 })
  })

  it('groups spending by apiary, ignoring blanks and folding case', () => {
    const list = [
      makeExpense({ id: 'a', total: 30, apiary: 'Serra' }),
      makeExpense({ id: 'b', total: 25, apiary: ' serra ' }),
      makeExpense({ id: 'c', total: 40, apiary: 'Lameira' }),
      makeExpense({ id: 'd', total: 105, apiary: '' })
    ]
    const rows = byApiary(list)
    expect(rows.map((r) => [r.apiary, r.total, r.count])).toEqual([
      ['Serra', 55, 2],
      ['Lameira', 40, 1]
    ])
    expect(rows[0].share).toBeCloseTo(55 / 200)
    expect(byApiary([])).toEqual([])
  })

  it('builds monthly and daily series with empty buckets', () => {
    const months = monthlySeries(all, '2026-12', 3)
    expect(months.map((m) => m.month)).toEqual(['2026-10', '2026-11', '2026-12'])
    expect(months.map((m) => m.total)).toEqual([0, 12, 50])
    const days = dailySeries(expensesList(all), '2026-12-03', 4)
    expect(days.map((d) => d.date)).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03'])
    expect(days.map((d) => d.total)).toEqual([0, 43.5, 0, 0])
  })

  it('summarises periods, compares months and ranks suppliers', () => {
    const dec = expensesInRange(expensesList(all), monthRange('2026-12'))
    const summary = periodSummary(dec)
    expect(summary).toMatchObject({ total: 50, count: 3, average: 16.67, daysWithExpenses: 2 })
    expect(summary.largest?.id).toBe('1')
    const comparison = monthComparison(all, '2026-12')
    expect(comparison).toMatchObject({ current: 50, previous: 12, deltaPct: 317 })
    expect(monthComparison(all, '2026-10').deltaPct).toBeNull()
    expect(topSuppliers(dec)[0]).toEqual({ supplier: 'AgroLoja', total: 31.5, count: 2 })
    expect(topSuppliers(dec)[1]).toMatchObject({ supplier: 'apícola', count: 1 })
  })

  it('lists months and searches without accents', () => {
    expect(availableMonths(all)).toEqual(['2026-12', '2026-11'])
    expect(searchExpenses(expensesList(all), 'acucar').map((e) => e.id)).toEqual(['3', '1'])
    expect(searchExpenses(expensesList(all), 'agroloja')).toHaveLength(2)
    expect(searchExpenses(expensesList(all), '  ')).toHaveLength(4)
  })

  it('sorts by amount with newest-first ties and keeps recent order', () => {
    const list = expensesList(all)
    expect(sortExpenses(list, 'recent').map((e) => e.id)).toEqual(['3', '2', '1', '4'])
    expect(sortExpenses(list, 'amount-desc').map((e) => e.id)).toEqual(['1', '2', '4', '3'])
    expect(sortExpenses(list, 'amount-asc').map((e) => e.id)).toEqual(['3', '4', '2', '1'])
    const tied = [
      makeExpense({ id: 'old', date: '2026-12-01', total: 10 }),
      makeExpense({ id: 'new', date: '2026-12-20', total: 10 })
    ]
    expect(sortExpenses(tied, 'amount-desc').map((e) => e.id)).toEqual(['new', 'old'])
  })

  it('estimates the month pace from elapsed days and projects to month end', () => {
    expect(monthPace(all, '2026-12', '2026-12-29')).toEqual({
      elapsedDays: 29,
      daysInMonth: 31,
      dailyAverage: 1.72,
      projected: 53.45
    })
    expect(monthPace(all, '2026-12', '2026-12-01')).toMatchObject({ elapsedDays: 1, dailyAverage: 50, projected: 1550 })
    expect(monthPace(all, '2026-12', '2026-12-31')).toMatchObject({ elapsedDays: 31, dailyAverage: 1.61, projected: 50 })
    expect(monthPace(all, '2026-11', '2026-12-29')).toMatchObject({ elapsedDays: 30, projected: 12 })
    expect(monthPace(all, '2026-12', '2026-11-30')).toBeNull()
    expect(monthPace(all, '2026-10', '2026-12-29')).toBeNull()
  })

  it('distributes honeycomb cells with the largest remainder method', () => {
    const cats = byCategory(expensesList(all))
    const shares = honeycombShares(cats, 37)
    expect(shares.reduce((acc, s) => acc + s.cells, 0)).toBe(37)
    const sugar = shares.find((s) => s.category === 'Açúcar')
    expect(sugar?.cells).toBe(19)
    expect(honeycombShares([], 37)).toEqual([])
  })
})

void nextId
