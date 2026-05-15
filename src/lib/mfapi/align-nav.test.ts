import { describe, it, expect } from 'vitest'
import { alignNavHistories, parseMfapiDate } from './align-nav'
import {
  mockDirectNavHistory,
  mockRegularNavHistory,
  mockBrokenNavHistory,
} from '@/test/fixtures/mock-nav-history'
import type { MfapiSchemeDetail } from '@/types'

// ── parseMfapiDate ────────────────────────────────────────────────────────────

describe('parseMfapiDate', () => {
  it('parses a valid DD-MM-YYYY date without timezone drift', () => {
    const d = parseMfapiDate('01-03-2013')
    expect(d).not.toBeNull()
    expect(d!.getUTCFullYear()).toBe(2013)
    expect(d!.getUTCMonth()).toBe(2) // March = 2
    expect(d!.getUTCDate()).toBe(1)
  })

  it('returns null for an invalid date string', () => {
    expect(parseMfapiDate('bad-date')).toBeNull()
    expect(parseMfapiDate('32-01-2020')).toBeNull()
    expect(parseMfapiDate('')).toBeNull()
  })
})

// ── alignNavHistories ─────────────────────────────────────────────────────────

describe('alignNavHistories', () => {
  it('happy path: returns 10 aligned NavPoints for the overlapping date range', () => {
    const { navPoints, constraintDate } = alignNavHistories(
      mockDirectNavHistory,
      mockRegularNavHistory
    )
    expect(navPoints).toHaveLength(10)
    // constraint date set: Regular starts Oct 2012, aligned starts Mar 2013
    expect(constraintDate).not.toBeNull()
  })

  it('inner join drops non-overlapping dates (covers AE2)', () => {
    const directOnly: MfapiSchemeDetail = {
      ...mockDirectNavHistory,
      data: [
        { date: '01-03-2013', nav: '10.00' },
        { date: '01-04-2013', nav: '11.00' },
        { date: '01-05-2013', nav: '12.00' },
      ],
    }
    const regularOnly: MfapiSchemeDetail = {
      ...mockRegularNavHistory,
      data: [
        { date: '01-04-2013', nav: '9.50' },
        { date: '01-05-2013', nav: '9.80' },
        { date: '01-06-2013', nav: '10.00' },
      ],
    }
    const { navPoints } = alignNavHistories(directOnly, regularOnly)
    // Only Apr and May are shared
    expect(navPoints).toHaveLength(2)
    const firstDate = navPoints[0].date
    expect(firstDate.getUTCMonth()).toBe(3) // April = 3
  })

  it('result is sorted ascending regardless of mfapi newest-first input', () => {
    const { navPoints } = alignNavHistories(mockDirectNavHistory, mockRegularNavHistory)
    for (let i = 1; i < navPoints.length; i++) {
      expect(navPoints[i].date.getTime()).toBeGreaterThan(navPoints[i - 1].date.getTime())
    }
  })

  it('first aligned point has both indexed values = 100 (covers AE3)', () => {
    const { navPoints } = alignNavHistories(mockDirectNavHistory, mockRegularNavHistory)
    expect(navPoints[0].directIndexed).toBeCloseTo(100, 5)
    expect(navPoints[0].regularIndexed).toBeCloseTo(100, 5)
  })

  it('directIndexed = 200 at last point where Direct NAV doubled (covers AE3)', () => {
    const { navPoints } = alignNavHistories(mockDirectNavHistory, mockRegularNavHistory)
    const last = navPoints[navPoints.length - 1]
    // Direct: 10.00 → 20.00 = ×2 → indexed = 200
    expect(last.directIndexed).toBeCloseTo(200, 5)
    // Regular: 9.50 → 12.40 → indexed = 12.40 / 9.50 × 100 ≈ 130.526
    expect(last.regularIndexed).toBeCloseTo((12.40 / 9.50) * 100, 3)
  })

  it('constraint date set when Regular predates aligned start (covers AE4)', () => {
    const { constraintDate, navPoints } = alignNavHistories(
      mockDirectNavHistory,
      mockRegularNavHistory
    )
    expect(constraintDate).not.toBeNull()
    // constraintDate is the earliest aligned date
    expect(constraintDate!.getTime()).toBe(navPoints[0].date.getTime())
  })

  it('constraint date null when Regular and Direct share the same earliest date (covers AE5)', () => {
    const sameStart: MfapiSchemeDetail = {
      ...mockRegularNavHistory,
      data: mockDirectNavHistory.data, // same data = same start date
    }
    const { constraintDate } = alignNavHistories(mockDirectNavHistory, sameStart)
    expect(constraintDate).toBeNull()
  })

  it('isolated bad row dropped silently; rest of the dataset aligns normally', () => {
    const withBadRow: MfapiSchemeDetail = {
      ...mockDirectNavHistory,
      data: [
        { date: 'bad-date', nav: '99.99' },
        ...mockDirectNavHistory.data,
      ],
    }
    const { navPoints } = alignNavHistories(withBadRow, mockRegularNavHistory)
    expect(navPoints).toHaveLength(10) // bad row dropped, 10 valid rows remain
  })

  it('throws when all Direct dates are unparseable (covers AE7/R16)', () => {
    expect(() => alignNavHistories(mockBrokenNavHistory, mockRegularNavHistory)).toThrow()
  })

  it('throws when all Regular navs are unparseable (covers AE7/R16)', () => {
    const brokenNav: MfapiSchemeDetail = {
      ...mockRegularNavHistory,
      data: mockRegularNavHistory.data.map((p) => ({ ...p, nav: 'NaN' })),
    }
    expect(() => alignNavHistories(mockDirectNavHistory, brokenNav)).toThrow()
  })

  it('throws when inner join is empty (no shared dates)', () => {
    const directFuture: MfapiSchemeDetail = {
      ...mockDirectNavHistory,
      data: [{ date: '01-01-2030', nav: '100.00' }],
    }
    expect(() => alignNavHistories(directFuture, mockRegularNavHistory)).toThrow()
  })
})
