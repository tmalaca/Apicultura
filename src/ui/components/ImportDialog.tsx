import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, FileSpreadsheet, Upload } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react'
import { readWorkbookSheets, type ImportSheet } from '../../adapters/xlsx/workbook'
import { foldLabel } from '../../core/categories'
import { formatShortDate } from '../../core/dates'
import {
  findHeaderRow,
  guessImportMapping,
  IMPORT_FIELDS,
  missingImportRequirements,
  parseImportGrid,
  type ImportKey,
  type ImportMapping
} from '../../core/importing'
import { newId } from '../../core/ids'
import { formatEUR } from '../../core/money'
import { SHEETS, cellText, columnLetter, isAppWorkbookHeader } from '../../core/workbook'
import { useAppStore } from '../../state/store'
import { readFileBytes } from '../lib/files'
import { Sheet } from './Sheet'

const CORE_FIELDS: ImportKey[] = ['date', 'category', 'description', 'total']
const EXTRA_FIELDS: ImportKey[] = ['quantity', 'unitPrice', 'unit', 'supplier', 'apiary', 'notes', 'id']

export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const categories = useAppStore((s) => s.settings.categories)
  const group = useAppStore((s) => s.settings.group)
  const importExpenses = useAppStore((s) => s.importExpenses)
  const pushToast = useAppStore((s) => s.pushToast)

  const [fileName, setFileName] = useState('')
  const [sheets, setSheets] = useState<ImportSheet[]>([])
  const [sheetIndex, setSheetIndex] = useState(0)
  const [headerInput, setHeaderInput] = useState('1')
  const [mapping, setMapping] = useState<ImportMapping>({})
  const [mode, setMode] = useState<'merge' | 'replace'>('merge')
  const [showExtra, setShowExtra] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [importing, setImporting] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)
  const fieldLabel = (key: ImportKey): string => (key === 'apiary' ? group.singular : IMPORT_FIELDS.find((f) => f.key === key)?.label ?? key)

  useEffect(() => {
    if (open) return
    setFileName('')
    setSheets([])
    setSheetIndex(0)
    setHeaderInput('1')
    setMapping({})
    setMode('merge')
    setShowExtra(false)
    setError(null)
    setLoading(false)
    setImporting(false)
  }, [open])

  function applySheet(list: ImportSheet[], index: number) {
    const sheet = list[index]
    const grid = sheet.grid
    let headerRow = grid.findIndex((row) => isAppWorkbookHeader(row))
    if (headerRow < 0) headerRow = findHeaderRow(grid)
    setSheetIndex(index)
    setHeaderInput(String(headerRow + 1))
    setMapping(guessImportMapping(grid[headerRow] ?? []))
    setShowExtra(false)
  }

  async function handleFile(file: File | undefined | null) {
    if (!file) return
    setError(null)
    setLoading(true)
    try {
      const bytes = await readFileBytes(file)
      const all = await readWorkbookSheets(bytes)
      const usable = all.filter((s) => s.grid.some((row) => row.some((cell) => cellText(cell) !== '')))
      if (usable.length === 0) throw new Error('Este ficheiro não tem dados em nenhuma folha.')
      setFileName(file.name)
      setSheets(usable)
      const preferred = usable.findIndex((s) => s.name === SHEETS.expenses)
      applySheet(usable, preferred >= 0 ? preferred : 0)
    } catch (err) {
      setSheets([])
      setFileName('')
      setError(err instanceof Error ? err.message : 'Não foi possível ler o ficheiro. Confirma que é um .xlsx.')
    } finally {
      setLoading(false)
    }
  }

  const grid = sheets[sheetIndex]?.grid ?? []
  const maxRow = Math.max(1, grid.length)
  const headerRowIndex = Math.max(0, Math.min(grid.length - 1, (Number.parseInt(headerInput, 10) || 1) - 1))
  const headerCells = grid[headerRowIndex] ?? []

  const missing = useMemo(() => missingImportRequirements(mapping, headerCells), [mapping, headerCells])
  const parsed = useMemo(() => {
    if (!sheets[sheetIndex]) return null
    return parseImportGrid(grid, headerRowIndex, mapping, { categories, newId, now: new Date().toISOString() })
  }, [sheets, sheetIndex, grid, headerRowIndex, mapping, categories])

  const validRows = parsed ? parsed.rows.filter((row) => row.expense !== null) : []
  const invalidRows = parsed ? parsed.rows.filter((row) => row.expense === null) : []
  const known = new Set(categories.map((c) => foldLabel(c.name)))
  const newCategories = parsed ? parsed.unknownCategories.filter((name) => !known.has(foldLabel(name))) : []

  function changeHeader(value: string) {
    setHeaderInput(value)
    const n = Number.parseInt(value, 10)
    if (Number.isFinite(n) && n >= 1 && n <= maxRow) {
      const row = grid[n - 1] ?? []
      setMapping(guessImportMapping(row))
    }
  }

  function changeMapping(key: ImportKey, value: string) {
    setMapping((current) => {
      const next = { ...current }
      if (value === '') delete next[key]
      else next[key] = Number(value)
      return next
    })
  }

  async function handleImport() {
    if (!parsed || importing) return
    const list = validRows.map((row) => row.expense).filter((e): e is NonNullable<typeof e> => e !== null)
    if (missing.length > 0 || list.length === 0) return
    setImporting(true)
    setError(null)
    try {
      const result = await importExpenses(list, mode)
      onClose()
      const total = result.added + result.updated
      const parts = [`${total} ${total === 1 ? 'despesa importada' : 'despesas importadas'}`]
      if (result.removed > 0) parts.push(`${result.removed} ${result.removed === 1 ? 'removida' : 'removidas'}`)
      pushToast({ tone: 'success', message: `${parts.join(' · ')}.` })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível importar o ficheiro.')
      setImporting(false)
    }
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragOver(false)
    void handleFile(event.dataTransfer.files?.[0])
  }

  return (
    <Sheet open={open} onClose={onClose} title="Importar Excel" wide testId="import-dialog">
      <div className="exp-form">
        <input
          ref={fileRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          style={{ display: 'none' }}
          onChange={(event) => {
            void handleFile(event.target.files?.[0])
            event.target.value = ''
          }}
          data-testid="import-file-input"
        />

        {sheets.length === 0 && (
          <div
            className="import-drop"
            role="button"
            tabIndex={0}
            onClick={() => fileRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') fileRef.current?.click()
            }}
            onDragOver={(event) => {
              event.preventDefault()
              setDragOver(true)
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={onDrop}
            style={dragOver ? { borderColor: 'var(--honey-strong)', background: 'var(--surface-3)' } : undefined}
            data-testid="import-drop"
          >
            <FileSpreadsheet size={30} aria-hidden="true" />
            <strong>{loading ? 'A ler o ficheiro…' : 'Escolhe um ficheiro Excel (.xlsx)'}</strong>
            <span>Podes arrastar o ficheiro para aqui. Aceita o modelo do Favo ou qualquer folha de despesas.</span>
          </div>
        )}

        {error && (
          <p className="form-error" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            {error}
          </p>
        )}

        {sheets.length > 0 && (
          <>
            <div className="import-row">
              <div className="field" style={{ flex: '1 1 200px' }}>
                <label className="field-label" htmlFor="import-sheet">
                  Folha
                </label>
                <select
                  id="import-sheet"
                  className="select input-sm"
                  value={sheetIndex}
                  onChange={(event) => applySheet(sheets, Number(event.target.value))}
                  data-testid="import-sheet"
                >
                  {sheets.map((sheet, i) => (
                    <option key={sheet.name} value={i}>
                      {sheet.name}
                    </option>
                  ))}
                </select>
              </div>
              <label className="field" style={{ flex: '0 1 130px' }}>
                <span className="field-label">Linha do cabeçalho</span>
                <input
                  className="input input-sm"
                  type="number"
                  min={1}
                  max={maxRow}
                  value={headerInput}
                  onChange={(event) => changeHeader(event.target.value)}
                  data-testid="import-header-row"
                />
              </label>
              <button type="button" className="btn btn-soft btn-sm" onClick={() => fileRef.current?.click()} style={{ alignSelf: 'flex-end' }}>
                Trocar ficheiro
              </button>
            </div>
            <p className="field-hint" style={{ marginTop: -4 }}>
              {fileName} · {headerCells.length} colunas · {grid.length} linhas
            </p>

            <div className="import-map-grid">
              {CORE_FIELDS.map((key) => {
                const field = IMPORT_FIELDS.find((f) => f.key === key)
                if (!field) return null
                const value = mapping[key]
                return (
                  <label className="field" key={key}>
                    <span className="field-label">
                      {fieldLabel(key)}
                      {field.required ? ' *' : ''}
                    </span>
                    <select
                      className="select input-sm"
                      value={value === undefined ? '' : String(value)}
                      onChange={(event) => changeMapping(key, event.target.value)}
                      data-testid={`import-map-${key}`}
                    >
                      <option value="">— Sem coluna —</option>
                      {headerCells.map((cell, i) => (
                        <option key={i} value={i}>
                          {cellText(cell) || `Coluna ${columnLetter(i)}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )
              })}
            </div>

            <button type="button" className="more-toggle" onClick={() => setShowExtra((v) => !v)} aria-expanded={showExtra}>
              {showExtra ? 'Menos colunas' : `Quantidade, preço unitário, fornecedor, ${group.singular.toLocaleLowerCase('pt-PT')}, notas`}
            </button>
            <AnimatePresence initial={false}>
              {showExtra && (
                <motion.div
                  className="more-fields"
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                >
                  <div className="import-map-grid">
                    {EXTRA_FIELDS.map((key) => {
                      const field = IMPORT_FIELDS.find((f) => f.key === key)
                      if (!field) return null
                      const value = mapping[key]
                      return (
                        <label className="field" key={key}>
                          <span className="field-label">{fieldLabel(key)}</span>
                          <select
                            className="select input-sm"
                            value={value === undefined ? '' : String(value)}
                            onChange={(event) => changeMapping(key, event.target.value)}
                            data-testid={`import-map-${key}`}
                          >
                            <option value="">— Sem coluna —</option>
                            {headerCells.map((cell, i) => (
                              <option key={i} value={i}>
                                {cellText(cell) || `Coluna ${columnLetter(i)}`}
                              </option>
                            ))}
                          </select>
                        </label>
                      )
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {missing.length > 0 && (
              <p className="form-error" role="alert">
                <CircleAlert size={16} aria-hidden="true" />
                {missing[0]}
              </p>
            )}

            {parsed && (
              <div className="import-summary" data-testid="import-summary">
                <span className="ok">
                  {validRows.length} {validRows.length === 1 ? 'despesa pronta' : 'despesas prontas'} a importar
                </span>
                {invalidRows.length > 0 && (
                  <span className="warn">
                    {invalidRows.length} {invalidRows.length === 1 ? 'linha ignorada' : 'linhas ignoradas'}
                  </span>
                )}
                {newCategories.length > 0 && <span>Categorias novas: {newCategories.join(', ')}</span>}
              </div>
            )}

            {invalidRows.length > 0 && (
              <p className="field-hint">
                {invalidRows
                  .slice(0, 3)
                  .map((row) => `Linha ${row.rowIndex + 1}: ${row.issues.join(', ')}`)
                  .join(' · ')}
                {invalidRows.length > 3 ? ' …' : ''}
              </p>
            )}

            {validRows.length > 0 && parsed && (
              <div className="preview-scroll">
                <table className="preview-table">
                  <thead>
                    <tr>
                      <th>Data</th>
                      <th>Categoria</th>
                      <th>Descrição</th>
                      <th>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {validRows.slice(0, 5).map((row) => {
                      const e = row.expense
                      if (!e) return null
                      return (
                        <tr key={row.rowIndex}>
                          <td>{formatShortDate(e.date, true)}</td>
                          <td>{e.category}</td>
                          <td>{e.description || '—'}</td>
                          <td className="tabular">{formatEUR(e.total)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {parsed && validRows.length === 0 && invalidRows.length === 0 && (
              <p className="field-hint">Não há linhas de dados abaixo do cabeçalho escolhido.</p>
            )}

            <div className="field">
              <span className="field-label">Como importar</span>
              <div className="segmented" role="group" aria-label="Modo de importação">
                {(
                  [
                    ['merge', 'Juntar aos existentes'],
                    ['replace', 'Substituir tudo']
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={mode === value ? 'is-active' : ''}
                    onClick={() => setMode(value)}
                    aria-pressed={mode === value}
                    data-testid={`import-mode-${value}`}
                  >
                    <span>{label}</span>
                  </button>
                ))}
              </div>
              <p className="field-hint">
                {mode === 'merge'
                  ? 'Acrescenta as linhas do ficheiro às despesas que já tens neste dispositivo.'
                  : 'Substitui as despesas deste dispositivo pelas do ficheiro. Se estiveres ligado ao Drive, as que saíram também saem do Excel na próxima sincronização.'}
              </p>
            </div>

            <div className="sheet-actions">
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={missing.length > 0 || validRows.length === 0 || importing}
                onClick={() => void handleImport()}
                data-testid="import-confirm"
              >
                <Upload size={17} aria-hidden="true" />
                {importing
                  ? 'A importar…'
                  : `Importar ${validRows.length} ${validRows.length === 1 ? 'despesa' : 'despesas'}`}
              </button>
            </div>
          </>
        )}
      </div>
    </Sheet>
  )
}
