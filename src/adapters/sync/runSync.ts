import { ensureCategories } from '../../core/categories'
import { pendingCount } from '../../core/expenses'
import { mergeExpenses, type MergeResult } from '../../core/merge'
import { DriveApiError, type DriveGateway } from '../../core/ports'
import type { Category, DriveLink, Expense } from '../../core/types'
import { WORKBOOK_FILE_NAME } from '../../core/workbook'
import { createWorkbookBytes, parseWorkbook, writeWorkbookBytes } from '../xlsx/workbook'

export interface SyncRequest {
  gateway: DriveGateway
  link: DriveLink | null
  email: string
  base: Record<string, Expense>
  local: Record<string, Expense>
  tombstones: Record<string, string>
  categories: Category[]
  newId: () => string
  nowIso: string
  fileName?: string
}

export interface SyncOutcome {
  link: DriveLink
  local: Record<string, Expense>
  base: Record<string, Expense>
  tombstones: Record<string, string>
  categories: Category[]
  /** The Excel file was created or rewritten. */
  wrote: boolean
  /** Nothing had changed since the last sync; Drive was only asked for metadata. */
  skipped: boolean
  merge: MergeResult | null
  summary: string
}

export function describeMerge(merge: MergeResult): string {
  const { pushed, pulled, removedLocal, removedRemote, conflicts } = merge.stats
  const parts: string[] = []
  if (pushed > 0) parts.push(`${pushed} para o Excel`)
  if (pulled > 0) parts.push(`${pulled} do Excel`)
  if (removedRemote > 0) parts.push(`${removedRemote} ${removedRemote === 1 ? 'linha apagada' : 'linhas apagadas'} no Excel`)
  if (removedLocal > 0) parts.push(`${removedLocal} ${removedLocal === 1 ? 'despesa removida' : 'despesas removidas'} na app`)
  if (conflicts > 0) parts.push(`${conflicts} ${conflicts === 1 ? 'conflito resolvido' : 'conflitos resolvidos'} a favor do Excel`)
  return parts.length > 0 ? parts.join(' · ') : 'Sem alterações'
}

function clearTombstones(tombstones: Record<string, string>, ids: string[]): Record<string, string> {
  if (ids.length === 0) return tombstones
  const next = { ...tombstones }
  for (const id of ids) delete next[id]
  return next
}

function makeLink(base: DriveLink | null, email: string, fileId: string, fileName: string, modifiedTime: string, nowIso: string): DriveLink {
  return { email: base?.email || email, fileId, fileName, lastSyncedAt: nowIso, remoteModifiedTime: modifiedTime }
}

const MAX_ATTEMPTS = 3

/**
 * Runs a full sync cycle: download the Excel file, merge it with local state,
 * write it back when needed, and return the new state. Pure with respect to its
 * dependencies: Drive, clock and id generator are all injected.
 */
export async function runSync(request: SyncRequest): Promise<SyncOutcome> {
  const { gateway, base, local, tombstones, categories, newId, nowIso } = request
  const email = request.email || request.link?.email || ''
  let fileId = request.link?.fileId ?? null
  let fileName = request.link?.fileName ?? WORKBOOK_FILE_NAME
  const pending = pendingCount(base, local, tombstones)

  if (fileId) {
    const link = request.link as DriveLink
    if (link.remoteModifiedTime && pending === 0) {
      try {
        const meta = await gateway.getMeta(fileId)
        if (meta.modifiedTime === link.remoteModifiedTime) {
          return {
            link: makeLink(link, email, fileId, meta.name, meta.modifiedTime, nowIso),
            local,
            base,
            tombstones,
            categories,
            wrote: false,
            skipped: true,
            merge: null,
            summary: 'Tudo em dia'
          }
        }
      } catch (error) {
        if (error instanceof DriveApiError && error.status === 404) {
          fileId = null
        } else {
          throw error
        }
      }
    }
  }

  if (!fileId) {
    const found = await gateway.findFile(WORKBOOK_FILE_NAME)
    if (!found) {
      const bytes = await createWorkbookBytes({ expenses: Object.values(local), categories, nowIso })
      const meta = await gateway.create(WORKBOOK_FILE_NAME, bytes)
      return {
        link: makeLink(request.link, email, meta.id, meta.name, meta.modifiedTime, nowIso),
        local,
        base: { ...local },
        tombstones: {},
        categories,
        wrote: true,
        skipped: false,
        merge: null,
        summary: 'Excel criado no Google Drive'
      }
    }
    fileId = found.id
    fileName = found.name
  }

  const activeFileId = fileId
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const metaBefore = await gateway.getMeta(activeFileId)
    const bytes = await gateway.download(activeFileId)
    const metaAfter = await gateway.getMeta(activeFileId)
    if (metaBefore.modifiedTime !== metaAfter.modifiedTime) continue

    const parsed = await parseWorkbook(bytes, { categories, newId, now: nowIso })
    const merge = mergeExpenses({ base, local, remote: parsed.expenses, tombstones, now: nowIso })
    const nextCategories = ensureCategories(categories, parsed.unknownCategories, newId)
    const nextTombstones = clearTombstones(tombstones, merge.appliedTombstones)
    const nextName = metaAfter.name || fileName
    // Rows typed by hand in Excel have no ID yet: the file must be written back once
    // so the generated ID is stored and the row stays linked to the app.
    const needsIdWrite = parsed.rows.some((row) => row.idWasGenerated && row.expense !== null)

    if (!merge.remoteChanged && !needsIdWrite) {
      return {
        link: makeLink(request.link, email, activeFileId, nextName, metaAfter.modifiedTime, nowIso),
        local: merge.local,
        base: merge.remote,
        tombstones: nextTombstones,
        categories: nextCategories,
        wrote: false,
        skipped: false,
        merge,
        summary: describeMerge(merge)
      }
    }

    const outBytes = await writeWorkbookBytes({
      originalBytes: bytes,
      parsed,
      next: merge.remote,
      categories: nextCategories,
      nowIso
    })
    // Someone may have saved the file in Excel while we were merging: start over.
    const fresh = await gateway.getMeta(activeFileId)
    if (fresh.modifiedTime !== metaAfter.modifiedTime) continue
    const written = await gateway.update(activeFileId, outBytes)
    return {
      link: makeLink(request.link, email, activeFileId, written.name || nextName, written.modifiedTime, nowIso),
      local: merge.local,
      base: merge.remote,
      tombstones: nextTombstones,
      categories: nextCategories,
      wrote: true,
      skipped: false,
      merge,
      summary: describeMerge(merge)
    }
  }
  throw new DriveApiError(409, 'O Excel foi alterado enquanto sincronizávamos. Tenta novamente.')
}
