import { motion } from 'motion/react'
import { formatShortDate } from '../../core/dates'
import { findCategory } from '../../core/categories'
import { formatEUR } from '../../core/money'
import type { Category, Expense } from '../../core/types'
import { CategoryHex } from './CategoryIcon'

export function ExpenseRow({
  expense,
  categories,
  onEdit,
  showDate = true,
  index = 0
}: {
  expense: Expense
  categories: Category[]
  onEdit: (expense: Expense) => void
  showDate?: boolean
  index?: number
}) {
  const category = findCategory(categories, expense.category)
  const title = expense.description || expense.category
  const meta = [title !== expense.category ? expense.category : null, showDate ? formatShortDate(expense.date) : null, expense.apiary || null]
    .filter(Boolean)
    .join(' · ')
  return (
    <motion.button
      type="button"
      className="expense-row"
      onClick={() => onEdit(expense)}
      aria-label={`Editar ${title}, ${formatEUR(expense.total)}`}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1], delay: Math.min(index * 0.035, 0.28) }}
      data-testid="expense-row"
    >
      <CategoryHex icon={category?.icon ?? 'tag'} tone={category?.tone ?? 'stone'} />
      <span className="expense-main">
        <span className="expense-title">{title}</span>
        <span className="expense-meta">{meta}</span>
      </span>
      <span className="expense-amount">{formatEUR(expense.total)}</span>
    </motion.button>
  )
}
