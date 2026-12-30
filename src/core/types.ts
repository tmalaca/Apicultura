export const TONES = [
  'honey',
  'amber',
  'pine',
  'mint',
  'sky',
  'berry',
  'rose',
  'clay',
  'olive',
  'stone'
] as const

export type Tone = (typeof TONES)[number]

export interface Category {
  id: string
  name: string
  icon: string
  tone: Tone
  /** Default unit for this category: kg, L, un, or empty. */
  unit: string
  /** Shown in the honeycomb quick-add cluster. */
  quick: boolean
  /** Suggested quantities offered in the quick-add sheet. */
  quickQuantities: number[]
  /** Optional example used as the description placeholder in the form. */
  example?: string
}

export type ProfileId = 'apiario' | 'casa' | 'obra' | 'negocio' | 'viagem' | 'outro'

/** User-facing name of the optional grouping field stored on every expense (Excel column "Projeto"). */
export interface GroupVocabulary {
  singular: string
  plural: string
}

export interface Expense {
  id: string
  /** Local calendar day, YYYY-MM-DD. */
  date: string
  category: string
  description: string
  quantity: number | null
  unit: string
  unitPrice: number | null
  /** Euros with 2 decimals. Always > 0. */
  total: number
  supplier: string
  apiary: string
  notes: string
  /** ISO 8601 UTC timestamps. */
  createdAt: string
  updatedAt: string
}

export type ExpenseFields = Omit<Expense, 'id' | 'createdAt' | 'updatedAt'>

export type ThemePref = 'auto' | 'day' | 'night'

export interface DriveLink {
  email: string
  fileId: string
  fileName: string
  lastSyncedAt: string | null
  /** Drive's modifiedTime for the exact bytes the last sync read or wrote. */
  remoteModifiedTime: string | null
}

export interface Settings {
  onboarded: boolean
  theme: ThemePref
  profileId: ProfileId
  group: GroupVocabulary
  categories: Category[]
  autoSync: boolean
  drive: DriveLink | null
}

export interface SyncSnapshot {
  /** Records exactly as they were in the Excel file after the last successful sync. */
  base: Record<string, Expense>
  /** Locally deleted ids waiting to be removed from the Excel file. */
  tombstones: Record<string, string>
}

export type SyncPhase = 'idle' | 'syncing' | 'error'

export interface SyncStats {
  pushed: number
  pulled: number
  removedLocal: number
  removedRemote: number
  conflicts: number
}

export interface SyncRuntime {
  phase: SyncPhase
  /** True when a previous session linked Drive but the token must be renewed by the user. */
  needsReconnect: boolean
  error: string | null
  lastSummary: string | null
  lastStats: SyncStats | null
}

export const EMPTY_SYNC_RUNTIME: SyncRuntime = {
  phase: 'idle',
  needsReconnect: false,
  error: null,
  lastSummary: null,
  lastStats: null
}
