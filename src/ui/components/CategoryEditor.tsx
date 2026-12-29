import { CircleAlert, Trash2 } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { UNITS } from '../../core/categories'
import { TONES, type Category, type Tone } from '../../core/types'
import { useAppStore } from '../../state/store'
import { CATEGORY_ICONS, CategoryHex, CategoryIcon } from './CategoryIcon'
import { Sheet } from './Sheet'

export function parseQuickQuantities(text: string): number[] {
  return text
    .split(/[,;\s]+/)
    .map((part) => part.trim().replace(',', '.'))
    .filter((part) => part !== '')
    .map(Number)
    .filter((n) => Number.isFinite(n) && n > 0 && n <= 100000)
}

export function CategoryEditorSheet({ open, category, onClose }: { open: boolean; category: Category | null; onClose: () => void }) {
  const addCategory = useAppStore((s) => s.addCategory)
  const updateCategory = useAppStore((s) => s.updateCategory)
  const removeCategory = useAppStore((s) => s.removeCategory)
  const pushToast = useAppStore((s) => s.pushToast)

  const [name, setName] = useState('')
  const [unit, setUnit] = useState('')
  const [tone, setTone] = useState<Tone>('honey')
  const [icon, setIcon] = useState('tag')
  const [quick, setQuick] = useState(false)
  const [quantities, setQuantities] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  useEffect(() => {
    if (!open) return
    setError(null)
    setSaving(false)
    setConfirmDelete(false)
    if (category) {
      setName(category.name)
      setUnit(category.unit)
      setTone(category.tone)
      setIcon(category.icon)
      setQuick(category.quick)
      setQuantities(category.quickQuantities.join(', '))
    } else {
      setName('')
      setUnit('')
      setTone('honey')
      setIcon('tag')
      setQuick(false)
      setQuantities('')
    }
  }, [open, category])

  async function onSubmit(event: FormEvent) {
    event.preventDefault()
    if (saving) return
    setError(null)
    const clean = name.replace(/\s+/g, ' ').trim()
    if (clean === '') {
      setError('Dá um nome à categoria.')
      return
    }
    const draft = {
      name: clean,
      unit,
      tone,
      icon,
      quick,
      quickQuantities: quick ? parseQuickQuantities(quantities) : []
    }
    try {
      setSaving(true)
      if (category) {
        await updateCategory(category.id, draft)
        pushToast({ tone: 'success', message: 'Categoria atualizada.' })
      } else {
        await addCategory(draft)
        pushToast({ tone: 'success', message: 'Categoria criada.' })
      }
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível guardar a categoria.')
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!category) return
    setError(null)
    const result = await removeCategory(category.id)
    if (!result.ok) {
      setError(result.message ?? 'Não foi possível apagar a categoria.')
      setConfirmDelete(false)
      return
    }
    pushToast({ tone: 'success', message: 'Categoria apagada.' })
    onClose()
  }

  return (
    <Sheet open={open} onClose={onClose} title={category ? 'Editar categoria' : 'Nova categoria'} testId="category-editor">
      <form className="exp-form" onSubmit={onSubmit} noValidate>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <CategoryHex icon={icon} tone={tone} size="lg" />
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.25rem', letterSpacing: '-0.02em' }}>
              {name.trim() || 'Nova categoria'}
            </div>
            <div className="field-hint">
              {quick ? 'Aparece nos atalhos rápidos' : 'Disponível na lista de categorias'}
              {unit ? ` · unidade ${unit}` : ''}
            </div>
          </div>
        </div>

        <div className="form-row">
          <label className="field">
            <span className="field-label">Nome</span>
            <input
              className="input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Ex.: Pólen ou Embalagens"
              maxLength={60}
              data-testid="category-name-input"
            />
          </label>
          <label className="field">
            <span className="field-label">Unidade padrão</span>
            <select className="select" value={unit} onChange={(event) => setUnit(event.target.value)}>
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u === '' ? '— Sem unidade —' : u}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="field">
          <span className="field-label">Ícone</span>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(42px, 1fr))', gap: 6 }} role="group" aria-label="Ícone">
            {CATEGORY_ICONS.map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setIcon(key)}
                aria-label={`Ícone ${key}`}
                aria-pressed={icon === key}
                style={{
                  height: 42,
                  borderRadius: 12,
                  display: 'grid',
                  placeItems: 'center',
                  border: `1.5px solid ${icon === key ? 'var(--honey-strong)' : 'var(--line)'}`,
                  background: icon === key ? 'var(--honey-soft)' : 'var(--surface)',
                  color: 'var(--ink)'
                }}
              >
                <CategoryIcon icon={key} size={19} />
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Cor</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="group" aria-label="Cor">
            {TONES.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTone(t)}
                aria-label={`Cor ${t}`}
                aria-pressed={tone === t}
                style={{
                  width: 32,
                  height: 34,
                  clipPath: 'polygon(50% 0%, 96% 24%, 96% 76%, 50% 100%, 4% 76%, 4% 24%)',
                  background: `var(--tone-${t})`,
                  outline: tone === t ? '2px solid var(--ink)' : 'none',
                  outlineOffset: 2
                }}
              />
            ))}
          </div>
        </div>

        <div className="settings-row">
          <div className="settings-row-main">
            <span className="settings-row-title">Atalho rápido</span>
            <span className="settings-row-sub">Mostra esta categoria no favo de atalhos do início.</span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={quick}
            aria-label="Atalho rápido"
            className="switch"
            onClick={() => setQuick((v) => !v)}
            data-testid="category-quick-switch"
          >
            <span className="switch-knob" />
          </button>
        </div>

        {quick && (
          <label className="field">
            <span className="field-label">Quantidades rápidas (opcional)</span>
            <input
              className="input"
              value={quantities}
              onChange={(event) => setQuantities(event.target.value)}
              placeholder="Ex.: 1, 5, 25"
              inputMode="decimal"
            />
            <span className="field-hint">Separa por vírgulas. Aparecem como botões na hora de registar.</span>
          </label>
        )}

        {error && (
          <p className="form-error" role="alert">
            <CircleAlert size={16} aria-hidden="true" />
            {error}
          </p>
        )}

        <div className="sheet-actions">
          {category && !confirmDelete && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmDelete(true)}>
              <Trash2 size={16} aria-hidden="true" />
              Apagar
            </button>
          )}
          {category && confirmDelete && (
            <button type="button" className="btn btn-danger btn-sm" onClick={() => void handleDelete()}>
              Confirmar
            </button>
          )}
          <button type="submit" className="btn btn-primary" disabled={saving} data-testid="category-save">
            {saving ? 'A guardar…' : category ? 'Guardar alterações' : 'Criar categoria'}
          </button>
        </div>
      </form>
    </Sheet>
  )
}
