import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import {
  createWorkbookBytes,
  loadWorkbook,
  parseWorkbook,
  readWorkbookSheets,
  writeWorkbookBytes
} from '../../src/adapters/xlsx/workbook'
import { DEFAULT_CATEGORIES, ensureCategories } from '../../src/core/categories'
import { guessImportMapping, findHeaderRow, missingImportRequirements, parseImportGrid, previewRows } from '../../src/core/importing'
import { COLUMNS, SHEETS, WorkbookContractError, type ParseContext } from '../../src/core/workbook'
import type { Expense } from '../../src/core/types'
import { byId, makeExpense, nextId, resetIds } from './helpers'

const NOW = '2026-12-29T12:00:00.000Z'

function ctx(): ParseContext {
  return { categories: DEFAULT_CATEGORIES, newId: nextId, now: NOW }
}

function byKey(list: Expense[]): Record<string, Expense> {
  return byId(...list)
}

describe('workbook contract', () => {
  it('uses a neutral Projeto header and still reads old and alternative group names', async () => {
    expect(COLUMNS.find((c) => c.key === 'apiary')?.header).toBe('Projeto')
    for (const header of ['Apiário', 'Projeto', 'Grupo', 'Divisão', 'Fase', 'Etiqueta', 'Zona', 'Centro de custo']) {
      const workbook = new ExcelJS.Workbook()
      const sheet = workbook.addWorksheet('Despesas')
      sheet.addRow(['Data', 'Categoria', 'Total (€)', header])
      sheet.addRow(['2026-12-01', 'Casa', 12.5, 'Cozinha'])
      const bytes = new Uint8Array((await workbook.xlsx.writeBuffer()) as ArrayBuffer)
      const parsed = await parseWorkbook(bytes, ctx())
      expect(parsed.rows[0].expense?.apiary, header).toBe('Cozinha')
    }
  })

  it('guesses generic group columns when importing arbitrary sheets', () => {
    for (const header of ['Apiário', 'Projeto', 'Grupo', 'Divisão', 'Fase', 'Etiqueta', 'Zona', 'Centro de custo']) {
      const mapping = guessImportMapping(['Data', 'Categoria', 'Valor', header])
      expect(mapping.date, header).toBe(0)
      expect(mapping.category, header).toBe(1)
      expect(mapping.total, header).toBe(2)
      expect(mapping.apiary, header).toBe(3)
    }
  })

  it('creates a template and reads it back with the same records', async () => {
    const expenses = [
      makeExpense({ id: 'a', date: '2026-12-29', category: 'Açúcar', total: 25, quantity: 25, unitPrice: 1 }),
      makeExpense({ id: 'b', date: '2026-11-03', category: 'Medicamentos', description: 'Apivar', total: 18.5, quantity: 2, unitPrice: 9.25, supplier: 'Apícola', apiary: 'Serra', notes: 'Varroa' })
    ]
    const bytes = await createWorkbookBytes({ expenses, categories: DEFAULT_CATEGORIES, nowIso: NOW })
    const workbook = await loadWorkbook(bytes)
    expect(workbook.worksheets.map((w) => w.name)).toEqual([SHEETS.expenses, SHEETS.summary, SHEETS.categories, SHEETS.guide])

    const sheet = workbook.getWorksheet(SHEETS.expenses)!
    expect(COLUMNS.map((c) => sheet.getCell(1, COLUMNS.indexOf(c) + 1).value)).toEqual(COLUMNS.map((c) => c.header))
    expect(sheet.autoFilter).toBeTruthy()
    expect(sheet.views[0]).toMatchObject({ state: 'frozen', ySplit: 1 })
    const summary = workbook.getWorksheet(SHEETS.summary)!
    expect(String(summary.getCell('B5').value && JSON.stringify(summary.getCell('B5').value))).toContain('SUMIFS')

    const parsed = await parseWorkbook(bytes, ctx())
    expect(parsed.unknownCategories).toEqual([])
    expect(parsed.rows).toHaveLength(2)
    expect(parsed.expenses).toEqual(byKey(expenses))
  })

  it('rejects a sheet without the minimum columns', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Despesas')
    sheet.addRow(['Nome', 'Idade'])
    sheet.addRow(['Ana', 30])
    const bytes = new Uint8Array((await workbook.xlsx.writeBuffer()) as ArrayBuffer)
    await expect(parseWorkbook(bytes, ctx())).rejects.toBeInstanceOf(WorkbookContractError)
  })

  it('updates, deletes and appends rows in place, preserving unknown rows', async () => {
    const a = makeExpense({ id: 'a', total: 25, description: 'Açúcar 25 kg' })
    const b = makeExpense({ id: 'b', category: 'Cera', total: 12 })
    const c = makeExpense({ id: 'c', category: 'Material', total: 40 })
    const original = await createWorkbookBytes({ expenses: [a, b, c], categories: DEFAULT_CATEGORIES, nowIso: NOW })

    // Simulate edits made by hand in Excel: an incomplete draft row and a complete row without ID.
    const wb = await loadWorkbook(original)
    const ws = wb.getWorksheet(SHEETS.expenses)!
    let r = ws.rowCount + 1
    ws.getCell(`B${r}`).value = '2026-12-05'
    ws.getCell(`C${r}`).value = 'Açúcar'
    ws.getCell(`D${r}`).value = 'Rascunho sem valor'
    r += 1
    ws.getCell(`B${r}`).value = new Date(Date.UTC(2026, 11, 15))
    ws.getCell(`C${r}`).value = 'Pólen'
    ws.getCell(`D${r}`).value = 'Novo no Excel'
    ws.getCell(`E${r}`).value = 2
    ws.getCell(`F${r}`).value = 'kg'
    ws.getCell(`G${r}`).value = 6
    ws.getCell(`H${r}`).value = 12
    const editedBytes = new Uint8Array((await wb.xlsx.writeBuffer()) as ArrayBuffer)

    const parsed = await parseWorkbook(editedBytes, ctx())
    expect(parsed.unknownCategories).toEqual(['Pólen'])
    const invalid = parsed.rows.find((row) => row.expense === null)!
    expect(invalid.issues).toContain('Valor inválido')
    expect(invalid.idWasGenerated).toBe(true)
    const manual = parsed.rows.find((row) => row.expense?.description === 'Novo no Excel')!
    expect(manual.idWasGenerated).toBe(true)
    expect(manual.expense).toMatchObject({ date: '2026-12-15', category: 'Pólen', total: 12, quantity: 2, unitPrice: 6 })

    const next = { ...parsed.expenses }
    delete next.b
    next.a = { ...next.a, total: 27, updatedAt: NOW }
    const d = makeExpense({ id: 'd', date: '2026-12-20', category: 'Combustível', total: 55 })
    next.d = d

    const withPollen = { ...ctx(), categories: ensureCategories(DEFAULT_CATEGORIES, parsed.unknownCategories, nextId) }
    const written = await writeWorkbookBytes({
      originalBytes: editedBytes,
      parsed,
      next,
      categories: withPollen.categories,
      nowIso: NOW
    })
    const reparsed = await parseWorkbook(written, withPollen)
    expect(reparsed.expenses).toEqual(next)
    expect(reparsed.unknownCategories).toEqual([])
    // The complete manual row kept its generated id and is not duplicated.
    expect(reparsed.rows.find((row) => row.expense?.description === 'Novo no Excel')?.id).toBe(manual.id)
    expect(reparsed.rows.find((row) => row.expense?.description === 'Novo no Excel')?.idWasGenerated).toBe(false)
    // The incomplete draft row is still there, untouched.
    expect(reparsed.rows.find((row) => row.expense === null)).toBeTruthy()

    // Auxiliary sheets were rebuilt with the new numbers still driven by formulas.
    const out = await loadWorkbook(written)
    const summary = out.getWorksheet(SHEETS.summary)!
    expect(summary.getCell('A5').value).toBe('Açúcar')
    expect(JSON.stringify(summary.getCell('B5').value)).toContain('SUMIFS')
    const categories = out.getWorksheet(SHEETS.categories)!
    expect(categories.getCell('A2').value).toBe(DEFAULT_CATEGORIES[0].name)
  })

  it('reads arbitrary sheets for import and maps columns by header', async () => {
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Gastos 2026')
    sheet.addRow([])
    sheet.addRow(['Data', 'Tipo', 'Descrição', 'Valor (€)', 'Fornecedor'])
    sheet.addRow(['29/12/2026', 'açúcar', 'Saco 25 kg', '25,00 €', 'AgroLoja'])
    sheet.addRow([new Date(Date.UTC(2026, 11, 3)), 'Medicamento', 'Apivar', 18.5, ''])
    sheet.addRow(['31/02/2026', 'Cera', 'Data impossível', 10, ''])
    sheet.addRow(['2026-12-04', 'Cera', 'Lâmina', null, ''])
    sheet.getCell('D6').value = { formula: '12+3', result: 15 }
    const bytes = new Uint8Array((await workbook.xlsx.writeBuffer()) as ArrayBuffer)
    const sheets = await readWorkbookSheets(bytes)
    expect(sheets.map((s) => s.name)).toEqual(['Gastos 2026'])

    const grid = sheets[0].grid
    const headerRow = findHeaderRow(grid)
    expect(headerRow).toBe(1)
    const headerCells = grid[headerRow]
    const mapping = guessImportMapping(headerCells)
    expect(mapping).toMatchObject({ date: 0, category: 1, description: 2, total: 3, supplier: 4 })
    expect(missingImportRequirements(mapping, headerCells)).toEqual([])
    expect(previewRows(grid, headerRow, 2)).toHaveLength(2)

    const parsed = parseImportGrid(grid, headerRow, mapping, ctx())
    const valid = parsed.rows.filter((row) => row.expense)
    expect(valid).toHaveLength(3)
    expect(valid[0].expense).toMatchObject({ date: '2026-12-29', category: 'Açúcar', total: 25, supplier: 'AgroLoja' })
    expect(valid[1].expense).toMatchObject({ date: '2026-12-03', category: 'Medicamentos', total: 18.5 })
    expect(valid[2].expense).toMatchObject({ date: '2026-12-04', category: 'Cera', total: 15 })
    expect(parsed.rows.find((row) => row.issues.length > 0)?.issues).toContain('Data inválida')
    expect(parsed.unknownCategories).toEqual([])
  })

  it('reports missing requirements for a bad mapping', () => {
    const headers = ['Data', 'Descrição']
    const mapping = guessImportMapping(headers)
    const missing = missingImportRequirements(mapping, headers)
    expect(missing.join(' ')).toContain('Categoria')
    expect(missing.join(' ')).toContain('Valor total')
  })
})

// Keeps the id counter deterministic across tests that call nextId directly.
resetIds()
