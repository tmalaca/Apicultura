import { describe, expect, it } from 'vitest'
import { frequentValues, recentTotals } from '../../src/core/suggestions'
import { makeExpense } from './helpers'

describe('suggestions', () => {
  const list = [
    makeExpense({ id: 'a', date: '2026-12-01', category: 'Açúcar', total: 25.5, supplier: 'AgroLoja', apiary: 'Serra' }),
    makeExpense({ id: 'b', date: '2026-12-05', category: 'acucar', total: 12, supplier: 'agroloja', apiary: ' Serra ' }),
    makeExpense({ id: 'c', date: '2026-12-08', category: 'Açúcar', total: 25.5, supplier: '  Apícola  ', apiary: '' }),
    makeExpense({ id: 'd', date: '2026-11-20', category: 'Cera', total: 9, supplier: '', apiary: 'Lameira' }),
    makeExpense({ id: 'e', date: '2026-12-02', category: 'Açúcar', total: 7 })
  ]

  it('ranks supplier and apiary values by frequency without duplicates', () => {
    expect(frequentValues(list, 'supplier')).toEqual(['AgroLoja', 'Apícola'])
    expect(frequentValues(list, 'supplier', 1)).toEqual(['AgroLoja'])
    expect(frequentValues(list, 'apiary', 1)).toEqual(['Serra'])
    expect(frequentValues(list, 'apiary')).toEqual(['Serra', 'Lameira'])
    expect(frequentValues([], 'supplier')).toEqual([])
  })

  it('lists recent distinct totals for a category, newest first', () => {
    expect(recentTotals(list, 'AÇUCAR')).toEqual([25.5, 12, 7])
    expect(recentTotals(list, 'Açúcar', 2)).toEqual([25.5, 12])
    expect(recentTotals(list, 'Cera')).toEqual([9])
    expect(recentTotals(list, '')).toEqual([])
  })
})
