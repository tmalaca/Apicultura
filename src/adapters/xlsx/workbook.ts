import ExcelJS from 'exceljs'
import {
  COLUMNS,
  COLUMN_INDEX,
  SHEETS,
  WorkbookContractError,
  columnLetter,
  parseAppWorkbookGrid,
  type ColumnKey,
  type ParseContext,
  type ParsedExpenses
} from '../../core/workbook'
import type { Category, Expense } from '../../core/types'
import {
  ensureAuxSheets,
  sortExpensesForSheet,
  writeCategoriesSheet,
  writeGuideSheet,
  writeSummarySheet
} from './sheets'

const FONT = 'Calibri'
const PINE = 'FF17402F'
const PAPER = 'FFFFF8E9'
const INK = 'FF201A12'
const LINE = 'FFE6DCC8'

function cellToPrimitive(value: ExcelJS.CellValue): unknown {
  if (value === null || value === undefined) return null
  if (value instanceof Date) return value
  if (typeof value === 'object') {
    const v = value as unknown as Record<string, unknown>
    if (Array.isArray(v.richText)) {
      return v.richText.map((part) => String((part as { text?: string }).text ?? '')).join('')
    }
    if ('formula' in v || 'sharedFormula' in v) {
      return cellToPrimitive((v.result ?? null) as ExcelJS.CellValue)
    }
    if ('text' in v) return cellToPrimitive(v.text as ExcelJS.CellValue)
    if ('error' in v) return null
  }
  return value
}

export async function loadWorkbook(bytes: Uint8Array): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook()
  const data = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  await workbook.xlsx.load(data as never)
  return workbook
}

export function gridFromWorksheet(ws: ExcelJS.Worksheet): unknown[][] {
  const grid: unknown[][] = []
  const rows = ws.rowCount
  const cols = ws.columnCount
  for (let r = 1; r <= rows; r += 1) {
    const row = ws.getRow(r)
    const values: unknown[] = []
    let filled = false
    for (let c = 1; c <= cols; c += 1) {
      const value = cellToPrimitive(row.getCell(c).value)
      values[c - 1] = value
      if (value !== null && value !== undefined && value !== '') filled = true
    }
    grid[r - 1] = filled ? values : []
  }
  return grid
}

function toUint8Array(buffer: unknown): Uint8Array {
  if (buffer instanceof Uint8Array) return new Uint8Array(buffer)
  if (buffer instanceof ArrayBuffer) return new Uint8Array(buffer)
  const view = buffer as { byteLength?: number; buffer?: ArrayBuffer; byteOffset?: number }
  if (view && typeof view.byteLength === 'number') {
    if (view.buffer instanceof ArrayBuffer) {
      return new Uint8Array(view.buffer, view.byteOffset ?? 0, view.byteLength)
    }
    return new Uint8Array(view.byteLength)
  }
  throw new Error('Formato de saída do Excel não reconhecido.')
}

function utcDateFromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d))
}

function writeExpenseRow(ws: ExcelJS.Worksheet, rowNumber: number, e: Expense): void {
  const values: Record<ColumnKey, unknown> = {
    id: e.id,
    date: utcDateFromKey(e.date),
    category: e.category,
    description: e.description === '' ? null : e.description,
    quantity: e.quantity,
    unit: e.unit === '' ? null : e.unit,
    unitPrice: e.unitPrice,
    total: e.total,
    supplier: e.supplier === '' ? null : e.supplier,
    apiary: e.apiary === '' ? null : e.apiary,
    notes: e.notes === '' ? null : e.notes,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt
  }
  for (const col of COLUMNS) {
    const cell = ws.getCell(rowNumber, COLUMN_INDEX[col.key] + 1)
    cell.value = values[col.key] as ExcelJS.CellValue
  }
}

function styleExpenseRow(ws: ExcelJS.Worksheet, rowNumber: number, zebra: boolean): void {
  for (const col of COLUMNS) {
    const cell = ws.getCell(rowNumber, COLUMN_INDEX[col.key] + 1)
    cell.font = { name: FONT, size: 11, color: { argb: INK } }
    const numeric = col.key === 'total' || col.key === 'unitPrice'
    const centered = col.key === 'date' || col.key === 'quantity' || col.key === 'unit'
    cell.alignment = {
      vertical: 'top',
      horizontal: numeric ? 'right' : centered ? 'center' : 'left',
      wrapText: col.key === 'notes' || col.key === 'description'
    }
    if (col.key === 'date') cell.numFmt = 'dd/mm/yyyy'
    if (numeric) cell.numFmt = '#,##0.00 "€"'
    if (col.key === 'id' || col.key === 'createdAt' || col.key === 'updatedAt') cell.numFmt = '@'
    cell.fill = zebra
      ? { type: 'pattern', pattern: 'solid', fgColor: { argb: PAPER } }
      : { type: 'pattern', pattern: 'none' }
    cell.border = { bottom: { style: 'hair', color: { argb: LINE } } }
  }
}

function styleHeaderRow(ws: ExcelJS.Worksheet, rowNumber: number): void {
  const row = ws.getRow(rowNumber)
  row.height = 26
  for (const col of COLUMNS) {
    const cell = row.getCell(COLUMN_INDEX[col.key] + 1)
    cell.value = col.header
    cell.font = { name: FONT, size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PINE } }
    cell.alignment = {
      vertical: 'middle',
      horizontal: col.key === 'total' || col.key === 'unitPrice' || col.key === 'quantity' ? 'right' : 'left'
    }
    cell.border = { bottom: { style: 'thin', color: { argb: PINE } } }
  }
}

function autoFilterRange(headerRow: number, lastRow: number): string {
  const lastCol = columnLetter(COLUMNS.length - 1)
  return `A${headerRow}:${lastCol}${Math.max(headerRow, lastRow)}`
}

