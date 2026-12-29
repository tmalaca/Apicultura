import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, ChevronDown, CircleAlert, Ellipsis, RefreshCw, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { findCategory, sortedCategories } from '../../core/categories'
import { addDays, parseNumberValue, todayKey } from '../../core/dates'
import { ExpenseValidationError, suggestTotal, type ExpenseInput } from '../../core/expenses'
import { formatAmountInput, formatEUR, formatNumber, parseMoney } from '../../core/money'
import { frequentValues, recentTotals } from '../../core/suggestions'
import { useAppStore } from '../../state/store'
import { CategoryHex, toneStyle } from './CategoryIcon'
import { ExpenseMoreFields } from './ExpenseMoreFields'
import { AmountPresets, FieldSuggestions } from './QuickFill'
import { Sheet } from './Sheet'

function placeholderFor(category: string): string {
  switch (category) {
    case 'Açúcar':
      return 'Saco de açúcar 25 kg'
    case 'Alimentação':
      return 'Xarope ou pasta de alimentação'
    case 'Medicamentos':
      return 'Apivar ou ácido oxálico'
    case 'Cera':
      return 'Lâminas de cera'
    case 'Material':
      return 'Caixa nova ou fato de apicultor'
    case 'Rainhas e enxames':
      return 'Rainha fecundada'
    case 'Colheita e embalagens':
      return 'Potes de 500 g'
    case 'Apiário e transporte':
      return 'Transporte ao apiário'
    case 'Combustível':
      return 'Gasóleo'
    case 'Serviços e quotas':
      return 'Quota da associação'
    default:
      return 'Descrição da despesa'
  }
}

