import { sameContent } from './expenses'
import type { Expense } from './types'

export interface MergeInput {
  /** What the Excel file contained after the last successful sync. */
  base: Record<string, Expense>
  /** Current local records. */
  local: Record<string, Expense>
  /** Records parsed from the Excel file right now. */
  remote: Record<string, Expense>
  /** Local deletions not yet applied to the Excel file (id → ISO timestamp). */
  tombstones: Record<string, string>
  /** Stamp for records that combine edits from both sides. */
  now: string
}

export type MergeConflictKind = 'field' | 'edit-vs-delete' | 'delete-vs-edit' | 'no-ancestor'

export interface MergeConflict {
  id: string
  kind: MergeConflictKind
  fields: string[]
  resolution: 'excel-wins' | 'local-kept' | 'remote-deleted' | 'remote-kept'
}

export interface MergeResult {
  local: Record<string, Expense>
  /** The content the Excel file should have; becomes the next base after a successful write. */
  remote: Record<string, Expense>
  /** Tombstones that can be cleared once the Excel file has been written. */
  appliedTombstones: string[]
  conflicts: MergeConflict[]
  stats: { pushed: number; pulled: number; removedLocal: number; removedRemote: number; conflicts: number }
  remoteChanged: boolean
}

const DATA_FIELDS = [
  'date',
  'category',
  'description',
  'quantity',
  'unit',
  'unitPrice',
  'total',
  'supplier',
  'apiary',
  'notes'
] as const

type DataField = (typeof DATA_FIELDS)[number]

function earlierIso(a: string, b: string): string {
  const ta = Date.parse(a)
  const tb = Date.parse(b)
  if (Number.isNaN(ta)) return b
  if (Number.isNaN(tb)) return a
  return ta <= tb ? a : b
}

function mergeFields(base: Expense, local: Expense, remote: Expense, now: string): { merged: Expense; conflicts: string[] } {
  const out = { ...remote }
  const conflicts: string[] = []
  for (const field of DATA_FIELDS) {
    const b = base[field]
    const l = local[field]
    const r = remote[field]
    if (l === r) continue
    if (l === b) continue // changed only in Excel
    if (r === b) {
      ;(out as Record<DataField, unknown>)[field] = l
      continue
    }
    // Both sides changed the same field differently: the Excel file is the source of truth.
    conflicts.push(field)
  }
  return {
    merged: {
      ...out,
      id: remote.id,
      createdAt: earlierIso(local.createdAt, remote.createdAt),
      updatedAt: now
    },
    conflicts
  }
}

/**
 * Three-way merge between the last synced Excel content (base), the local app state
 * and the Excel file as it is on Drive right now.
 *
 * Rules, in plain words:
 * - A change made only on one side (app or Excel) wins on that side and is copied to the other.
 * - Edits to different fields on both sides are combined.
 * - Same field edited differently on both sides: Excel wins (it is the source of truth).
 * - A row deleted in Excel is removed locally; if it had unsynced app edits, Excel still wins.
 * - A row deleted in the app is removed from Excel, unless it was edited in Excel after the
 *   last sync: then the Excel version is kept and comes back.
 */
export function mergeExpenses(input: MergeInput): MergeResult {
  const { base, local, remote, tombstones, now } = input
  const localOut: Record<string, Expense> = {}
  const remoteOut: Record<string, Expense> = {}
  const appliedTombstones: string[] = []
  const conflicts: MergeConflict[] = []

  const ids = new Set<string>([
    ...Object.keys(base),
    ...Object.keys(local),
    ...Object.keys(remote),
    ...Object.keys(tombstones)
  ])

  for (const id of ids) {
    const b = base[id]
    const l = local[id]
    const r = remote[id]
    const t = tombstones[id]

    if (t) {
      if (!r) {
        appliedTombstones.push(id)
        continue
      }
      if (!b || sameContent(r, b)) {
        // Delete in Excel.
        appliedTombstones.push(id)
        continue
      }
      // Edited in Excel after being deleted in the app: keep the Excel version.
      conflicts.push({ id, kind: 'delete-vs-edit', fields: [], resolution: 'remote-kept' })
      localOut[id] = r
      remoteOut[id] = r
      continue
    }

    if (l && r) {
      if (sameContent(l, r)) {
        localOut[id] = l
        remoteOut[id] = l
        continue
      }
      if (!b) {
        const localWins = l.updatedAt >= r.updatedAt
        const winner = localWins ? l : r
        conflicts.push({
          id,
          kind: 'no-ancestor',
          fields: [],
          resolution: localWins ? 'local-kept' : 'excel-wins'
        })
        localOut[id] = winner
        remoteOut[id] = winner
        continue
      }
      const localChanged = !sameContent(l, b)
      const remoteChanged = !sameContent(r, b)
      if (!localChanged) {
        localOut[id] = r
        remoteOut[id] = r
        continue
      }
      if (!remoteChanged) {
        localOut[id] = l
        remoteOut[id] = l
        continue
      }
      const { merged, conflicts: fields } = mergeFields(b, l, r, now)
      if (fields.length > 0) {
        conflicts.push({ id, kind: 'field', fields, resolution: 'excel-wins' })
      }
      localOut[id] = merged
      remoteOut[id] = merged
      continue
    }

    if (l && !r) {
      if (!b) {
        // New record made in the app.
        localOut[id] = l
        remoteOut[id] = l
        continue
      }
      if (sameContent(l, b)) {
        // Deleted in Excel; nothing changed locally.
        continue
      }
      // Edited in the app but deleted in Excel: the Excel deletion wins.
      conflicts.push({ id, kind: 'edit-vs-delete', fields: [], resolution: 'remote-deleted' })
      continue
    }

    if (!l && r) {
      // New in Excel, changed in Excel, or the local copy is gone: the Excel row is taken as is.
      localOut[id] = r
      remoteOut[id] = r
    }
    // Neither local nor remote: the record is gone on both sides.
  }

  let pushed = 0
  let pulled = 0
  let removedLocal = 0
  let removedRemote = 0
  for (const id of Object.keys(remoteOut)) {
    if (!remote[id] || !sameContent(remote[id], remoteOut[id])) pushed += 1
  }
  for (const id of Object.keys(localOut)) {
    if (!local[id] || !sameContent(local[id], localOut[id])) pulled += 1
  }
  for (const id of Object.keys(remote)) {
    if (!remoteOut[id]) removedRemote += 1
  }
  for (const id of Object.keys(local)) {
    if (!localOut[id]) removedLocal += 1
  }

  // Keep a deterministic key order so the next sync sees an identical snapshot.
  const ordered: Record<string, Expense> = {}
  for (const id of Object.keys(remoteOut).sort()) ordered[id] = remoteOut[id]

  return {
    local: localOut,
    remote: ordered,
    appliedTombstones,
    conflicts,
    stats: { pushed, pulled, removedLocal, removedRemote, conflicts: conflicts.length },
    remoteChanged: pushed > 0 || removedRemote > 0
  }
}
