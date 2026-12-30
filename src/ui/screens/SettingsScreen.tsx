import { AnimatePresence, motion } from 'motion/react'
import {
  ChevronRight,
  CloudOff,
  CloudUpload,
  Copy,
  Download,
  FileSpreadsheet,
  Monitor,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  Sun,
  Trash2,
  Upload
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { foldLabel } from '../../core/categories'
import { formatDateTime } from '../../core/dates'
import { formatEUR } from '../../core/money'
import type { Category, ThemePref } from '../../core/types'
import { WORKBOOK_FILE_NAME } from '../../core/workbook'
import { useAppStore } from '../../state/store'
import { AndroidSection } from '../components/AndroidSection'
import { CategoryEditorSheet } from '../components/CategoryEditor'
import { CategoryHex } from '../components/CategoryIcon'
import { ImportDialog } from '../components/ImportDialog'
import { ProfileSection } from '../components/ProfileSection'
import { Switch } from '../components/Switch'
import { copyToClipboard, downloadBytes } from '../lib/files'
import { isNativeApp } from '../lib/platform'

const THEMES: Array<[ThemePref, string, typeof Sun]> = [
  ['auto', 'Auto', Monitor],
  ['day', 'Dia', Sun],
  ['night', 'Noite', Moon]
]

export function SettingsScreen() {
  const expenses = useAppStore((s) => s.expenses)
  const settings = useAppStore((s) => s.settings)
  const clientId = useAppStore((s) => s.clientId)
  const sync = useAppStore((s) => s.sync)
  const online = useAppStore((s) => s.online)
  const setTheme = useAppStore((s) => s.setTheme)
  const setAutoSync = useAppStore((s) => s.setAutoSync)
  const setClientId = useAppStore((s) => s.setClientId)
  const connectDrive = useAppStore((s) => s.connectDrive)
  const disconnectDrive = useAppStore((s) => s.disconnectDrive)
  const syncNow = useAppStore((s) => s.syncNow)
  const exportWorkbook = useAppStore((s) => s.exportWorkbook)
  const templateWorkbook = useAppStore((s) => s.templateWorkbook)
  const updateCategory = useAppStore((s) => s.updateCategory)
  const resetAll = useAppStore((s) => s.resetAll)
  const pushToast = useAppStore((s) => s.pushToast)

  const [clientInput, setClientInput] = useState(clientId)
  const [copied, setCopied] = useState(false)
  const [confirmDisconnect, setConfirmDisconnect] = useState(false)
  const [confirmWipe, setConfirmWipe] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [busyAction, setBusyAction] = useState<string | null>(null)
  const [editor, setEditor] = useState<{ open: boolean; category: Category | null }>({ open: false, category: null })

  useEffect(() => setClientInput(clientId), [clientId])

  const origin = typeof window === 'undefined' ? '' : window.location.origin
  const native = isNativeApp()
  const drive = settings.drive
  const quickCount = settings.categories.filter((c) => c.quick).length

  const counts = useMemo(() => {
    const map = new Map<string, { count: number; total: number }>()
    for (const e of Object.values(expenses)) {
      const key = foldLabel(e.category)
      const entry = map.get(key) ?? { count: 0, total: 0 }
      entry.count += 1
      entry.total += e.total
      map.set(key, entry)
    }
    return map
  }, [expenses])

  async function saveClientId() {
    setClientId(clientInput)
    pushToast({
      tone: 'success',
      message: clientInput.trim() === '' ? 'Client ID removido.' : 'Client ID guardado neste dispositivo.'
    })
  }

  async function copyOrigin() {
    const ok = await copyToClipboard(origin)
    setCopied(ok)
    window.setTimeout(() => setCopied(false), 1800)
  }

  async function handleExport() {
    setBusyAction('export')
    try {
      const bytes = await exportWorkbook()
      downloadBytes(bytes, WORKBOOK_FILE_NAME)
      pushToast({ tone: 'success', message: 'Excel exportado com todas as despesas.' })
    } catch (err) {
      pushToast({ tone: 'error', message: err instanceof Error ? err.message : 'Não foi possível exportar o Excel.' })
    } finally {
      setBusyAction(null)
    }
  }

  async function handleTemplate() {
    setBusyAction('template')
    try {
      const bytes = await templateWorkbook()
      downloadBytes(bytes, 'Favo - Modelo.xlsx')
      pushToast({ tone: 'success', message: 'Modelo Excel descarregado.' })
    } catch (err) {
      pushToast({ tone: 'error', message: err instanceof Error ? err.message : 'Não foi possível criar o modelo.' })
    } finally {
      setBusyAction(null)
    }
  }

  return (
    <div className="page" data-testid="settings-screen">
      <header className="page-head">
        <div>
          <h1 className="page-title">Ajustes</h1>
          <p className="page-sub">Google Drive, Excel, categorias e aspeto.</p>
        </div>
      </header>

      <div className="settings">
        <section className="settings-section" data-testid="settings-drive">
          <div className="settings-section-head">
            <h2 className="section-title">Google Drive</h2>
            {native ? (
              <p className="settings-desc">
                O Favo guarda tudo neste dispositivo. No APK, a sincronização automática com o Google Drive fica para uma
                próxima versão; usa o Excel para importar e descarregar as despesas.
              </p>
            ) : (
              <p className="settings-desc">
                O Favo guarda tudo neste dispositivo e mantém <strong>{drive?.fileName || WORKBOOK_FILE_NAME}</strong> em
                dia no teu Google Drive. O que registas aqui aparece no Excel, e o que editas no Excel volta para aqui.
              </p>
            )}
          </div>

          {drive ? (
            <>
              <div className="drive-panel is-connected">
                <div className="drive-status">
                  <span className="drive-badge" aria-hidden="true">
                    <FileSpreadsheet size={22} />
                  </span>
                  <div className="drive-main">
                    <span className="drive-email" data-testid="drive-email">
                      {drive.email}
                    </span>
                    <span className="drive-meta" data-testid="drive-meta">
                      {drive.fileName || WORKBOOK_FILE_NAME} ·{' '}
                      {drive.lastSyncedAt ? `sincronizado ${formatDateTime(drive.lastSyncedAt)}` : 'ainda sem sincronização'}
                    </span>
                  </div>
                </div>
                {(sync.error || sync.lastSummary) && (
                  <p className="field-hint" data-testid="drive-sync-note">
                    {sync.error ?? sync.lastSummary}
                  </p>
                )}
                <div className="drive-actions">
                  {sync.needsReconnect ? (
                    <button type="button" className="btn btn-primary btn-sm" onClick={() => void connectDrive()} data-testid="reconnect-drive">
                      <CloudUpload size={16} aria-hidden="true" />
                      Reconectar Google Drive
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => void syncNow()}
                      disabled={sync.phase === 'syncing' || !online}
                      data-testid="sync-now"
                    >
                      <RefreshCw size={16} className={sync.phase === 'syncing' ? 'sync-spin' : ''} aria-hidden="true" />
                      {sync.phase === 'syncing' ? 'A sincronizar…' : 'Sincronizar agora'}
                    </button>
                  )}
                  {!confirmDisconnect ? (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDisconnect(true)}>
                      Desligar
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => {
                          void disconnectDrive()
                          setConfirmDisconnect(false)
                        }}
                        data-testid="confirm-disconnect"
                      >
                        Confirmar
                      </button>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmDisconnect(false)}>
                        Cancelar
                      </button>
                    </>
                  )}
                </div>
                {confirmDisconnect && (
                  <p className="field-hint">
                    O Excel fica no Google Drive e as despesas ficam neste dispositivo. Podes voltar a ligar quando
                    quiseres.
                  </p>
                )}
              </div>

              <div className="settings-row">
                <div className="settings-row-main">
                  <span className="settings-row-title">Sincronizar automaticamente</span>
                  <span className="settings-row-sub">
                    Envia as alterações para o Excel segundos depois de registares e ao abrir a app.
                  </span>
                </div>
                <Switch
                  checked={settings.autoSync}
                  onChange={(next) => void setAutoSync(next)}
                  label="Sincronizar automaticamente"
                  testId="autosync-switch"
                />
              </div>
            </>
          ) : native ? (
            <div className="drive-panel" data-testid="drive-native-note">
              <div className="drive-status">
                <span className="drive-badge" aria-hidden="true">
                  <CloudOff size={22} />
                </span>
                <div className="drive-main">
                  <span className="drive-email">Google Drive no APK</span>
                  <span className="drive-meta">Fica para uma próxima versão</span>
                </div>
              </div>
              <p className="field-hint">
                A ligação automática ao Google Drive no APK precisa de um Client ID OAuth Android. Entretanto, o Favo
                funciona offline e podes trocar o Excel com Importar Excel e Descarregar Excel.
              </p>
            </div>
          ) : (
            <>
              <label className="field">
                <span className="field-label">Client ID do Google (OAuth)</span>
                <div className="filters-row">
                  <input
                    className="input"
                    value={clientInput}
                    onChange={(event) => setClientInput(event.target.value)}
                    placeholder="1234567890-xxxx.apps.googleusercontent.com"
                    autoComplete="off"
                    spellCheck={false}
                    data-testid="client-id-input"
                    style={{ flex: '1 1 240px' }}
                  />
                  <button type="button" className="btn btn-soft btn-sm" onClick={() => void saveClientId()} data-testid="client-id-save">
                    Guardar
                  </button>
                </div>
                <span className="field-hint">Cria-o uma vez no Google Cloud e cola-o aqui. Fica guardado só neste dispositivo.</span>
              </label>

              <details className="setup-steps">
                <summary>Como obter o Client ID (5 minutos)</summary>
                <ol>
                  <li>
                    Abre <strong>console.cloud.google.com</strong> e cria um projeto (por exemplo «Favo»).
                  </li>
                  <li>
                    Em <strong>APIs e serviços → Biblioteca</strong>, ativa a <strong>Google Drive API</strong>.
                  </li>
                  <li>
                    Em <strong>Ecrã de consentimento OAuth</strong>, escolhe «Externo», indica o teu email e adiciona-o
                    como utilizador de teste.
                  </li>
                  <li>
                    Em <strong>Credenciais → Criar credenciais → ID do cliente OAuth</strong>, escolhe «Aplicação Web».
                  </li>
                  <li>
                    Em <strong>Origens JavaScript autorizadas</strong>, acrescenta <code>{origin}</code>{' '}
                    <button type="button" className="btn btn-soft btn-sm" onClick={() => void copyOrigin()} style={{ height: 28 }}>
                      <Copy size={13} aria-hidden="true" />
                      {copied ? 'Copiado' : 'Copiar'}
                    </button>
                  </li>
                  <li>Copia o Client ID, cola-o aqui em cima e toca em «Ligar Google Drive».</li>
                </ol>
              </details>

              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void connectDrive()}
                  disabled={clientId.trim() === ''}
                  data-testid="connect-drive"
                >
                  <CloudUpload size={18} aria-hidden="true" />
                  {sync.needsReconnect ? 'Reconectar Google Drive' : 'Ligar Google Drive'}
                </button>
                {clientId.trim() === '' && <p className="field-hint" style={{ marginTop: 6 }}>Guarda primeiro o Client ID para poderes ligar.</p>}
              </div>
            </>
          )}

          {drive && (
            <details className="setup-steps">
              <summary>Client ID do Google</summary>
              <div className="filters-row" style={{ marginTop: 10 }}>
                <input
                  className="input input-sm"
                  value={clientInput}
                  onChange={(event) => setClientInput(event.target.value)}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label="Client ID do Google"
                  style={{ flex: '1 1 220px' }}
                />
                <button type="button" className="btn btn-soft btn-sm" onClick={() => void saveClientId()}>
                  Guardar
                </button>
              </div>
              <p className="field-hint" style={{ marginTop: 8 }}>
                Se mudares de Client ID, volta a ligar o Google Drive. Origem autorizada: <code>{origin}</code>
              </p>
            </details>
          )}
        </section>

        <section className="settings-section" data-testid="settings-excel">
          <div className="settings-section-head">
            <h2 className="section-title">Excel</h2>
            <p className="settings-desc">
              Importa o teu ficheiro, descarrega o Excel atualizado ou leva o modelo do Favo. Na folha «Instruções» do
              Excel explicamos o que podes editar à mão.
            </p>
          </div>
          <div className="action-list">
            <button type="button" className="action-row" onClick={() => setImportOpen(true)} data-testid="open-import">
              <span className="action-row-icon" aria-hidden="true">
                <Upload size={19} />
              </span>
              <span className="action-row-main">
                <span className="action-row-title">Importar Excel</span>
                <span className="action-row-sub">Traz as despesas de um ficheiro .xlsx: o modelo do Favo ou uma folha tua.</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <button type="button" className="action-row" onClick={() => void handleExport()} disabled={busyAction !== null} data-testid="export-excel">
              <span className="action-row-icon" aria-hidden="true">
                <Download size={19} />
              </span>
              <span className="action-row-main">
                <span className="action-row-title">{busyAction === 'export' ? 'A preparar o Excel…' : 'Descarregar Excel'}</span>
                <span className="action-row-sub">Gera agora um ficheiro com todas as despesas e o resumo deste dispositivo.</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
            <button type="button" className="action-row" onClick={() => void handleTemplate()} disabled={busyAction !== null} data-testid="download-template">
              <span className="action-row-icon" aria-hidden="true">
                <FileSpreadsheet size={19} />
              </span>
              <span className="action-row-main">
                <span className="action-row-title">{busyAction === 'template' ? 'A criar o modelo…' : 'Descarregar modelo vazio'}</span>
                <span className="action-row-sub">O formato do Favo com as folhas Resumo, Categorias e Instruções.</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>
        </section>

        {!native && <AndroidSection />}

        <section className="settings-section" data-testid="settings-categories">
          <div className="settings-section-head">
            <h2 className="section-title">Categorias e atalhos</h2>
            <p className="settings-desc">
              A primeira categoria rápida fica no centro do favo; as restantes aparecem à volta, por ordem. Toca no lápis
              para mudar nome, ícone, cor e quantidades rápidas.
            </p>
          </div>
          <div>
            {settings.categories.map((category) => {
              const stat = counts.get(foldLabel(category.name))
              return (
                <div className="cat-row" key={category.id} data-testid={`cat-row-${category.id}`}>
                  <CategoryHex icon={category.icon} tone={category.tone} />
                  <div className="cat-row-main">
                    <span className="cat-row-name">{category.name}</span>
                    <span className="cat-row-meta">
                      {stat ? `${stat.count} ${stat.count === 1 ? 'despesa' : 'despesas'} · ${formatEUR(stat.total)}` : 'Sem despesas'}
                      {category.unit ? ` · ${category.unit}` : ''}
                    </span>
                  </div>
                  <Switch
                    checked={category.quick}
                    onChange={(next) => void updateCategory(category.id, { quick: next })}
                    label={`Atalho rápido para ${category.name}`}
                    testId={`quick-switch-${category.id}`}
                  />
                  <button type="button" className="icon-btn sm" onClick={() => setEditor({ open: true, category })} aria-label={`Editar ${category.name}`}>
                    <Pencil size={16} aria-hidden="true" />
                  </button>
                </div>
              )
            })}
          </div>
          {quickCount >= 6 && (
            <p className="field-hint">Tens 6 ou mais atalhos rápidos: o favo mostra o centro e os primeiros seis.</p>
          )}
          <div>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditor({ open: true, category: null })} data-testid="add-category">
              <Plus size={16} aria-hidden="true" />
              Nova categoria
            </button>
          </div>
        </section>

        <ProfileSection />

        <section className="settings-section">
          <div className="settings-section-head">
            <h2 className="section-title">Aspeto</h2>
            <p className="settings-desc">O movimento das animações segue sempre a preferência de acessibilidade do sistema.</p>
          </div>
          <div>
            <div className="segmented" role="group" aria-label="Tema">
              {THEMES.map(([value, label, Icon]) => (
                <button
                  key={value}
                  type="button"
                  className={settings.theme === value ? 'is-active' : ''}
                  onClick={() => void setTheme(value)}
                  aria-pressed={settings.theme === value}
                  data-testid={`theme-${value}`}
                >
                  {settings.theme === value && (
                    <motion.span layoutId="theme-pill" className="segmented-pill" transition={{ type: 'spring', stiffness: 500, damping: 38 }} />
                  )}
                  <span>
                    <Icon size={15} aria-hidden="true" />
                    {label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="settings-section">
          <div className="settings-section-head">
            <h2 className="section-title">Dados neste dispositivo</h2>
            <p className="settings-desc">
              As despesas ficam guardadas neste browser para funcionar sem rede. Apagar aqui não apaga o Excel que já
              esteja no Google Drive.
            </p>
          </div>
          <div className="danger-zone">
            {!confirmWipe ? (
              <button type="button" className="btn btn-danger btn-sm" onClick={() => setConfirmWipe(true)} data-testid="wipe-open">
                <Trash2 size={16} aria-hidden="true" />
                Apagar tudo neste dispositivo
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => {
                    void resetAll()
                    setConfirmWipe(false)
                  }}
                  data-testid="wipe-confirm"
                >
                  Sim, apagar tudo
                </button>
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirmWipe(false)}>
                  Cancelar
                </button>
                <AnimatePresence>
                  <motion.span className="field-hint" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    Apaga as despesas e categorias personalizadas deste dispositivo.
                  </motion.span>
                </AnimatePresence>
              </>
            )}
          </div>
        </section>

        <p className="field-hint" style={{ textAlign: 'center' }}>
          Favo 0.1.0 · despesas num toque{native ? ' · app Android' : ''}
        </p>
      </div>

      <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} />
      <CategoryEditorSheet
        open={editor.open}
        category={editor.category}
        onClose={() => setEditor({ open: false, category: null })}
      />
    </div>
  )
}
