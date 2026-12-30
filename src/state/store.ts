import { create } from 'zustand'
import {
  commitSync,
  loadSnapshot,
  putExpense,
  removeExpenseRow,
  replaceExpenses,
  saveSettings,
  saveTombstones,
  wipeDatabase
} from '../adapters/db'
import { GoogleAuth } from '../adapters/drive/googleAuth'
import { GoogleDriveGateway } from '../adapters/drive/googleDrive'
import { runSync } from '../adapters/sync/runSync'
import { createWorkbookBytes } from '../adapters/xlsx/workbook'
import { cleanName, ensureCategories, foldLabel, resolveCategoryName } from '../core/categories'
import { newId } from '../core/ids'
import {
  contentSignature,
  createExpense,
  ExpenseValidationError,
  pendingCount,
  updateExpense,
  type ExpenseInput
} from '../core/expenses'
import { AuthRequiredError } from '../core/ports'
import { applyProfileSettings, defaultSettings, normalizeSettings, onboardingSettings, withGroupVocabulary } from '../core/settings'
import {
  EMPTY_SYNC_RUNTIME,
  type Category,
  type DriveLink,
  type Expense,
  type GroupVocabulary,
  type ProfileId,
  type Settings,
  type SyncRuntime,
  type ThemePref,
  type Tone
} from '../core/types'

const CLIENT_ID_KEY = 'favo.googleClientId'
const ENV_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? ''

export interface SheetState {
  open: boolean
  editingId: string | null
  category: string | null
  date: string | null
}

export interface ToastItem {
  id: number
  message: string
  tone: 'success' | 'error' | 'info'
  actionLabel?: string
  action?: () => void
}

export interface CategoryDraft {
  name: string
  icon: string
  tone: Tone
  unit: string
  quick: boolean
  quickQuantities: number[]
}

export interface AppStore {
  ready: boolean
  expenses: Record<string, Expense>
  settings: Settings
  base: Record<string, Expense>
  tombstones: Record<string, string>
  online: boolean
  sync: SyncRuntime
  clientId: string
  sheet: SheetState
  toasts: ToastItem[]

  init: () => Promise<void>
  addExpense: (input: ExpenseInput) => Promise<Expense>
  updateExpense: (id: string, patch: ExpenseInput) => Promise<Expense>
  deleteExpense: (id: string, silent?: boolean) => Promise<void>
  restoreExpense: (expense: Expense) => Promise<void>
  openSheet: (opts?: { editingId?: string; category?: string; date?: string }) => void
  closeSheet: () => void
  pushToast: (toast: Omit<ToastItem, 'id'>) => number
  dismissToast: (id: number) => void
  setTheme: (theme: ThemePref) => Promise<void>
  setAutoSync: (enabled: boolean) => Promise<void>
  completeOnboarding: (profileId?: ProfileId) => Promise<void>
  applyProfile: (profileId: ProfileId) => Promise<{ added: number }>
  setGroupVocabulary: (group: GroupVocabulary) => Promise<void>
  setClientId: (clientId: string) => void
  addCategory: (draft: CategoryDraft) => Promise<Category>
  updateCategory: (id: string, patch: Partial<Omit<Category, 'id'>>) => Promise<void>
  removeCategory: (id: string) => Promise<{ ok: boolean; message?: string }>
  connectDrive: () => Promise<void>
  disconnectDrive: () => Promise<void>
  syncNow: () => Promise<void>
  importExpenses: (list: Expense[], mode: 'merge' | 'replace') => Promise<{ added: number; updated: number; removed: number }>
  exportWorkbook: () => Promise<Uint8Array>
  templateWorkbook: () => Promise<Uint8Array>
  resetAll: () => Promise<void>
}

function readClientId(): string {
  try {
    const stored = window.localStorage.getItem(CLIENT_ID_KEY)
    if (stored && stored.trim() !== '') return stored.trim()
  } catch {
    // Storage can be unavailable in private modes; the env value still works.
  }
  return ENV_CLIENT_ID.trim()
}

let authInstance: GoogleAuth | null = null
let gatewayInstance: GoogleDriveGateway | null = null
let gatewayClientId = ''
let autoSyncTimer: ReturnType<typeof setTimeout> | null = null
let syncQueued = false
let listenersBound = false
let toastSeq = 0

