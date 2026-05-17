import { describe, it, expect, vi, beforeEach } from 'vitest'
import { searchFunds, fetchNavHistory, fetchSchemeDetail } from './client'

const validSearchResponse = [
  { schemeCode: 118989, schemeName: 'Mirae Asset Large Cap Fund - Direct Plan - Growth' },
  { schemeCode: 118988, schemeName: 'Mirae Asset Large Cap Fund - Regular Plan - Growth' },
]

const validSchemeDetail = {
  meta: {
    fund_house: 'Mirae Asset',
    scheme_type: 'Open Ended Schemes (Equity) - Direct Plan',
    scheme_category: 'Large Cap Fund',
    scheme_code: 118989,
    scheme_name: 'Mirae Asset Large Cap Fund - Direct Plan - Growth',
  },
  data: [
    { date: '13-05-2024', nav: '123.4567' },
    { date: '12-05-2024', nav: '122.1000' },
  ],
  status: 'SUCCESS',
}

function mockFetch(response: unknown, ok = true, status = 200) {
  return vi.fn().mockResolvedValue({
    ok,
    status,
    json: vi.fn().mockResolvedValue(response),
  })
}

beforeEach(() => {
  vi.restoreAllMocks()
  localStorage.clear()
})

// ── searchFunds ────────────────────────────────────────────────────────────────

describe('searchFunds', () => {
  it('returns MfapiSearchResult[] when API returns a valid array', async () => {
    globalThis.fetch = mockFetch(validSearchResponse)
    const result = await searchFunds('mirae')
    expect(result).toEqual(validSearchResponse)
    expect(fetch).toHaveBeenCalledOnce()
  })

  it('returns [] without making HTTP request for empty query', async () => {
    globalThis.fetch = mockFetch([])
    const result = await searchFunds('')
    expect(result).toEqual([])
    expect(fetch).not.toHaveBeenCalled()
  })

  it('returns [] without HTTP request for whitespace-only query', async () => {
    globalThis.fetch = mockFetch([])
    const result = await searchFunds('   ')
    expect(result).toEqual([])
    expect(fetch).not.toHaveBeenCalled()
  })

  it('throws when HTTP status is not OK', async () => {
    globalThis.fetch = mockFetch(null, false, 500)
    await expect(searchFunds('hdfc')).rejects.toThrow('mfapi search failed: 500')
  })

  it('throws when response body is not an array', async () => {
    globalThis.fetch = mockFetch({ error: 'something' })
    await expect(searchFunds('hdfc')).rejects.toThrow(
      'Unexpected mfapi search response shape',
    )
  })

  it('filters out elements missing schemeCode or schemeName (R7)', async () => {
    const mixed = [
      { schemeCode: 118989, schemeName: 'Valid Fund' },
      { schemeCode: 'bad', schemeName: 'Bad Code' },
      { schemeCode: 118988 },
      null,
    ]
    globalThis.fetch = mockFetch(mixed)
    const result = await searchFunds('valid')
    expect(result).toHaveLength(1)
    expect(result[0]).toEqual({ schemeCode: 118989, schemeName: 'Valid Fund' })
  })
})

// ── fetchNavHistory ────────────────────────────────────────────────────────────

describe('fetchNavHistory', () => {
  it('returns MfapiSchemeDetail when API response is valid', async () => {
    globalThis.fetch = mockFetch(validSchemeDetail)
    const result = await fetchNavHistory(118989)
    expect(result).toEqual(validSchemeDetail)
  })

  it('throws on non-OK HTTP response', async () => {
    globalThis.fetch = mockFetch(null, false, 404)
    await expect(fetchNavHistory(118989)).rejects.toThrow('mfapi fetch failed for scheme 118989')
  })

  it('throws when data field is missing from response body', async () => {
    globalThis.fetch = mockFetch({ meta: {}, status: 'SUCCESS' })
    await expect(fetchNavHistory(118989)).rejects.toThrow(
      'Unexpected mfapi detail response for scheme 118989',
    )
  })

  it('throws when data is not an array', async () => {
    globalThis.fetch = mockFetch({ meta: {}, data: 'bad', status: 'SUCCESS' })
    await expect(fetchNavHistory(118989)).rejects.toThrow(
      'Unexpected mfapi detail response for scheme 118989',
    )
  })
})

// ── fetchSchemeDetail ──────────────────────────────────────────────────────────

describe('fetchSchemeDetail', () => {
  it('returns MfapiSchemeDetail with meta.scheme_type populated', async () => {
    globalThis.fetch = mockFetch(validSchemeDetail)
    const result = await fetchSchemeDetail(118989)
    expect(result.meta.scheme_type).toBe(
      'Open Ended Schemes (Equity) - Direct Plan',
    )
  })

  it('throws when meta field is absent from response', async () => {
    globalThis.fetch = mockFetch({ data: [], status: 'SUCCESS' })
    await expect(fetchSchemeDetail(118989)).rejects.toThrow()
  })

  it('throws when meta.scheme_type is missing (not a string)', async () => {
    const noSchemeType = {
      meta: { fund_house: 'Test', scheme_category: 'Equity', scheme_code: 1, scheme_name: 'X' },
      data: [],
      status: 'SUCCESS',
    }
    globalThis.fetch = mockFetch(noSchemeType)
    await expect(fetchSchemeDetail(118989)).rejects.toThrow('meta fields missing')
  })

  it('throws when meta.scheme_code is not a number (R8)', async () => {
    const badCode = {
      ...validSchemeDetail,
      meta: { ...validSchemeDetail.meta, scheme_code: 'not-a-number' },
    }
    globalThis.fetch = mockFetch(badCode)
    await expect(fetchSchemeDetail(118989)).rejects.toThrow('meta fields missing')
  })
})
