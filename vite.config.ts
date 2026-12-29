import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages serves the repo under /Apicultura/; local dev stays at /.
export default defineConfig(() => {
  // `vite build` and `vite preview` run with NODE_ENV=production; `vite dev` does not.
  const base = process.env.BASE_PATH ?? (process.env.NODE_ENV === 'production' ? '/Apicultura/' : '/')
  return {
    base,
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        // Registered from main.tsx only on the web; the native APK does not use a service worker.
        injectRegister: null,
        includeAssets: ['favicon.svg', 'apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable.png'],
        manifest: {
          name: 'Favo — Despesas do apiário',
          short_name: 'Favo',
          description: 'Regista as despesas do apiário num toque e mantém o teu Excel no Google Drive em dia.',
          lang: 'pt-PT',
          start_url: '.',
          scope: '.',
          display: 'standalone',
          orientation: 'portrait-primary',
          background_color: '#FFF8E9',
          theme_color: '#173F2F',
          icons: [
            { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icons/icon-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
          ]
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
          maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
          navigateFallback: 'index.html'
        }
      })
    ],
    build: {
      target: 'es2022',
      chunkSizeWarningLimit: 1600
    },
    test: {
      include: ['tests/unit/**/*.test.ts'],
      environment: 'node'
    }
  }
})
