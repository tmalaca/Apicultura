import { describe, expect, it } from 'vitest'
import { hrefFor, parseHash, queryFromHash, routeFromHash } from '../../src/ui/router'

describe('router', () => {
  it('maps base hashes to routes', () => {
    expect(routeFromHash('#/')).toBe('home')
    expect(routeFromHash('#/despesas')).toBe('expenses')
    expect(routeFromHash('#/analise')).toBe('analysis')
    expect(routeFromHash('#/ajustes/')).toBe('settings')
    expect(routeFromHash('')).toBe('home')
  })

  it('carries category and apiary filters in the hash', () => {
    const href = hrefFor('expenses', { category: 'Açúcar', apiary: 'Serra' })
    expect(href.startsWith('#/despesas?')).toBe(true)
    expect(routeFromHash(href)).toBe('expenses')
    expect(queryFromHash(href)).toEqual({ category: 'Açúcar', apiary: 'Serra' })
    expect(parseHash('#/despesas?category=P%C3%B3len')).toEqual({ route: 'expenses', query: { category: 'Pólen' } })
    expect(parseHash('#/despesas?category=%20&apiary=')).toEqual({ route: 'expenses', query: {} })
    expect(hrefFor('home', {})).toBe('#/')
  })

  it('carries a valid from/to period and drops broken ranges', () => {
    const href = hrefFor('expenses', { category: 'Açúcar', from: '2026-12-01', to: '2026-12-31' })
    expect(queryFromHash(href)).toEqual({ category: 'Açúcar', from: '2026-12-01', to: '2026-12-31' })
    expect(parseHash('#/despesas?from=2026-12-31&to=2026-12-01').query).toEqual({})
    expect(parseHash('#/despesas?from=2026-02-30&to=2026-03-01').query).toEqual({})
    expect(parseHash('#/despesas?from=2026-12-01').query).toEqual({})
    expect(hrefFor('expenses', { from: '2026-12-01' })).toBe('#/despesas')
  })
})
