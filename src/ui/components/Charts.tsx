import { motion } from 'motion/react'
import { useMemo } from 'react'
import { honeycombShares, type CategoryTotal, type MonthPoint } from '../../core/analytics'
import { findCategory } from '../../core/categories'
import { formatMonthLabel, formatMonthShort } from '../../core/dates'
import { formatEUR } from '../../core/money'
import type { Category } from '../../core/types'

/** Last-14-days mini bars for the hero panel (CSS bars: crisp at any width). */
export function HeroBars({ days }: { days: Array<{ date: string; total: number }> }) {
  const max = Math.max(...days.map((d) => d.total), 1)
  return (
    <div className="hero-bars" role="img" aria-label="Gastos dos últimos 14 dias">
      {days.map((day, i) => {
        const zero = day.total === 0
        const today = i === days.length - 1
        const height = zero ? 6 : Math.max(10, Math.round((day.total / max) * 100))
        return (
          <motion.div
            key={day.date}
            className={`hero-bar ${today ? 'is-today' : ''} ${zero ? 'is-zero' : ''}`}
            style={{ height: `${height}%` }}
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1], delay: 0.03 * i }}
            title={`${day.date}: ${formatEUR(day.total)}`}
          />
        )
      })}
    </div>
  )
}

const SQRT3 = Math.sqrt(3)

interface HexCellCoord {
  x: number
  y: number
  ring: number
}

/** 37 pointy-top hexagons (radius 3), ordered from the centre out. */
function hexClusterCoords(radius: number): HexCellCoord[] {
  const cells: HexCellCoord[] = []
  for (let q = -radius; q <= radius; q += 1) {
    for (let r = -radius; r <= radius; r += 1) {
      if (Math.abs(q + r) > radius) continue
      cells.push({ x: SQRT3 * (q + r / 2), y: 1.5 * r, ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)) })
    }
  }
  cells.sort((a, b) => a.ring - b.ring || Math.atan2(a.y, a.x) - Math.atan2(b.y, b.x))
  return cells
}

function hexPolygon(cx: number, cy: number, radius: number): string {
  const pts: string[] = []
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 180) * (60 * i - 90)
    pts.push(`${(cx + radius * Math.cos(angle)).toFixed(3)},${(cy + radius * Math.sin(angle)).toFixed(3)}`)
  }
  return pts.join(' ')
}

export const FAVO_CELLS = 37

/**
 * "Favo" treemap: each hexagon is one 1/37 slice of the period's spending.
 * Categories fill the cells from the centre out, in descending order of spend.
 */
export function FavoHexMap({
  byCat,
  categories,
  active,
  onToggle
}: {
  byCat: CategoryTotal[]
  categories: Category[]
  active: string | null
  onToggle: (category: string) => void
}) {
  const coords = useMemo(() => hexClusterCoords(3), [])
  const shares = useMemo(() => honeycombShares(byCat, FAVO_CELLS), [byCat])
  const assignment = useMemo(() => {
    const out: string[] = []
    for (const share of shares) for (let i = 0; i < share.cells; i += 1) out.push(share.category)
    return out
  }, [shares])
  const totals = useMemo(() => new Map(byCat.map((c) => [c.category, c.total])), [byCat])

  return (
    <svg className="favo-map" viewBox="-6.35 -5.75 12.7 11.75" role="img" aria-label="Favo de gastos: cada célula é uma fatia dos gastos do período" data-testid="favo-map">
      {coords.map((cell, i) => {
        const category = assignment[i]
        if (!category) return null
        const cat = findCategory(categories, category)
        const tone = cat?.tone ?? 'stone'
        const isActive = active === category
        const dim = active !== null && !isActive
        return (
          <motion.polygon
            key={`${i}-${category}`}
            points={hexPolygon(cell.x, cell.y, 0.93)}
            className={`favo-cell ${dim ? 'is-dim' : ''}`}
            style={{ fill: `var(--tone-${tone})`, transformBox: 'fill-box', transformOrigin: 'center' }}
            initial={{ opacity: 0, scale: 0.3 }}
            animate={{ opacity: dim ? 0.22 : 1, scale: isActive ? 1.06 : 1 }}
            transition={{
              opacity: { duration: 0.22, ease: [0.16, 1, 0.3, 1], delay: active === null ? i * 0.01 : 0 },
              scale: { type: 'spring', stiffness: 320, damping: 24, delay: dim || isActive || active !== null ? 0 : i * 0.01 }
            }}
            onClick={() => onToggle(category)}
          >
            <title>{`${category}: ${formatEUR(totals.get(category) ?? 0)}`}</title>
          </motion.polygon>
        )
      })}
    </svg>
  )
}

export function TrendBars({ series, currentMonth }: { series: MonthPoint[]; currentMonth: string }) {
  const max = Math.max(...series.map((p) => p.total), 1)
  return (
    <div className="trend-bars" role="img" aria-label="Gastos dos últimos 12 meses" data-testid="trend-bars">
      {series.map((point, i) => {
        const current = point.month === currentMonth
        const zero = point.total === 0
        const heightPct = zero ? 0 : Math.max(5, (point.total / max) * 100)
        return (
          <div
            key={point.month}
            className={`trend-col ${current ? 'is-current' : ''} ${zero ? 'is-zero' : ''}`}
            title={`${formatMonthLabel(point.month)}: ${formatEUR(point.total)}`}
          >
            <div className="trend-track">
              <motion.div
                className="trend-bar"
                style={{ height: zero ? '4px' : `${heightPct}%` }}
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1], delay: 0.03 * i }}
              />
            </div>
            <span className="trend-label">{formatMonthShort(point.month)}</span>
          </div>
        )
      })}
    </div>
  )
}
