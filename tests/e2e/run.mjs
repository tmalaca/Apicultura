// Headless end-to-end verification of Favo: quick-add, edit, delete/undo, import,
// local export, full two-way sync against a simulated Google Drive, offline queue,
// dark theme, desktop layout, reduced motion, and visual screenshots.
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdir, readFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MockDrive, editStoredWorkbook, installGoogleMocks, readExpenseRows, readWorkbook } from './mockDrive.mjs'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const shotsDir = resolve(root, 'verification')
await mkdir(shotsDir, { recursive: true })
const PORT = Number(process.env.E2E_PORT || 4174)
const BASE = `http://localhost:${PORT}/Apicultura/`
const FIXTURE = resolve(shotsDir, 'despesas-exemplo.xlsx')
const FILE_NAME = 'Favo - Despesas.xlsx'
const FIXED_TIME = new Date('2026-12-29T15:00:00.000Z')

const delay = (ms) => new Promise((r) => setTimeout(r, ms))
let failed = 0
function check(name, condition, detail = '') {
  if (condition) {
    console.log(`  ok  ${name}`)
  } else {
    failed += 1
    console.error(`FAIL  ${name}${detail ? ` — ${detail}` : ''}`)
  }
}
async function waitFor(fn, { timeout = 15000, interval = 150, label = 'condição' } = {}) {
  const start = Date.now()
  let last
  while (Date.now() - start < timeout) {
    try {
      last = await fn()
      if (last) return last
    } catch (error) {
      last = error
    }
    await delay(interval)
  }
  throw new Error(`Tempo esgotado à espera de ${label}: ${last instanceof Error ? last.message : JSON.stringify(last)}`)
}

let server = null
if (!process.env.E2E_NO_SERVER) {
  server = spawn('npx', ['vite', 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: root,
    stdio: 'ignore',
    detached: false
  })
  await waitFor(
    async () => {
      try {
        const response = await fetch(BASE)
        return response.ok
      } catch {
        return false
      }
    },
    { timeout: 30000, label: 'servidor de pré-visualização' }
  )
}

const browser = await chromium.launch({ headless: true })
const errors = []
function track(page, label) {
  page.on('pageerror', (error) => errors.push(`[${label}] pageerror: ${error.message}`))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`[${label}] console.error: ${message.text()}`)
  })
}
async function openApp(context, label) {
  const page = await context.newPage()
  track(page, label)
  await page.clock.install({ time: FIXED_TIME })
  await page.goto(BASE, { waitUntil: 'networkidle' })
  return page
}
async function shot(page, name) {
  await page.screenshot({ path: resolve(shotsDir, name) })
}
const text = async (page, selector) => ((await page.locator(selector).first().textContent()) ?? '').replace(/\s+/g, ' ').trim()
const clippedFavoLabels = (page) =>
  page.locator('.hex-label').evaluateAll((els) =>
    els
      .map((el) => {
        const shape = el.closest('.hex-shape')
        const s = shape.getBoundingClientRect()
        const range = document.createRange()
        range.selectNodeContents(el)
        const t = range.getBoundingClientRect()
        const halfWidth = (y) => {
          if (y < 0 || y > 1) return 0
          if (y < 0.24) return (y / 0.24) * 0.46
          if (y <= 0.76) return 0.46
          return 0.46 * ((1 - y) / 0.24)
        }
        const allowed = Math.min(halfWidth((t.top - s.top) / s.height), halfWidth((t.bottom - s.top) / s.height)) * s.width
        const textHalf = Math.max(
          Math.abs(t.left - (s.left + s.width / 2)),
          Math.abs(t.right - (s.left + s.width / 2))
        )
        return textHalf - allowed > 0.5 ? el.textContent : null
      })
      .filter(Boolean)
  )
const chipKind = (page) => page.locator('[data-testid="sync-chip"]').first().getAttribute('data-sync-kind')

async function addViaQuick(page, { testid, amount, description, quantity }) {
  await page.locator(`[data-testid="quick-${testid}"]`).click()
  await page.waitForSelector('[data-testid="expense-sheet"]')
  await page.waitForTimeout(450)
  await page.fill('[data-testid="amount-input"]', amount)
  if (quantity) await page.getByRole('button', { name: quantity, exact: true }).click()
  if (description) await page.fill('[data-testid="description-input"]', description)
  await page.click('[data-testid="save-expense"]')
  await page.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
}

async function addViaFab(page, { categoryId, amount, description }) {
  await page.click('[data-testid="fab-new"]')
  await page.waitForSelector('[data-testid="expense-sheet"]')
  await page.waitForTimeout(450)
  await page.waitForSelector(`[data-testid="cat-pick-${categoryId}"]`)
  await page.click(`[data-testid="cat-pick-${categoryId}"]`)
  await page.fill('[data-testid="amount-input"]', amount)
  if (description) await page.fill('[data-testid="description-input"]', description)
  await page.click('[data-testid="save-expense"]')
  await page.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
}

const driveRows = async (file) => readExpenseRows(await readWorkbook(file.bytes)).rows.map((r) => r.values)

