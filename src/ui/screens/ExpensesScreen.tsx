import { useEffect, useMemo, useState } from 'react'
import { availableMonths, expensesList, searchExpenses, sortExpenses, sumTotals, type ExpenseSort } from '../../core/analytics'
import { foldLabel } from '../../core/categories'
import { formatDayHeading, monthKeyOf, todayKey } from '../../core/dates'
import { formatEUR } from '../../core/money'
import type { Expense } from '../../core/types'
import { useAppStore } from '../../state/store'
import { EmptyState } from '../components/EmptyState'
import { ExpenseFilters } from '../components/ExpenseFilters'
import { ExpenseRow } from '../components/ExpenseRow'
import { navigate, useRouteQuery } from '../router'

export function ExpensesScreen() {
  const expenses = useAppStore((s) => s.expenses)
  const categories = useAppStore((s) => s.settings.categories)
  const group = useAppStore((s) => s.settings.group)
  const openSheet = useAppStore((s) => s.openSheet)
  const routeQuery = useRouteQuery()

  const [query, setQuery] = useState('')
  const [month, setMonth] = useState<string>('all')
  const [category, setCategory] = useState<string>(() => routeQuery.category ?? 'all')
  const [apiary, setApiary] = useState<string>(() => routeQuery.apiary ?? 'all')
  const [sort, setSort] = useState<ExpenseSort>('recent')
  const from = routeQuery.from ?? null
  const to = routeQuery.to ?? null
  const range = from && to ? { from, to } : null

  useEffect(() => {
    setCategory(routeQuery.category ?? 'all')
    setApiary(routeQuery.apiary ?? 'all')
    setMonth('all')
  }, [routeQuery.category, routeQuery.apiary])

  const list = useMemo(() => expensesList(expenses), [expenses])
  const months = useMemo(() => availableMonths(expenses), [expenses])
  const usedApiaries = useMemo(
    () => [...new Set(list.map((e) => e.apiary.trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-PT')),
    [list]
  )
  const today = todayKey()

  const filtered = useMemo(() => {
    let result = list
    if (from && to) result = result.filter((e) => e.date >= from && e.date <= to)
    if (month !== 'all') result = result.filter((e) => monthKeyOf(e.date) === month)
    if (category !== 'all') result = result.filter((e) => e.category === category)
    if (apiary !== 'all') result = result.filter((e) => foldLabel(e.apiary) === foldLabel(apiary))
    return sortExpenses(searchExpenses(result, query), sort)
  }, [list, month, category, apiary, query, from, to, sort])

  const filtersActive = query.trim() !== '' || month !== 'all' || category !== 'all' || apiary !== 'all' || range !== null

  function clearFilters() {
    setQuery('')
    setMonth('all')
    setCategory('all')
    setApiary('all')
    setSort('recent')
    if (routeQuery.category || routeQuery.apiary || routeQuery.from || routeQuery.to) navigate('expenses')
  }

  function clearRange() {
    navigate('expenses', { category: routeQuery.category, apiary: routeQuery.apiary })
  }

  function pickMonth(next: string) {
    setMonth(next)
    if (range) navigate('expenses', { category: routeQuery.category, apiary: routeQuery.apiary })
  }

  const groups = useMemo(() => {
    const map = new Map<string, Expense[]>()
    for (const e of filtered) {
      const bucket = map.get(e.date) ?? []
      bucket.push(e)
      map.set(e.date, bucket)
    }
    return [...map.entries()]
  }, [filtered])

  const total = sumTotals(filtered)
  const usedCategories = useMemo(() => new Set(list.map((e) => e.category)), [list])

  return (
    <div className="page" data-testid="expenses-screen">
      <header className="page-head">
        <div>
          <h1 className="page-title">Despesas</h1>
          <p className="page-sub" data-testid="expenses-count">
            {filtered.length === 0
              ? 'Sem resultados'
              : `${filtered.length} ${filtered.length === 1 ? 'despesa' : 'despesas'} · ${formatEUR(total)}`}
          </p>
        </div>
        {filtersActive && (
          <button type="button" className="btn btn-soft btn-sm" onClick={clearFilters} data-testid="expenses-clear-filters">
            Limpar filtros
          </button>
        )}
      </header>

      <ExpenseFilters
        query={query}
        onQueryChange={setQuery}
        sort={sort}
        onSortChange={setSort}
        category={category}
        onCategoryChange={setCategory}
        categories={categories}
        usedCategories={usedCategories}
        apiary={apiary}
        onApiaryChange={setApiary}
        usedApiaries={usedApiaries}
        months={months}
        month={month}
        onMonthChange={pickMonth}
        range={range}
        onClearRange={clearRange}
        group={group}
      />

      {filtered.length === 0 ? (
        <EmptyState
          title={list.length === 0 ? 'Ainda não há despesas' : 'Nada encontrado'}
          text={
            list.length === 0
              ? 'Toca no botão + para registar a primeira despesa.'
              : 'Experimenta outra pesquisa, mês ou categoria.'
          }
        />
      ) : sort === 'recent' ? (
        <div data-testid="expenses-groups">
          {groups.map(([day, items]) => (
            <div className="day-group" key={day}>
              <div className="day-head">
                <span>{formatDayHeading(day, today)}</span>
                <span className="day-total">{formatEUR(sumTotals(items))}</span>
              </div>
              <div className="expense-list">
                {items.map((expense, index) => (
                  <ExpenseRow
                    key={expense.id}
                    expense={expense}
                    categories={categories}
                    onEdit={(e) => openSheet({ editingId: e.id })}
                    showDate={false}
                    index={index}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="expense-list" data-testid="expenses-flat">
          {filtered.map((expense, index) => (
            <ExpenseRow
              key={expense.id}
              expense={expense}
              categories={categories}
              onEdit={(e) => openSheet({ editingId: e.id })}
              index={index}
            />
          ))}
        </div>
      )}
    </div>
  )
}
