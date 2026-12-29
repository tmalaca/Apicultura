const DAY_MS = 86_400_000
const EXCEL_EPOCH_UTC = Date.UTC(1899, 11, 30)

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n)
}

/** Local calendar day of a Date, as YYYY-MM-DD. */
export function dateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`
}

export function todayKey(now: Date = new Date()): string {
  return dateKey(now)
}

export function isValidDateKey(value: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!m) return false
  const y = Number(m[1])
  const mo = Number(m[2])
  const d = Number(m[3])
  return y >= 1970 && y <= 2200 && isValidYmd(y, mo, d)
}

function isValidYmd(y: number, mo: number, d: number): boolean {
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return false
  const dt = new Date(Date.UTC(y, mo - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d
}

export function monthKeyOf(dayKey: string): string {
  return dayKey.slice(0, 7)
}

function keyFromUtcDate(utc: Date): string {
  return `${utc.getUTCFullYear()}-${pad2(utc.getUTCMonth() + 1)}-${pad2(utc.getUTCDate())}`
}

/** Adds days to a YYYY-MM-DD key without timezone surprises. */
export function addDays(dayKey: string, delta: number): string {
  const [y, m, d] = dayKey.split('-').map(Number)
  return keyFromUtcDate(new Date(Date.UTC(y, m - 1, d + delta)))
}

export function addMonths(monthKey: string, delta: number): string {
  const [y, m] = monthKey.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}`
}

export function lastDayOfMonth(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number)
  return keyFromUtcDate(new Date(Date.UTC(y, m, 0)))
}

export function firstDayOfMonth(monthKey: string): string {
  return `${monthKey}-01`
}

export function daysBetween(fromKey: string, toKeyExclusive: string): number {
  const [y1, m1, d1] = fromKey.split('-').map(Number)
  const [y2, m2, d2] = toKeyExclusive.split('-').map(Number)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / DAY_MS)
}

function keyFromExcelSerial(serial: number): string {
  // Serial 60 is Excel's non-existent 29 Feb 1900; before it the epoch sits one day earlier.
  const epoch = serial < 60 ? EXCEL_EPOCH_UTC + DAY_MS : EXCEL_EPOCH_UTC
  return keyFromUtcDate(new Date(epoch + serial * DAY_MS))
}

function fromYmd(y: number, mo: number, d: number): string | null {
  if (y < 100) y += 2000
  return isValidYmd(y, mo, d) ? `${y}-${pad2(mo)}-${pad2(d)}` : null
}

/**
 * Reads dates from Excel or from people: Date objects (ExcelJS gives UTC dates),
 * Excel serial numbers, DD/MM/YYYY, DD-MM-YYYY, YYYY-MM-DD and ISO timestamps.
 * Portuguese order (day first) wins when a value is ambiguous.
 */
export function parseDateValue(value: unknown): string | null {
  if (value === null || value === undefined || value === '') return null
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null
    return keyFromUtcDate(value)
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 1 || value > 200000) return null
    return keyFromExcelSerial(Math.floor(value))
  }
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (text === '') return null
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[T\s].*)?$/.exec(text)
  if (m) return fromYmd(Number(m[1]), Number(m[2]), Number(m[3]))
  m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})(?:\s.*)?$/.exec(text)
  if (m) return fromYmd(Number(m[3]), Number(m[2]), Number(m[1]))
  return null
}

/** Reads optional numeric cells: "1,5", "1.5", 2. Returns null when blank or invalid. */
export function parseNumberValue(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  let text = value.trim().replace(/\s|\u00a0|\u202f/g, '')
  if (text === '') return null
  if (text.includes(',') && text.includes('.')) {
    const decimal = text.lastIndexOf(',') > text.lastIndexOf('.') ? ',' : '.'
    const thousands = decimal === ',' ? '.' : ','
    text = text.split(thousands).join('').replace(decimal, '.')
  } else {
    text = text.replace(',', '.')
  }
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null
  const n = Number(text)
  return Number.isFinite(n) ? n : null
}

/** Reads timestamps (ISO strings or Date objects) as ISO strings; null when absent. */
export function parseTimestamp(value: unknown): string | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value.toISOString()
  if (typeof value === 'number' && Number.isFinite(value) && value > 20000 && value < 80000) {
    return `${keyFromExcelSerial(Math.floor(value))}T00:00:00.000Z`
  }
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (text === '') return null
  const parsed = Date.parse(text)
  if (Number.isNaN(parsed)) {
    const day = parseDateValue(text)
    return day ? `${day}T00:00:00.000Z` : null
  }
  return new Date(parsed).toISOString()
}

const longDate = new Intl.DateTimeFormat('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short' })
const shortDateYear = new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' })
const monthLong = new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' })
const monthShort = new Intl.DateTimeFormat('pt-PT', { month: 'short' })
const weekdayShort = new Intl.DateTimeFormat('pt-PT', { weekday: 'short' })

function utcNoon(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12))
}

export function formatLongDate(key: string): string {
  return longDate.format(utcNoon(key))
}

export function formatShortDate(key: string, withYear = false): string {
  const d = utcNoon(key)
  return (withYear ? shortDateYear : shortDate).format(d).replace('.', '')
}

export function formatMonthLabel(monthKey: string, short = false): string {
  const label = monthLong.format(utcNoon(`${monthKey}-01`))
  return short ? label.replace(' de ', ' ') : label
}

export function formatMonthShort(monthKey: string): string {
  return monthShort.format(utcNoon(`${monthKey}-01`)).replace('.', '')
}

export function formatWeekdayShort(key: string): string {
  return weekdayShort.format(utcNoon(key)).replace('.', '')
}

/** Relative day label used in lists: Hoje, Ontem, or 27 dez 2026. */
export function formatDayHeading(key: string, today: string): string {
  if (key === today) return 'Hoje'
  if (key === addDays(today, -1)) return 'Ontem'
  const withYear = key.slice(0, 4) !== today.slice(0, 4)
  return formatShortDate(key, withYear)
}

const dateTime = new Intl.DateTimeFormat('pt-PT', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

export function formatDateTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return dateTime.format(date).replace('.', '')
}

export function greetingFor(date: Date): string {
  const h = date.getHours()
  if (h < 6) return 'Boa noite'
  if (h < 13) return 'Bom dia'
  if (h < 20) return 'Boa tarde'
  return 'Boa noite'
}