try {
  // ---------------------------------------------------------------- mobile, light
  console.log('\nTelemóvel (390×844) · verificações funcionais')
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'pt-PT',
    timezoneId: 'Europe/Lisbon'
  })
  const drive = new MockDrive()
  await installGoogleMocks(mobile, drive)
  const page = await openApp(mobile, 'mobile')

  await page.waitForSelector('[data-testid="onboarding"]')
  await page.waitForTimeout(900)
  await shot(page, '01-onboarding-mobile-light.png')
  await page.click('[data-testid="profile-apiario"]')
  await page.click('[data-testid="onboarding-start"]')
  await page.waitForSelector('[data-testid="home-screen"]')
  await page.waitForTimeout(1100)
  check('onboarding fecha e o início aparece', (await page.locator('[data-testid="onboarding"]').count()) === 0)
  await shot(page, '02-home-empty-mobile-light.png')

  await addViaQuick(page, { testid: 'acucar', amount: '25,50', description: 'Saco de açúcar 25 kg' })
  await page.waitForFunction(() => document.querySelector('[data-testid="month-total"]')?.textContent?.includes('25,50'))
  check('atalho Açúcar guarda 25,50 € e atualiza o total do mês', true)
  check('despesa aparece em Últimas despesas', (await page.locator('[data-testid="recent-list"] [data-testid="expense-row"]').count()) === 1)
  await page.waitForTimeout(700)
  await shot(page, '03-home-one-mobile-light.png')

  await page.locator('[data-testid="recent-list"] [data-testid="expense-row"]').first().click()
  await page.waitForSelector('[data-testid="expense-sheet"]')
  await page.waitForTimeout(450)
  await page.fill('[data-testid="amount-input"]', '26,00')
  await page.click('[data-testid="save-expense"]')
  await page.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  await page.waitForFunction(() => document.querySelector('[data-testid="month-total"]')?.textContent?.includes('26,00'))
  check('editar uma despesa existente atualiza o total (26,00 €)', true)

  // Repeat today + toast raised above the open sheet
  await page.locator('[data-testid="recent-list"] [data-testid="expense-row"]').first().click()
  await page.waitForSelector('[data-testid="expense-sheet"]')
  await page.waitForTimeout(400)
  check(
    'com o formulário aberto os toasts sobem para o topo',
    ((await page.locator('[data-testid="toasts"]').getAttribute('class')) ?? '').includes('is-raised')
  )
  await shot(page, '03a-edit-sheet-mobile-light.png')
  await page.click('[data-testid="repeat-expense"]')
  await page.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  await page.waitForFunction(() => document.querySelector('[data-testid="month-total"]')?.textContent?.includes('52,00'))
  const repeatToast = ((await page.locator('[data-testid="toast"]').last().textContent()) ?? '').replace(/\s+/g, ' ').trim()
  check(
    'Repetir hoje duplica a despesa com a data de hoje (52,00 €) e oferece Anular',
    repeatToast.includes('Repetida hoje') && repeatToast.includes('26,00'),
    repeatToast
  )
  check('com o formulário fechado os toasts voltam ao fundo', !((await page.locator('[data-testid="toasts"]').getAttribute('class')) ?? '').includes('is-raised'))
  await page.getByRole('button', { name: 'Anular' }).last().click()
  await page.waitForFunction(() => document.querySelector('[data-testid="month-total"]')?.textContent?.includes('26,00'))
  check('Anular remove a cópia repetida (total volta a 26,00 €)', (await page.locator('[data-testid="recent-list"] [data-testid="expense-row"]').count()) === 1)
  await waitFor(async () => !(await page.locator('[data-testid="toast"]', { hasText: 'Despesa apagada' }).count()), {
    timeout: 6000,
    label: 'toast da anulação desaparece'
  })

  await page.click('[data-testid="fab-new"]')
  await page.waitForSelector('[data-testid="expense-sheet"]')
  await page.waitForTimeout(450)
  await page.click('[data-testid="save-expense"]')
  check('guardar sem categoria mostra erro de validação', (await text(page, '[data-testid="expense-error"]')).includes('categoria'))
  await shot(page, '04-sheet-validation-mobile-light.png')
  await page.waitForSelector('[data-testid="cat-pick-cera"]')
  await page.click('[data-testid="cat-pick-cera"]')
  await page.fill('[data-testid="amount-input"]', '12')
  await page.fill('[data-testid="description-input"]', 'Lâminas de cera')
  await page.waitForTimeout(250)
  await shot(page, '05-sheet-mobile-light.png')
  await page.click('[data-testid="save-expense"]')
  await page.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  await page.waitForFunction(() => document.querySelector('[data-testid="month-total"]')?.textContent?.includes('38,00'))
  check('nova despesa pelo botão + (Cera, 12 €) soma ao total (38,00 €)', true)

  await page.getByRole('button', { name: /Editar Lâminas de cera/ }).click()
  await page.waitForSelector('[data-testid="expense-sheet"]')
  await page.waitForTimeout(400)
  await page.click('[data-testid="delete-expense"]')
  await page.click('[data-testid="confirm-delete"]')
  await page.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  await page.waitForSelector('[data-testid="toast"]')
  const deleteToast = ((await page.locator('[data-testid="toast"]').last().textContent()) ?? '').replace(/\s+/g, ' ').trim()
  check('apagar mostra toast com "Anular"', deleteToast.includes('Despesa apagada') && deleteToast.includes('Anular'), deleteToast)
  await page.getByRole('button', { name: 'Anular' }).click()
  await page.waitForFunction(() => document.querySelector('[data-testid="month-total"]')?.textContent?.includes('38,00'))
  check('Anular repõe a despesa apagada (total volta a 38,00 €)', true)

  await page.click('[data-testid="tab-expenses"]')
  await page.waitForSelector('[data-testid="expenses-screen"]')
  await page.waitForTimeout(600)
  check(
    'lista mostra 2 despesas e 38,00 €',
    (await text(page, '[data-testid="expenses-count"]')).includes('2 despesas · 38,00 €'),
    await text(page, '[data-testid="expenses-count"]')
  )
  await shot(page, '06-expenses-mobile-light.png')
  await page.fill('[data-testid="expenses-search"]', 'cera')
  await page.waitForTimeout(350)
  check('pesquisa filtra por descrição', (await page.locator('[data-testid="expense-row"]').count()) === 1)
  await page.fill('[data-testid="expenses-search"]', '')

  // Import an arbitrary Excel
  await page.click('[data-testid="tab-settings"]')
  await page.waitForSelector('[data-testid="settings-screen"]')
  await page.waitForTimeout(500)
  await shot(page, '07-settings-mobile-light.png')
  await page.click('[data-testid="open-import"]')
  await page.waitForSelector('[data-testid="import-dialog"]')
  await page.setInputFiles('[data-testid="import-file-input"]', FIXTURE)
  await page.waitForSelector('[data-testid="import-summary"]')
  await page.waitForTimeout(300)
  const summary = await text(page, '[data-testid="import-summary"]')
  check('import deteta 16 despesas e a categoria nova Pólen', summary.includes('16 despesas prontas a importar') && summary.includes('Pólen'), summary)
  check(
    'mapeamento automático escolhe Data, Categoria e Valor',
    (await page.locator('[data-testid="import-map-date"]').inputValue()) === '0' &&
      (await page.locator('[data-testid="import-map-category"]').inputValue()) === '1' &&
      (await page.locator('[data-testid="import-map-total"]').inputValue()) === '5'
  )
  await shot(page, '08-import-dialog-mobile-light.png')
  await page.click('[data-testid="import-confirm"]')
  await page.waitForSelector('[data-testid="import-dialog"]', { state: 'detached' })
  await waitFor(async () => (await page.locator('[data-testid="toast"]').last().textContent())?.includes('16 despesas importadas'), {
    label: 'toast da importação'
  })
  check('toast confirma "16 despesas importadas"', true)
  check(
    'categoria nova Pólen aparece nas categorias',
    (await page.locator('[data-testid="settings-categories"] .cat-row-name', { hasText: 'Pólen' }).count()) === 1
  )
  await page.waitForTimeout(4600) // let the toast leave before the clean captures
  await page.click('[data-testid="tab-expenses"]')
  await page.waitForSelector('[data-testid="expenses-screen"]')
  await page.waitForTimeout(700)
  const countText = await text(page, '[data-testid="expenses-count"]')
  check('lista passa a ter 18 despesas e 525,10 €', countText.includes('18 despesas · 525,10 €'), countText)

  await page.click('[data-testid="tab-analysis"]')
  await page.waitForSelector('[data-testid="analysis-screen"]')
  await page.waitForTimeout(1500)
  const analysisTotal = await text(page, '[data-testid="analysis-total"]')
  check('análise de dezembro soma 258,30 €', analysisTotal.includes('258,30'), analysisTotal)
  const apiaryText = await text(page, '[data-testid="apiary-breakdown"]')
  check('análise mostra gastos por apiário (Serra, 190,60 €)', apiaryText.includes('Serra') && apiaryText.includes('190,60'), apiaryText)
  await shot(page, '09-analysis-mobile-light.png')
  await page.locator('.legend-row').first().click()
  await page.waitForTimeout(500)
  await shot(page, '10-analysis-highlight-mobile-light.png')
  await page.click('[data-testid="category-drill"]')
  await page.waitForSelector('[data-testid="expenses-screen"]')
  await page.waitForTimeout(500)
  const drilled = await text(page, '[data-testid="expenses-count"]')
  check(
    'a análise leva às despesas da categoria e do mês escolhido (2 despesas · 50,90 €)',
    drilled.includes('2 despesas · 50,90 €'),
    drilled
  )
  check('o filtro de categoria vem preenchido', (await page.locator('[data-testid="expenses-category-filter"]').inputValue()) === 'Açúcar')
  const drillRange = await text(page, '[data-testid="expenses-range-chip"]')
  check('o período da análise vem escrito no filtro (dezembro 2026)', drillRange.includes('dezembro 2026'), drillRange)
  await shot(page, '10b-drill-category-mobile-light.png')
  await page.click('[data-testid="expenses-clear-filters"]')
  await page.waitForTimeout(400)
  const cleared = await text(page, '[data-testid="expenses-count"]')
  check('limpar filtros volta a mostrar todas as despesas', cleared.includes('18 despesas'), cleared)
  check('limpar filtros remove também o período', (await page.locator('[data-testid="expenses-range-chip"]').count()) === 0)

  // Google Drive connect + first upload
  console.log('\nGoogle Drive simulado · sincronização nos dois sentidos')
  await page.click('[data-testid="tab-settings"]')
  await page.waitForSelector('[data-testid="settings-screen"]')
  await page.fill('[data-testid="client-id-input"]', 'test-client.apps.googleusercontent.com')
  await page.click('[data-testid="client-id-save"]')
  await page.waitForSelector('[data-testid="connect-drive"]:not([disabled])')
  await page.click('[data-testid="connect-drive"]')
  await page.waitForSelector('[data-testid="drive-email"]')
  await waitFor(() => drive.fileNamed(FILE_NAME), { label: 'criação do ficheiro no Drive' })
  const file = drive.fileNamed(FILE_NAME)
  check(
    'ligar ao Google Drive cria "Favo - Despesas.xlsx" e mostra a conta ligada',
    (await text(page, '[data-testid="drive-email"]')) === 'apicultora@example.com',
    await text(page, '[data-testid="drive-email"]')
  )
  check('o ficheiro enviado é um .xlsx válido', file.bytes.subarray(0, 2).toString() === 'PK')
  const uploaded = await readWorkbook(file.bytes)
  const parsedUpload = readExpenseRows(uploaded)
  check('o Excel no Drive tem as 18 despesas', parsedUpload.rows.length === 18, `linhas=${parsedUpload.rows.length}`)
  check(
    'o Excel traz as folhas Resumo, Categorias e Instruções',
    ['Despesas', 'Resumo', 'Categorias', 'Instruções'].every((name) => uploaded.getWorksheet(name))
  )
  check('a folha Resumo tem fórmulas SUMIFS vivas', JSON.stringify(uploaded.getWorksheet('Resumo').getCell('B5').value).includes('SUMIFS'))
  check('o Excel tem a despesa local "Lâminas de cera"', parsedUpload.rows.some((r) => r.values['Descrição'] === 'Lâminas de cera'))
  await waitFor(async () => (await chipKind(page)) === 'synced', { label: 'chip "Em dia"' })
  await page.waitForTimeout(4600)
  await shot(page, '11-settings-drive-mobile-light.png')

  // Edit in Excel: change a total and append a row without ID
  file.bytes = await editStoredWorkbook(file, (sheet) => {
    let target = 0
    sheet.eachRow((row, n) => {
      if (n > 1 && row.getCell(4).value === 'Saco de açúcar 25 kg' && row.getCell(8).value === 24.9) target = n
    })
    if (target === 0) throw new Error('linha da fixture não encontrada no Excel do Drive')
    sheet.getCell(`H${target}`).value = 29.9
    const r = sheet.rowCount + 1
    sheet.getCell(`B${r}`).value = new Date(Date.UTC(2026, 11, 27))
    sheet.getCell(`B${r}`).numFmt = 'dd/mm/yyyy'
    sheet.getCell(`C${r}`).value = 'Pólen'
    sheet.getCell(`D${r}`).value = 'Cera de opérculo'
    sheet.getCell(`H${r}`).value = 13.5
  })
  drive.bumpModifiedTime(file)
  const beforePull = drive.requests.length
  await page.click('[data-testid="sync-chip"]')
  await waitFor(() => drive.requests.slice(beforePull).some((r) => r.includes('alt=media')), { label: 'download após edição no Excel' })
  await waitFor(async () => (await chipKind(page)) === 'synced', { label: 'fim da sincronização de leitura' })
  await page.waitForTimeout(900)
  await page.click('[data-testid="tab-expenses"]')
  await page.waitForSelector('[data-testid="expenses-screen"]')
  await page.waitForTimeout(600)
  const afterPull = await text(page, '[data-testid="expenses-count"]')
  check('edição e linha nova no Excel entram na app (19 despesas · 543,60 €)', afterPull.includes('19 despesas · 543,60 €'), afterPull)
  await page.fill('[data-testid="expenses-search"]', 'opérculo')
  await page.waitForTimeout(400)
  check('a linha nova "Cera de opérculo" aparece com 13,50 €', (await text(page, '[data-testid="expense-row"]')).includes('13,50 €'))
  await page.fill('[data-testid="expenses-search"]', '')
  await page.waitForTimeout(300)
  const rowsAfterPull = await driveRows(file)
  const editedRow = rowsAfterPull.find((r) => r['Descrição'] === 'Saco de açúcar 25 kg' && r['Total (€)'] === 29.9)
  const newRow = rowsAfterPull.find((r) => r['Descrição'] === 'Cera de opérculo')
  check('a alteração de total no Excel (29,90 €) ficou refletida e com ID', Boolean(editedRow && editedRow.ID))
  check('a linha acrescentada à mão recebeu um ID no Excel', Boolean(newRow && typeof newRow.ID === 'string' && newRow.ID.length > 10), JSON.stringify(newRow?.ID))
  check(
    'linha manual ficou com a categoria Pólen e total 13,5',
    newRow?.['Categoria'] === 'Pólen' && newRow?.['Total (€)'] === 13.5
  )

  // Local add → auto sync to Drive
  await page.click('[data-testid="tab-home"]')
  await page.waitForSelector('[data-testid="home-screen"]')
  await page.waitForTimeout(500)
  await addViaQuick(page, { testid: 'material', amount: '7,25', description: 'Arame galvanizado' })
  await waitFor(async () => (await driveRows(file)).some((r) => r['Descrição'] === 'Arame galvanizado'), { label: 'envio automático para o Drive' })
  check('registo no telemóvel chega sozinho ao Excel no Drive (7,25 €)', true)
  const pushed = (await driveRows(file)).find((r) => r['Descrição'] === 'Arame galvanizado')
  check('a linha enviada leva ID, categoria Material e total 7,25', Boolean(pushed?.ID) && pushed?.['Categoria'] === 'Material' && pushed?.['Total (€)'] === 7.25)
  await waitFor(async () => (await chipKind(page)) === 'synced', { label: 'chip "Em dia" após envio' })

  // Local delete → removed from Drive
  await page.click('[data-testid="tab-expenses"]')
  await page.waitForSelector('[data-testid="expenses-screen"]')
  await page.waitForTimeout(400)
  await page.fill('[data-testid="expenses-search"]', 'arame')
  await page.waitForTimeout(350)
  await page.getByRole('button', { name: /Editar Arame galvanizado/ }).click()
  await page.waitForSelector('[data-testid="expense-sheet"]')
  await page.waitForTimeout(400)
  await page.click('[data-testid="delete-expense"]')
  await page.click('[data-testid="confirm-delete"]')
  await page.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  await waitFor(async () => !(await driveRows(file)).some((r) => r['Descrição'] === 'Arame galvanizado'), { label: 'remoção no Excel do Drive' })
  check('apagar no telemóvel remove a linha do Excel no Drive', true)
  await waitFor(async () => (await chipKind(page)) === 'synced', { label: 'chip "Em dia" após apagar' })
  await page.fill('[data-testid="expenses-search"]', '')
  await page.waitForTimeout(300)

  // Offline queue
  console.log('\nSem rede · fila offline')
  await mobile.setOffline(true)
  await waitFor(async () => (await chipKind(page)) === 'offline', { label: 'chip offline' })
  check('sem rede o chip mostra "Sem rede"', (await text(page, '[data-testid="sync-chip"]')).includes('Sem rede'))
  await page.click('[data-testid="tab-home"]')
  await page.waitForSelector('[data-testid="home-screen"]')
  await page.waitForTimeout(450)
  await addViaFab(page, { categoryId: 'outros', amount: '5,00', description: 'Teste offline' })
  await waitFor(async () => (await chipKind(page)) === 'offline', { label: 'chip offline com pendentes' })
  const offlineChip = await text(page, '[data-testid="sync-chip"]')
  check('registo offline fica pendente no chip', offlineChip.includes('por sincronizar'), offlineChip)
  await page.waitForTimeout(600)
  await shot(page, '12-home-offline-mobile-light.png')
  await mobile.setOffline(false)
  await waitFor(async () => (await driveRows(file)).some((r) => r['Descrição'] === 'Teste offline'), { label: 'envio ao voltar a rede' })
  check('ao voltar a rede sincroniza sozinho a despesa offline', true)
  await waitFor(async () => (await chipKind(page)) === 'synced', { label: 'chip "Em dia" depois do offline' })

  // Dark theme screenshots (mobile)
  await page.click('[data-testid="tab-settings"]')
  await page.waitForSelector('[data-testid="settings-screen"]')
  await page.click('[data-testid="theme-night"]')
  await page.waitForTimeout(500)
  check('tema Noite aplica data-theme="night"', (await page.evaluate(() => document.documentElement.dataset.theme)) === 'night')
  await shot(page, '13-settings-mobile-dark.png')
  await page.click('[data-testid="tab-home"]')
  await page.waitForSelector('[data-testid="home-screen"]')
  await page.waitForTimeout(1400)
  await shot(page, '14-home-mobile-dark.png')
  await page.click('[data-testid="tab-analysis"]')
  await page.waitForSelector('[data-testid="analysis-screen"]')
  await page.waitForTimeout(1500)
  await shot(page, '15-analysis-mobile-dark.png')
  await page.click('[data-testid="tab-settings"]')
  await page.waitForSelector('[data-testid="settings-screen"]')
  await page.click('[data-testid="theme-day"]')
  await page.waitForTimeout(300)
  await mobile.close()

  // ---------------------------------------------------------------- desktop, light
  console.log('\nComputador (1440×900) · verificações visuais')
  const desktop = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    locale: 'pt-PT',
    timezoneId: 'Europe/Lisbon'
  })
  const dpage = await openApp(desktop, 'desktop')
  await dpage.waitForSelector('[data-testid="onboarding"]')
  await dpage.waitForTimeout(800)
  await dpage.click('[data-testid="profile-apiario"]')
  await dpage.click('[data-testid="onboarding-start"]')
  await dpage.waitForSelector('[data-testid="home-screen"]')
  await dpage.waitForTimeout(700)
  await shot(dpage, '16-home-empty-desktop-light.png')
  await dpage.click('[data-testid="sidebar-new"]')
  await dpage.waitForSelector('[data-testid="expense-sheet"]')
  await dpage.waitForTimeout(500)
  await dpage.waitForSelector('[data-testid="cat-pick-acucar"]')
  await dpage.click('[data-testid="cat-pick-acucar"]')
  await dpage.fill('[data-testid="amount-input"]', '24,90')
  await dpage.fill('[data-testid="description-input"]', 'Saco de açúcar 25 kg')
  await dpage.waitForTimeout(300)
  await shot(dpage, '17-sheet-desktop-light.png')
  check(
    'o formulário é um diálogo nomeado e modal',
    await dpage.evaluate(() => {
      const dialog = document.querySelector('[role="dialog"]')
      return Boolean(dialog && dialog.getAttribute('aria-modal') === 'true' && dialog.getAttribute('aria-labelledby'))
    })
  )
  await dpage.keyboard.press('Escape')
  await dpage.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  check('Escape fecha o formulário no computador', true)
  check(
    'ao fechar, o foco volta ao botão que abriu o formulário',
    (await dpage.evaluate(() => document.activeElement?.getAttribute('data-testid'))) === 'sidebar-new'
  )

  await dpage.click('[data-testid="nav-settings"]')
  await dpage.waitForSelector('[data-testid="settings-screen"]')
  await dpage.click('[data-testid="open-import"]')
  await dpage.waitForSelector('[data-testid="import-dialog"]')
  await dpage.setInputFiles('[data-testid="import-file-input"]', FIXTURE)
  await dpage.waitForSelector('[data-testid="import-summary"]')
  await dpage.waitForTimeout(500)
  await shot(dpage, '18-import-dialog-desktop-light.png')
  await dpage.click('[data-testid="import-confirm"]')
  await dpage.waitForSelector('[data-testid="import-dialog"]', { state: 'detached' })
  await dpage.waitForTimeout(4600)

  // Quick-fill with history: frequent totals, supplier and apiary suggestions
  await dpage.click('[data-testid="sidebar-new"]')
  await dpage.waitForSelector('[data-testid="expense-sheet"]')
  await dpage.waitForTimeout(450)
  await dpage.waitForSelector('[data-testid="cat-pick-acucar"]')
  await dpage.click('[data-testid="cat-pick-acucar"]')
  await dpage.waitForTimeout(300)
  const presetsText = await text(dpage, '[data-testid="amount-presets"]')
  check('o formulário sugere os últimos valores da categoria (24,90 €)', presetsText.includes('24,90 €'), presetsText)
  await dpage.locator('[data-testid="amount-presets"] button', { hasText: '24,90 €' }).click()
  check('tocar num valor habitual preenche o valor', (await dpage.locator('[data-testid="amount-input"]').inputValue()) === '24,9')
  await dpage.getByRole('button', { name: 'Quantidade, preço unitário, fornecedor e notas' }).click()
  await dpage.waitForTimeout(400)
  const supplierOpts = await dpage.locator('#favo-supplier-options option').evaluateAll((els) => els.map((e) => e.value))
  const apiaryOpts = await dpage.locator('#favo-apiary-options option').evaluateAll((els) => els.map((e) => e.value))
  check(
    'fornecedor e apiário sugerem valores do histórico',
    supplierOpts.includes('AgroLoja') && apiaryOpts.includes('Serra'),
    `${supplierOpts.join('|')} / ${apiaryOpts.join('|')}`
  )
  await shot(dpage, '17b-sheet-presets-desktop-light.png')
  await dpage.keyboard.press('Escape')
  await dpage.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })

  // Desktop shortcuts: N opens a new expense, / jumps to Despesas with search focused
  await dpage.keyboard.press('n')
  await dpage.waitForSelector('[data-testid="expense-sheet"]')
  check('atalho N abre uma nova despesa no computador', true)
  await dpage.keyboard.press('Escape')
  await dpage.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  await dpage.keyboard.press('/')
  await dpage.waitForSelector('[data-testid="expenses-screen"]')
  await waitFor(async () => (await dpage.evaluate(() => document.activeElement?.getAttribute('data-testid'))) === 'expenses-search', {
    label: 'foco na pesquisa com /'
  })
  check('atalho / abre Despesas com a pesquisa focada', true)
  await dpage.keyboard.type('agroloja')
  await dpage.waitForTimeout(300)
  check('escrever na pesquisa filtra por fornecedor (4 despesas)', (await dpage.locator('[data-testid="expense-row"]').count()) === 4)
  await dpage.fill('[data-testid="expenses-search"]', '')

  await dpage.click('[data-testid="nav-home"]')
  await dpage.waitForSelector('[data-testid="home-screen"]')
  await dpage.waitForTimeout(1500)
  check(
    'início no computador mostra o total de dezembro (220,30 €)',
    (await text(dpage, '[data-testid="month-total"]')).includes('220,30'),
    await text(dpage, '[data-testid="month-total"]')
  )
  const paceText = await text(dpage, '[data-testid="month-pace"]')
  check(
    'início mostra o ritmo do mês (média diária e projeção)',
    paceText.includes('7,60 €/dia') && paceText.includes('235,49 €'),
    paceText
  )
  await shot(dpage, '19-home-desktop-light.png')
  await dpage.screenshot({ path: resolve(shotsDir, '19b-home-desktop-light-full.png'), fullPage: true })
  const homeDrillHref = (await dpage.locator('[data-testid="home-category-drill"]').first().getAttribute('href')) ?? ''
  check(
    'cada categoria do início abre as despesas desse mês',
    homeDrillHref.includes('category=Material') &&
      homeDrillHref.includes('from=2026-12-01') &&
      homeDrillHref.includes('to=2026-12-31'),
    homeDrillHref
  )
  await dpage.locator('[data-testid="home-category-drill"]').first().click()
  await dpage.waitForSelector('[data-testid="expenses-screen"]')
  await dpage.waitForTimeout(500)
  const homeDrilled = await text(dpage, '[data-testid="expenses-count"]')
  check(
    'a categoria do início leva às despesas filtradas desse mês (1 despesa · 46,00 €)',
    homeDrilled.includes('1 despesa · 46,00 €'),
    homeDrilled
  )
  check(
    'o filtro de categoria e o período vem preenchidos',
    (await dpage.locator('[data-testid="expenses-category-filter"]').inputValue()) === 'Material' &&
      (await text(dpage, '[data-testid="expenses-range-chip"]')).includes('dezembro 2026')
  )
  await dpage.click('[data-testid="expenses-clear-filters"]')
  await dpage.waitForTimeout(400)
  check(
    'limpar filtros tira categoria e período',
    (await dpage.locator('[data-testid="expenses-range-chip"]').count()) === 0 &&
      (await text(dpage, '[data-testid="expenses-count"]')).includes('16 despesas')
  )
  await dpage.click('[data-testid="nav-expenses"]')
  await dpage.waitForSelector('[data-testid="expenses-screen"]')
  await dpage.waitForTimeout(600)
  await shot(dpage, '20-expenses-desktop-light.png')
  await dpage.selectOption('[data-testid="expenses-sort"]', 'amount-desc')
  await dpage.waitForTimeout(500)
  const topExpense = await text(dpage, '[data-testid="expense-row"]')
  check(
    'ordenar por maior valor põe a despesa mais cara primeiro (Fato de apicultor, 68,00 €)',
    topExpense.includes('Fato de apicultor') && topExpense.includes('68,00 €'),
    topExpense
  )
  await dpage.selectOption('[data-testid="expenses-sort"]', 'amount-asc')
  await dpage.waitForTimeout(400)
  const cheapExpense = await text(dpage, '[data-testid="expense-row"]')
  check('ordenar por menor valor põe a mais barata primeiro (Ácido oxálico, 12,00 €)', cheapExpense.includes('Ácido oxálico') && cheapExpense.includes('12,00 €'), cheapExpense)
  await dpage.selectOption('[data-testid="expenses-sort"]', 'recent')
  await dpage.waitForTimeout(300)
  await dpage.click('[data-testid="nav-analysis"]')
  await dpage.waitForSelector('[data-testid="analysis-screen"]')
  await dpage.waitForTimeout(1500)
  await shot(dpage, '21-analysis-desktop-light.png')
  await dpage.screenshot({ path: resolve(shotsDir, '21b-analysis-desktop-light-full.png'), fullPage: true })
  await dpage.locator('[data-testid="biggest-expense"]').first().click()
  await dpage.waitForSelector('[data-testid="expense-sheet"]')
  await dpage.waitForTimeout(400)
  check(
    'tocar numa das maiores despesas abre a edição',
    (await text(dpage, '[data-testid="expense-sheet"]')).includes('Editar despesa')
  )
  await dpage.keyboard.press('Escape')
  await dpage.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  await dpage.click('[data-testid="period-last"]')
  await dpage.waitForTimeout(700)
  const lastTotal = await text(dpage, '[data-testid="analysis-total"]')
  check('a análise do mês passado soma 95,30 €', lastTotal.includes('95,30'), lastTotal)
  await dpage.locator('[data-testid="apiary-drill"]').first().click()
  await dpage.waitForSelector('[data-testid="expenses-screen"]')
  await dpage.waitForTimeout(500)
  const drilledLast = await text(dpage, '[data-testid="expenses-count"]')
  check(
    'gastos por apiário levam às despesas do período escolhido (3 despesas · 60,30 €)',
    drilledLast.includes('3 despesas · 60,30 €'),
    drilledLast
  )
  const lastRange = await text(dpage, '[data-testid="expenses-range-chip"]')
  check('o período do mês passado vem escrito no filtro (novembro 2026)', lastRange.includes('novembro 2026'), lastRange)
  await shot(dpage, '21c-drill-apiary-desktop-light.png')
  await dpage.click('[data-testid="expenses-clear-filters"]')
  await dpage.waitForTimeout(400)
  await dpage.click('[data-testid="nav-analysis"]')
  await dpage.waitForSelector('[data-testid="analysis-screen"]')
  await dpage.waitForTimeout(500)
  await dpage.click('[data-testid="period-all"]')
  await dpage.waitForTimeout(500)
  await dpage.locator('[data-testid="apiary-drill"]').first().click()
  await dpage.waitForSelector('[data-testid="expenses-screen"]')
  await dpage.waitForTimeout(500)
  const drilledApiary = await text(dpage, '[data-testid="expenses-count"]')
  check(
    'em "Tudo", gastos por apiário levam às 14 despesas desse apiário (422,40 €)',
    drilledApiary.includes('14 despesas · 422,40 €'),
    drilledApiary
  )
  check('o filtro de apiário vem preenchido', (await dpage.locator('[data-testid="expenses-apiary-filter"]').inputValue()) === 'Serra')
  check('sem período escolhido não há filtro de período', (await dpage.locator('[data-testid="expenses-range-chip"]').count()) === 0)
  await dpage.click('[data-testid="expenses-clear-filters"]')
  await dpage.waitForTimeout(300)
  await dpage.click('[data-testid="nav-settings"]')
  await dpage.waitForSelector('[data-testid="settings-screen"]')
  await dpage.waitForTimeout(500)
  await shot(dpage, '22-settings-desktop-light.png')
  await dpage.click('[data-testid="theme-night"]')
  await dpage.click('[data-testid="nav-home"]')
  await dpage.waitForSelector('[data-testid="home-screen"]')
  await dpage.waitForTimeout(1500)
  await shot(dpage, '23-home-desktop-dark.png')
  await dpage.click('[data-testid="nav-analysis"]')
  await dpage.waitForSelector('[data-testid="analysis-screen"]')
  await dpage.waitForTimeout(1500)
  await shot(dpage, '24-analysis-desktop-dark.png')
  await desktop.close()

  // ---------------------------------------------------------------- generic profiles: Casa -> Obra
  console.log('\nPerfis genéricos · Casa e Obra')
  const generic = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'pt-PT',
    timezoneId: 'Europe/Lisbon'
  })
  const gpage = await openApp(generic, 'generic')
  await gpage.waitForSelector('[data-testid="onboarding"]')
  await gpage.waitForTimeout(700)
  const onboardingText = await text(gpage, '[data-testid="onboarding"]')
  check(
    'onboarding neutro fala de despesas do dia a dia e não só de apiário',
    onboardingText.includes('As despesas do dia a dia') && !onboardingText.includes('apiário'),
    onboardingText.slice(0, 140)
  )
  check(
    'onboarding oferece Apiário, Casa, Obra, Negócio, Viagem e Outro e exige escolha',
    (await gpage.locator('.profile-card').count()) === 6 &&
      (await gpage.locator('[data-testid="profile-apiario"]').count()) === 1 &&
      (await gpage.locator('[data-testid="profile-casa"]').count()) === 1 &&
      (await gpage.locator('[data-testid="profile-obra"]').count()) === 1 &&
      (await gpage.locator('[data-testid="profile-negocio"]').count()) === 1 &&
      (await gpage.locator('[data-testid="profile-viagem"]').count()) === 1 &&
      (await gpage.locator('[data-testid="profile-outro"]').count()) === 1 &&
      (await gpage.locator('[data-testid="onboarding-start"]').isDisabled())
  )
  await gpage.click('[data-testid="profile-viagem"]')
  await gpage.waitForSelector('[data-testid="profile-preview"]')
  const viagemPreview = await text(gpage, '[data-testid="profile-preview"]')
  check(
    'perfil Viagem mostra Alojamento e o vocabulário Etapa / Etapas',
    viagemPreview.includes('Alojamento') && viagemPreview.includes('Etapa / Etapas'),
    viagemPreview
  )
  await gpage.click('[data-testid="profile-casa"]')
  await gpage.waitForSelector('[data-testid="profile-preview"]')
  const casaPreview = await text(gpage, '[data-testid="profile-preview"]')
  check(
    'perfil Casa mostra atalhos e vocabulário próprios (Divisão / Divisões)',
    casaPreview.includes('Casa') && casaPreview.includes('Divisão'),
    casaPreview
  )
  await gpage.click('[data-testid="onboarding-start"]')
  await gpage.waitForSelector('[data-testid="home-screen"]')
  await gpage.waitForTimeout(700)
  check(
    'início com perfil Casa troca o favo de apicultura pelas categorias de casa',
    (await gpage.locator('[data-testid="quick-casa"]').count()) === 1 &&
      (await gpage.locator('[data-testid="quick-acucar"]').count()) === 0
  )
  await gpage.locator('[data-testid="quick-casa"]').click()
  await gpage.waitForSelector('[data-testid="expense-sheet"]')
  await gpage.waitForTimeout(450)
  await gpage.fill('[data-testid="amount-input"]', '42,50')
  await gpage.fill('[data-testid="description-input"]', 'Condomínio')
  await gpage.getByRole('button', { name: 'Quantidade, preço unitário, fornecedor e notas' }).click()
  await gpage.waitForTimeout(350)
  check(
    'o formulário do perfil Casa chama ao grupo «Divisão»',
    (await text(gpage, '[data-testid="expense-sheet"]')).includes('Divisão')
  )
  await gpage.fill('[data-testid="apiary-input"]', 'Cozinha')
  await gpage.click('[data-testid="save-expense"]')
  await gpage.waitForSelector('[data-testid="expense-sheet"]', { state: 'detached' })
  await gpage.waitForFunction(() => document.querySelector('[data-testid="month-total"]')?.textContent?.includes('42,50'))
  await waitFor(async () => (await gpage.locator('[data-testid="toast"]').count()) === 0, { timeout: 7000, label: 'toast sai antes da captura' })
  await shot(gpage, '26-home-casa-mobile-light.png')
  await gpage.click('[data-testid="tab-analysis"]')
  await gpage.waitForSelector('[data-testid="analysis-screen"]')
  await gpage.waitForTimeout(1400)
  const casaAnalysis = await text(gpage, '[data-testid="analysis-screen"]')
  check(
    'análise do perfil Casa fala em «Gastos por divisão» e conta 1 divisão',
    casaAnalysis.includes('Gastos por divisão') && casaAnalysis.includes('1 divisão') && casaAnalysis.includes('Cozinha'),
    casaAnalysis.slice(0, 200)
  )
  check('subtítulo da análise é neutro', casaAnalysis.includes('Para onde vai o dinheiro.'))
  await shot(gpage, '27-analysis-casa-mobile-light.png')
  await gpage.click('[data-testid="tab-expenses"]')
  await gpage.waitForSelector('[data-testid="expenses-screen"]')
  await gpage.waitForTimeout(500)
  check(
    'filtro de despesas usa o vocabulário do perfil (Divisão)',
    (await gpage.locator('[data-testid="expenses-apiary-filter"]').getAttribute('aria-label')) === 'Filtrar por divisão' &&
      (await text(gpage, '[data-testid="expenses-apiary-filter"] option')) === 'Qualquer divisão'
  )
  await gpage.click('[data-testid="tab-settings"]')
  await gpage.waitForSelector('[data-testid="settings-screen"]')
  await gpage.waitForTimeout(500)
  await gpage.locator('[data-testid="settings-profile"]').scrollIntoViewIfNeeded()
  await gpage.waitForTimeout(300)
  await shot(gpage, '29-settings-profile-mobile-light.png')
  check(
    'Ajustes mostra o perfil Casa e o vocabulário atual',
    (await gpage.locator('[data-testid="profile-select"]').inputValue()) === 'casa' &&
      (await gpage.locator('[data-testid="group-singular-input"]').inputValue()) === 'Divisão' &&
      (await gpage.locator('[data-testid="group-plural-input"]').inputValue()) === 'Divisões'
  )
  await gpage.fill('[data-testid="group-singular-input"]', 'Zona')
  await gpage.fill('[data-testid="group-plural-input"]', 'Zonas')
  await gpage.click('[data-testid="save-group"]')
  await waitFor(async () => (await gpage.locator('[data-testid="group-singular-input"]').inputValue()) === 'Zona', {
    label: 'vocabulário guardado'
  })
  await gpage.click('[data-testid="tab-analysis"]')
  await gpage.waitForSelector('[data-testid="analysis-screen"]')
  await gpage.waitForTimeout(900)
  const zonaAnalysis = await text(gpage, '[data-testid="analysis-screen"]')
  check(
    'mudar o vocabulário para Zona/Zonas muda a análise',
    zonaAnalysis.includes('Gastos por zona') && zonaAnalysis.includes('1 zona'),
    zonaAnalysis.slice(0, 160)
  )
  await gpage.click('[data-testid="tab-settings"]')
  await gpage.waitForSelector('[data-testid="settings-screen"]')
  await gpage.waitForTimeout(400)
  await gpage.selectOption('[data-testid="profile-select"]', 'obra')
  await gpage.click('[data-testid="apply-profile"]')
  await waitFor(async () => (await gpage.locator('[data-testid="group-singular-input"]').inputValue()) === 'Fase', {
    label: 'perfil Obra aplicado'
  })
  check(
    'mudar para Obra acrescenta Materiais e mantém as categorias de Casa',
    (await gpage.locator('[data-testid="settings-categories"] .cat-row-name', { hasText: 'Materiais' }).count()) === 1 &&
      (await gpage.locator('[data-testid="settings-categories"] .cat-row-name', { hasText: 'Casa' }).count()) === 1
  )
  check(
    'vocabulário de Obra fica Fase / Fases',
    (await gpage.locator('[data-testid="group-singular-input"]').inputValue()) === 'Fase' &&
      (await gpage.locator('[data-testid="group-plural-input"]').inputValue()) === 'Fases'
  )
  await gpage.click('[data-testid="tab-home"]')
  await gpage.waitForSelector('[data-testid="home-screen"]')
  await gpage.waitForTimeout(800)
  check(
    'início do perfil Obra mostra Materiais ao centro do favo e deixa os atalhos antigos',
    (await gpage.locator('[data-testid="quick-obra-materiais"]').count()) === 1 &&
      (await gpage.locator('[data-testid="hex-cluster"]').getAttribute('data-testid')) === 'hex-cluster'
  )
  const obraClipped = await clippedFavoLabels(gpage)
  check('rótulos do favo de Obra cabem nos hexágonos', obraClipped.length === 0, obraClipped.join(', '))
  await waitFor(async () => (await gpage.locator('[data-testid="toast"]').count()) === 0, { timeout: 7000, label: 'toasts saem antes da captura' })
  await shot(gpage, '28-home-obra-mobile-light.png')
  await gpage.click('[data-testid="tab-settings"]')
  await gpage.waitForSelector('[data-testid="settings-screen"]')
  await gpage.waitForTimeout(400)
  const [download] = await Promise.all([gpage.waitForEvent('download'), gpage.click('[data-testid="export-excel"]')])
  const downloadPath = await download.path()
  const exported = await readWorkbook(await readFile(downloadPath))
  const exportedHeaders = []
  exported.getWorksheet('Despesas').getRow(1).eachCell((cell, col) => {
    exportedHeaders[col] = String(cell.value ?? '')
  })
  const exportedRows = readExpenseRows(exported).rows
  check(
    'Excel exportado usa a coluna «Projeto» e mantém a despesa do perfil Casa',
    exportedHeaders.includes('Projeto') &&
      exportedRows.some((r) => r.values['Projeto'] === 'Cozinha' && r.values['Total (€)'] === 42.5),
    exportedHeaders.join('|')
  )
  await generic.close()

  // ---------------------------------------------------------------- favo labels: Negócio and Viagem
  console.log('\nPerfis Negócio e Viagem · rótulos do favo')
  for (const profile of ['negocio', 'viagem']) {
    const ctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      locale: 'pt-PT',
      timezoneId: 'Europe/Lisbon'
    })
    const p = await openApp(ctx, `favo-${profile}`)
    await p.waitForSelector('[data-testid="onboarding"]')
    await p.click(`[data-testid="profile-${profile}"]`)
    await p.click('[data-testid="onboarding-start"]')
    await p.waitForSelector('[data-testid="home-screen"]')
    await p.waitForTimeout(900)
    const clipped = await clippedFavoLabels(p)
    check(`rótulos do favo de ${profile} cabem nos hexágonos`, clipped.length === 0, clipped.join(', '))
    await shot(p, `30-home-${profile}-mobile-light.png`)
    await ctx.close()
  }

  // ---------------------------------------------------------------- reduced motion
  console.log('\nMovimento reduzido')
  const calm = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    locale: 'pt-PT',
    timezoneId: 'Europe/Lisbon',
    reducedMotion: 'reduce'
  })
  const cpage = await openApp(calm, 'reduced-motion')
  await cpage.waitForSelector('[data-testid="onboarding"]')
  await cpage.click('[data-testid="profile-apiario"]')
  await cpage.click('[data-testid="onboarding-start"]')
  await cpage.waitForSelector('[data-testid="home-screen"]')
  await cpage.waitForTimeout(500)
  await addViaQuick(cpage, { testid: 'acucar', amount: '10', description: 'Açúcar com movimento reduzido' })
  check(
    'com movimento reduzido registar continua a funcionar',
    (await cpage.locator('[data-testid="month-total"]').textContent())?.includes('10,00') ?? false
  )
  await shot(cpage, '25-home-reduced-motion-mobile.png')
  await calm.close()

  check('sem erros de consola ou exceções na página', errors.length === 0, errors.slice(0, 3).join(' | '))
} catch (error) {
  failed += 1
  console.error(`\nERRO no percurso e2e: ${error instanceof Error ? error.stack : String(error)}`)
} finally {
  await browser.close()
  if (server && server.pid) {
    try {
      process.kill(server.pid, 'SIGTERM')
    } catch {
      // already stopped
    }
  }
}

console.log(failed === 0 ? '\nE2E: todos os percursos passaram.' : `\nE2E: ${failed} verificação(ões) falharam.`)
process.exit(failed === 0 ? 0 : 1)
