import { App as CapApp } from '@capacitor/app'
import { AnimatePresence, MotionConfig, motion, type Variants } from 'motion/react'
import { ChartPie, House, List, Plus, Settings2, type LucideIcon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { useAppStore } from '../state/store'
import { isNativeApp } from './lib/platform'
import { useAppShortcuts } from './lib/shortcuts'
import { ExpenseSheet } from './components/ExpenseSheet'
import { Brand, BrandMark } from './components/Logo'
import { Onboarding } from './components/Onboarding'
import { SyncChip } from './components/SyncChip'
import { Toasts } from './components/Toasts'
import { applyTheme, useResolvedTheme } from './lib/theme'
import { navigate, useRoute, type Route } from './router'
import { AnalysisScreen } from './screens/AnalysisScreen'
import { ExpensesScreen } from './screens/ExpensesScreen'
import { HomeScreen } from './screens/HomeScreen'
import { SettingsScreen } from './screens/SettingsScreen'

interface NavItem {
  route: Route
  label: string
  icon: LucideIcon
}

const NAV: NavItem[] = [
  { route: 'home', label: 'Início', icon: House },
  { route: 'expenses', label: 'Despesas', icon: List },
  { route: 'analysis', label: 'Análise', icon: ChartPie },
  { route: 'settings', label: 'Ajustes', icon: Settings2 }
]

const ROUTE_ORDER: Route[] = ['home', 'expenses', 'analysis', 'settings']

const pageVariants: Variants = {
  enter: (dir: number) => ({ opacity: 0, x: dir * 22 }),
  center: { opacity: 1, x: 0, transition: { duration: 0.3, ease: [0.16, 1, 0.3, 1] } },
  exit: (dir: number) => ({ opacity: 0, x: dir * -16, transition: { duration: 0.15, ease: [0.7, 0, 0.84, 0] } })
}

function TabItem({ tab, active, testId }: { tab: NavItem; active: boolean; testId?: string }) {
  const Icon = tab.icon
  return (
    <button
      type="button"
      className={`tab-item ${active ? 'is-active' : ''}`}
      onClick={() => navigate(tab.route)}
      aria-current={active ? 'page' : undefined}
      data-testid={testId ?? `tab-${tab.route}`}
    >
      <span className="tab-ico">
        {active && (
          <motion.span
            layoutId="tab-blob"
            className="tab-ico-blob"
            transition={{ type: 'spring', stiffness: 520, damping: 36 }}
          />
        )}
        <Icon size={20} strokeWidth={2.1} aria-hidden="true" />
      </span>
      <span className="tab-label">{tab.label}</span>
    </button>
  )
}

export function App() {
  const ready = useAppStore((s) => s.ready)
  const init = useAppStore((s) => s.init)
  const themePref = useAppStore((s) => s.settings.theme)
  const onboarded = useAppStore((s) => s.settings.onboarded)
  const openSheet = useAppStore((s) => s.openSheet)
  const route = useRoute()
  const theme = useResolvedTheme(themePref)
  useAppShortcuts()

  const previousRoute = useRef<Route>(route)
  const direction = ROUTE_ORDER.indexOf(route) >= ROUTE_ORDER.indexOf(previousRoute.current) ? 1 : -1

  const routeRef = useRef<Route>(route)

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

  useEffect(() => {
    previousRoute.current = route
    routeRef.current = route
  }, [route])

  // Android back gesture/button: close an open sheet first, then go to Início, then leave the app.
  useEffect(() => {
    if (!isNativeApp()) return
    let disposed = false
    let listener: { remove: () => Promise<void> } | null = null
    void CapApp.addListener('backButton', () => {
      const state = useAppStore.getState()
      if (state.sheet.open) {
        state.closeSheet()
        return
      }
      const back = new CustomEvent('favo:back', { cancelable: true })
      window.dispatchEvent(back)
      if (back.defaultPrevented) return
      if (routeRef.current !== 'home') {
        navigate('home')
        return
      }
      void CapApp.exitApp()
    }).then((handle) => {
      if (disposed) void handle.remove()
      else listener = handle
    })
    return () => {
      disposed = true
      if (listener) void listener.remove()
    }
  }, [])

  if (!ready) {
    return (
      <div className="boot">
        <BrandMark className="boot-mark" />
      </div>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="app-shell">
        <aside className="sidebar">
          <Brand />
          <nav className="side-nav" aria-label="Principal">
            {NAV.map(({ route: target, label, icon: Icon }) => {
              const active = route === target
              return (
                <button
                  key={target}
                  type="button"
                  className={`side-link ${active ? 'is-active' : ''}`}
                  onClick={() => navigate(target)}
                  aria-current={active ? 'page' : undefined}
                  data-testid={`nav-${target}`}
                >
                  {active && (
                    <motion.span
                      layoutId="side-pill"
                      className="side-pill"
                      transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                    />
                  )}
                  <Icon size={19} strokeWidth={2.1} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              )
            })}
          </nav>
          <div className="side-foot">
            <p className="side-hint">
              <kbd>N</kbd> nova despesa · <kbd>/</kbd> procurar
            </p>
            <motion.button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => openSheet()}
              whileTap={{ scale: 0.97 }}
              data-testid="sidebar-new"
            >
              <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
              Nova despesa
            </motion.button>
            <SyncChip variant="card" />
          </div>
        </aside>

        <div style={{ minWidth: 0 }}>
          <header className="mobile-topbar">
            <Brand compact />
            <SyncChip />
          </header>
          <main className="main-content">
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div key={route} custom={direction} variants={pageVariants} initial="enter" animate="center" exit="exit">
                {route === 'home' && <HomeScreen />}
                {route === 'expenses' && <ExpensesScreen />}
                {route === 'analysis' && <AnalysisScreen />}
                {route === 'settings' && <SettingsScreen />}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>

        <nav className="tabbar" aria-label="Principal">
          {NAV.slice(0, 2).map((tab) => (
            <TabItem key={tab.route} tab={tab} active={route === tab.route} />
          ))}
          <motion.button
            type="button"
            className="tab-fab fab-wrap"
            onClick={() => openSheet()}
            aria-label="Nova despesa"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.93, y: 3 }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
            data-testid="fab-new"
          >
            <span className="fab-hex">
              <Plus size={28} strokeWidth={2.6} aria-hidden="true" />
            </span>
          </motion.button>
          {NAV.slice(2).map((tab) => (
            <TabItem key={tab.route} tab={tab} active={route === tab.route} />
          ))}
        </nav>
      </div>

      <ExpenseSheet />
      <Toasts />
      {!onboarded && <Onboarding />}
    </MotionConfig>
  )
}
