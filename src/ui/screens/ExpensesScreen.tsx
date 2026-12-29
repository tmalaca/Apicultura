import { Search } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { availableMonths, expensesList, searchExpenses, sumTotals } from '../../core/analytics'
import { foldLabel, sortedCategories } from '../../core/categories'
import { formatDayHeading, formatMonthLabel, monthKeyOf, todayKey } from '../../core/dates'
import { formatEUR } from '../../core/money'
import type { Expense } from '../../core/types'
import { useAppStore } from '../../state/store'
import { EmptyState } from '../components/EmptyState'
import { ExpenseRow } from '../components/ExpenseRow'
import { navigate, useRouteQuery } from '../router'

export function ExpensesScreen() {
  const expenses = useAppStore((s) => s.expenses)
  const categories = useAppStore((s) => s.settings.categories)
  const openSheet = useAppStore((s) => s.openSheet)
  const routeQuery = useRouteQuery()

  const [query, setQuery] = useState('')
  const [month, setMonth] = useState<string>('all')
  const [category, setCategory] = useState<string>(() => routeQuery.category ?? 'all')
  const [apiary, setApiary] = useState<string>(() => routeQuery.apiary ?? 'all')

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
    if (month !== 'all') result = result.filter((e) => monthKeyOf(e.date) === month)
    if (category !== 'all') result = result.filter((e) => e.category === category)
    if (apiary !== 'all') result = result.filter((e) => foldLabel(e.apiary) === foldLabel(apiary))
    return searchExpenses(result, query)
  }, [list, month, category, apiary, query])

  const filtersActive = query.trim() !== '' || month !== 'all' || category !== 'all' || apiary !== 'all'

  function clearFilters() {
    setQuery('')
    setMonth('all')
    setCategory('all')
    setApiary('all')
    if (routeQuery.category || routeQuery.apiary) navigate('expenses')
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

      <div className="filters">
        <div className="filters-row">
          <div className="search-box">
            <Search size={18} aria-hidden="true" />
            <input
              className="input"
              type="search"
              placeholder="Procurar despesas…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label="Procurar despesas"
              data-testid="expenses-search"
            />
          </div>
          <select
            className="select"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            aria-label="Filtrar por categoria"
            data-testid="expenses-category-filter"
          >
            <option value="all">Todas as categorias</option>
            {sortedCategories(categories)
              .filter((c) => usedCategories.has(c.name) || c.name === category)
              .map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
          </select>
          {usedApiaries.length > 0 && (
            <select
              className="select"
              value={apiary}
              onChange={(event) => setApiary(event.target.value)}
              aria-label="Filtrar por apiário"
              data-testid="expenses-apiary-filter"
            >
              <option value="all">Todos os apiários</option>
              {usedApiaries.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          )}
        </div>
        {months.length > 0 && (
          <div className="chip-row" role="group" aria-label="Filtrar por mês">
            <button
              type="button"
              className={`chip ${month === 'all' ? 'is-active' : ''}`}
              onClick={() => setMonth('all')}
              aria-pressed={month === 'all'}
            >
              Todos
            </button>
            {months.map((m) => (
              <button
                key={m}
                type="button"
                className={`chip ${month === m ? 'is-active' : ''}`}
                onClick={() => setMonth(m)}
                aria-pressed={month === m}
              >
                {formatMonthLabel(m, true)}
              </button>
            ))}
          </div>
        )}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={list.length === 0 ? 'Ainda não há despesas' : 'Nada encontrado'}
          text={
            list.length === 0
              ? 'Toca no botão + para registar a primeira despesa.'
              : 'Experimenta outra pesquisa, mês ou categoria.'
          }
        />
      ) : (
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
      )}
    </div>
  )
}
