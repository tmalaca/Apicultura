import { AnimatePresence, motion } from 'motion/react'

export interface MoreFieldsValue {
  quantityText: string
  unit: string
  unitPriceText: string
  supplier: string
  apiary: string
  notes: string
}

/** Collapsible block with quantity, unit price, supplier, group/place and notes. */
export function ExpenseMoreFields({
  open,
  value,
  groupLabel,
  onChange,
  onUnitPriceChange
}: {
  open: boolean
  value: MoreFieldsValue
  groupLabel: string
  onChange: (patch: Partial<MoreFieldsValue>) => void
  onUnitPriceChange: (text: string) => void
}) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          className="more-fields"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
        >
          <div className="form-row-3">
            <label className="field">
              <span className="field-label">Quantidade</span>
              <input
                className="input"
                inputMode="decimal"
                value={value.quantityText}
                onChange={(event) => onChange({ quantityText: event.target.value })}
                placeholder="0"
                aria-label="Quantidade"
                data-testid="quantity-input"
              />
            </label>
            <label className="field">
              <span className="field-label">Unidade</span>
              <input
                className="input"
                value={value.unit}
                onChange={(event) => onChange({ unit: event.target.value })}
                placeholder="kg"
                maxLength={12}
                aria-label="Unidade"
              />
            </label>
            <label className="field">
              <span className="field-label">Preço unitário</span>
              <input
                className="input"
                inputMode="decimal"
                value={value.unitPriceText}
                onChange={(event) => onUnitPriceChange(event.target.value)}
                placeholder="0,00"
                aria-label="Preço unitário em euros"
                data-testid="unit-price-input"
              />
            </label>
          </div>
          <div className="form-row">
            <label className="field">
              <span className="field-label">Fornecedor</span>
              <input
                className="input"
                value={value.supplier}
                onChange={(event) => onChange({ supplier: event.target.value })}
                placeholder="Opcional"
                maxLength={120}
                list="favo-supplier-options"
                data-testid="supplier-input"
              />
            </label>
            <label className="field">
              <span className="field-label">{groupLabel}</span>
              <input
                className="input"
                value={value.apiary}
                onChange={(event) => onChange({ apiary: event.target.value })}
                placeholder="Opcional"
                maxLength={120}
                list="favo-apiary-options"
                data-testid="apiary-input"
              />
            </label>
          </div>
          <label className="field">
            <span className="field-label">Notas</span>
            <textarea
              className="textarea"
              value={value.notes}
              onChange={(event) => onChange({ notes: event.target.value })}
              placeholder="Opcional"
              maxLength={600}
              data-testid="notes-input"
            />
          </label>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
