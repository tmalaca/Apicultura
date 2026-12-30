import {
  cellText,
  isBlankRow,
  matchColumns,
  normalizeHeader,
  parseGridRows,
  type ColumnKey,
  type ParseContext,
  type ParsedExpenses
} from './workbook'

export type ImportKey =
  | 'date'
  | 'category'
  | 'description'
  | 'total'
  | 'quantity'
  | 'unit'
  | 'unitPrice'
  | 'supplier'
  | 'apiary'
  | 'notes'
  | 'id'

export interface ImportFieldDef {
  key: ImportKey
  label: string
  required: boolean
  synonyms: string[]
}

export const IMPORT_FIELDS: ImportFieldDef[] = [
  { key: 'date', label: 'Data', required: true, synonyms: ['data', 'dia', 'date', 'data despesa'] },
  { key: 'category', label: 'Categoria', required: true, synonyms: ['categoria', 'tipo', 'category', 'tipo de despesa'] },
  { key: 'description', label: 'Descrição', required: false, synonyms: ['descricao', 'description', 'item', 'descricao do gasto'] },
  { key: 'total', label: 'Valor total', required: true, synonyms: ['total', 'valor', 'valor total', 'montante', 'preco', 'custo'] },
  { key: 'quantity', label: 'Quantidade', required: false, synonyms: ['quantidade', 'qtd', 'quant', 'quantity'] },
  { key: 'unit', label: 'Unidade', required: false, synonyms: ['unidade', 'unit', 'un'] },
  {
    key: 'unitPrice',
    label: 'Preço unitário',
    required: false,
    synonyms: ['preco unitario', 'preco unit', 'valor unitario', 'valor unit', 'preco por unidade']
  },
  { key: 'supplier', label: 'Fornecedor', required: false, synonyms: ['fornecedor', 'supplier', 'loja', 'vendedor'] },
  {
    key: 'apiary',
    label: 'Projeto / grupo',
    required: false,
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
    ]
  },
  { key: 'notes', label: 'Notas', required: false, synonyms: ['notas', 'notes', 'observacoes', 'observacao', 'obs'] },
  { key: 'id', label: 'ID (opcional)', required: false, synonyms: ['id', 'identificador', 'uuid', 'codigo'] }
]

export type ImportMapping = Partial<Record<ImportKey, number>>

/** The first row in the top of the sheet that looks like a header (two or more non-empty cells). */
export function findHeaderRow(grid: unknown[][]): number {
  for (let r = 0; r < Math.min(grid.length, 15); r += 1) {
    const row = grid[r] ?? []
    const filled = row.filter((c) => cellText(c) !== '').length
    if (filled >= 2) return r
  }
  return 0
}

export function guessImportMapping(headerCells: unknown[]): ImportMapping {
  const headers = headerCells.map(normalizeHeader)
  const mapping: ImportMapping = {}
  const used = new Set<number>()

  const appColumns = matchColumns(headerCells) as Partial<Record<string, number>>
  for (const field of IMPORT_FIELDS) {
    const idx = appColumns[field.key as ColumnKey]
    if (idx !== undefined && !used.has(idx)) {
      mapping[field.key] = idx
      used.add(idx)
    }
  }

  for (const field of IMPORT_FIELDS) {
    if (mapping[field.key] !== undefined) continue
    let found = -1
    for (let i = 0; i < headers.length; i += 1) {
      if (used.has(i) || headers[i] === '') continue
      if (field.synonyms.includes(headers[i])) {
        found = i
        break
      }
    }
    if (found >= 0) {
      mapping[field.key] = found
      used.add(found)
    }
  }

  const fuzzy: Array<[ImportKey, (h: string) => boolean]> = [
    ['unitPrice', (h) => h.includes('preco unit') || h.includes('valor unit') || (h.includes('preco') && h.includes('kg'))],
    ['date', (h) => h === 'data' || h.startsWith('data ') || h === 'dia'],
    ['category', (h) => h.includes('categoria') || h === 'tipo'],
    ['description', (h) => h.includes('descri') || h === 'item'],
    ['quantity', (h) => h.includes('quant') || h === 'qtd'],
    ['unit', (h) => h === 'unidade' || h === 'unit'],
    ['total', (h) => h.includes('total') || h.startsWith('valor') || h.includes('montante') || h.includes('custo')],
    ['supplier', (h) => h.includes('fornecedor') || h.includes('loja') || h.includes('vendedor')],
    [
      'apiary',
      (h) =>
        h.includes('apiario') ||
        h.startsWith('local') ||
        h.includes('projeto') ||
        h.includes('grupo') ||
        h.includes('divisao') ||
        h.includes('fase') ||
        h.includes('etiqueta') ||
        h.includes('zona') ||
        h.includes('centro de custo')
    ],
    ['notes', (h) => h.includes('nota') || h.includes('observ')],
    ['id', (h) => h === 'id' || h === 'identificador' || h === 'uuid']
  ]
  for (const [key, test] of fuzzy) {
    if (mapping[key] !== undefined) continue
    for (let i = 0; i < headers.length; i += 1) {
      if (used.has(i) || headers[i] === '') continue
      if (test(headers[i])) {
        mapping[key] = i
        used.add(i)
        break
      }
    }
  }
  return mapping
}

