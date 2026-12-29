/** Rounds to cents, the unit we compare and store. */
export function roundMoney(value: number): number {
  const sign = value < 0 ? -1 : 1
  return (sign * Math.round((Math.abs(value) + Number.EPSILON) * 100)) / 100
}

const MINUS = /[−–—]/

/**
 * Reads amounts written by people or by Excel: "12,50", "12.50", "1 234,56",
 * "1.234,56", "12,50 €", numbers. Returns null when there is no number.
 */
export function parseMoney(input: unknown): number | null {
  if (typeof input === 'number') return Number.isFinite(input) ? roundMoney(input) : null
  if (typeof input !== 'string') return null
  let text = input.replace(MINUS, '-').replace(/\s|\u00a0|\u202f/g, '').replace(/€|eur/gi, '')
  if (text === '' || text === '-') return null
  const negative = text.startsWith('-')
  if (negative) text = text.slice(1)
  if (!/^\d[\d.,]*$/.test(text)) return null
  const lastComma = text.lastIndexOf(',')
  const lastDot = text.lastIndexOf('.')
  if (lastComma !== -1 && lastDot !== -1) {
    const decimal = lastComma > lastDot ? ',' : '.'
    const thousands = decimal === ',' ? '.' : ','
    text = text.split(thousands).join('').replace(decimal, '.')
  } else if (lastComma !== -1) {
    text = text.replace(',', '.')
  }
  if ((text.match(/\./g) ?? []).length > 1) return null
  const value = Number(text)
  if (!Number.isFinite(value)) return null
  return roundMoney(negative ? -value : value)
}

const eur = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' })

export function formatEUR(value: number): string {
  return eur.format(roundMoney(value))
}

/** Compact form for charts and axes: 12,5 € or 1,2 mil €. */
export function formatEURCompact(value: number): string {
  const abs = Math.abs(value)
  if (abs >= 10000) return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 }).format(value / 1000)} mil €`
  if (abs >= 1000) return `${new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 }).format(value)} €`
  return formatEUR(value)
}

const decimal = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 2 })
const decimal1 = new Intl.NumberFormat('pt-PT', { maximumFractionDigits: 1 })

export function formatNumber(value: number, maxFractionDigits = 2): string {
  return (maxFractionDigits === 1 ? decimal1 : decimal).format(value)
}

/** Value shown inside an editable amount field: 12,50 (no currency symbol). */
export function formatAmountInput(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return ''
  const [whole, frac] = roundMoney(value).toFixed(2).split('.')
  return frac === '00' ? whole.replace('.', ',') : `${whole},${frac.replace(/0$/, '')}`
}
