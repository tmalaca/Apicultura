#!/usr/bin/env node
// Renders the source artwork for @capacitor/assets (Android launcher icons and splash)
// headlessly from the same SVG mark used by the web app.
import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const assetsDir = resolve(root, 'assets')
await mkdir(assetsDir, { recursive: true })

const MARK = (scale) => {
  const tx = -24 * scale
  const ty = -26 * scale
  return `<g transform="translate(${tx} ${ty}) scale(${scale})">
      <path d="M24 2.5 44.35 14v24L24 50 3.65 38V14Z" fill="#FFB400" stroke="#191510" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M24 13.5 34.83 19.75v12.5L24 38.5 13.17 32.25v-12.5Z" fill="#191510"/>
      <circle cx="24" cy="26" r="4.3" fill="#FFB400"/>
    </g>`
}

const HONEYCOMB = `<pattern id="comb" width="96" height="110" patternUnits="userSpaceOnUse">
    <path d="M48 4 90 28v52L48 104 6 80V28Z" fill="none" stroke="#fff6de" stroke-opacity="0.07" stroke-width="2.2"/>
  </pattern>`

function svgPage(size, inner, background = 'transparent') {
  return `<!doctype html><html><body style="margin:0;background:${background};overflow:hidden">
  <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${inner}</svg>
  </body></html>`
}

const iconOnly = svgPage(
  1024,
  `<defs>${HONEYCOMB}</defs>
   <rect width="1024" height="1024" fill="#143C2B"/>
   <rect width="1024" height="1024" fill="url(#comb)" opacity="0.7"/>
   <g transform="translate(512 512)">${MARK(10.5)}</g>`
)
const iconForeground = svgPage(1024, `<g transform="translate(512 512)">${MARK(8.4)}</g>`)
const iconBackground = svgPage(1024, `<rect width="1024" height="1024" fill="#143C2B"/>`)
const splash = svgPage(
  2732,
  `<defs>${HONEYCOMB}</defs>
   <rect width="2732" height="2732" fill="#143C2B"/>
   <rect width="2732" height="2732" fill="url(#comb)"/>
   <circle cx="1366" cy="1366" r="620" fill="#1D523C" opacity="0.55"/>
   <g transform="translate(1366 1366)">${MARK(12)}</g>`
)

const browser = await chromium.launch({ headless: true })
async function render(file, size, html) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await page.setContent(html)
  await page.screenshot({ path: resolve(assetsDir, file), omitBackground: true })
  await page.close()
}

await render('icon-only.png', 1024, iconOnly)
await render('icon-foreground.png', 1024, iconForeground)
await render('icon-background.png', 1024, iconBackground)
await render('splash.png', 2732, splash)
await render('splash-dark.png', 2732, splash)
await browser.close()
console.log('Android source assets written to assets/')
