import { motion } from 'motion/react'
import { ArrowDownRight, ArrowUpRight, ChevronRight, Minus } from 'lucide-react'
import {
  byCategory,
  dailySeries,
  expensesInRange,
  expensesList,
  monthComparison,
  monthPace,
  monthRange,
  sumTotals
} from '../../core/analytics'
import { findCategory } from '../../core/categories'
import { addMonths, formatLongDate, formatMonthLabel, greetingFor, monthKeyOf, todayKey } from '../../core/dates'
import { formatEUR, roundMoney } from '../../core/money'
import { useAppStore } from '../../state/store'
import { BeeFlight } from '../components/BeeFlight'
import { HeroBars } from '../components/Charts'
import { toneStyle } from '../components/CategoryIcon'
import { EmptyState } from '../components/EmptyState'
import { ExpenseRow } from '../components/ExpenseRow'
import { HexCluster } from '../components/HexCluster'
import { RollingNumber } from '../components/RollingNumber'
import { hrefFor } from '../router'

function monthName(monthKey: string): string {
  return formatMonthLabel(monthKey).split(' de ')[0]
}

function DeltaBadge({ delta, previousMonth }: { delta: number | null; previousMonth: string }) {
  if (delta === null) return null
  if (delta === 0) {
    return (
      <span className="hero-delta" data-testid="hero-delta">
        <Minus size={13} aria-hidden="true" />
        Igual a {previousMonth}
      </span>
    )
  }
  const down = delta < 0
  return (
    <span className={`hero-delta ${down ? 'is-down' : 'is-up'}`} data-testid="hero-delta">
      {down ? <ArrowDownRight size={14} aria-hidden="true" /> : <ArrowUpRight size={14} aria-hidden="true" />}
      {Math.abs(delta)}% vs. {previousMonth}
    </span>
  )
}

export function HomeScreen() {
  const expenses = useAppStore((s) => s.expenses)
  const categories = useAppStore((s) => s.settings.categories)
  const openSheet = useAppStore((s) => s.openSheet)

  const now = new Date()
  const today = todayKey(now)
  const month = monthKeyOf(today)
  const previousMonth = monthName(addMonths(month, -1))
  const list = expensesList(expenses)
  const monthBounds = monthRange(month)
  const monthList = expensesInRange(list, monthBounds)
  const total = sumTotals(monthList)
  const comparison = monthComparison(expenses, month)
  const pace = monthPace(expenses, month, today)
  const days = dailySeries(list, today, 14)
  const todayTotal = days[days.length - 1]?.total ?? 0
  const last14Total = roundMoney(days.reduce((acc, day) => acc + day.total, 0))
  const recent = list.slice(0, 5)
  const breakdown = byCategory(monthList).slice(0, 4)
  const longDate = formatLongDate(today)
  const dateLine = longDate.charAt(0).toUpperCase() + longDate.slice(1)

  return (
    <div className="page home-page" data-testid="home-screen">
      <header className="home-head">
        <p className="home-date">{dateLine}</p>
        <h1 className="home-greeting">{greetingFor(now)}.</h1>
      </header>

      <div className="home-grid">
        <section className="home-hero">
          <motion.div
            className={`ledger ${formatEUR(total).length > 9 ? 'has-long-total' : ''}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
          >
            <BeeFlight />
            <div className="ledger-top">
              <p className="ledger-label">
                Este mês <span>· {formatMonthLabel(month, true)}</span>
              </p>
              <DeltaBadge delta={comparison.deltaPct} previousMonth={previousMonth} />
            </div>
            <p className="ledger-amount" data-testid="month-total">
              <RollingNumber value={total} format={formatEUR} />
            </p>
            <p className="ledger-meta">
              {monthList.length === 0
                ? 'Ainda sem despesas este mês'
                : `${monthList.length} ${monthList.length === 1 ? 'despesa registada' : 'despesas registadas'}`}
              <span className="ledger-sep" aria-hidden="true">
                ·
              </span>
              Hoje {formatEUR(todayTotal)}
            </p>
            {pace && (
              <p className="ledger-pace" data-testid="month-pace">
                Ritmo {formatEUR(pace.dailyAverage)}/dia · projeção {formatEUR(pace.projected)} no mês
              </p>
            )}
            <div className="ledger-chart">
              <HeroBars days={days} />
              <div className="ledger-foot">
                <span>Últimos 14 dias</span>
                <span className="tabular">{formatEUR(last14Total)}</span>
              </div>
            </div>
          </motion.div>
        </section>

        <section className="home-quick">
          <div className="section-head">
            <h2 className="section-title">Adicionar rápido</h2>
          </div>
          <div className="quick-stage">
            <HexCluster categories={categories} onPick={(name) => openSheet({ category: name })} onMore={() => openSheet()} />
            <p className="quick-hint">Um toque, um valor, está guardado.</p>
          </div>
        </section>

        <section className="home-recent">
          <div className="section-head">
            <h2 className="section-title">Últimas despesas</h2>
            {list.length > 3 && (
              <a className="link-btn" href="#/despesas">
                Ver todas <ChevronRight size={14} aria-hidden="true" />
              </a>
            )}
          </div>
          {recent.length === 0 ? (
            <EmptyState title="Ainda não há despesas" text="Toca num atalho do favo ou no botão + para registar a primeira." />
          ) : (
            <div className="expense-list" data-testid="recent-list">
              {recent.map((expense, index) => (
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
        </section>

        <section className="home-breakdown">
          {breakdown.length > 0 && (
            <>
              <div className="section-head">
                <h2 className="section-title">Este mês por categoria</h2>
                <a className="link-btn" href="#/analise">
                  Ver análise <ChevronRight size={14} aria-hidden="true" />
                </a>
              </div>
              <div className="breakdown-list">
                {breakdown.map((row, index) => {
                  const category = findCategory(categories, row.category)
                  const max = breakdown[0].total
                  return (
                    <a
                      className="breakdown-row breakdown-link"
                      key={row.category}
                      href={hrefFor('expenses', {
                        category: row.category,
                        from: monthBounds.from,
                        to: monthBounds.to
                      })}
                      data-testid="home-category-drill"
                    >
                      <span className="breakdown-name">
                        <span className="breakdown-dot" style={toneStyle(category?.tone ?? 'stone')} aria-hidden="true" />
                        {row.category}
                        <span className="breakdown-pct">{Math.round(row.share * 100)}%</span>
                      </span>
                      <span className="breakdown-amount">{formatEUR(row.total)}</span>
                      <div className="breakdown-track">
                        <motion.div
                          className="breakdown-fill"
                          style={{ ...toneStyle(category?.tone ?? 'stone'), width: `${(row.total / max) * 100}%` }}
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1], delay: 0.08 + index * 0.06 }}
                        />
                      </div>
                    </a>
                  )
                })}
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