function ensureGateway(clientId: string): { auth: GoogleAuth; gateway: GoogleDriveGateway } | null {
  const id = clientId.trim()
  if (id === '') return null
  if (!authInstance || !gatewayInstance || gatewayClientId !== id) {
    authInstance = new GoogleAuth(id)
    gatewayInstance = new GoogleDriveGateway(authInstance)
    gatewayClientId = id
  }
  return { auth: authInstance, gateway: gatewayInstance }
}

function scheduleAutoSync(delay = 900): void {
  if (autoSyncTimer) clearTimeout(autoSyncTimer)
  autoSyncTimer = null
  const state = useAppStore.getState()
  if (!state.settings.drive || !state.settings.autoSync || !state.online) return
  autoSyncTimer = setTimeout(() => {
    autoSyncTimer = null
    void useAppStore.getState().syncNow()
  }, delay)
}

function maybeAutoSync(): void {
  const state = useAppStore.getState()
  if (!state.ready || !state.settings.drive || !state.settings.autoSync || !state.online) return
  if (state.sync.phase === 'syncing' || state.sync.needsReconnect) return
  const last = state.settings.drive.lastSyncedAt ? Date.parse(state.settings.drive.lastSyncedAt) : 0
  const pending = pendingCount(state.base, state.expenses, state.tombstones)
  if (pending > 0 || Date.now() - last > 60_000) void state.syncNow()
}

function bindListeners(): void {
  if (listenersBound) return
  listenersBound = true
  window.addEventListener('online', () => {
    useAppStore.setState({ online: true })
    maybeAutoSync()
  })
  window.addEventListener('offline', () => {
    useAppStore.setState({ online: false })
  })
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') maybeAutoSync()
  })
  window.addEventListener('focus', maybeAutoSync)
}

function removeToast(id: number): void {
  useAppStore.setState((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }))
}

