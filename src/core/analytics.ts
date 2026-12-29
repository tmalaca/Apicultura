import { addDays, addMonths, firstDayOfMonth, lastDayOfMonth, monthKeyOf } from './dates'
import { roundMoney } from './money'
import type { Expense } from './types'

export interface PeriodRange {
  from: string
  to: string
}

function compareRecent(a: Expense, b: Expense): number {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1
  return a.id < b.id ? 1 : -1
}

export function expensesList(expenses: Record<string, Expense>): Expense[] {
  return Object.values(expenses).sort(compareRecent)
}

export type ExpenseSort = 'recent' | 'amount-desc' | 'amount-asc'

/** Orders a list by date (newest first) or by amount; ties fall back to newest first. */
export function sortExpenses(list: Expense[], order: ExpenseSort): Expense[] {
  if (order === 'recent') return [...list].sort(compareRecent)
  const direction = order === 'amount-desc' ? -1 : 1
  return [...list].sort((a, b) => {
    if (a.total !== b.total) return (a.total - b.total) * direction
    return compareRecent(a, b)
  })
}

export function expensesInRange(list: Expense[], range: PeriodRange): Expense[] {
  return list.filter((e) => e.date >= range.from && e.date <= range.to)
}

export function monthRange(monthKey: string): PeriodRange {
  return { from: firstDayOfMonth(monthKey), to: lastDayOfMonth(monthKey) }
}

export function yearRange(year: number): PeriodRange {
  return { from: `${year}-01-01`, to: `${year}-12-31` }
}

export function sumTotals(list: Expense[]): number {
  return roundMoney(list.reduce((acc, e) => acc + e.total, 0))
}

export interface CategoryTotal {
  category: string
  total: number
  count: number
  share: number
}

export function byCategory(list: Expense[]): CategoryTotal[] {
  const map = new Map<string, { total: number; count: number }>()
  for (const e of list) {
    const entry = map.get(e.category) ?? { total: 0, count: 0 }
    entry.total += e.total
    entry.count += 1
    map.set(e.category, entry)
  }
  const grand = sumTotals(list)
  return [...map.entries()]
    .map(([category, v]) => ({
      category,
      total: roundMoney(v.total),
      count: v.count,
      share: grand > 0 ? v.total / grand : 0
    }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category, 'pt-PT'))
}

export interface MonthPoint {
  month: string
  total: number
  count: number
}

/** `months` consecutive months ending at `endMonth` (inclusive), oldest first. */
export function monthlySeries(expenses: Record<string, Expense>, endMonth: string, months: number): MonthPoint[] {
  const buckets = new Map<string, { total: number; count: number }>()
  for (let i = months - 1; i >= 0; i -= 1) buckets.set(addMonths(endMonth, -i), { total: 0, count: 0 })
  for (const e of Object.values(expenses)) {
    const bucket = buckets.get(monthKeyOf(e.date))
    if (!bucket) continue
    bucket.total += e.total
    bucket.count += 1
  }
  return [...buckets.entries()].map(([month, v]) => ({ month, total: roundMoney(v.total), count: v.count }))
}

/** `days` consecutive days ending at `endDay` (inclusive), oldest first. */
export function dailySeries(list: Expense[], endDay: string, days: number): Array<{ date: string; total: number }> {
  const buckets = new Map<string, number>()
  for (let i = days - 1; i >= 0; i -= 1) buckets.set(addDays(endDay, -i), 0)
  for (const e of list) {
    if (buckets.has(e.date)) buckets.set(e.date, (buckets.get(e.date) ?? 0) + e.total)
  }
  return [...buckets.entries()].map(([date, total]) => ({ date, total: roundMoney(total) }))
}

export interface PeriodSummary {
  total: number
  count: number
  average: number
  largest: Expense | null
  daysWithExpenses: number
}

export function periodSummary(list: Expense[]): PeriodSummary {
  const total = sumTotals(list)
  let largest: Expense | null = null
  const days = new Set<string>()
  for (const e of list) {
    days.add(e.date)
    if (!largest || e.total > largest.total) largest = e
  }
  return {
    total,
    count: list.length,
    average: list.length > 0 ? roundMoney(total / list.length) : 0,
    largest,
    daysWithExpenses: days.size
  }
}

