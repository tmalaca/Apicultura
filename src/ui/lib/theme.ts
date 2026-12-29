import { useEffect, useState } from 'react'
import type { ThemePref } from '../../core/types'

const QUERY = '(prefers-color-scheme: dark)'

export function useResolvedTheme(pref: ThemePref): 'day' | 'night' {
  const [systemNight, setSystemNight] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(QUERY).matches : false
  )
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const media = window.matchMedia(QUERY)
    const onChange = () => setSystemNight(media.matches)
    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])
  if (pref === 'auto') return systemNight ? 'night' : 'day'
  return pref
}

export function applyTheme(theme: 'day' | 'night'): void {
  const root = document.documentElement
  root.dataset.theme = theme
  root.style.colorScheme = theme
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'night' ? '#131009' : '#173F2F')
}