function buildExpensesSheet(workbook: ExcelJS.Workbook, expenses: Expense[]): ExcelJS.Worksheet {
  const ws = workbook.addWorksheet(SHEETS.expenses, { views: [{ state: 'frozen', ySplit: 1 }] })
  ws.columns = COLUMNS.map((c) => ({ width: c.width }))
  styleHeaderRow(ws, 1)
  const sorted = sortExpensesForSheet(expenses)
  sorted.forEach((expense, index) => {
    const rowNumber = index + 2
    writeExpenseRow(ws, rowNumber, expense)
    styleExpenseRow(ws, rowNumber, index % 2 === 1)
  })
  ws.autoFilter = autoFilterRange(1, sorted.length + 1)
  return ws
}

function stamp(workbook: ExcelJS.Workbook, nowIso: string): void {
  const date = new Date(nowIso)
  workbook.creator = 'Favo'
  workbook.lastModifiedBy = 'Favo'
  workbook.created = date
  workbook.modified = date
  workbook.calcProperties.fullCalcOnLoad = true
}

export interface WorkbookBuildInput {
  expenses: Expense[]
  categories: Category[]
  nowIso: string
}

export async function createWorkbookBytes(input: WorkbookBuildInput): Promise<Uint8Array> {
  const workbook = new ExcelJS.Workbook()
  stamp(workbook, input.nowIso)
  buildExpensesSheet(workbook, input.expenses)
  const summary = workbook.addWorksheet(SHEETS.summary)
  writeSummarySheet(summary, input.expenses, input.categories, input.nowIso)
  const categories = workbook.addWorksheet(SHEETS.categories)
  writeCategoriesSheet(categories, input.categories)
  const guide = workbook.addWorksheet(SHEETS.guide)
  writeGuideSheet(guide)
  return toUint8Array(await workbook.xlsx.writeBuffer())
}

/** Parses the "Despesas" sheet of an app workbook (from Drive or from a local file). */
export async function parseWorkbook(bytes: Uint8Array, ctx: ParseContext): Promise<ParsedExpenses> {
  const workbook = await loadWorkbook(bytes)
  const ws = workbook.getWorksheet(SHEETS.expenses)
  if (!ws) {
    throw new WorkbookContractError(
      'A folha "Despesas" não existe neste Excel. Usa o modelo do Favo ou importa o ficheiro em Ajustes → Importar Excel.'
    )
  }
  return parseAppWorkbookGrid(gridFromWorksheet(ws), ctx)
}

export interface WorkbookWriteInput {
  originalBytes: Uint8Array
  parsed: ParsedExpenses
  /** The complete desired content of the file after the merge. */
  next: Record<string, Expense>
  categories: Category[]
  nowIso: string
}

/**
 * Updates an existing app workbook in place: existing rows are rewritten by id,
 * rows deleted anywhere are removed, new records are appended, and the auxiliary
 * sheets are regenerated. Rows the app cannot understand are left untouched.
 */
export async function writeWorkbookBytes(input: WorkbookWriteInput): Promise<Uint8Array> {
  const workbook = await loadWorkbook(input.originalBytes)
  const ws = workbook.getWorksheet(SHEETS.expenses)
  if (!ws) throw new WorkbookContractError('A folha "Despesas" não existe neste Excel.')
  const headerRow = input.parsed.headerRowIndex + 1
  COLUMNS.forEach((c, i) => {
    const column = ws.getColumn(i + 1)
    if (!column.width) column.width = c.width
  })

  const managed = input.parsed.rows.filter((r) => r.expense !== null)
  const managedIds = new Set(managed.map((r) => r.id))
  const toDelete: number[] = []
  for (const row of managed) {
    const rowNumber = row.rowIndex + 1
    const desired = input.next[row.id]
    if (!desired) {
      toDelete.push(rowNumber)
      continue
    }
    writeExpenseRow(ws, rowNumber, desired)
    styleExpenseRow(ws, rowNumber, false)
  }
  for (const rowNumber of toDelete.sort((a, b) => b - a)) {
    ws.spliceRows(rowNumber, 1)
  }

  const fresh = sortExpensesForSheet(Object.values(input.next).filter((e) => !managedIds.has(e.id)))
  let cursor = Math.max(headerRow + 1, ws.rowCount + 1)
  for (const expense of fresh) {
    writeExpenseRow(ws, cursor, expense)
    styleExpenseRow(ws, cursor, false)
    cursor += 1
  }
  if (toDelete.length > 0 || fresh.length > 0) {
    ws.autoFilter = autoFilterRange(headerRow, Math.max(headerRow, ws.rowCount))
  }

  const aux = ensureAuxSheets(
    (name) => workbook.getWorksheet(name),
    (name) => workbook.addWorksheet(name)
  )
  writeSummarySheet(aux.summary, Object.values(input.next), input.categories, input.nowIso)
  writeCategoriesSheet(aux.categories, input.categories)
  writeGuideSheet(aux.guide)

  stamp(workbook, input.nowIso)
  return toUint8Array(await workbook.xlsx.writeBuffer())
}

export interface ImportSheet {
  name: string
  grid: unknown[][]
}

/** All sheets of an arbitrary Excel file, as primitive grids (dates kept as Date). */
export async function readWorkbookSheets(bytes: Uint8Array): Promise<ImportSheet[]> {
  const workbook = await loadWorkbook(bytes)
  const sheets: ImportSheet[] = []
  workbook.eachSheet((ws) => {
    sheets.push({ name: ws.name, grid: gridFromWorksheet(ws) })
  })
  return sheets
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk))
  }
  return btoa(binary)
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64)
  const out = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) out[i] = binary.charCodeAt(i)
  return out
}
