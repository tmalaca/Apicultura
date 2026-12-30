import { Search, X } from 'lucide-react'
import { monthRange, type ExpenseSort } from '../../core/analytics'
import { sortedCategories } from '../../core/categories'
import { formatMonthLabel, formatShortDate, monthKeyOf } from '../../core/dates'
import type { Category, GroupVocabulary } from '../../core/types'

function rangeLabel(from: string, to: string): string {
  const month = monthKeyOf(from)
  const bounds = monthRange(month)
  if (bounds.from === from && bounds.to === to) return formatMonthLabel(month, true)
  const year = from.slice(0, 4)
  if (from === `${year}-01-01` && to === `${year}-12-31`) return `Ano ${year}`
  return `${formatShortDate(from, true)} – ${formatShortDate(to, true)}`
}

export interface ExpenseFiltersProps {
  query: string
  onQueryChange: (value: string) => void
  sort: ExpenseSort
  onSortChange: (value: ExpenseSort) => void
  category: string
  onCategoryChange: (value: string) => void
  categories: Category[]
  usedCategories: Set<string>
  apiary: string
  onApiaryChange: (value: string) => void
  usedApiaries: string[]
  months: string[]
  month: string
  onMonthChange: (value: string) => void
  range: { from: string; to: string } | null
  onClearRange: () => void
  group: GroupVocabulary
}

export function ExpenseFilters({
  query,
  onQueryChange,
  sort,
  onSortChange,
  category,
  onCategoryChange,
  categories,
  usedCategories,
  apiary,
  onApiaryChange,
  usedApiaries,
  months,
  month,
  onMonthChange,
  range,
  onClearRange,
  group
}: ExpenseFiltersProps) {
  const groupSingular = group.singular.toLocaleLowerCase('pt-PT')
  const rangeMonth = range
    ? (() => {
        const key = monthKeyOf(range.from)
        const bounds = monthRange(key)
        return bounds.from === range.from && bounds.to === range.to ? key : null
      })()
    : null

  return (
    <div className="filters">
      <div className="filters-row">
        <div className="search-box">
          <Search size={18} aria-hidden="true" />
          <input
            className="input"
            type="search"
            placeholder="Procurar despesas…"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            aria-label="Procurar despesas"
            data-testid="expenses-search"
          />
        </div>
        <select
          className="select"
          value={category}
          onChange={(event) => onCategoryChange(event.target.value)}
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
            onChange={(event) => onApiaryChange(event.target.value)}
            aria-label={`Filtrar por ${groupSingular}`}
            data-testid="expenses-apiary-filter"
          >
            <option value="all">Qualquer {groupSingular}</option>
            {usedApiaries.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        )}
        <select
          className="select"
          value={sort}
          onChange={(event) => onSortChange(event.target.value as ExpenseSort)}
          aria-label="Ordenar despesas"
          data-testid="expenses-sort"
        >
          <option value="recent">Mais recentes</option>
          <option value="amount-desc">Maior valor</option>
          <option value="amount-asc">Menor valor</option>
        </select>
      </div>
      {(months.length > 0 || range) && (
        <div className="chip-row" role="group" aria-label="Filtrar por mês">
          {range && (
            <button
              type="button"
              className="chip is-active expenses-range-chip"
              onClick={onClearRange}
              aria-pressed="true"
              title="Remover período"
              data-testid="expenses-range-chip"
            >
              {rangeLabel(range.from, range.to)}
              <X size={13} aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            className={`chip ${!range && month === 'all' ? 'is-active' : ''}`}
            onClick={() => onMonthChange('all')}
            aria-pressed={!range && month === 'all'}
          >
            Todos
          </button>
          {months
            .filter((m) => m !== rangeMonth)
            .map((m) => (
              <button
                key={m}
                type="button"
                className={`chip ${!range && month === m ? 'is-active' : ''}`}
                onClick={() => onMonthChange(m)}
                aria-pressed={!range && month === m}
              >
                {formatMonthLabel(m, true)}
              </button>
            ))}
        </div>
      )}
    </div>
  )
}
