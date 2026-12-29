import ExcelJS from 'exceljs'
import { describe, expect, it } from 'vitest'
import { runSync } from '../../src/adapters/sync/runSync'
import { createWorkbookBytes, parseWorkbook, writeWorkbookBytes } from '../../src/adapters/xlsx/workbook'
import { DEFAULT_CATEGORIES } from '../../src/core/categories'
import { DriveApiError, type DriveFileMeta, type DriveGateway } from '../../src/core/ports'
import type { Expense } from '../../src/core/types'
import { WORKBOOK_FILE_NAME } from '../../src/core/workbook'
import { byId, makeExpense, nextId } from './helpers'

const NOW = '2026-12-29T12:00:00.000Z'

class MemoryDrive implements DriveGateway {
  files = new Map<string, { meta: DriveFileMeta; bytes: Uint8Array }>()
  clock = 0
  calls = { findFile: 0, getMeta: 0, download: 0, create: 0, update: 0 }

  tick(): string {
    this.clock += 1
    return `2026-12-29T12:00:${String(this.clock).padStart(2, '0')}.000Z`
  }

  async findFile(name: string): Promise<DriveFileMeta | null> {
    this.calls.findFile += 1
    for (const file of this.files.values()) if (file.meta.name === name) return { ...file.meta }
    return null
  }
  async getMeta(id: string): Promise<DriveFileMeta> {
    this.calls.getMeta += 1
    const file = this.files.get(id)
    if (!file) throw new DriveApiError(404, 'Ficheiro não encontrado')
    return { ...file.meta }
  }
  async download(id: string): Promise<Uint8Array> {
    this.calls.download += 1
    const file = this.files.get(id)
    if (!file) throw new DriveApiError(404, 'Ficheiro não encontrado')
    return file.bytes
  }
  async create(name: string, bytes: Uint8Array): Promise<DriveFileMeta> {
    this.calls.create += 1
    const id = `file-${this.files.size + 1}`
    const meta = { id, name, modifiedTime: this.tick() }
    this.files.set(id, { meta, bytes })
    return { ...meta }
  }
  async update(id: string, bytes: Uint8Array): Promise<DriveFileMeta> {
    this.calls.update += 1
    const file = this.files.get(id)
    if (!file) throw new DriveApiError(404, 'Ficheiro não encontrado')
    file.bytes = bytes
    file.meta = { ...file.meta, modifiedTime: this.tick() }
    return { ...file.meta }
  }
  /** Simulates a person editing the file in Excel. */
  async editRemote(edit: (remote: Record<string, Expense>, parsed: Awaited<ReturnType<typeof parseWorkbook>>) => Record<string, Expense>): Promise<void> {
    const file = [...this.files.values()][0]
    const parsed = await parseWorkbook(file.bytes, { categories: DEFAULT_CATEGORIES, newId: nextId, now: NOW })
    const next = edit(parsed.expenses, parsed)
    file.bytes = await writeWorkbookBytes({ originalBytes: file.bytes, parsed, next, categories: DEFAULT_CATEGORIES, nowIso: NOW })
    file.meta = { ...file.meta, modifiedTime: this.tick() }
  }
  async remoteExpenses(): Promise<Record<string, Expense>> {
    const file = [...this.files.values()][0]
    return (await parseWorkbook(file.bytes, { categories: DEFAULT_CATEGORIES, newId: nextId, now: NOW })).expenses
  }
}

function baseRequest(drive: MemoryDrive, overrides: Partial<Parameters<typeof runSync>[0]> = {}) {
  return {
    gateway: drive,
    link: null,
    email: 'apicultor@example.com',
    base: {} as Record<string, Expense>,
    local: {} as Record<string, Expense>,
    tombstones: {} as Record<string, string>,
    categories: DEFAULT_CATEGORIES,
    newId: nextId,
    nowIso: NOW,
    ...overrides
  }
}

