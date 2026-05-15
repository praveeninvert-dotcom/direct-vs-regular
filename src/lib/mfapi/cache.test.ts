import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { getCachedNav, setCachedNav } from './cache'
import type { MfapiSchemeDetail } from '@/types'

const mockDetail: MfapiSchemeDetail = {
  meta: {
    fund_house: 'Test AMC',
    scheme_type: 'Open Ended Schemes (Equity) : Direct Plan',
    scheme_category: 'Large Cap',
    scheme_code: 123456,
    scheme_name: 'Test Fund - Direct Plan - Growth',
  },
  data: [
    { date: '15-05-2024', nav: '100.00' },
    { date: '14-05-2024', nav: '99.50' },
  ],
  status: 'SUCCESS',
}

describe('cache', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.restoreAllMocks()
  })

  afterEach(() => {
    localStorage.clear()
  })

  it('round-trips: setCachedNav writes; getCachedNav returns the same value', () => {
    setCachedNav(123456, mockDetail)
    const result = getCachedNav(123456)
    expect(result).toEqual(mockDetail)
  })

  it('returns null for a cache miss (code never written)', () => {
    expect(getCachedNav(999999)).toBeNull()
  })

  it('returns data when timestamp is 1 minute ago (fresh)', () => {
    const entry = { data: mockDetail, timestamp: Date.now() - 60_000 }
    localStorage.setItem('mfapi_nav_123456', JSON.stringify(entry))
    expect(getCachedNav(123456)).toEqual(mockDetail)
  })

  it('returns null when timestamp is 25 hours ago (expired)', () => {
    const entry = { data: mockDetail, timestamp: Date.now() - 25 * 60 * 60 * 1000 }
    localStorage.setItem('mfapi_nav_123456', JSON.stringify(entry))
    expect(getCachedNav(123456)).toBeNull()
  })

  it('returns null on malformed JSON (no rethrow)', () => {
    localStorage.setItem('mfapi_nav_123456', '{not valid json}')
    expect(() => getCachedNav(123456)).not.toThrow()
    expect(getCachedNav(123456)).toBeNull()
  })

  it('returns null when localStorage.getItem throws (no rethrow)', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(() => getCachedNav(123456)).not.toThrow()
    expect(getCachedNav(123456)).toBeNull()
  })

  it('does not rethrow when localStorage.setItem throws (quota error — covers AE6)', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('QuotaExceededError')
    })
    expect(() => setCachedNav(123456, mockDetail)).not.toThrow()
  })
})