export function topSuppliers(list: Expense[], limit = 3): Array<{ supplier: string; total: number; count: number }> {
  const map = new Map<string, { label: string; total: number; count: number }>()
  for (const e of list) {
    const supplier = e.supplier.trim()
    if (supplier === '') continue
    const key = supplier.toLocaleLowerCase('pt-PT')
    const entry = map.get(key) ?? { label: supplier, total: 0, count: 0 }
    entry.total += e.total
    entry.count += 1
    map.set(key, entry)
  }
  return [...map.values()]
    .map((v) => ({ supplier: v.label, total: roundMoney(v.total), count: v.count }))
    .sort((a, b) => b.total - a.total)
    .slice(0, limit)
}

export function monthComparison(
  expenses: Record<string, Expense>,
  monthKey: string
): { current: number; previous: number; deltaPct: number | null } {
  const list = Object.values(expenses)
  const current = sumTotals(expensesInRange(list, monthRange(monthKey)))
  const previous = sumTotals(expensesInRange(list, monthRange(addMonths(monthKey, -1))))
  const deltaPct = previous > 0 ? Math.round(((current - previous) / previous) * 100) : null
  return { current, previous, deltaPct }
}

export interface MonthPace {
  elapsedDays: number
  daysInMonth: number
  dailyAverage: number
  projected: number
}

/**
 * Average per elapsed day and month-end projection for the month of `todayKey`.
 * Returns null when the month has not started yet or has no spending.
 */
export function monthPace(expenses: Record<string, Expense>, monthKey: string, todayKey: string): MonthPace | null {
  const from = firstDayOfMonth(monthKey)
  const to = lastDayOfMonth(monthKey)
  if (todayKey < from) return null
  const total = sumTotals(expensesInRange(Object.values(expenses), { from, to }))
  if (total <= 0) return null
  const daysInMonth = Number(to.slice(8, 10))
  const elapsedDays = todayKey >= to ? daysInMonth : Math.max(1, Number(todayKey.slice(8, 10)))
  return {
    elapsedDays,
    daysInMonth,
    dailyAverage: roundMoney(total / elapsedDays),
    projected: roundMoney((total / elapsedDays) * daysInMonth)
  }
}

export interface ApiaryTotal {
  apiary: string
  total: number
  count: number
  share: number
}

export function byApiary(list: Expense[]): ApiaryTotal[] {
  const map = new Map<string, { label: string; total: number; count: number }>()
  for (const e of list) {
    const apiary = e.apiary.replace(/\s+/g, ' ').trim()
    if (apiary === '') continue
    const key = apiary.toLocaleLowerCase('pt-PT')
    const entry = map.get(key) ?? { label: apiary, total: 0, count: 0 }
    entry.total += e.total
    entry.count += 1
    map.set(key, entry)
  }
  const grand = sumTotals(list)
  return [...map.values()]
    .map((v) => ({
      apiary: v.label,
      total: roundMoney(v.total),
      count: v.count,
      share: grand > 0 ? v.total / grand : 0
    }))
    .sort((a, b) => b.total - a.total || a.apiary.localeCompare(b.apiary, 'pt-PT'))
}

export function availableMonths(expenses: Record<string, Expense>): string[] {
  const months = new Set<string>()
  for (const e of Object.values(expenses)) months.add(monthKeyOf(e.date))
  return [...months].sort().reverse()
}

export function searchExpenses(list: Expense[], query: string): Expense[] {
  const q = query.trim().toLocaleLowerCase('pt-PT')
  if (q === '') return list
  const terms = q.split(/\s+/)
  return list.filter((e) => {
    const haystack = `${e.category} ${e.description} ${e.supplier} ${e.apiary} ${e.notes} ${e.date}`
      .toLocaleLowerCase('pt-PT')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
    return terms.every((t) => haystack.includes(t.normalize('NFD').replace(/[\u0300-\u036f]/g, '')))
  })
}

/**
 * Honeycomb proportions: how many of `cells` hexagons each category gets,
 * using the largest-remainder method so the sum is exact.
 */
export function honeycombShares(byCat: CategoryTotal[], cells: number): Array<{ category: string; cells: number }> {
  const total = byCat.reduce((acc, c) => acc + c.total, 0)
  if (total <= 0 || cells <= 0 || byCat.length === 0) return []
  const exact = byCat.map((c) => ({ category: c.category, raw: (c.total / total) * cells }))
  const base = exact.map((c) => ({ category: c.category, cells: Math.floor(c.raw), rest: c.raw - Math.floor(c.raw) }))
  let remaining = cells - base.reduce((acc, c) => acc + c.cells, 0)
  const order = [...base.keys()].sort((a, b) => base[b].rest - base[a].rest)
  for (let i = 0; remaining > 0 && i < order.length; i += 1, remaining -= 1) base[order[i]].cells += 1
  return base.map(({ category, cells: n }) => ({ category, cells: n })).filter((c) => c.cells > 0)
}