export function ExpenseSheet() {
  const sheet = useAppStore((s) => s.sheet)
  const closeSheet = useAppStore((s) => s.closeSheet)
  const categories = useAppStore((s) => s.settings.categories)
  const expenses = useAppStore((s) => s.expenses)
  const addExpense = useAppStore((s) => s.addExpense)
  const updateExpense = useAppStore((s) => s.updateExpense)
  const deleteExpense = useAppStore((s) => s.deleteExpense)
  const pushToast = useAppStore((s) => s.pushToast)

  const today = todayKey()
  const editing = sheet.editingId ? (expenses[sheet.editingId] ?? null) : null

  const [categoryName, setCategoryName] = useState('')
  const [totalText, setTotalText] = useState('')
  const [quantityText, setQuantityText] = useState('')
  const [unit, setUnit] = useState('')
  const [unitPriceText, setUnitPriceText] = useState('')
  const [description, setDescription] = useState('')
  const [date, setDate] = useState(today)
  const [supplier, setSupplier] = useState('')
  const [apiary, setApiary] = useState('')
  const [notes, setNotes] = useState('')
  const [pickerOpen, setPickerOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorKey, setErrorKey] = useState(0)
  const [saving, setSaving] = useState(false)
  const [totalTouched, setTotalTouched] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const totalRef = useRef<HTMLInputElement>(null)
  const openKeyRef = useRef('')

  // Fill the form whenever the sheet opens or switches to another record.
  useEffect(() => {
    if (!sheet.open) {
      openKeyRef.current = ''
      return
    }
    const key = `${sheet.editingId ?? 'new'}|${sheet.category ?? ''}|${sheet.date ?? ''}`
    if (openKeyRef.current === key) return
    openKeyRef.current = key
    setError(null)
    setSaving(false)
    setConfirmDelete(false)
    if (editing) {
      const cat = findCategory(categories, editing.category)
      setCategoryName(editing.category)
      setTotalText(formatAmountInput(editing.total))
      setQuantityText(editing.quantity !== null ? formatNumber(editing.quantity) : '')
      setUnit(editing.unit || cat?.unit || '')
      setUnitPriceText(editing.unitPrice !== null ? formatAmountInput(editing.unitPrice) : '')
      setDescription(editing.description)
      setDate(editing.date)
      setSupplier(editing.supplier)
      setApiary(editing.apiary)
      setNotes(editing.notes)
      setMoreOpen(Boolean(editing.supplier || editing.apiary || editing.notes || editing.quantity !== null || editing.unitPrice !== null))
      setPickerOpen(false)
      setTotalTouched(true)
    } else {
      const category = sheet.category ?? ''
      const cat = category ? findCategory(categories, category) : undefined
      setCategoryName(category)
      setTotalText('')
      setQuantityText('')
      setUnit(cat?.unit ?? '')
      setUnitPriceText('')
      setDescription('')
      setDate(sheet.date ?? today)
      setSupplier('')
      setApiary('')
      setNotes('')
      setMoreOpen(false)
      setPickerOpen(category === '')
      setTotalTouched(false)
      window.setTimeout(() => totalRef.current?.focus(), 280)
    }
  }, [sheet.open, sheet.editingId, sheet.category, sheet.date, editing, categories, today])

  const category = findCategory(categories, categoryName)
  const parsedQty = quantityText.trim() === '' ? null : parseNumberValue(quantityText)
  const parsedUnitPrice = unitPriceText.trim() === '' ? null : parseMoney(unitPriceText)
  const suggested = suggestTotal(parsedQty, parsedUnitPrice)
  const history = useMemo(() => Object.values(expenses), [expenses])
  const presetTotals = useMemo(() => (editing ? [] : recentTotals(history, categoryName, 3)), [editing, history, categoryName])
  const supplierOptions = useMemo(() => frequentValues(history, 'supplier', 8), [history])
  const apiaryOptions = useMemo(() => frequentValues(history, 'apiary', 8), [history])

  useEffect(() => {
    if (!sheet.open || totalTouched) return
    setTotalText(suggested !== null ? formatAmountInput(suggested) : '')
  }, [suggested, totalTouched, sheet.open])

  function pickCategory(name: string) {
    const next = findCategory(categories, name)
    const previous = category
    setCategoryName(name)
    setPickerOpen(false)
    setError(null)
    if (next && (unit === '' || unit === previous?.unit)) setUnit(next.unit)
  }

  function fail(message: string) {
    setError(message)
    setErrorKey((k) => k + 1)
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setError(null)
    if (categoryName.trim() === '') {
      fail('Escolhe uma categoria.')
      setPickerOpen(true)
      return
    }
    const total = parseMoney(totalText)
    if (total === null || !(total > 0)) {
      fail('Indica um valor maior que zero, por exemplo 12,50.')
      totalRef.current?.focus()
      return
    }
    if (quantityText.trim() !== '' && parsedQty === null) {
      fail('A quantidade não é válida.')
      return
    }
    if (unitPriceText.trim() !== '' && parsedUnitPrice === null) {
      fail('O preço unitário não é válido.')
      return
    }
    const input: ExpenseInput = {
      date,
      category: categoryName.trim(),
      description,
      quantity: parsedQty,
      unit: unit.trim(),
      unitPrice: parsedUnitPrice,
      total,
      supplier,
      apiary,
      notes
    }
    try {
      setSaving(true)
      if (editing) {
        const updated = await updateExpense(editing.id, input)
        closeSheet()
        pushToast({ tone: 'success', message: `Guardado · ${formatEUR(updated.total)} em ${updated.category}` })
      } else {
        const created = await addExpense(input)
        closeSheet()
        pushToast({ tone: 'success', message: `Guardado · ${formatEUR(created.total)} em ${created.category}` })
      }
    } catch (err) {
      const message =
        err instanceof ExpenseValidationError
          ? err.issues[0]
          : err instanceof Error
            ? err.message
            : 'Não foi possível guardar a despesa.'
      fail(message)
      setSaving(false)
    }
  }

  async function repeatToday() {
    if (!editing || saving) return
    setSaving(true)
    setError(null)
    const input: ExpenseInput = {
      date: today,
      category: editing.category,
      description: editing.description,
      quantity: editing.quantity,
      unit: editing.unit,
      unitPrice: editing.unitPrice,
      total: editing.total,
      supplier: editing.supplier,
      apiary: editing.apiary,
      notes: editing.notes
    }
    try {
      const created = await addExpense(input)
      closeSheet()
      pushToast({
        tone: 'success',
        message: `Repetida hoje · ${formatEUR(created.total)} em ${created.category}`,
        actionLabel: 'Anular',
        action: () => void deleteExpense(created.id, true)
      })
    } catch (err) {
      fail(err instanceof Error ? err.message : 'Não foi possível repetir a despesa.')
      setSaving(false)
    }
  }

  const yesterday = addDays(today, -1)

  return (
    <Sheet
      open={sheet.open}
      onClose={closeSheet}
      title={
        <>
          {category ? (
            <CategoryHex icon={category.icon} tone={category.tone} size="sm" />
          ) : (
            <span className="cat-hex sm" style={toneStyle('stone')} aria-hidden="true">
              <Ellipsis size={15} />
            </span>
          )}
          {editing ? 'Editar despesa' : 'Nova despesa'}
        </>
      }
      testId="expense-sheet"
    >
      <form className="exp-form" onSubmit={onSubmit} noValidate>
        <div className="field">
          <label className="field-label" htmlFor="exp-amount">
            Valor
          </label>
          <div className="amount-box">
            <input
              id="exp-amount"
              ref={totalRef}
              className="amount-input"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0,00"
              value={totalText}
              onChange={(event) => {
                setTotalText(event.target.value)
                setTotalTouched(true)
                setError(null)
              }}
              data-testid="amount-input"
            />
            <span className="amount-currency" aria-hidden="true">
              €
            </span>
          </div>
          {!totalTouched && suggested !== null && parsedQty !== null && parsedUnitPrice !== null && (
            <p className="amount-note">
              {formatNumber(parsedQty)} {unit || category?.unit || ''} × {formatEUR(parsedUnitPrice)} = {formatEUR(suggested)}
            </p>
          )}
          {!editing && (
            <AmountPresets
              totals={presetTotals}
              value={totalText}
              onPick={(text) => {
                setTotalText(text)
                setTotalTouched(true)
                setError(null)
              }}
            />
          )}
        </div>

        <div className="field">
          <span className="field-label">Categoria</span>
          <button
            type="button"
            className="cat-select-btn"
            onClick={() => setPickerOpen((open) => !open)}
            aria-expanded={pickerOpen}
            data-testid="category-select"
          >
            {category ? (
              <CategoryHex icon={category.icon} tone={category.tone} size="sm" />
            ) : (
              <span className="cat-hex sm" style={toneStyle('stone')} aria-hidden="true">
                <Ellipsis size={15} />
              </span>
            )}
            <span className="cat-select-name">{category ? category.name : 'Escolher categoria'}</span>
            <ChevronDown
              size={16}
              aria-hidden="true"
              style={{ transform: pickerOpen ? 'rotate(180deg)' : 'none', transition: 'transform 160ms var(--ease-out)' }}
            />
          </button>
          <AnimatePresence initial={false}>
            {pickerOpen && (
              <motion.div
                className="cat-picker"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                style={{ overflow: 'hidden' }}
              >
                {sortedCategories(categories).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`cat-pick ${c.name === categoryName ? 'is-active' : ''}`}
                    onClick={() => pickCategory(c.name)}
                    data-testid={`cat-pick-${c.id}`}
                  >
                    <CategoryHex icon={c.icon} tone={c.tone} size="sm" />
                    <span>{c.name}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {category && category.quickQuantities.length > 0 && (
          <div className="field">
            <span className="field-label">Quantidade</span>
            <div className="qty-chips">
              {category.quickQuantities.map((q) => {
                const value = formatAmountInput(q)
                const active = quantityText === value
                return (
                  <button
                    key={q}
                    type="button"
                    className={`chip sm ${active ? 'is-active' : ''}`}
                    onClick={() => setQuantityText(active ? '' : value)}
                    aria-pressed={active}
                  >
                    {formatNumber(q)} {unit || category.unit}
                  </button>
                )
              })}
            </div>
          </div>
        )}

        <div className="field">
          <label className="field-label" htmlFor="exp-desc">
            Descrição <span style={{ fontWeight: 500, color: 'var(--ink-3)' }}>(opcional)</span>
          </label>
          <input
            id="exp-desc"
            className="input"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder={category ? `Ex.: ${placeholderFor(category.name)}` : 'Ex.: Saco de açúcar 25 kg'}
            maxLength={160}
            autoComplete="off"
            data-testid="description-input"
          />
        </div>

        <div className="field">
          <span className="field-label">Data</span>
          <div className="date-row">
            <button type="button" className={`chip sm ${date === today ? 'is-active' : ''}`} onClick={() => setDate(today)} aria-pressed={date === today}>
              Hoje
            </button>
            <button
              type="button"
              className={`chip sm ${date === yesterday ? 'is-active' : ''}`}
              onClick={() => setDate(yesterday)}
              aria-pressed={date === yesterday}
            >
              Ontem
            </button>
            <input
              className="date-input"
              type="date"
              value={date}
              onChange={(event) => {
                if (event.target.value) setDate(event.target.value)
              }}
              aria-label="Outra data"
              data-testid="date-input"
            />
          </div>
        </div>

        <div className="field">
          <button type="button" className="more-toggle" onClick={() => setMoreOpen((open) => !open)} aria-expanded={moreOpen}>
            <ChevronDown
              size={16}
              aria-hidden="true"
              style={{ transform: moreOpen ? 'rotate(180deg)' : 'none', transition: 'transform 160ms var(--ease-out)' }}
            />
            {moreOpen ? 'Menos detalhes' : 'Quantidade, preço unitário, fornecedor e notas'}
          </button>
          <ExpenseMoreFields
            open={moreOpen}
            value={{ quantityText, unit, unitPriceText, supplier, apiary, notes }}
            onChange={(patch) => {
              if (patch.quantityText !== undefined) setQuantityText(patch.quantityText)
              if (patch.unit !== undefined) setUnit(patch.unit)
              if (patch.supplier !== undefined) setSupplier(patch.supplier)
              if (patch.apiary !== undefined) setApiary(patch.apiary)
              if (patch.notes !== undefined) setNotes(patch.notes)
            }}
            onUnitPriceChange={(text) => {
              setUnitPriceText(text)
              setTotalTouched(false)
            }}
          />
        </div>

        {error && (
          <motion.p
            key={errorKey}
            className="form-error"
            role="alert"
            data-testid="expense-error"
            animate={{ x: [0, -6, 6, -6, 6, 0] }}
            transition={{ duration: 0.3, ease: 'easeInOut' }}
          >
            <CircleAlert size={16} aria-hidden="true" />
            {error}
          </motion.p>
        )}

        <FieldSuggestions id="favo-supplier-options" values={supplierOptions} />
        <FieldSuggestions id="favo-apiary-options" values={apiaryOptions} />

        <div className="sheet-actions">
          {editing && (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              onClick={() => void repeatToday()}
              disabled={saving}
              data-testid="repeat-expense"
            >
              <RefreshCw size={15} aria-hidden="true" />
              Repetir hoje
            </button>
          )}
          {editing && !confirmDelete && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)} data-testid="delete-expense">
              <Trash2 size={16} aria-hidden="true" />
              Apagar
            </button>
          )}
          {editing && confirmDelete && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              onClick={() => {
                void deleteExpense(editing.id)
                closeSheet()
              }}
              data-testid="confirm-delete"
            >
              Confirmar
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={saving} data-testid="save-expense">
            {saving ? 'A guardar…' : editing ? 'Guardar alterações' : 'Guardar despesa'}
            <ArrowRight size={18} strokeWidth={2.4} aria-hidden="true" />
          </button>
        </div>
      </form>
    </Sheet>
  )
}
