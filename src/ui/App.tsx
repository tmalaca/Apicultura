import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { ChartPie, House, List, Plus, Settings2, type LucideIcon } from 'lucide-react'
import { useEffect } from 'react'
import { useAppStore } from '../state/store'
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

function TabItem({ tab, active }: { tab: NavItem; active: boolean }) {
  const Icon = tab.icon
  return (
    <button
      type="button"
      className={`tab-item ${active ? 'is-active' : ''}`}
      onClick={() => navigate(tab.route)}
      aria-current={active ? 'page' : undefined}
      data-testid={`tab-${tab.route}`}
    >
      <span className="tab-ico">
        {active && (
          <motion.span
            layoutId="tab-blob"
            className="tab-ico-blob"
            transition={{ type: 'spring', stiffness: 500, damping: 36 }}
          />
        )}
        <Icon size={20} strokeWidth={2.2} aria-hidden="true" />
      </span>
      <span>{tab.label}</span>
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

  useEffect(() => {
    void init()
  }, [init])

  useEffect(() => {
    applyTheme(theme)
  }, [theme])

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
                  <Icon size={19} aria-hidden="true" />
                  <span>{label}</span>
                </button>
              )
            })}
          </nav>
          <div className="side-foot">
            <button type="button" className="btn btn-primary btn-block" onClick={() => openSheet()} data-testid="sidebar-new">
              <Plus size={18} aria-hidden="true" />
              Nova despesa
            </button>
            <SyncChip variant="card" />
          </div>
        </aside>

        <div style={{ minWidth: 0 }}>
          <header className="mobile-topbar">
            <Brand compact />
            <SyncChip />
          </header>
          <main className="main-content">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={route}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6, transition: { duration: 0.16, ease: [0.7, 0, 0.84, 0] } }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
              >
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
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.92 }}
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
