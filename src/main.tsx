import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/schibsted-grotesk'
import './ui/styles/tokens.css'
import './ui/styles/base.css'
import './ui/styles/components.css'
import './ui/styles/controls.css'
import './ui/styles/widgets.css'
import './ui/styles/bits.css'
import './ui/styles/screens.css'
import './ui/styles/analysis.css'
import './ui/styles/settings.css'
import './ui/styles/expense-form.css'
import './ui/styles/onboarding.css'
import './ui/styles/drilldown.css'
import './ui/styles/profiles.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { isNativeApp } from './ui/lib/platform'
import { App } from './ui/App'

// The service worker caches the PWA for offline use in the browser. Inside the APK the
// assets are already bundled, and a stale cache would hide app updates shipped with a new APK.
if (!isNativeApp()) {
  void import('virtual:pwa-register').then(({ registerSW }) => registerSW({ immediate: true }))
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
