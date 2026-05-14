import { describe, it, expect } from 'vitest'
import { findSchemePairs } from './pair-schemes'
import {
  miraeSearchResults,
  hdfcSearchResults,
  paragParikhSearchResults,
  nipponAllCapsResults,
  nipponCompoundResults,
  loneNoMarkerResults,
  twoDirectResults,
  sbiSearchResults,
  tiebreakResults,
  dividendResults,
} from '@/test/fixtures/mock-search-results'

// ── Happy paths ────────────────────────────────────────────────────────────────

describe('findSchemePairs', () => {
  it('AE1: returns one pair for standard naming (Regular identified by pairing)', () => {
    const result = findSchemePairs(miraeSearchResults)
    expect(result).toHaveLength(1)
    expect(result[0].directCode).toBe(118989)
    expect(result[0].regularCode).toBe(118988)
    expect(result[0].fundName).toMatch(/mirae asset large cap fund/i)
  })

  it('AE3: detects DirectMarker at end position (HDFC)', () => {
    const result = findSchemePairs(hdfcSearchResults)
    expect(result).toHaveLength(1)
    expect(result[0].directCode).toBe(200001)
    expect(result[0].regularCode).toBe(200002)
  })

  it('R1: normalizes bare dash before tokenization (Parag Parikh)', () => {
    const result = findSchemePairs(paragParikhSearchResults)
    expect(result).toHaveLength(1)
    expect(result[0].directCode).toBe(300001)
    expect(result[0].regularCode).toBe(300002)
  })

  it('case-insensitive: classifies ALL CAPS scheme names correctly (Nippon)', () => {
    const result = findSchemePairs(nipponAllCapsResults)
    expect(result).toHaveLength(1)
    expect(result[0].directCode).toBe(400001)
    expect(result[0].regularCode).toBe(400002)
  })

  it('compound token: DirectMarker detected inside multi-keyword token (Nippon)', () => {
    const result = findSchemePairs(nipponCompoundResults)
    expect(result).toHaveLength(1)
    expect(result[0].directCode).toBe(500001)
    expect(result[0].regularCode).toBe(500002)
  })

  it('R8 tiebreak: selects Regular with the lowest scheme code', () => {
    const result = findSchemePairs(tiebreakResults)
    expect(result).toHaveLength(1)
    expect(result[0].directCode).toBe(100)
    expect(result[0].regularCode).toBe(201)
  })

  it('R10: multiple distinct base names produce multiple pairs', () => {
    const combined = [...miraeSearchResults, ...hdfcSearchResults]
    const result = findSchemePairs(combined)
    expect(result).toHaveLength(2)
    const codes = result.map((p) => p.directCode).sort()
    expect(codes).toContain(118989)
    expect(codes).toContain(200001)
  })

  it('SchemePair carries directSchemeName and regularSchemeName strings', () => {
    const result = findSchemePairs(miraeSearchResults)
    expect(result[0].directSchemeName).toBe(
      'Mirae Asset Large Cap Fund - Direct Plan - Growth',
    )
    expect(result[0].regularSchemeName).toBe(
      'Mirae Asset Large Cap Fund - Growth Plan',
    )
  })

  it('fundName preserves original casing (not lowercased grouping key)', () => {
    const result = findSchemePairs(miraeSearchResults)
    expect(result[0].fundName).toMatch(/Mirae Asset/)
  })
})

// ── IDCW / Dividend filtering (R5) ────────────────────────────────────────────

describe('findSchemePairs — R5 filtering', () => {
  it('AE4: IDCW scheme excluded; pair still forms from remaining Regular + Direct', () => {
    const result = findSchemePairs(sbiSearchResults)
    expect(result).toHaveLength(1)
    expect(result[0].directCode).toBe(800001)
    expect(result[0].regularCode).toBe(800002)
    const codes = result.map((p) => p.regularCode)
    expect(codes).not.toContain(800003)
  })

  it('DividendMarker scheme excluded before grouping', () => {
    const result = findSchemePairs(dividendResults)
    expect(result).toHaveLength(1)
    expect(result[0].directCode).toBe(900001)
    expect(result[0].regularCode).toBe(900003)
    const regularCodes = result.map((p) => p.regularCode)
    expect(regularCodes).not.toContain(900002)
  })

  it('returns [] when all results are IDCW variants', () => {
    const allIdcw = miraeSearchResults.filter((r) =>
      r.schemeName.toUpperCase().includes('IDCW'),
    )
    expect(findSchemePairs(allIdcw)).toEqual([])
  })
})

// ── Edge cases and rejection paths ────────────────────────────────────────────

describe('findSchemePairs — edge cases', () => {
  it('AE2: lone no-marker scheme without a Direct counterpart is omitted', () => {
    expect(findSchemePairs(loneNoMarkerResults)).toEqual([])
  })

  it('AE6: group with two Direct schemes is rejected entirely', () => {
    expect(findSchemePairs(twoDirectResults)).toEqual([])
  })

  it('returns [] for empty input', () => {
    expect(findSchemePairs([])).toEqual([])
  })

  it('group with 0 Direct schemes drops silently without throwing', () => {
    const noDirectGroup = [
      { schemeCode: 1, schemeName: 'Some Fund - Regular Plan - Growth' },
      { schemeCode: 2, schemeName: 'Some Fund - Growth Plan' },
    ]
    expect(() => findSchemePairs(noDirectGroup)).not.toThrow()
    expect(findSchemePairs(noDirectGroup)).toEqual([])
  })

  it('group with 0 Regular Growth schemes drops silently', () => {
    const noRegularGroup = [
      { schemeCode: 1, schemeName: 'Only Direct Fund - Direct Plan - Growth' },
    ]
    expect(findSchemePairs(noRegularGroup)).toEqual([])
  })
})
