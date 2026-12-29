import { useEffect, useState } from 'react'

export type Route = 'home' | 'expenses' | 'analysis' | 'settings'

const HASH_FOR: Record<Route, string> = {
  home: '#/',
  expenses: '#/despesas',
  analysis: '#/analise',
  settings: '#/ajustes'
}

export function routeFromHash(hash: string): Route {
  const clean = hash.replace(/\/+$/, '')
  if (clean === '#/despesas') return 'expenses'
  if (clean === '#/analise') return 'analysis'
  if (clean === '#/ajustes') return 'settings'
  return 'home'
}

export function hrefFor(route: Route): string {
  return HASH_FOR[route]
}

export function navigate(route: Route): void {
  const target = HASH_FOR[route]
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
