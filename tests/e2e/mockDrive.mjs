// In-memory Google Drive + Google Identity stub for the headless e2e run.
// It speaks the same REST surface the real adapter uses (drive.file scope).
import ExcelJS from 'exceljs'

export const GIS_STUB = `
window.google = {
  accounts: {
    oauth2: {
      initTokenClient(config) {
        return {
          requestAccessToken(overrides) {
            (window.__gisCalls = window.__gisCalls || []).push(overrides || {})
            setTimeout(function () {
              config.callback({ access_token: 'fake-token', expires_in: 3600, token_type: 'Bearer' })
            }, 15)
          }
        }
      }
    }
  }
};
`

function parseMultipart(buffer, contentType) {
  const match = /boundary=([^;]+)/.exec(contentType || '')
  if (!match) throw new Error('multipart boundary missing')
  const boundary = match[1].trim().replace(/^"|"$/g, '')
  const delimiter = Buffer.from(`--${boundary}`)
  const parts = []
  let index = buffer.indexOf(delimiter)
  while (index !== -1) {
    const start = index + delimiter.length
    if (buffer.subarray(start, start + 2).toString() === '--') break
    const next = buffer.indexOf(delimiter, start)
    if (next === -1) break
    let part = buffer.subarray(start, next)
    if (part.subarray(0, 2).toString() === '\r\n') part = part.subarray(2)
    if (part.subarray(-2).toString() === '\r\n') part = part.subarray(0, -2)
    const headerEnd = part.indexOf('\r\n\r\n')
    const headers = part.subarray(0, headerEnd).toString('utf8')
    const body = part.subarray(headerEnd + 4)
    parts.push({ headers, body })
    index = next
  }
  const jsonPart = parts.find((p) => p.headers.includes('application/json'))
  const mediaPart = parts.find((p) => p.headers.includes('spreadsheetml') || p.headers.includes('application/octet-stream'))
  return {
    metadata: jsonPart ? JSON.parse(jsonPart.body.toString('utf8')) : {},
    media: mediaPart ? Buffer.from(mediaPart.body) : null
  }
}

export class MockDrive {
  constructor() {
    this.files = new Map()
    this.nextId = 1
    this.clock = 0
    this.requests = []
  }

  tick() {
    this.clock += 1
    return new Date(Date.UTC(2026, 11, 29, 15, 0, 0) + this.clock * 1000).toISOString()
  }

  fileNamed(name) {
    return [...this.files.values()].find((f) => f.meta.name === name) || null
  }

  /** Simulates a person saving the Excel file with changes. */
  bumpModifiedTime(file) {
    file.meta = { ...file.meta, modifiedTime: this.tick() }
  }

  async handle(route) {
    const request = route.request()
    const url = new URL(request.url())
    this.requests.push(`${request.method()} ${url.pathname}${url.search}`)

    if (request.headers()['authorization'] !== 'Bearer fake-token') {
      return route.fulfill({ status: 401, json: { error: { message: 'Invalid Credentials' } } })
    }

    // files.list
    if (request.method() === 'GET' && url.pathname === '/drive/v3/files') {
      const q = url.searchParams.get('q') || ''
      const nameMatch = /name='((?:\\.|[^'])*)'/.exec(q)
      const wanted = nameMatch ? nameMatch[1].replace(/\\'/g, "'").replace(/\\\\/g, '\\') : ''
      const files = [...this.files.values()]
        .filter((f) => f.meta.name === wanted)
        .sort((a, b) => (a.meta.modifiedTime < b.meta.modifiedTime ? 1 : -1))
        .map((f) => ({ ...f.meta }))
      return route.fulfill({ status: 200, json: { files } })
    }

    // files.get or media download
    const getMatch = /^\/drive\/v3\/files\/([^/]+)$/.exec(url.pathname)
    if (request.method() === 'GET' && getMatch) {
      const file = this.files.get(decodeURIComponent(getMatch[1]))
      if (!file) return route.fulfill({ status: 404, json: { error: { message: 'File not found' } } })
      if (url.searchParams.get('alt') === 'media') {
        return route.fulfill({
          status: 200,
          headers: { 'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
          body: file.bytes
        })
      }
      return route.fulfill({ status: 200, json: { ...file.meta } })
    }

    // files.create (multipart upload)
    if (request.method() === 'POST' && url.pathname === '/upload/drive/v3/files') {
      const { metadata, media } = parseMultipart(request.postDataBuffer(), request.headers()['content-type'])
      const id = `drive-file-${this.nextId++}`
      const meta = { id, name: metadata.name || `Sem nome ${id}`, modifiedTime: this.tick() }
      this.files.set(id, { meta, bytes: Buffer.from(media), appProperties: metadata.appProperties || {}, mimeType: metadata.mimeType })
      return route.fulfill({ status: 200, json: meta })
    }

    // files.update (multipart upload)
    const patchMatch = /^\/upload\/drive\/v3\/files\/([^/]+)$/.exec(url.pathname)
    if (request.method() === 'PATCH' && patchMatch) {
      const file = this.files.get(decodeURIComponent(patchMatch[1]))
      if (!file) return route.fulfill({ status: 404, json: { error: { message: 'File not found' } } })
      const { metadata, media } = parseMultipart(request.postDataBuffer(), request.headers()['content-type'])
      if (media) file.bytes = Buffer.from(media)
      file.meta = { ...file.meta, name: metadata.name || file.meta.name, modifiedTime: this.tick() }
      return route.fulfill({ status: 200, json: { ...file.meta } })
    }

    return route.fulfill({ status: 404, json: { error: { message: `Mock Drive has no route for ${request.method()} ${url.pathname}` } } })
  }
}

export async function installGoogleMocks(context, drive) {
  // Playwright matches routes in reverse registration order: the catch-all goes first.
  await context.route('https://www.googleapis.com/**', (route) => drive.handle(route))
  await context.route('https://www.googleapis.com/oauth2/v3/userinfo', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ email: 'apicultora@example.com' }) })
  )
  await context.route('https://accounts.google.com/gsi/client', (route) =>
    route.fulfill({ status: 200, contentType: 'application/javascript', body: GIS_STUB })
  )
}

/** Reads a Drive-stored workbook with ExcelJS (independent of the app code). */
export async function readWorkbook(bytes) {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(bytes)
  return workbook
}

export function readExpenseRows(workbook, sheetName = 'Despesas') {
  const sheet = workbook.getWorksheet(sheetName)
  if (!sheet) return null
  const headers = []
  sheet.getRow(1).eachCell((cell, col) => {
    headers[col] = String(cell.value ?? '')
  })
  const rows = []
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    const values = {}
    headers.forEach((header, col) => {
      if (!header) return
      let value = row.getCell(col).value
      if (value && typeof value === 'object' && !(value instanceof Date)) {
        if ('result' in value) value = value.result
        else if ('text' in value) value = value.text
      }
      values[header] = value
    })
    rows.push({ rowNumber, values })
  })
  return { headers, rows, sheet }
}

/** Applies edits the way a person would in Excel: change a cell or append a row without ID. */
export async function editStoredWorkbook(file, edit) {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(file.bytes)
  const sheet = workbook.getWorksheet('Despesas')
  await edit(sheet, workbook)
  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer)
}
