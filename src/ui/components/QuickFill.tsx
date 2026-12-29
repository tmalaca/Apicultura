import { motion } from 'motion/react'
import { formatAmountInput, formatEUR } from '../../core/money'

/** One-tap chips for the totals most recently used in a category. */
export function AmountPresets({
  totals,
  value,
  onPick
}: {
  totals: number[]
  value: string
  onPick: (text: string) => void
}) {
  if (totals.length === 0) return null
  return (
    <div className="amount-presets" data-testid="amount-presets">
      <span className="amount-presets-label">Últimos valores</span>
      {totals.map((total, index) => {
        const text = formatAmountInput(total)
        const active = value === text
        return (
          <motion.button
            key={total}
            type="button"
            className={`chip sm ${active ? 'is-active' : ''}`}
            onClick={() => onPick(text)}
            aria-pressed={active}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1], delay: 0.03 * index }}
          >
            {formatEUR(total)}
          </motion.button>
        )
      })}
    </div>
  )
}

/** Datalist of history values for the supplier / apiary inputs. */
export function FieldSuggestions({ id, values }: { id: string; values: string[] }) {
  if (values.length === 0) return null
  return (
    <datalist id={id}>
      {values.map((value) => (
        <option key={value} value={value} />
      ))}
    </datalist>
  )
}
