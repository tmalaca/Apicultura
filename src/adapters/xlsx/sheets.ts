import type ExcelJS from 'exceljs'
import { addMonths, monthKeyOf } from '../../core/dates'
import { SHEETS } from '../../core/workbook'
import type { Category, Expense } from '../../core/types'

export const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

const PINE = 'FF17402F'
const PAPER = 'FFFFF8E9'
const INK = 'FF201A12'
const MUTED = 'FF6B6151'
const LINE = 'FFE6DCC8'
const EUR_FMT = '#,##0.00 "€"'
const FONT = 'Calibri'

export function styleTitle(cell: ExcelJS.Cell, text: string): void {
  cell.value = text
  cell.font = { name: FONT, size: 16, bold: true, color: { argb: PINE } }
}

export function styleTableHeader(cell: ExcelJS.Cell, text: string, align: 'left' | 'right' = 'left'): void {
  cell.value = text
  cell.font = { name: FONT, size: 11, bold: true, color: { argb: 'FFFFFFFF' } }
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PINE } }
  cell.alignment = { horizontal: align, vertical: 'middle' }
  cell.border = { bottom: { style: 'thin', color: { argb: PINE } } }
}

export function resetSheet(ws: ExcelJS.Worksheet): void {
  const rows: ExcelJS.Row[] = []
  ws.eachRow({ includeEmpty: false }, (row) => rows.push(row))
  for (const row of rows) {
    row.eachCell({ includeEmpty: false }, (cell) => {
      cell.value = null
      cell.font = {}
      cell.fill = { type: 'pattern', pattern: 'none' }
      cell.border = {}
      cell.alignment = {}
      cell.numFmt = 'General'
    })
  }
}

function summaryMonths(expenses: Expense[], currentMonth: string): string[] {
  const keys = expenses.map((e) => monthKeyOf(e.date)).sort()
  const earliest = keys[0] ?? currentMonth
  const latest = keys[keys.length - 1] ?? currentMonth
  const minimumStart = addMonths(currentMonth, -11)
  const start = earliest < minimumStart ? earliest : minimumStart
  const end = latest > currentMonth ? latest : currentMonth
  const out: string[] = []
  let cursor = start
  while (cursor <= end && out.length < 60) {
    out.push(cursor)
    cursor = addMonths(cursor, 1)
  }
  return out
}

function categoryRows(categories: Category[], expenses: Expense[]): string[] {
  const names = categories.map((c) => c.name)
  const seen = new Set(names.map((n) => n.toLocaleLowerCase('pt-PT')))
  for (const e of [...expenses].sort((a, b) => a.date.localeCompare(b.date))) {
    const key = e.category.toLocaleLowerCase('pt-PT')
    if (!seen.has(key)) {
      names.push(e.category)
      seen.add(key)
    }
  }
  return names
}

/**
 * Rewrites "Resumo" in place with live SUMIFS formulas, so the totals follow any edit
 * made by hand in "Despesas".
 */
