import { describe, it, expect } from 'vitest'
import { formatRupees } from './format-currency'

describe('formatRupees', () => {
  it('formats with Indian grouping (₹1,23,456)', () => {
    expect(formatRupees(123456)).toBe('₹1,23,456')
  })

  it('formats one lakh (₹1,00,000) — Indian grouping, not US grouping', () => {
    expect(formatRupees(100000)).toBe('₹1,00,000')
  })

  it('formats zero', () => {
    expect(formatRupees(0)).toBe('₹0')
  })

  it('formats crore boundary (₹1,00,00,000)', () => {
    expect(formatRupees(10000000)).toBe('₹1,00,00,000')
  })

  it('formats single rupee', () => {
    expect(formatRupees(1)).toBe('₹1')
  })
})
