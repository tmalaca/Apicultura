import '@fontsource-variable/archivo/wdth.css'
import '@fontsource-variable/schibsted-grotesk'
import './ui/styles/tokens.css'
import './ui/styles/base.css'
import './ui/styles/components.css'
import './ui/styles/bits.css'
import './ui/styles/screens.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './ui/App'

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>
)
