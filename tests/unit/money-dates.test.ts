import { describe, expect, it } from 'vitest'
import {
  addDays,
  addMonths,
  dateKey,
  daysBetween,
  formatDayHeading,
  isValidDateKey,
  lastDayOfMonth,
  monthKeyOf,
  parseDateValue,
  parseTimestamp
} from '../../src/core/dates'
import { formatAmountInput, formatEUR, parseMoney, roundMoney } from '../../src/core/money'

describe('parseMoney', () => {
  it('reads Portuguese and plain decimal amounts', () => {
    expect(parseMoney('12,50')).toBe(12.5)
    expect(parseMoney('12.50')).toBe(12.5)
    expect(parseMoney('12,5 €')).toBe(12.5)
    expect(parseMoney('1 234,56')).toBe(1234.56)
    expect(parseMoney('1.234,56')).toBe(1234.56)
    expect(parseMoney('1,234.56')).toBe(1234.56)
    expect(parseMoney('€ 3')).toBe(3)
    expect(parseMoney(7.105)).toBe(7.11)
    expect(parseMoney(0)).toBe(0)
  })

  it('rejects things that are not amounts', () => {
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('abc')).toBeNull()
    expect(parseMoney('12,3,4')).toBeNull()
    expect(parseMoney(null)).toBeNull()
    expect(parseMoney(Number.NaN)).toBeNull()
  })

  it('rounds to cents and formats euros in pt-PT', () => {
    expect(roundMoney(0.1 + 0.2)).toBe(0.3)
    expect(roundMoney(-1.005)).toBe(-1.01)
    expect(formatEUR(12.5).replace(/\s/g, ' ')).toBe('12,50 €')
    expect(formatAmountInput(12.5)).toBe('12,5')
    expect(formatAmountInput(12)).toBe('12')
    expect(formatAmountInput(null)).toBe('')
  })
})

describe('dates', () => {
  it('handles calendar keys without timezone drift', () => {
    expect(dateKey(new Date(2026, 11, 29, 23, 30))).toBe('2026-12-29')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(lastDayOfMonth('2028-02')).toBe('2028-02-29')
    expect(daysBetween('2026-12-01', '2026-12-29')).toBe(28)
    expect(isValidDateKey('2026-02-29')).toBe(false)
    expect(isValidDateKey('2028-02-29')).toBe(true)
    expect(monthKeyOf('2026-12-29')).toBe('2026-12')
  })

  it('reads dates from Excel cells and from people', () => {
    expect(parseDateValue(new Date(Date.UTC(2026, 11, 29)))).toBe('2026-12-29')
    expect(parseDateValue(46385)).toBe('2026-12-29') // Excel serial for 29 Dec 2026
    expect(parseDateValue(1)).toBe('1900-01-01')
    expect(parseDateValue('29/12/2026')).toBe('2026-12-29')
    expect(parseDateValue('5/1/2026')).toBe('2026-01-05')
    expect(parseDateValue('29-12-26')).toBe('2026-12-29')
    expect(parseDateValue('2026-12-29')).toBe('2026-12-29')
    expect(parseDateValue('2026-12-29T10:00:00.000Z')).toBe('2026-12-29')
    expect(parseDateValue('31/02/2026')).toBeNull()
    expect(parseDateValue('amanhã')).toBeNull()
    expect(parseDateValue('')).toBeNull()
  })

  it('reads timestamps and falls back to dates', () => {
    expect(parseTimestamp('2026-12-29T10:00:00.000Z')).toBe('2026-12-29T10:00:00.000Z')
    expect(parseTimestamp('2026-12-29')).toBe('2026-12-29T00:00:00.000Z')
    expect(parseTimestamp(new Date(Date.UTC(2026, 0, 2)))).toBe('2026-01-02T00:00:00.000Z')
    expect(parseTimestamp('')).toBeNull()
  })

  it('labels days relative to today', () => {
    expect(formatDayHeading('2026-12-29', '2026-12-29')).toBe('Hoje')
    expect(formatDayHeading('2026-12-28', '2026-12-29')).toBe('Ontem')
    expect(formatDayHeading('2026-12-20', '2026-12-29')).toMatch(/20/)
  })
})
