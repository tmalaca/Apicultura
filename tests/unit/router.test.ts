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
})
