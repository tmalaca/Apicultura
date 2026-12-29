import Dexie, { type Table } from 'dexie'
import type { Expense, Settings } from '../core/types'

interface MetaRow {
  key: string
  value: unknown
}

class FavoDatabase extends Dexie {
  expenses!: Table<Expense, string>
  meta!: Table<MetaRow, string>

  constructor(name = 'favo') {
    super(name)
    this.version(1).stores({
      expenses: 'id, date, category, updatedAt',
      meta: 'key'
    })
  }
}

export const db = new FavoDatabase()

const KEYS = {
  settings: 'settings',
  base: 'base',
  tombstones: 'tombstones'
} as const

export interface StoredSnapshot {
  expenses: Record<string, Expense>
  settings: Settings | null
  base: Record<string, Expense>
  tombstones: Record<string, string>
}

export async function loadSnapshot(): Promise<StoredSnapshot> {
  const [rows, metaRows] = await Promise.all([db.expenses.toArray(), db.meta.toArray()])
  const expenses: Record<string, Expense> = {}
  for (const e of rows) expenses[e.id] = e
  const meta = new Map(metaRows.map((m) => [m.key, m.value]))
  return {
    expenses,
    settings: (meta.get(KEYS.settings) as Settings | undefined) ?? null,
    base: (meta.get(KEYS.base) as Record<string, Expense> | undefined) ?? {},
    tombstones: (meta.get(KEYS.tombstones) as Record<string, string> | undefined) ?? {}
  }
}

export async function putExpense(expense: Expense): Promise<void> {
  await db.expenses.put(expense)
}

export async function removeExpenseRow(id: string): Promise<void> {
  await db.expenses.delete(id)
}

export async function saveSettings(settings: Settings): Promise<void> {
  await db.meta.put({ key: KEYS.settings, value: settings })
}

export async function saveTombstones(tombstones: Record<string, string>): Promise<void> {
  await db.meta.put({ key: KEYS.tombstones, value: tombstones })
}

/** Replaces the local record set (used after sync and bulk imports). */
export async function replaceExpenses(expenses: Record<string, Expense>): Promise<void> {
  await db.transaction('rw', db.expenses, async () => {
    await db.expenses.clear()
    const list = Object.values(expenses)
    if (list.length > 0) await db.expenses.bulkPut(list)
  })
}

export interface SyncCommit {
  local: Record<string, Expense>
  base: Record<string, Expense>
  tombstones: Record<string, string>
  settings: Settings
}

export async function commitSync(commit: SyncCommit): Promise<void> {
  await db.transaction('rw', db.expenses, db.meta, async () => {
    await db.expenses.clear()
    const list = Object.values(commit.local)
    if (list.length > 0) await db.expenses.bulkPut(list)
    await db.meta.bulkPut([
      { key: KEYS.base, value: commit.base },
      { key: KEYS.tombstones, value: commit.tombstones },
      { key: KEYS.settings, value: commit.settings }
    ])
  })
}

export async function wipeDatabase(): Promise<void> {
  await db.transaction('rw', db.expenses, db.meta, async () => {
    await db.expenses.clear()
    await db.meta.clear()
  })
}
