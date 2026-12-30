import { cleanName, foldLabel, resolveCategoryName } from './categories'
import { parseDateValue, parseNumberValue, parseTimestamp } from './dates'
import { MAX_TOTAL, suggestTotal } from './expenses'
import { parseMoney } from './money'
import type { Category, Expense } from './types'

export const SHEETS = {
  expenses: 'Despesas',
  summary: 'Resumo',
  categories: 'Categorias',
  guide: 'Instruções'
} as const

export const WORKBOOK_FILE_NAME = 'Favo - Despesas.xlsx'

export type ColumnKey =
  | 'id'
  | 'date'
  | 'category'
  | 'description'
  | 'quantity'
  | 'unit'
  | 'unitPrice'
  | 'total'
  | 'supplier'
  | 'apiary'
  | 'notes'
  | 'createdAt'
  | 'updatedAt'

export interface ColumnDef {
  key: ColumnKey
  header: string
  synonyms: string[]
  width: number
}

/** The contract of the "Despesas" sheet. Order here is the column order in the file. */
export const COLUMNS: ColumnDef[] = [
  { key: 'id', header: 'ID', synonyms: ['id', 'identificador', 'uuid', 'codigo'], width: 38 },
  { key: 'date', header: 'Data', synonyms: ['data', 'dia', 'date'], width: 12 },
  { key: 'category', header: 'Categoria', synonyms: ['categoria', 'category', 'tipo'], width: 22 },
  {
    key: 'description',
    header: 'Descrição',
    synonyms: ['descricao', 'description', 'descricao do gasto', 'descricao da despesa', 'item'],
    width: 38
  },
  { key: 'quantity', header: 'Quantidade', synonyms: ['quantidade', 'qtd', 'quant', 'quantity'], width: 11 },
  { key: 'unit', header: 'Unidade', synonyms: ['unidade', 'unit', 'un'], width: 9 },
  {
    key: 'unitPrice',
    header: 'Preço unitário (€)',
    synonyms: ['preco unitario', 'preco unit', 'valor unitario', 'valor unit', 'preco por unidade'],
    width: 16
  },
  { key: 'total', header: 'Total (€)', synonyms: ['total', 'valor', 'valor total', 'montante', 'preco', 'custo'], width: 14 },
  { key: 'supplier', header: 'Fornecedor', synonyms: ['fornecedor', 'supplier', 'loja', 'vendedor'], width: 24 },
  {
    key: 'apiary',
    header: 'Projeto',
    synonyms: [
      'projeto',
      'projetos',
      'apiario',
      'apiary',
      'local',
      'localizacao',
      'grupo',
      'divisao',
      'fase',
      'etiqueta',
      'zona',
      'centro de custo',
      'obra'
    ],
    width: 18
  },
  { key: 'notes', header: 'Notas', synonyms: ['notas', 'notes', 'observacoes', 'observacao', 'obs'], width: 40 },
  { key: 'createdAt', header: 'Criado em', synonyms: ['criado em', 'created at', 'created'], width: 22 },
  { key: 'updatedAt', header: 'Atualizado em', synonyms: ['atualizado em', 'updated at', 'updated'], width: 22 }
]

export const COLUMN_INDEX: Record<ColumnKey, number> = Object.fromEntries(
  COLUMNS.map((c, i) => [c.key, i])
) as Record<ColumnKey, number>

export function columnLetter(index: number): string {
  let n = index + 1
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

export function foldText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}

/** "Preço unitário (€)" → "preco unitario"; removes parentheses, punctuation and extra spaces. */
export function normalizeHeader(value: unknown): string {
  return foldText(cellText(value))
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function matchColumns(headerCells: unknown[]): Partial<Record<ColumnKey, number>> {
  const headers = headerCells.map(normalizeHeader)
  const result: Partial<Record<ColumnKey, number>> = {}
  const used = new Set<number>()
  for (const column of COLUMNS) {
    const exact = column.synonyms.find((s) => headers.includes(s))
    if (exact !== undefined) {
      const index = headers.indexOf(exact)
      if (!used.has(index)) {
        result[column.key] = index
        used.add(index)
      }
    }
  }
  return result
}

export function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  if (typeof value === 'boolean') return value ? 'Sim' : 'Não'
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? '' : value.toISOString().slice(0, 10)
  if (typeof value === 'object') {
    const v = value as Record<string, unknown>
    if (Array.isArray(v.richText)) return v.richText.map((p) => String((p as { text?: string }).text ?? '')).join('').trim()
    if ('result' in v) return cellText(v.result)
    if ('text' in v) return cellText(v.text)
    if ('error' in v) return ''
  }
  return ''
}

function cellNumber(value: unknown): number | null {
  if (typeof value === 'number') return value
  if (typeof value === 'string') return parseNumberValue(value)
  if (value && typeof value === 'object' && 'result' in (value as Record<string, unknown>)) {
    return cellNumber((value as Record<string, unknown>).result)
  }
  return null
}

function cellMoney(value: unknown): number | null {
  if (typeof value === 'number') return parseMoney(value)
  if (typeof value === 'string') return parseMoney(value)
  if (value && typeof value === 'object' && 'result' in (value as Record<string, unknown>)) {
    return cellMoney((value as Record<string, unknown>).result)
  }
  return null
}

export function isBlankRow(row: unknown[] | undefined): boolean {
  if (!row) return true
  return row.every((cell) => cellText(cell) === '')
}

export interface ParsedRow {
  /** 0-based index in the grid. */
  rowIndex: number
  id: string
  idWasGenerated: boolean
  expense: Expense | null
  issues: string[]
}

