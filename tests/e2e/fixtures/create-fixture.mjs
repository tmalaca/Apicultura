#!/usr/bin/env node
// Builds a realistic beekeeping expenses workbook (not in Favo's own format)
// used by the import + screenshot flows.
import ExcelJS from 'exceljs'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const out = resolve(root, 'verification/despesas-exemplo.xlsx')
await mkdir(dirname(out), { recursive: true })

/** Fixed sample of a beekeeper's year (dates in 2026). */
export const FIXTURE_ROWS = [
  ['2026-12-28', 'Açúcar', 'Saco de açúcar 25 kg', 25, 'kg', 24.9, 'AgroLoja', 'Serra', ''],
  ['2026-12-27', 'Medicamentos', 'Apivar (tiras)', 2, 'un', 18.5, 'Apícola do Vale', 'Serra', 'Tratamento varroa'],
  ['2026-12-21', 'Alimentação', 'Pasta de alimentação 5 kg', 5, 'kg', 14.2, 'AgroLoja', 'Serra', ''],
  ['2026-12-18', 'Cera', 'Lâminas de cera moldada', 2, 'kg', 27.0, 'CeraNat', 'Serra', ''],
  ['2026-12-14', 'Material', 'Caixa ninho nova', 1, 'un', 46.0, 'Apícola do Vale', 'Serra', ''],
  ['2026-12-09', 'Rainhas e enxames', 'Rainha fecundada', 1, 'un', 28.0, 'Rainhas do Monte', 'Serra', ''],
  ['2026-12-05', 'Combustível', 'Gasóleo', 18, 'L', 29.7, 'Repsol', '', ''],
  ['2026-12-02', 'Colheita e embalagens', 'Potes de mel 500 g (50 un)', 50, 'un', 32.0, 'Embalagens Centro', 'Serra', ''],
  ['2026-11-24', 'Açúcar', 'Saco de açúcar 25 kg', 25, 'kg', 23.8, 'AgroLoja', 'Serra', ''],
  ['2026-11-19', 'Serviços e quotas', 'Quota anual da associação', 1, 'un', 35.0, 'APICAVE', '', ''],
  ['2026-11-11', 'Pólen', 'Armadilha de pólen', 1, 'un', 21.5, 'Apícola do Vale', 'Serra', ''],
  ['2026-11-03', 'Apiário e transporte', 'Transporte ao apiário', 1, 'un', 15.0, '', 'Serra', ''],
  ['2026-10-28', 'Medicamentos', 'Ácido oxálico', 1, 'kg', 12.0, 'Apícola do Vale', 'Serra', ''],
  ['2026-10-15', 'Cera', 'Cera em bruto', 5, 'kg', 45.0, 'CeraNat', 'Serra', ''],
  ['2026-10-04', 'Açúcar', 'Açúcar branco 25 kg', 50, 'kg', 46.5, 'AgroLoja', 'Serra', ''],
  ['2026-09-22', 'Material', 'Fato de apicultor', 1, 'un', 68.0, 'Apícola do Vale', 'Serra', '']
]

const workbook = new ExcelJS.Workbook()
workbook.creator = 'Folha de campo'
const sheet = workbook.addWorksheet('Gastos 2026')
sheet.getCell('A1').value = 'Despesas do apiário — 2026'
sheet.getCell('A1').font = { bold: true, size: 14 }
const headers = ['Data', 'Categoria', 'Descrição', 'Quantidade', 'Unidade', 'Valor (€)', 'Fornecedor', 'Apiário', 'Notas']
headers.forEach((header, i) => {
  const cell = sheet.getCell(2, i + 1)
  cell.value = header
  cell.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF6B4F1D' } }
})
FIXTURE_ROWS.forEach((row, index) => {
  const r = index + 3
  const [date, category, description, quantity, unit, total, supplier, apiary, notes] = row
  const [y, m, d] = date.split('-').map(Number)
  sheet.getCell(r, 1).value = index % 3 === 0 ? `${d}/${m}/${y}` : new Date(Date.UTC(y, m - 1, d))
  if (index % 3 !== 0) sheet.getCell(r, 1).numFmt = 'dd/mm/yyyy'
  sheet.getCell(r, 2).value = category
  sheet.getCell(r, 3).value = description
  sheet.getCell(r, 4).value = quantity
  sheet.getCell(r, 5).value = unit
  sheet.getCell(r, 6).value = total
  sheet.getCell(r, 7).value = supplier
  sheet.getCell(r, 8).value = apiary
  sheet.getCell(r, 9).value = notes
})
sheet.columns.forEach((column, i) => {
  column.width = [12, 24, 30, 11, 9, 12, 22, 12, 24][i]
})
const extra = workbook.addWorksheet('Notas')
extra.getCell('A1').value = 'Folha auxiliar — não importar'

const buffer = await workbook.xlsx.writeBuffer()
await writeFile(out, Buffer.from(buffer))
console.log(`Fixture written to ${out}`)
