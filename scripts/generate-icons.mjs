#!/usr/bin/env node
// Renders the PWA icons headlessly from one SVG source, so they stay on-brand.
import { chromium } from 'playwright'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const publicDir = resolve(root, 'public')
await mkdir(resolve(publicDir, 'icons'), { recursive: true })

function iconHtml(size, { rounded = true, scale = 5.6 } = {}) {
  const radius = rounded ? 112 : 0
  const tx = 256 - 24 * scale
  const ty = 256 - 26 * scale
  return `<!doctype html><html><body style="margin:0;background:transparent">
  <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <rect width="512" height="512" rx="${radius}" fill="#173F2F"/>
    <circle cx="392" cy="120" r="150" fill="#FFC53D" opacity="0.14"/>
    <g transform="translate(${tx} ${ty}) scale(${scale})">
      <path d="M24 2.5 44.35 14v24L24 50 3.65 38V14Z" fill="#FFB703" stroke="#211A10" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M24 13.5 34.83 19.75v12.5L24 38.5 13.17 32.25v-12.5Z" fill="#211A10"/>
      <circle cx="24" cy="26" r="4.3" fill="#FFB703"/>
    </g>
  </svg></body></html>`
}

const browser = await chromium.launch({ headless: true })
async function render(file, size, options) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await page.setContent(iconHtml(size, options))
  await page.screenshot({ path: resolve(publicDir, file), omitBackground: true })
  await page.close()
}

await render('icons/icon-192.png', 192)
await render('icons/icon-512.png', 512)
await render('icons/icon-maskable.png', 512, { rounded: false, scale: 4.4 })
await render('apple-touch-icon.png', 180, { rounded: false, scale: 5.4 })
await browser.close()

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="15" fill="#173F2F"/>
  <g transform="translate(10.4 8.4) scale(0.9)">
    <path d="M24 2.5 44.35 14v24L24 50 3.65 38V14Z" fill="#FFB703" stroke="#211A10" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M24 13.5 34.83 19.75v12.5L24 38.5 13.17 32.25v-12.5Z" fill="#211A10"/>
    <circle cx="24" cy="26" r="4.3" fill="#FFB703"/>
  </g>
</svg>`
await writeFile(resolve(publicDir, 'favicon.svg'), favicon)
console.log('Icons written to public/')
