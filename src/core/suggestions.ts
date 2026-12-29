import { foldLabel } from './categories'
import type { Expense } from './types'

export type SuggestionField = 'supplier' | 'apiary'

/** Most-used distinct values for a free-text field, most frequent first. */
export function frequentValues(expenses: Expense[], field: SuggestionField, limit = 6): string[] {
  const map = new Map<string, { label: string; count: number }>()
  for (const expense of expenses) {
    const label = expense[field].replace(/\s+/g, ' ').trim()
    if (label === '') continue
    const key = label.toLocaleLowerCase('pt-PT')
    const entry = map.get(key) ?? { label, count: 0 }
    entry.count += 1
    map.set(key, entry)
  }
  return [...map.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'pt-PT'))
    .slice(0, limit)
    .map((entry) => entry.label)
}

/** Distinct totals already used for a category, most recent first. */
export function recentTotals(expenses: Expense[], category: string, limit = 3): number[] {
  const target = foldLabel(category)
  if (target === '') return []
  const latest = new Map<number, string>()
  for (const expense of expenses) {
    if (foldLabel(expense.category) !== target) continue
    const seen = latest.get(expense.total)
    const stamp = `${expense.date}|${expense.createdAt}`
    if (seen === undefined || stamp > seen) latest.set(expense.total, stamp)
  }
  return [...latest.entries()]
    .sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : b[0] - a[0]))
    .slice(0, limit)
    .map(([total]) => total)
}