export const useAppStore = create<AppStore>()((set, get) => ({
  ready: false,
  expenses: {},
  settings: defaultSettings(),
  base: {},
  tombstones: {},
  online: true,
  sync: { ...EMPTY_SYNC_RUNTIME },
  clientId: '',
  sheet: { open: false, editingId: null, category: null, date: null },
  toasts: [],

  init: async () => {
    if (get().ready) return
    const snapshot = await loadSnapshot()
    const { settings, migrated } = normalizeSettings(snapshot.settings)
    set({
      ready: true,
      expenses: snapshot.expenses,
      settings,
      base: snapshot.base,
      tombstones: snapshot.tombstones,
      online: typeof navigator === 'undefined' ? true : navigator.onLine,
      clientId: readClientId(),
      sync: { ...EMPTY_SYNC_RUNTIME }
    })
    if (migrated) await saveSettings(settings)
    bindListeners()
    if (settings.drive) {
      const pair = ensureGateway(get().clientId)
      if (!pair) {
        set({ sync: { ...get().sync, needsReconnect: true } })
        return
      }
      try {
        await pair.auth.getToken()
        await get().syncNow()
      } catch {
        set({ sync: { ...get().sync, needsReconnect: true } })
      }
    }
  },

  pushToast: (toast) => {
    toastSeq += 1
    const id = toastSeq
    set((state) => ({ toasts: [...state.toasts, { ...toast, id }].slice(-3) }))
    setTimeout(() => removeToast(id), toast.action ? 6500 : 4200)
    return id
  },

  dismissToast: (id) => removeToast(id),

  addExpense: async (input) => {
    const now = new Date().toISOString()
    const expense = createExpense(input, { id: newId(), now })
    await putExpense(expense)
    set((state) => ({ expenses: { ...state.expenses, [expense.id]: expense } }))
    scheduleAutoSync()
    return expense
  },

  updateExpense: async (id, patch) => {
    const existing = get().expenses[id]
    if (!existing) throw new Error('Esta despesa já não existe.')
    const updated = updateExpense(existing, patch, new Date().toISOString())
    await putExpense(updated)
    set((state) => ({ expenses: { ...state.expenses, [id]: updated } }))
    scheduleAutoSync()
    return updated
  },

  deleteExpense: async (id, silent = false) => {
    const existing = get().expenses[id]
    if (!existing) return
    const now = new Date().toISOString()
    const tombstones = { ...get().tombstones, [id]: now }
    await removeExpenseRow(id)
    await saveTombstones(tombstones)
    set((state) => {
      const expenses = { ...state.expenses }
      delete expenses[id]
      return { expenses, tombstones }
    })
    scheduleAutoSync()
    if (silent) return
    get().pushToast({
      message: 'Despesa apagada.',
      tone: 'info',
      actionLabel: 'Anular',
      action: () => void get().restoreExpense(existing)
    })
  },

  restoreExpense: async (expense) => {
    const restored: Expense = { ...expense, updatedAt: new Date().toISOString() }
    const tombstones = { ...get().tombstones }
    delete tombstones[expense.id]
    await putExpense(restored)
    await saveTombstones(tombstones)
    set((state) => ({ expenses: { ...state.expenses, [restored.id]: restored }, tombstones }))
    scheduleAutoSync()
  },

  openSheet: (opts) => {
    set({
      sheet: {
        open: true,
        editingId: opts?.editingId ?? null,
        category: opts?.category ?? null,
        date: opts?.date ?? null
      }
    })
  },

  closeSheet: () => set({ sheet: { open: false, editingId: null, category: null, date: null } }),

  setTheme: async (theme) => {
    const settings = { ...get().settings, theme }
    await saveSettings(settings)
    set({ settings })
  },

  setAutoSync: async (enabled) => {
    const settings = { ...get().settings, autoSync: enabled }
    await saveSettings(settings)
    set({ settings })
    if (enabled) scheduleAutoSync(200)
  },

  completeOnboarding: async (profileId) => {
    const settings = onboardingSettings(get().settings, profileId)
    await saveSettings(settings)
    set({ settings })
  },

  applyProfile: async (profileId) => {
    const { settings, added } = applyProfileSettings(get().settings, profileId)
    await saveSettings(settings)
    set({ settings })
    return { added }
  },

  setGroupVocabulary: async (group) => {
    const settings = withGroupVocabulary(get().settings, group)
    await saveSettings(settings)
    set({ settings })
  },

  setClientId: (clientId) => {
    const trimmed = clientId.trim()
    try {
      if (trimmed === '') window.localStorage.removeItem(CLIENT_ID_KEY)
      else window.localStorage.setItem(CLIENT_ID_KEY, trimmed)
    } catch {
      // Ignore storage failures; the value still applies for this session.
    }
    authInstance = null
    gatewayInstance = null
    gatewayClientId = ''
    set((state) => ({
      clientId: trimmed,
      sync: state.settings.drive
        ? { ...state.sync, needsReconnect: true, error: null }
        : { ...state.sync, error: null }
    }))
  },

  addCategory: async (draft) => {
    const name = cleanName(draft.name)
    if (name === '') throw new Error('Dá um nome à categoria.')
    if (name.length > 60) throw new Error('O nome da categoria é demasiado longo.')
    const categories = get().settings.categories
    if (categories.some((c) => foldLabel(c.name) === foldLabel(name))) throw new Error('Já existe uma categoria com esse nome.')
    const category: Category = {
      id: `cat-${newId()}`,
      name,
      icon: draft.icon,
      tone: draft.tone,
      unit: draft.unit,
      quick: draft.quick,
      quickQuantities: draft.quickQuantities
    }
    const settings = { ...get().settings, categories: [...categories, category] }
    await saveSettings(settings)
    set({ settings })
    return category
  },

  updateCategory: async (id, patch) => {
    const state = get()
    const categories = state.settings.categories
    const current = categories.find((c) => c.id === id)
    if (!current) return
    const nextPatch = { ...patch }
    if (nextPatch.name !== undefined) {
      const name = cleanName(nextPatch.name)
      if (name === '' || categories.some((c) => c.id !== id && foldLabel(c.name) === foldLabel(name))) {
        throw new Error('Já existe uma categoria com esse nome.')
      }
      nextPatch.name = name
    }
    const updated = { ...current, ...nextPatch }
    const settings = { ...state.settings, categories: categories.map((c) => (c.id === id ? updated : c)) }
    let expenses = state.expenses
    if (updated.name !== current.name) {
      const renamed: Record<string, Expense> = {}
      for (const [expenseId, expense] of Object.entries(state.expenses)) {
        renamed[expenseId] =
          foldLabel(expense.category) === foldLabel(current.name)
            ? { ...expense, category: updated.name, updatedAt: new Date().toISOString() }
            : expense
      }
      expenses = renamed
    }
    await saveSettings(settings)
    if (expenses !== state.expenses) {
      await replaceExpenses(expenses)
      scheduleAutoSync()
    }
    set({ settings, expenses })
  },

  removeCategory: async (id) => {
    const state = get()
    const target = state.settings.categories.find((c) => c.id === id)
    if (!target) return { ok: true }
    const inUse = Object.values(state.expenses).some((e) => foldLabel(e.category) === foldLabel(target.name))
    if (inUse) return { ok: false, message: 'Há despesas com esta categoria. Muda-as de categoria antes de a apagares.' }
    if (state.settings.categories.length <= 1) return { ok: false, message: 'Tem de ficar pelo menos uma categoria.' }
    const settings = { ...state.settings, categories: state.settings.categories.filter((c) => c.id !== id) }
    await saveSettings(settings)
    set({ settings })
    return { ok: true }
  },

  connectDrive: async () => {
    const state = get()
    const pair = ensureGateway(state.clientId)
    if (!pair) {
      get().pushToast({ tone: 'error', message: 'Falta o Client ID do Google. Cola-o em Ajustes → Google Drive.' })
      return
    }
    try {
      const token = await pair.auth.connect(state.settings.drive?.email || undefined)
      const email = token.email ?? state.settings.drive?.email ?? 'Conta Google'
      const current = get().settings
      const provisional: DriveLink = current.drive ?? {
        email,
        fileId: '',
        fileName: '',
        lastSyncedAt: null,
        remoteModifiedTime: null
      }
      const settings: Settings = { ...current, drive: { ...provisional, email } }
      await saveSettings(settings)
      set({ settings, sync: { ...get().sync, needsReconnect: false, error: null } })
      await get().syncNow()
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Não foi possível ligar ao Google Drive.'
      get().pushToast({ tone: 'error', message })
    }
  },

  disconnectDrive: async () => {
    if (autoSyncTimer) {
      clearTimeout(autoSyncTimer)
      autoSyncTimer = null
    }
    authInstance?.forget()
    const settings = { ...get().settings, drive: null }
    await saveSettings(settings)
    set({ settings, sync: { ...EMPTY_SYNC_RUNTIME } })
  },

  syncNow: async () => {
    const start = get()
    if (!start.settings.drive) return
    if (start.sync.phase === 'syncing') {
      syncQueued = true
      return
    }
    if (!start.online) return
    const pair = ensureGateway(start.clientId)
    if (!pair) {
      set({ sync: { ...get().sync, phase: 'error', error: 'Falta configurar o Client ID do Google em Ajustes.' } })
      return
    }
    set({ sync: { ...get().sync, phase: 'syncing', error: null } })
    const startExpenses = start.expenses
    const startTombstones = start.tombstones
    try {
      const token = await pair.auth.getToken()
      const nowIso = new Date().toISOString()
      const outcome = await runSync({
        gateway: pair.gateway,
        link: start.settings.drive,
        email: token.email ?? start.settings.drive.email,
        base: start.base,
        local: start.expenses,
        tombstones: start.tombstones,
        categories: start.settings.categories,
        newId,
        nowIso
      })

      // Rebase edits made while the sync was in flight so nothing is overwritten.
      const current = get()
      const rebased: Record<string, Expense> = { ...outcome.local }
      const touched = new Set([...Object.keys(current.expenses), ...Object.keys(startExpenses)])
      for (const id of touched) {
        const nowRec = current.expenses[id]
        const thenRec = startExpenses[id]
        const nowSig = nowRec ? contentSignature(nowRec) : null
        const thenSig = thenRec ? contentSignature(thenRec) : null
        if (nowSig === thenSig) continue
        if (nowRec) rebased[id] = nowRec
        else delete rebased[id]
      }
      const tombstones: Record<string, string> = { ...outcome.tombstones }
      for (const id of Object.keys(current.tombstones)) {
        if (startTombstones[id] || !current.tombstones[id]) continue
        if (rebased[id]) {
          delete rebased[id]
          if (outcome.base[id]) tombstones[id] = current.tombstones[id]
        } else if (outcome.base[id]) {
          tombstones[id] = current.tombstones[id]
        }
      }
      for (const id of Object.keys(tombstones)) {
        if (!outcome.base[id] && !rebased[id]) delete tombstones[id]
      }

      const nextSettings: Settings = { ...current.settings, drive: outcome.link, categories: outcome.categories }
      await commitSync({ local: rebased, base: outcome.base, tombstones, settings: nextSettings })
      const stillPending = pendingCount(outcome.base, rebased, tombstones)
      set({
        expenses: rebased,
        base: outcome.base,
        tombstones,
        settings: nextSettings,
        sync: {
          phase: 'idle',
          needsReconnect: false,
          error: null,
          lastSummary: outcome.summary,
          lastStats: outcome.merge?.stats ?? null
        }
      })
      if (outcome.merge && outcome.merge.conflicts.length > 0) {
        const n = outcome.merge.conflicts.length
        get().pushToast({
          tone: 'info',
          message: n === 1 ? 'Conflito resolvido: ficou o valor do Excel.' : `${n} conflitos resolvidos: ficou o valor do Excel.`
        })
      }
      if (stillPending > 0 || syncQueued) {
        syncQueued = false
        scheduleAutoSync(250)
      }
    } catch (error) {
      if (error instanceof AuthRequiredError) {
        set({ sync: { ...get().sync, phase: 'idle', needsReconnect: true, error: 'A sessão do Google Drive expirou.' } })
      } else {
        const message = error instanceof Error ? error.message : 'Não foi possível sincronizar.'
        set({ sync: { ...get().sync, phase: 'error', error: message } })
      }
    }
  },

  importExpenses: async (list, mode) => {
    const state = get()
    const now = new Date().toISOString()
    let categories = ensureCategories(state.settings.categories, list.map((e) => e.category), newId)
    const expenses: Record<string, Expense> = mode === 'replace' ? {} : { ...state.expenses }
    const tombstones: Record<string, string> = { ...state.tombstones }
    let removed = 0
    if (mode === 'replace') {
      for (const id of Object.keys(state.expenses)) {
        if (!list.some((e) => e.id === id)) {
          tombstones[id] = now
          removed += 1
        }
      }
    }
    let added = 0
    let updated = 0
    for (const item of list) {
      const category = resolveCategoryName(item.category, categories)
      categories = ensureCategories(categories, [category], newId)
      const existing = state.expenses[item.id]
      const record: Expense = {
        ...item,
        category,
        createdAt: existing?.createdAt ?? item.createdAt,
        updatedAt: now
      }
      if (existing) updated += 1
      else added += 1
      expenses[item.id] = record
      delete tombstones[item.id]
    }
    for (const id of Object.keys(tombstones)) {
      if (!state.base[id] && !expenses[id]) delete tombstones[id]
    }
    if (mode === 'replace') {
      for (const id of Object.keys(tombstones)) {
        if (!state.base[id] && !expenses[id]) delete tombstones[id]
      }
    }
    const settings = { ...state.settings, categories }
    await replaceExpenses(expenses)
    await saveSettings(settings)
    await saveTombstones(tombstones)
    set({ expenses, settings, tombstones })
    scheduleAutoSync()
    return { added, updated, removed }
  },

  exportWorkbook: async () => {
    const state = get()
    return createWorkbookBytes({
      expenses: Object.values(state.expenses),
      categories: state.settings.categories,
      nowIso: new Date().toISOString()
    })
  },

  templateWorkbook: async () => {
    const state = get()
    return createWorkbookBytes({ expenses: [], categories: state.settings.categories, nowIso: new Date().toISOString() })
  },

  resetAll: async () => {
    if (autoSyncTimer) {
      clearTimeout(autoSyncTimer)
      autoSyncTimer = null
    }
    authInstance?.forget()
    await wipeDatabase()
    const settings = defaultSettings()
    await saveSettings(settings)
    set({
      expenses: {},
      base: {},
      tombstones: {},
      settings,
      sync: { ...EMPTY_SYNC_RUNTIME },
      sheet: { open: false, editingId: null, category: null, date: null },
      toasts: []
    })
  }
}))

export { ExpenseValidationError }
