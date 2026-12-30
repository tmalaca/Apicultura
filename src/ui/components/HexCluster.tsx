import { motion, type Variants } from 'motion/react'
import { Ellipsis } from 'lucide-react'
import type { CSSProperties } from 'react'
import { hexQuickCategories } from '../../core/categories'
import type { Category } from '../../core/types'
import { CategoryIcon, toneStyle } from './CategoryIcon'

/** Pointy-top hexagon flower: one centre plus up to six neighbours. */
const SLOTS = [
  { x: 0, y: 0 },
  { x: -0.5, y: -1 },
  { x: 0.5, y: -1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
  { x: -0.5, y: 1 },
  { x: 0.5, y: 1 }
] as const

const CLUSTER_W = 3
const CLUSTER_H = 3.1547

function slotStyle(slot: { x: number; y: number }): CSSProperties {
  const cellW = 1 / CLUSTER_W
  const cellH = 1.1547 / CLUSTER_H
  return {
    left: `${(slot.x + 1.5 - 0.5) * cellW * 100}%`,
    top: `${((slot.y + CLUSTER_H / 2 - 0.57735) / CLUSTER_H) * 100}%`,
    width: `${cellW * 104}%`,
    height: `${cellH * 104}%`
  }
}

const bloom: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.04 } }
}

const petal: Variants = {
  hidden: { opacity: 0, scale: 0.5, y: 12 },
  show: { opacity: 1, scale: 1, y: 0, transition: { type: 'spring', stiffness: 430, damping: 23 } }
}

export function HexCluster({
  categories,
  onPick,
  onMore
}: {
  categories: Category[]
  onPick: (categoryName: string) => void
  onMore: () => void
}) {
  const { center, around } = hexQuickCategories(categories)
  const neighbours: Array<{ type: 'category'; category: Category } | { type: 'more' }> = around
    .slice(0, 6)
    .map((category) => ({ type: 'category', category } as const))
  if (neighbours.length < 6) neighbours.push({ type: 'more' })

  return (
    <motion.div className="hex-cluster" role="group" aria-label="Adicionar despesa rápida" data-testid="hex-cluster" variants={bloom} initial="hidden" animate="show">
      <motion.button
        type="button"
        className="hex-cell is-center"
        style={{ ...slotStyle(SLOTS[0]), ...toneStyle(center.tone) }}
        onClick={() => onPick(center.name)}
        whileHover={{ scale: 1.045 }}
        whileTap={{ scale: 0.93, y: 2 }}
        variants={petal}
        aria-label={`Adicionar despesa de ${center.name}`}
        data-testid={`quick-${center.id}`}
      >
        <span className="hex-shape">
          <span className="hex-icon">
            <CategoryIcon icon={center.icon} size={27} strokeWidth={2.3} />
          </span>
          <span className={`hex-label ${center.name.length > 9 ? 'is-long' : ''}`}>{center.name}</span>
        </span>
      </motion.button>

      {neighbours.map((item, index) => {
        const slot = SLOTS[index + 1]
        if (item.type === 'more') {
          return (
            <motion.button
              key="more"
              type="button"
              className="hex-cell is-more"
              style={slotStyle(slot)}
              onClick={onMore}
              whileHover={{ scale: 1.045 }}
              whileTap={{ scale: 0.93, y: 2 }}
              variants={petal}
              aria-label="Mais categorias"
              data-testid="quick-more"
            >
              <span className="hex-shape">
                <span className="hex-icon">
                  <Ellipsis size={24} aria-hidden="true" />
                </span>
                <span className="hex-label">Mais</span>
              </span>
            </motion.button>
          )
        }
        const { category } = item
        return (
          <motion.button
            key={category.id}
            type="button"
            className="hex-cell"
            style={{ ...slotStyle(slot), ...toneStyle(category.tone) }}
            onClick={() => onPick(category.name)}
            whileHover={{ scale: 1.045 }}
            whileTap={{ scale: 0.93, y: 2 }}
            variants={petal}
            aria-label={`Adicionar despesa de ${category.name}`}
            data-testid={`quick-${category.id}`}
          >
            <span className="hex-shape">
              <span className="hex-icon">
                <CategoryIcon icon={category.icon} size={22} strokeWidth={2.3} />
              </span>
              <span className="hex-label">{category.name}</span>
            </span>
          </motion.button>
        )
      })}
    </motion.div>
  )
}
