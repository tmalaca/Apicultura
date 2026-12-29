import { useEffect, useState } from 'react'
import { isValidDateKey } from '../core/dates'

export type Route = 'home' | 'expenses' | 'analysis' | 'settings'

export interface RouteQuery {
  category?: string
  apiary?: string
  from?: string
  to?: string
}

const HASH_FOR: Record<Route, string> = {
  home: '#/',
  expenses: '#/despesas',
  analysis: '#/analise',
  settings: '#/ajustes'
}

export function parseHash(hash: string): { route: Route; query: RouteQuery } {
  const [path, search = ''] = hash.split('?')
  const clean = path.replace(/\/+$/, '')
  const route: Route =
    clean === '#/despesas' ? 'expenses' : clean === '#/analise' ? 'analysis' : clean === '#/ajustes' ? 'settings' : 'home'
  const params = new URLSearchParams(search)
  const query: RouteQuery = {}
  const category = params.get('category')?.trim()
  const apiary = params.get('apiary')?.trim()
  const from = params.get('from')?.trim()
  const to = params.get('to')?.trim()
  if (category) query.category = category
  if (apiary) query.apiary = apiary
  if (from && to && isValidDateKey(from) && isValidDateKey(to) && from <= to) {
    query.from = from
    query.to = to
  }
  return { route, query }
}

export function routeFromHash(hash: string): Route {
  return parseHash(hash).route
}

export function queryFromHash(hash: string): RouteQuery {
  return parseHash(hash).query
}

export function hrefFor(route: Route, query: RouteQuery = {}): string {
  const params = new URLSearchParams()
  if (query.category) params.set('category', query.category)
  if (query.apiary) params.set('apiary', query.apiary)
  if (query.from && query.to && isValidDateKey(query.from) && isValidDateKey(query.to) && query.from <= query.to) {
    params.set('from', query.from)
    params.set('to', query.to)
  }
  const search = params.toString()
  return search ? `${HASH_FOR[route]}?${search}` : HASH_FOR[route]
}

export function navigate(route: Route, query: RouteQuery = {}): void {
  const target = hrefFor(route, query)
  if (window.location.hash === target) {
    window.scrollTo({ top: 0, behavior: 'smooth' })
    return
  }
  window.location.hash = target
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => routeFromHash(window.location.hash))
  useEffect(() => {
    const onChange = () => {
      setRoute(routeFromHash(window.location.hash))
      window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function useRouteQuery(): RouteQuery {
  const [query, setQuery] = useState<RouteQuery>(() => queryFromHash(window.location.hash))
  useEffect(() => {
    const onChange = () => setQuery(queryFromHash(window.location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return query
}
