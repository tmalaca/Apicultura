import { isValidDateKey } from './dates'
import { roundMoney } from './money'
import type { Expense, ExpenseFields } from './types'

export interface ExpenseInput {
  date?: string
  category?: string
  description?: string
  quantity?: number | null
  unit?: string
  unitPrice?: number | null
  total?: number | null
  supplier?: string
  apiary?: string
  notes?: string
}

export const TEXT_LIMITS = {
  category: 60,
  description: 160,
  unit: 12,
  supplier: 120,
  apiary: 120,
  notes: 600
} as const

export const MAX_TOTAL = 10_000_000

export class ExpenseValidationError extends Error {
  readonly issues: string[]
  constructor(issues: string[]) {
    super(issues.join(' '))
    this.name = 'ExpenseValidationError'
    this.issues = issues
  }
}

function cleanText(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(/\s+/g, ' ').trim().slice(0, max)
}

function cleanNotes(value: unknown): string {
  if (typeof value !== 'string') return ''
  return value.trim().slice(0, TEXT_LIMITS.notes)
}

function cleanOptionalNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return value
}

export function suggestTotal(quantity: number | null, unitPrice: number | null): number | null {
  if (quantity === null || unitPrice === null) return null
  const value = roundMoney(quantity * unitPrice)
  return Number.isFinite(value) && value > 0 ? value : null
}

export function validateExpenseFields(fields: ExpenseFields): string[] {
  const issues: string[] = []
  if (!isValidDateKey(fields.date)) issues.push('A data não é válida.')
  if (fields.category === '') issues.push('Escolhe uma categoria.')
  if (!(fields.total > 0)) issues.push('O valor tem de ser maior que zero.')
  if (fields.total > MAX_TOTAL) issues.push('O valor é demasiado alto.')
  if (fields.quantity !== null && fields.quantity < 0) issues.push('A quantidade não pode ser negativa.')
  if (fields.unitPrice !== null && fields.unitPrice < 0) issues.push('O preço unitário não pode ser negativo.')
  return issues
}

/** Trims, rounds and derives the total from quantity × unit price when the total is blank. */
export function normalizeExpenseFields(input: ExpenseInput, fallback?: Partial<ExpenseFields>): ExpenseFields {
  const pick = <K extends keyof ExpenseFields>(key: K, cleaned: ExpenseFields[K]): ExpenseFields[K] =>
    input[key] === undefined ? ((fallback?.[key] ?? cleaned) as ExpenseFields[K]) : cleaned

  const quantity = input.quantity === undefined ? (fallback?.quantity ?? null) : cleanOptionalNumber(input.quantity)
  const unitPrice =
    input.unitPrice === undefined
      ? (fallback?.unitPrice ?? null)
      : input.unitPrice === null
        ? null
        : roundMoney(Math.max(0, input.unitPrice))

  let total: number
  if (input.total === undefined || input.total === null) {
    const suggested = suggestTotal(quantity, unitPrice)
    total = suggested ?? fallback?.total ?? 0
  } else {
    total = roundMoney(input.total)
  }

  return {
    date: pick('date', typeof input.date === 'string' ? input.date.trim() : ''),
    category: pick('category', cleanText(input.category, TEXT_LIMITS.category)),
    description: pick('description', cleanText(input.description, TEXT_LIMITS.description)),
    quantity,
    unit: pick('unit', cleanText(input.unit, TEXT_LIMITS.unit)),
    unitPrice,
    total,
    supplier: pick('supplier', cleanText(input.supplier, TEXT_LIMITS.supplier)),
    apiary: pick('apiary', cleanText(input.apiary, TEXT_LIMITS.apiary)),
    notes: pick('notes', cleanNotes(input.notes))
  }
}

export function createExpense(input: ExpenseInput, opts: { id: string; now: string }): Expense {
  const fields = normalizeExpenseFields(input)
  const issues = validateExpenseFields(fields)
  if (issues.length > 0) throw new ExpenseValidationError(issues)
  return { id: opts.id, ...fields, createdAt: opts.now, updatedAt: opts.now }
}

export function updateExpense(existing: Expense, patch: ExpenseInput, now: string): Expense {
  const fields = normalizeExpenseFields(patch, existing)
  const issues = validateExpenseFields(fields)
  if (issues.length > 0) throw new ExpenseValidationError(issues)
  return { ...existing, ...fields, updatedAt: now }
}

/** Only the data a person can edit; timestamps are bookkeeping. */
export function contentSignature(e: Expense): string {
  return JSON.stringify([
    e.date,
    e.category,
    e.description,
    e.quantity,
    e.unit,
    e.unitPrice,
    e.total,
    e.supplier,
    e.apiary,
    e.notes
  ])
}

export function sameContent(a: Expense, b: Expense): boolean {
  return contentSignature(a) === contentSignature(b)
}

/** How many local changes are still waiting to reach the Excel file. */
export function pendingCount(
  base: Record<string, Expense>,
  local: Record<string, Expense>,
  tombstones: Record<string, string>
): number {
  let count = 0
  for (const id of Object.keys(tombstones)) if (tombstones[id] && (base[id] || local[id])) count += 1
  for (const id of Object.keys(local)) {
    const b = base[id]
    if (!b || !sameContent(b, local[id])) count += 1
  }
  for (const id of Object.keys(base)) {
    if (!local[id] && !tombstones[id]) count += 1
  }
  return count
}

export function expenseToInput(e: Expense): ExpenseInput {
  return {
    date: e.date,
    category: e.category,
    description: e.description,
    quantity: e.quantity,
    unit: e.unit,
    unitPrice: e.unitPrice,
    total: e.total,
    supplier: e.supplier,
    apiary: e.apiary,
    notes: e.notes
  }
}