/** Returns human messages for what is still missing; empty means the mapping can be imported. */
export function missingImportRequirements(mapping: ImportMapping, headerCells: unknown[]): string[] {
  const missing: string[] = []
  const header = (idx: number | undefined): string => (idx === undefined ? '—' : cellText(headerCells[idx]) || `coluna ${idx + 1}`)
  if (mapping.date === undefined) missing.push('Falta escolher a coluna da Data.')
  if (mapping.category === undefined) missing.push('Falta escolher a coluna da Categoria.')
  const hasTotal = mapping.total !== undefined
  const canDeriveTotal = mapping.quantity !== undefined && mapping.unitPrice !== undefined
  if (!hasTotal && !canDeriveTotal) {
    missing.push('Falta escolher o Valor total (ou então Quantidade e Preço unitário).')
  }
  const seen = new Map<number, ImportKey>()
  for (const field of IMPORT_FIELDS) {
    const idx = mapping[field.key]
    if (idx === undefined) continue
    if (idx < 0 || idx >= headerCells.length) {
      missing.push(`A coluna escolhida para ${field.label} não existe na folha.`)
      continue
    }
    const previous = seen.get(idx)
    if (previous) missing.push(`A coluna "${header(idx)}" está escolhida para dois campos (${previous} e ${field.key}).`)
    seen.set(idx, field.key)
  }
  return missing
}

const LABEL_TO_KEY: Record<ImportKey, ColumnKey> = {
  date: 'date',
  category: 'category',
  description: 'description',
  total: 'total',
  quantity: 'quantity',
  unit: 'unit',
  unitPrice: 'unitPrice',
  supplier: 'supplier',
  apiary: 'apiary',
  notes: 'notes',
  id: 'id'
}

/** Maps an arbitrary sheet to expenses using the chosen column mapping. */
export function parseImportGrid(
  grid: unknown[][],
  headerRowIndex: number,
  mapping: ImportMapping,
  ctx: ParseContext
): ParsedExpenses {
  const columns: Partial<Record<ColumnKey, number>> = {}
  for (const field of IMPORT_FIELDS) {
    const idx = mapping[field.key]
    if (idx !== undefined) columns[LABEL_TO_KEY[field.key]] = idx
  }
  // Skip decoration/blank rows above the header: start reading at the header row itself
  // so the preview grid index matches the sheet the person sees.
  const start = headerRowIndex + 1
  const parsed = parseGridRows(grid, start, columns, ctx)
  parsed.headerRowIndex = headerRowIndex
  return parsed
}

export function previewRows(grid: unknown[][], headerRowIndex: number, limit = 5): Array<{ rowIndex: number; cells: string[] }> {
  const out: Array<{ rowIndex: number; cells: string[] }> = []
  for (let r = headerRowIndex + 1; r < grid.length && out.length < limit; r += 1) {
    if (isBlankRow(grid[r])) continue
    out.push({ rowIndex: r, cells: (grid[r] ?? []).map((c) => cellText(c)) })
  }
  return out
}
