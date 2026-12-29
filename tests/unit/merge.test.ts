import { describe, expect, it } from 'vitest'
import { mergeExpenses } from '../../src/core/merge'
import { byId, makeExpense } from './helpers'

const NOW = '2026-12-29T12:00:00.000Z'

describe('mergeExpenses', () => {
  it('pushes a new local record to the Excel side', () => {
    const sugar = makeExpense({ id: 'a' })
    const result = mergeExpenses({ base: {}, local: byId(sugar), remote: {}, tombstones: {}, now: NOW })
    expect(result.remote).toEqual({ a: sugar })
    expect(result.local).toEqual({ a: sugar })
    expect(result.remoteChanged).toBe(true)
    expect(result.stats.pushed).toBe(1)
  })

  it('pulls a row added or edited in Excel', () => {
    const sugar = makeExpense({ id: 'a', total: 25 })
    const edited = makeExpense({ id: 'a', total: 30 })
    const addedInExcel = makeExpense({ id: 'b', category: 'Cera', total: 12 })
    const result = mergeExpenses({
      base: byId(sugar),
      local: byId(sugar),
      remote: byId(edited, addedInExcel),
      tombstones: {},
      now: NOW
    })
    expect(result.local).toEqual({ a: edited, b: addedInExcel })
    expect(result.remote).toEqual({ a: edited, b: addedInExcel })
    expect(result.remoteChanged).toBe(false)
    expect(result.stats.pulled).toBe(2)
  })

  it('keeps local edits and sends them to Excel when Excel did not change', () => {
    const sugar = makeExpense({ id: 'a', total: 25 })
    const localEdit = makeExpense({ id: 'a', total: 28, updatedAt: '2026-12-29T11:00:00.000Z' })
    const result = mergeExpenses({
      base: byId(sugar),
      local: byId(localEdit),
      remote: byId(sugar),
      tombstones: {},
      now: NOW
    })
    expect(result.remote.a.total).toBe(28)
    expect(result.local.a.total).toBe(28)
    expect(result.remoteChanged).toBe(true)
    expect(result.stats.pushed).toBe(1)
  })

  it('combines edits to different fields made on both sides', () => {
    const base = makeExpense({ id: 'a', description: 'Original', supplier: 'Loja A' })
    const local = makeExpense({ id: 'a', description: 'Original', supplier: 'Loja B', updatedAt: NOW })
    const remote = makeExpense({ id: 'a', description: 'Editado no Excel', supplier: 'Loja A', updatedAt: NOW })
    const result = mergeExpenses({ base: byId(base), local: byId(local), remote: byId(remote), tombstones: {}, now: NOW })
    expect(result.local.a.description).toBe('Editado no Excel')
    expect(result.local.a.supplier).toBe('Loja B')
    expect(result.remote.a.description).toBe('Editado no Excel')
    expect(result.remote.a.supplier).toBe('Loja B')
    expect(result.conflicts).toHaveLength(0)
  })

  it('lets Excel win when the same field changed differently on both sides', () => {
    const base = makeExpense({ id: 'a', total: 25 })
    const local = makeExpense({ id: 'a', total: 28, updatedAt: NOW })
    const remote = makeExpense({ id: 'a', total: 31 })
    const result = mergeExpenses({ base: byId(base), local: byId(local), remote: byId(remote), tombstones: {}, now: NOW })
    expect(result.local.a.total).toBe(31)
    expect(result.remote.a.total).toBe(31)
    expect(result.conflicts).toEqual([{ id: 'a', kind: 'field', fields: ['total'], resolution: 'excel-wins' }])
    expect(result.stats.conflicts).toBe(1)
  })

  it('removes a row locally when it was deleted in Excel', () => {
    const sugar = makeExpense({ id: 'a' })
    const result = mergeExpenses({ base: byId(sugar), local: byId(sugar), remote: {}, tombstones: {}, now: NOW })
    expect(result.local).toEqual({})
    expect(result.remote).toEqual({})
    expect(result.stats.removedLocal).toBe(1)
  })

  it('lets an Excel deletion win over unsynced local edits', () => {
    const base = makeExpense({ id: 'a', total: 25 })
    const local = makeExpense({ id: 'a', total: 28, updatedAt: NOW })
    const result = mergeExpenses({ base: byId(base), local: byId(local), remote: {}, tombstones: {}, now: NOW })
    expect(result.local).toEqual({})
    expect(result.remote).toEqual({})
    expect(result.conflicts[0]).toMatchObject({ id: 'a', kind: 'edit-vs-delete', resolution: 'remote-deleted' })
  })

  it('deletes the Excel row for a local deletion and clears the tombstone', () => {
    const sugar = makeExpense({ id: 'a' })
    const result = mergeExpenses({
      base: byId(sugar),
      local: {},
      remote: byId(sugar),
      tombstones: { a: NOW },
      now: NOW
    })
    expect(result.remote).toEqual({})
    expect(result.appliedTombstones).toEqual(['a'])
    expect(result.remoteChanged).toBe(true)
    expect(result.stats.removedRemote).toBe(1)
  })

  it('keeps an Excel edit made after a local deletion (resurrects the row)', () => {
    const sugar = makeExpense({ id: 'a', total: 25 })
    const edited = makeExpense({ id: 'a', total: 40 })
    const result = mergeExpenses({
      base: byId(sugar),
      local: {},
      remote: byId(edited),
      tombstones: { a: NOW },
      now: NOW
    })
    expect(result.local).toEqual({ a: edited })
    expect(result.remote).toEqual({ a: edited })
    expect(result.appliedTombstones).toEqual([])
    expect(result.conflicts[0]).toMatchObject({ kind: 'delete-vs-edit', resolution: 'remote-kept' })
  })

  it('clears a tombstone when the row is gone on both sides', () => {
    const sugar = makeExpense({ id: 'a' })
    const result = mergeExpenses({ base: byId(sugar), local: {}, remote: {}, tombstones: { a: NOW }, now: NOW })
    expect(result.appliedTombstones).toEqual(['a'])
    expect(result.remoteChanged).toBe(false)
    expect(result.remote).toEqual({})
  })

  it('restores rows from Excel when the local copy is missing without a tombstone', () => {
    const sugar = makeExpense({ id: 'a' })
    const result = mergeExpenses({ base: byId(sugar), local: {}, remote: byId(sugar), tombstones: {}, now: NOW })
    expect(result.local).toEqual({ a: sugar })
  })

  it('uses the newer updatedAt when two sides share an id without a common ancestor', () => {
    const local = makeExpense({ id: 'a', total: 10, updatedAt: '2026-12-29T10:00:00.000Z' })
    const remote = makeExpense({ id: 'a', total: 20, updatedAt: '2026-12-29T09:00:00.000Z' })
    const result = mergeExpenses({ base: {}, local: byId(local), remote: byId(remote), tombstones: {}, now: NOW })
    expect(result.local.a.total).toBe(10)
    expect(result.remote.a.total).toBe(10)
    expect(result.conflicts[0]).toMatchObject({ kind: 'no-ancestor', resolution: 'local-kept' })
  })
})
