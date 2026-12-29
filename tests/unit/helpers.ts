import { createExpense, type ExpenseInput } from '../../src/core/expenses'
import type { Expense } from '../../src/core/types'

let counter = 0

export function nextId(): string {
  counter += 1
  return `id-${counter}`
}

export function resetIds(): void {
  counter = 0
}

export function makeExpense(overrides: Partial<Expense> = {}): Expense {
  const base = createExpense(
    {
      date: '2026-12-01',
      category: 'Açúcar',
      description: 'Saco de açúcar',
      quantity: 25,
      unit: 'kg',
      unitPrice: 1,
      total: 25,
      ...(overrides as ExpenseInput)
    },
    { id: overrides.id ?? nextId(), now: overrides.createdAt ?? '2026-12-01T10:00:00.000Z' }
  )
  return {
    ...base,
    ...overrides,
    createdAt: overrides.createdAt ?? base.createdAt,
    updatedAt: overrides.updatedAt ?? base.updatedAt
  }
}

export function byId(...list: Expense[]): Record<string, Expense> {
  const out: Record<string, Expense> = {}
  for (const e of list) out[e.id] = e
  return out
}