export interface ParsedExpenses {
  headerRowIndex: number
  columns: Partial<Record<ColumnKey, number>>
  rows: ParsedRow[]
  /** Valid records keyed by id (ids are generated for rows that had none). */
  expenses: Record<string, Expense>
  unknownCategories: string[]
}

export interface ParseContext {
  categories: Category[]
  newId: () => string
  now: string
}

function cleanCategoryList(categories: Category[]): Set<string> {
  return new Set(categories.map((c) => foldLabel(c.name)))
}

/** Shared row reader for both the app workbook and arbitrary imported sheets. */
export function parseGridRows(grid: unknown[][], startIndex: number, columns: Partial<Record<ColumnKey, number>>, ctx: ParseContext): ParsedExpenses {
  const rows: ParsedRow[] = []
  const expenses: Record<string, Expense> = {}
  const seenIds = new Set<string>()
  const known = cleanCategoryList(ctx.categories)
  const unknown = new Set<string>()

  for (let r = startIndex; r < grid.length; r += 1) {
    const values = grid[r] ?? []
    const hasContent = Object.entries(columns).some(([, idx]) => idx !== undefined && cellText(values[idx]) !== '')
    if (!hasContent) continue

    const read = (key: ColumnKey): unknown => {
      const idx = columns[key]
      return idx === undefined ? undefined : values[idx]
    }

    const issues: string[] = []
    let id = columns.id === undefined ? '' : cellText(read('id'))
    let idWasGenerated = false
    if (id === '' || seenIds.has(id)) {
      id = ctx.newId()
      idWasGenerated = true
    }
    seenIds.add(id)

    const date = parseDateValue(read('date'))
    if (!date) issues.push('Data inválida')

    const rawCategory = columns.category === undefined ? '' : cellText(read('category'))
    let category = ''
    if (rawCategory === '') {
      issues.push('Falta a categoria')
    } else {
      category = cleanName(resolveCategoryName(rawCategory, ctx.categories))
      if (!known.has(foldLabel(category))) unknown.add(category)
    }

    const description = cellText(read('description')).replace(/\s+/g, ' ').slice(0, 160)
    const unit = cellText(read('unit')).slice(0, 12)

    let quantity: number | null = null
    if (columns.quantity !== undefined && cellText(read('quantity')) !== '') {
      quantity = cellNumber(read('quantity'))
      if (quantity === null || quantity < 0) {
        issues.push('Quantidade inválida')
        quantity = null
      }
    }

    let unitPrice: number | null = null
    if (columns.unitPrice !== undefined && cellText(read('unitPrice')) !== '') {
      unitPrice = cellMoney(read('unitPrice'))
      if (unitPrice === null || unitPrice < 0) {
        issues.push('Preço unitário inválido')
        unitPrice = null
      }
    }

    let total: number | null = null
    if (columns.total !== undefined && cellText(read('total')) !== '') {
      total = cellMoney(read('total'))
    } else if (issues.length === 0) {
      total = suggestTotal(quantity, unitPrice)
    }
    if (total === null || !(total > 0)) issues.push('Valor inválido')
    else if (total > MAX_TOTAL) issues.push('Valor demasiado alto')

    const supplier = cellText(read('supplier')).replace(/\s+/g, ' ').slice(0, 120)
    const apiary = cellText(read('apiary')).replace(/\s+/g, ' ').slice(0, 120)
    const notes = cellText(read('notes')).slice(0, 600)
    const createdAt = parseTimestamp(read('createdAt')) ?? ctx.now
    const updatedAt = parseTimestamp(read('updatedAt')) ?? createdAt

    if (issues.length > 0 || !date || total === null || category === '') {
      rows.push({ rowIndex: r, id, idWasGenerated, expense: null, issues })
      continue
    }

    const expense: Expense = {
      id,
      date,
      category,
      description,
      quantity,
      unit,
      unitPrice,
      total,
      supplier,
      apiary,
      notes,
      createdAt,
      updatedAt
    }
    rows.push({ rowIndex: r, id, idWasGenerated, expense, issues: [] })
    expenses[id] = expense
  }

  return {
    headerRowIndex: Math.max(0, startIndex - 1),
    columns,
    rows,
    expenses,
    unknownCategories: [...unknown].sort((a, b) => a.localeCompare(b, 'pt-PT'))
  }
}

export class WorkbookContractError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'WorkbookContractError'
  }
}

/** True when the header has the minimum an app workbook needs. */
export function isAppWorkbookHeader(headerCells: unknown[]): boolean {
  const cols = matchColumns(headerCells)
  return cols.date !== undefined && cols.category !== undefined && cols.total !== undefined
}

/** Reads the app's own "Despesas" sheet grid. Throws when the header contract is missing. */
export function parseAppWorkbookGrid(grid: unknown[][], ctx: ParseContext): ParsedExpenses {
  let headerRowIndex = -1
  for (let r = 0; r < Math.min(grid.length, 15); r += 1) {
    if (isAppWorkbookHeader(grid[r] ?? [])) {
      headerRowIndex = r
      break
    }
  }
  if (headerRowIndex === -1) {
    throw new WorkbookContractError(
      'A folha "Despesas" não tem as colunas mínimas (Data, Categoria e Total). Descarrega o modelo do Favo para ver o formato.'
    )
  }
  const columns = matchColumns(grid[headerRowIndex] ?? [])
  const parsed = parseGridRows(grid, headerRowIndex + 1, columns, ctx)
  parsed.headerRowIndex = headerRowIndex
  return parsed
}

/** Converts the raw categories of a parsed grid into category definitions when needed. */
export function categoryNamesFromExpenses(expenses: Expense[]): string[] {
  const names = new Set<string>()
  for (const e of expenses) names.add(e.category)
  return [...names]
}