describe('runSync', () => {
  it('creates the Excel file on the first sync and uploads local records', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const outcome = await runSync(baseRequest(drive, { local: byId(sugar) }))
    expect(outcome.link.fileName).toBe(WORKBOOK_FILE_NAME)
    expect(outcome.link.fileId).toBe('file-1')
    expect(outcome.wrote).toBe(true)
    expect(outcome.base).toEqual({ a: sugar })
    expect((await drive.remoteExpenses()).a.total).toBe(25)
    expect(drive.calls.create).toBe(1)
  })

  it('pushes new local records into an existing file, then skips when nothing changed', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const first = await runSync(baseRequest(drive, { local: byId(sugar) }))
    const wax = makeExpense({ id: 'b', category: 'Cera', total: 9 })
    const second = await runSync(
      baseRequest(drive, { link: first.link, base: first.base, local: byId(sugar, wax), nowIso: '2026-12-29T12:05:00.000Z' })
    )
    expect(second.wrote).toBe(true)
    expect(second.merge?.stats.pushed).toBe(1)
    expect(second.base).toEqual({ a: sugar, b: wax })
    expect(Object.keys(await drive.remoteExpenses()).sort()).toEqual(['a', 'b'])
    expect(drive.calls.update).toBe(1)

    const before = { ...drive.calls }
    const third = await runSync(
      baseRequest(drive, { link: second.link, base: second.base, local: second.local, nowIso: '2026-12-29T12:10:00.000Z' })
    )
    expect(third.skipped).toBe(true)
    expect(third.wrote).toBe(false)
    expect(drive.calls.download).toBe(before.download)
    expect(drive.calls.update).toBe(before.update)
  })

  it('pulls rows edited or added in Excel without writing the file back', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const first = await runSync(baseRequest(drive, { local: byId(sugar) }))
    await drive.editRemote((remote) => ({
      a: { ...remote.a, total: 30, category: 'Cera', updatedAt: NOW },
      b: makeExpense({ id: 'b', category: 'Material', total: 45 })
    }))
    const outcome = await runSync(baseRequest(drive, { link: first.link, base: first.base, local: first.local }))
    expect(outcome.wrote).toBe(false)
    expect(outcome.local.a).toMatchObject({ total: 30, category: 'Cera' })
    expect(outcome.local.b).toMatchObject({ category: 'Material', total: 45 })
    expect(outcome.base).toEqual(outcome.local)
    expect(drive.calls.update).toBe(0)
  })

  it('merges local additions with Excel edits in one cycle', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const first = await runSync(baseRequest(drive, { local: byId(sugar) }))
    await drive.editRemote((remote) => ({ ...remote, a: { ...remote.a, notes: 'nota do Excel' } }))
    const wax = makeExpense({ id: 'b', category: 'Cera', total: 9 })
    const outcome = await runSync(baseRequest(drive, { link: first.link, base: first.base, local: byId(sugar, wax) }))
    expect(outcome.wrote).toBe(true)
    expect(outcome.local.a.notes).toBe('nota do Excel')
    expect(outcome.local.b.total).toBe(9)
    const remote = await drive.remoteExpenses()
    expect(remote.a.notes).toBe('nota do Excel')
    expect(remote.b.total).toBe(9)
    expect(outcome.base).toEqual(remote)
  })

  it('removes the Excel row for a local deletion and clears the tombstone', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const wax = makeExpense({ id: 'b', category: 'Cera', total: 9 })
    const first = await runSync(baseRequest(drive, { local: byId(sugar, wax) }))
    const outcome = await runSync(
      baseRequest(drive, {
        link: first.link,
        base: first.base,
        local: byId(sugar),
        tombstones: { b: NOW }
      })
    )
    expect(outcome.wrote).toBe(true)
    expect(outcome.tombstones).toEqual({})
    expect(outcome.merge?.stats.removedRemote).toBe(1)
    expect(Object.keys(await drive.remoteExpenses())).toEqual(['a'])
  })

  it('removes local rows deleted in Excel', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const wax = makeExpense({ id: 'b', category: 'Cera', total: 9 })
    const first = await runSync(baseRequest(drive, { local: byId(sugar, wax) }))
    await drive.editRemote((remote) => {
      const next = { ...remote }
      delete next.b
      return next
    })
    const outcome = await runSync(baseRequest(drive, { link: first.link, base: first.base, local: first.local }))
    expect(Object.keys(outcome.local)).toEqual(['a'])
    expect(outcome.wrote).toBe(false)
    expect(outcome.merge?.stats.removedLocal).toBe(1)
  })

  it('resolves a same-field conflict in favour of Excel', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const first = await runSync(baseRequest(drive, { local: byId(sugar) }))
    await drive.editRemote((remote) => ({ ...remote, a: { ...remote.a, total: 31 } }))
    const localEdit = { ...sugar, total: 28, updatedAt: '2026-12-29T11:59:00.000Z' }
    const outcome = await runSync(baseRequest(drive, { link: first.link, base: first.base, local: byId(localEdit) }))
    expect(outcome.local.a.total).toBe(31)
    expect(outcome.merge?.conflicts).toHaveLength(1)
    expect(outcome.wrote).toBe(false)
  })

  it('writes back an id for a row typed by hand in Excel even when nothing else changed', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const first = await runSync(baseRequest(drive, { local: byId(sugar) }))
    const file = [...drive.files.values()][0]
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.load(file.bytes as never)
    const sheet = workbook.getWorksheet('Despesas')!
    const r = sheet.rowCount + 1
    sheet.getCell(`B${r}`).value = new Date(Date.UTC(2026, 11, 27))
    sheet.getCell(`C${r}`).value = 'Pólen'
    sheet.getCell(`D${r}`).value = 'Cera de opérculo'
    sheet.getCell(`H${r}`).value = 13.5
    file.bytes = new Uint8Array((await workbook.xlsx.writeBuffer()) as ArrayBuffer)
    file.meta = { ...file.meta, modifiedTime: drive.tick() }

    const outcome = await runSync(baseRequest(drive, { link: first.link, base: first.base, local: first.local }))
    expect(outcome.wrote).toBe(true)
    expect(drive.calls.update).toBe(1)
    const added = Object.values(outcome.local).find((e) => e.description === 'Cera de opérculo')!
    expect(added.category).toBe('Pólen')
    expect(added.total).toBe(13.5)
    expect(outcome.base[added.id]).toEqual(added)

    const written = [...drive.files.values()][0]
    const check = new ExcelJS.Workbook()
    await check.xlsx.load(written.bytes as never)
    const checkSheet = check.getWorksheet('Despesas')!
    let foundId: unknown = null
    checkSheet.eachRow((row, n) => {
      if (n > 1 && row.getCell(4).value === 'Cera de opérculo') foundId = row.getCell(1).value
    })
    expect(foundId).toBe(added.id)

    const again = await runSync(baseRequest(drive, { link: outcome.link, base: outcome.base, local: outcome.local }))
    expect(again.skipped).toBe(true)
    expect(drive.calls.update).toBe(1)
  })

  it('creates a new file again if the linked one disappeared from Drive', async () => {
    const drive = new MemoryDrive()
    const sugar = makeExpense({ id: 'a', total: 25 })
    const first = await runSync(baseRequest(drive, { local: byId(sugar) }))
    drive.files.clear()
    const outcome = await runSync(baseRequest(drive, { link: first.link, base: first.base, local: first.local }))
    expect(outcome.link.fileId).toBe('file-1')
    expect(outcome.wrote).toBe(true)
    expect((await drive.remoteExpenses()).a.total).toBe(25)
  })
})

describe('template export bytes', () => {
  it('is stable to parse after creation', async () => {
    const bytes = await createWorkbookBytes({ expenses: [], categories: DEFAULT_CATEGORIES, nowIso: NOW })
    const parsed = await parseWorkbook(bytes, { categories: DEFAULT_CATEGORIES, newId: nextId, now: NOW })
    expect(parsed.rows).toEqual([])
  })
})
