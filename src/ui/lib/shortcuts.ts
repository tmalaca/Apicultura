import { useEffect } from 'react'
import { useAppStore } from '../../state/store'
import { navigate } from '../router'

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable
}

/** Desktop shortcuts: N opens a new expense, / jumps to Despesas and focuses the search box. */
export function useAppShortcuts(): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.defaultPrevented) return
      if (isTypingTarget(event.target)) return
      if (document.querySelector('[aria-modal="true"]')) return
      const state = useAppStore.getState()
      if (!state.settings.onboarded) return
      if (event.key === 'n' || event.key === 'N') {
        event.preventDefault()
        state.openSheet()
        return
      }
      if (event.key === '/') {
        event.preventDefault()
        navigate('expenses')
        window.setTimeout(() => {
          document.querySelector<HTMLInputElement>('[data-testid="expenses-search"]')?.focus()
        }, 420)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