export function writeSummarySheet(ws: ExcelJS.Worksheet, expenses: Expense[], categories: Category[], nowIso: string): void {
  resetSheet(ws)
  ws.columns = [{ width: 30 }, { width: 16 }, { width: 18 }, { width: 16 }]

  styleTitle(ws.getCell('A1'), 'Resumo das despesas')
  ws.getCell('A2').value = `Atualizado pelo Favo em ${nowIso.slice(0, 10)}. As fórmulas recalculam sozinhas quando editas a folha Despesas.`
  ws.getCell('A2').font = { name: FONT, size: 10, color: { argb: MUTED } }

  // Por categoria
  styleTableHeader(ws.getCell('A4'), 'Categoria')
  styleTableHeader(ws.getCell('B4'), 'Total (€)', 'right')
  styleTableHeader(ws.getCell('C4'), '% do total', 'right')
  const cats = categoryRows(categories, expenses)
  const firstCatRow = 5
  const lastCatRow = firstCatRow + cats.length - 1
  const totalRow = lastCatRow + 1
  cats.forEach((name, i) => {
    const r = firstCatRow + i
    ws.getCell(`A${r}`).value = name
    ws.getCell(`B${r}`).value = { formula: `SUMIFS(Despesas!$H:$H,Despesas!$C:$C,$A${r})` }
    ws.getCell(`B${r}`).numFmt = EUR_FMT
    ws.getCell(`C${r}`).value = { formula: `IFERROR(B${r}/$B$${totalRow},0)` }
    ws.getCell(`C${r}`).numFmt = '0.0%'
    if (i % 2 === 1) {
      for (const col of ['A', 'B', 'C']) ws.getCell(`${col}${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PAPER } }
    }
  })
  ws.getCell(`A${totalRow}`).value = 'Total'
  ws.getCell(`A${totalRow}`).font = { name: FONT, bold: true, color: { argb: INK } }
  ws.getCell(`B${totalRow}`).value = { formula: cats.length > 0 ? `SUM(B${firstCatRow}:B${lastCatRow})` : '0' }
  ws.getCell(`B${totalRow}`).font = { name: FONT, bold: true, color: { argb: INK } }
  ws.getCell(`B${totalRow}`).numFmt = EUR_FMT
  ws.getCell(`C${totalRow}`).value = 1
  ws.getCell(`C${totalRow}`).numFmt = '0.0%'
  for (const col of ['A', 'B', 'C']) {
    ws.getCell(`${col}${totalRow}`).border = { top: { style: 'thin', color: { argb: LINE } } }
  }

  // Por mês
  const monthTitleRow = totalRow + 2
  ws.getCell(`A${monthTitleRow}`).value = 'Por mês'
  ws.getCell(`A${monthTitleRow}`).font = { name: FONT, size: 12, bold: true, color: { argb: PINE } }
  const headerRow = monthTitleRow + 1
  styleTableHeader(ws.getCell(`A${headerRow}`), 'Mês')
  styleTableHeader(ws.getCell(`B${headerRow}`), 'Total (€)', 'right')
  styleTableHeader(ws.getCell(`C${headerRow}`), 'Nº de despesas', 'right')
  const months = summaryMonths(expenses, nowIso.slice(0, 7))
  const firstMonthRow = headerRow + 1
  const lastMonthRow = firstMonthRow + months.length - 1
  months.forEach((month, i) => {
    const r = firstMonthRow + i
    const [y, m] = month.split('-').map(Number)
    ws.getCell(`A${r}`).value = new Date(Date.UTC(y, m - 1, 1))
    ws.getCell(`A${r}`).numFmt = 'mmm yyyy'
    ws.getCell(`B${r}`).value = {
      formula: `SUMIFS(Despesas!$H:$H,Despesas!$B:$B,">="&$A${r},Despesas!$B:$B,"<"&DATE(YEAR($A${r}),MONTH($A${r})+1,1))`
    }
    ws.getCell(`B${r}`).numFmt = EUR_FMT
    ws.getCell(`C${r}`).value = {
      formula: `COUNTIFS(Despesas!$B:$B,">="&$A${r},Despesas!$B:$B,"<"&DATE(YEAR($A${r}),MONTH($A${r})+1,1))`
    }
    if (i % 2 === 1) {
      for (const col of ['A', 'B', 'C']) ws.getCell(`${col}${r}`).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PAPER } }
    }
  })
  const monthTotalRow = lastMonthRow + 1
  ws.getCell(`A${monthTotalRow}`).value = 'Total'
  ws.getCell(`A${monthTotalRow}`).font = { name: FONT, bold: true, color: { argb: INK } }
  ws.getCell(`B${monthTotalRow}`).value = { formula: months.length > 0 ? `SUM(B${firstMonthRow}:B${lastMonthRow})` : '0' }
  ws.getCell(`B${monthTotalRow}`).font = { name: FONT, bold: true, color: { argb: INK } }
  ws.getCell(`B${monthTotalRow}`).numFmt = EUR_FMT
  ws.getCell(`C${monthTotalRow}`).value = { formula: months.length > 0 ? `SUM(C${firstMonthRow}:C${lastMonthRow})` : '0' }
  ws.getCell(`C${monthTotalRow}`).font = { name: FONT, bold: true, color: { argb: INK } }
  for (const col of ['A', 'B', 'C']) {
    ws.getCell(`${col}${monthTotalRow}`).border = { top: { style: 'thin', color: { argb: LINE } } }
  }
}

export function writeCategoriesSheet(ws: ExcelJS.Worksheet, categories: Category[]): void {
  resetSheet(ws)
  ws.columns = [{ width: 28 }, { width: 16 }, { width: 16 }, { width: 24 }]
  const headers = ['Categoria', 'Unidade padrão', 'Atalho rápido', 'Quantidades rápidas']
  headers.forEach((h, i) => styleTableHeader(ws.getCell(1, i + 1), h))
  categories.forEach((c, i) => {
    const r = i + 2
    ws.getCell(r, 1).value = c.name
    ws.getCell(r, 2).value = c.unit || '—'
    ws.getCell(r, 3).value = c.quick ? 'Sim' : 'Não'
    ws.getCell(r, 4).value = c.quickQuantities.length > 0 ? c.quickQuantities.map((q) => `${q} ${c.unit}`.trim()).join(' · ') : '—'
    if (i % 2 === 1) {
      for (let col = 1; col <= 4; col += 1) {
        ws.getCell(r, col).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: PAPER } }
      }
    }
  })
}

const GUIDE_LINES: Array<[string, boolean]> = [
  ['Favo — como usar este Excel', true],
  ['1. Podes acrescentar, corrigir ou apagar despesas diretamente na folha «Despesas». O Favo lê essas alterações na sincronização seguinte.', false],
  ['2. Não apagues as colunas ID, Criado em e Atualizado em: o ID liga cada linha ao registo no telemóvel.', false],
  ['3. Se escreveres uma categoria nova na folha «Despesas», o Favo cria-a automaticamente com um ícone e uma cor.', false],
  ['4. O que registas no telemóvel aparece aqui na sincronização seguinte; o que apagas no telemóvel sai daqui.', false],
  ['5. Se o mesmo campo for alterado nos dois sítios, ganha o valor deste Excel.', false],
  ['6. As folhas «Resumo» e «Categorias» são reescritas pelo Favo. Não precisas de as editar.', false],
  ['7. Datas no formato DD/MM/AAAA ou AAAA-MM-DD. Valores em euros, por exemplo 12,50.', false],
  ['8. A coluna «Projeto» pode chamar-se «Apiário», «Divisão», «Fase», «Grupo», «Etiqueta» ou «Zona»: o Favo reconhece-a na mesma.', false]
]

export function writeGuideSheet(ws: ExcelJS.Worksheet): void {
  resetSheet(ws)
  ws.columns = [{ width: 120 }]
  GUIDE_LINES.forEach(([text, title], i) => {
    const cell = ws.getCell(i + 1, 1)
    cell.value = text
    cell.font = title
      ? { name: FONT, size: 16, bold: true, color: { argb: PINE } }
      : { name: FONT, size: 11, color: { argb: INK } }
    cell.alignment = { wrapText: true, vertical: 'top' }
  })
}

export function ensureAuxSheets(
  getSheet: (name: string) => ExcelJS.Worksheet | undefined,
  addSheet: (name: string) => ExcelJS.Worksheet
): Record<'summary' | 'categories' | 'guide', ExcelJS.Worksheet> {
  return {
    summary: getSheet(SHEETS.summary) ?? addSheet(SHEETS.summary),
    categories: getSheet(SHEETS.categories) ?? addSheet(SHEETS.categories),
    guide: getSheet(SHEETS.guide) ?? addSheet(SHEETS.guide)
  }
}

export function sortExpensesForSheet(expenses: Expense[]): Expense[] {
  return [...expenses].sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1
    if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? -1 : 1
    return a.id < b.id ? -1 : 1
  })
}

