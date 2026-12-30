import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  byApiary,
  byCategory,
  expensesInRange,
  expensesList,
  monthRange,
  monthlySeries,
  periodSummary,
  topSuppliers,
  yearRange
} from '../../core/analytics'
import { findCategory } from '../../core/categories'
import { addMonths, formatShortDate, monthKeyOf, todayKey } from '../../core/dates'
import { formatEUR } from '../../core/money'
import { useAppStore } from '../../state/store'
import { FavoHexMap, TrendBars } from '../components/Charts'
import { toneStyle } from '../components/CategoryIcon'
import { EmptyState } from '../components/EmptyState'
import { RollingNumber } from '../components/RollingNumber'
import { hrefFor } from '../router'

type Period = 'month' | 'last' | 'year' | 'all'

const PERIODS: Array<[Period, string]> = [
  ['month', 'Este mês'],
  ['last', 'Mês passado'],
  ['year', 'Este ano'],
  ['all', 'Tudo']
]

export function AnalysisScreen() {
  const expenses = useAppStore((s) => s.expenses)
  const categories = useAppStore((s) => s.settings.categories)
  const group = useAppStore((s) => s.settings.group)
  const openSheet = useAppStore((s) => s.openSheet)
  const [period, setPeriod] = useState<Period>('month')
  const [active, setActive] = useState<string | null>(null)

  const today = todayKey()
  const month = monthKeyOf(today)
  const year = Number(today.slice(0, 4))
  const list = useMemo(() => expensesList(expenses), [expenses])

  const range = period === 'month' ? monthRange(month) : period === 'last' ? monthRange(addMonths(month, -1)) : period === 'year' ? yearRange(year) : null
  const periodQuery = range ? { from: range.from, to: range.to } : {}
  const filtered = range ? expensesInRange(list, range) : list
  const summary = periodSummary(filtered)
  const byCat = useMemo(() => byCategory(filtered), [filtered])
  const series = useMemo(() => monthlySeries(expenses, month, 12), [expenses, month])
  const suppliers = topSuppliers(filtered, 3)
  const apiaries = useMemo(() => byApiary(filtered), [filtered])
  const biggest = [...filtered].sort((a, b) => b.total - a.total).slice(0, 3)
  const activeCat = active && byCat.some((row) => row.category === active) ? active : null

  return (
    <div className="page" data-testid="analysis-screen">
      <header className="page-head analysis-head">
        <div>
          <h1 className="page-title">Análise</h1>
          <p className="page-sub">Para onde vai o dinheiro.</p>
        </div>
        <div className="segmented" role="group" aria-label="Período">
          {PERIODS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={period === value ? 'is-active' : ''}
              onClick={() => {
                setPeriod(value)
                setActive(null)
              }}
              aria-pressed={period === value}
              data-testid={`period-${value}`}
            >
              <AnimatePresence initial={false}>
                {period === value && (
                  <motion.span
                    layoutId="period-pill"
                    className="segmented-pill"
                    transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  />
                )}
              </AnimatePresence>
              <span>{label}</span>
            </button>
          ))}
        </div>
      </header>

      {filtered.length === 0 ? (
        <EmptyState
          title="Sem despesas neste período"
          text="Muda o período ou regista uma despesa para começares a ver o teu favo."
        />
      ) : (
        <>
          <div className="stat-strip">
            <div className="stat">
              <span className="stat-value" data-testid="analysis-total">
                <RollingNumber value={summary.total} format={formatEUR} />
              </span>
              <span className="stat-label">Total</span>
            </div>
            <div className="stat">
              <span className="stat-value">{summary.count}</span>
              <span className="stat-label">{summary.count === 1 ? 'Registo' : 'Registos'}</span>
            </div>
            <div className="stat">
              <span className="stat-value">{formatEUR(summary.average)}</span>
              <span className="stat-label">Média por registo</span>
            </div>
          </div>

          <section>
            <div className="section-head">
              <h2 className="section-title">Favo de gastos</h2>
              <span className="result-count">Toca para destacar</span>
            </div>
            <div className="favo-layout">
              <div className="favo-map-wrap">
                <FavoHexMap
                  byCat={byCat}
                  categories={categories}
                  active={activeCat}
                  onToggle={(cat) => setActive((current) => (current === cat ? null : cat))}
                />
                <p className="favo-map-caption">Cada célula é 1/37 dos gastos do período.</p>
              </div>
              <div className="favo-legend">
                {byCat.map((row) => {
                  const category = findCategory(categories, row.category)
                  const tone = category?.tone ?? 'stone'
                  const isActive = activeCat === row.category
                  const dim = activeCat !== null && !isActive
                  return (
                    <button
                      type="button"
                      key={row.category}
                      className={`legend-row ${isActive ? 'is-active' : ''} ${dim ? 'is-dim' : ''}`}
                      onClick={() => setActive((current) => (current === row.category ? null : row.category))}
                      aria-pressed={isActive}
                    >
                      <span className="legend-hex" style={toneStyle(tone)} aria-hidden="true" />
                      <span className="legend-main">
                        <span className="legend-top">
                          <span className="legend-name">{row.category}</span>
                          <span className="legend-pct">{Math.round(row.share * 100)}%</span>
                        </span>
                        <span className="legend-track" aria-hidden="true">
                          <motion.span
                            className="legend-fill"
                            style={{ background: `var(--tone-${tone})`, width: `${Math.max(4, row.share * 100)}%` }}
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: 1 }}
                            transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                          />
                        </span>
                      </span>
                      <span className="legend-amount">{formatEUR(row.total)}</span>
                    </button>
                  )
                })}
                {activeCat && (
                  <a
                    className="link-btn favo-drill"
                    href={hrefFor('expenses', { category: activeCat, ...periodQuery })}
                    data-testid="category-drill"
                  >
                    Ver despesas de {activeCat} <ChevronRight size={14} aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </section>

          <section>
            <div className="section-head">
              <h2 className="section-title">Últimos 12 meses</h2>
            </div>
            <div className="trend-panel">
              <TrendBars series={series} currentMonth={month} />
            </div>
          </section>

          {apiaries.length > 0 && (
            <section data-testid="apiary-breakdown">
              <div className="section-head">
                <h2 className="section-title">Gastos por {group.singular.toLocaleLowerCase('pt-PT')}</h2>
                <span className="result-count">
                  {apiaries.length} {apiaries.length === 1 ? group.singular.toLocaleLowerCase('pt-PT') : group.plural.toLocaleLowerCase('pt-PT')}
                </span>
              </div>
              <div className="breakdown-list">
                {apiaries.map((row, index) => (
                  <a
                    className="breakdown-row breakdown-link"
                    key={row.apiary}
                    href={hrefFor('expenses', { apiary: row.apiary, ...periodQuery })}
                    data-testid="apiary-drill"
                  >
                    <span className="breakdown-name">
                      {row.apiary}
                      <span className="breakdown-pct">{Math.round(row.share * 100)}%</span>
                    </span>
                    <span className="breakdown-amount">{formatEUR(row.total)}</span>
                    <div className="breakdown-track">
                      <motion.div
                        className="breakdown-fill"
                        style={{ background: 'var(--pine-2)', width: `${(row.total / apiaries[0].total) * 100}%` }}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.08 + index * 0.06 }}
                      />
                    </div>
                  </a>
                ))}
              </div>
            </section>
          )}

          <div className="two-col">
            <section>
              <div className="section-head">
                <h2 className="section-title">Maiores despesas</h2>
              </div>
              <div className="mini-list">
                {biggest.map((expense, index) => (
                  <button
                    type="button"
                    className="mini-row mini-row-btn"
                    key={expense.id}
                    onClick={() => openSheet({ editingId: expense.id })}
                    aria-label={`Editar ${expense.description || expense.category}, ${formatEUR(expense.total)}`}
                    data-testid="biggest-expense"
                  >
                    <span className="mini-rank" aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className="mini-main">
                      <span className="mini-title">{expense.description || expense.category}</span>
                      <span className="mini-sub">
                        {expense.category} · {formatShortDate(expense.date, true)}
                      </span>
                    </span>
                    <span className="mini-amount">{formatEUR(expense.total)}</span>
                  </button>
                ))}
              </div>
            </section>
            <section>
              <div className="section-head">
                <h2 className="section-title">Fornecedores</h2>
              </div>
              {suppliers.length === 0 ? (
                <p className="field-hint">
                  Sem fornecedores neste período. Podes acrescentá-los ao registar uma despesa, em «Quantidade, preço
                  unitário, fornecedor e notas».
                </p>
              ) : (
                <div className="mini-list">
                  {suppliers.map((supplier, index) => (
                    <div className="mini-row" key={supplier.supplier}>
                      <span className="mini-rank" aria-hidden="true">
                        {index + 1}
                      </span>
                      <div className="mini-main">
                        <span className="mini-title">{supplier.supplier}</span>
                        <span className="mini-sub">
                          {supplier.count} {supplier.count === 1 ? 'despesa' : 'despesas'}
                        </span>
                      </div>
                      <span className="mini-amount">{formatEUR(supplier.total)}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  )
}
