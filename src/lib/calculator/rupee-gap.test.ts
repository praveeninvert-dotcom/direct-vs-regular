import { describe, it, expect } from 'vitest'
import { calculateRupeeGap } from './rupee-gap'
import type { NavPoint } from '@/types'

function makePoint(
  year: number,
  month: number,
  day: number,
  directNav: number,
  regularNav: number
): NavPoint {
  return {
    date: new Date(Date.UTC(year, month - 1, day)),
    directNav,
    regularNav,
    directIndexed: 100,
    regularIndexed: 100,
  }
}

// Covers AE7: amount=₹1,00,000 with specific NAV values
const aeNavPoints: NavPoint[] = [
  makePoint(2015, 1, 1, 50, 49),
  makePoint(2020, 1, 1, 150, 143),
]

// 12-year dataset — all presets (1Y through 10Y) fit without overrunning
const longNavPoints: NavPoint[] = [
  makePoint(2012, 1, 1, 10, 9.5),
  makePoint(2015, 1, 1, 15, 14),
  makePoint(2018, 1, 1, 25, 23),
  makePoint(2021, 1, 1, 40, 36),
  makePoint(2024, 1, 1, 60, 54),
]

// 6-month dataset — all non-Max presets overrun
const shortNavPoints: NavPoint[] = [
  makePoint(2024, 1, 1, 10, 9.5),
  makePoint(2024, 6, 1, 11, 10.4),
]

describe('calculateRupeeGap', () => {
  // ── Happy paths ──────────────────────────────────────────────────────────

  it('Covers AE7: lump-sum math — amount=100000, direct 50→150, regular 49→143', () => {
    const result = calculateRupeeGap(aeNavPoints, 100000, 'Max')
    expect(result).not.toBeNull()
    // directUnits = 100000 / 50 = 2000; directFinal = 2000 × 150 = 300000
    expect(result!.directFinal).toBeCloseTo(300000, 0)
    // regularUnits = 100000 / 49 ≈ 2040.816; regularFinal ≈ 2040.816 × 143 ≈ 291836.73
    expect(result!.regularFinal).toBeCloseTo(291836.73, 1)
    // gap ≈ 8163.27 — within ₹1 of expected per plan spec
    expect(result!.gap).toBeCloseTo(8163.27, 0)
    expect(result!.overrun).toBe(false)
  })

  it('Max preset: always uses navPoints[0] as start, overrun is false', () => {
    const result = calculateRupeeGap(aeNavPoints, 100000, 'Max')
    expect(result!.effectiveStart).toEqual(aeNavPoints[0].date)
    expect(result!.effectiveEnd).toEqual(aeNavPoints[aeNavPoints.length - 1].date)
    expect(result!.overrun).toBe(false)
  })

  // ── Covers AE9: 1Y cutoff uses UTC date arithmetic ────────────────────

  it('Covers AE9: 1Y preset — effectiveStart is first point ≥ (lastDate − 1Y) via UTC arithmetic', () => {
    // lastDate = 2024-01-01 (UTC midnight). 1Y cutoff = 2023-01-01.
    // longNavPoints[1] = 2015-01-01, [2] = 2018-01-01, [3] = 2021-01-01, [4] = 2024-01-01.
    // First point >= 2023-01-01 is [3] (2021-01-01)? No — 2021 < 2023.
    // [4] = 2024-01-01 >= 2023-01-01. So effectiveStart = longNavPoints[3] (2021-01-01)?
    // Let me recalculate: points are 2012, 2015, 2018, 2021, 2024.
    // lastDate = 2024-01-01. 1Y back = 2023-01-01.
    // findIndex: 2012 < 2023, 2015 < 2023, 2018 < 2023, 2021 < 2023, 2024 >= 2023 → index 4.
    // effectiveStart = longNavPoints[4] = 2024-01-01.
    const result = calculateRupeeGap(longNavPoints, 50000, '1Y')
    expect(result).not.toBeNull()
    expect(result!.overrun).toBe(false)
    // effectiveStart should be 2024-01-01 (first point >= 2023-01-01)
    expect(result!.effectiveStart.getUTCFullYear()).toBe(2024)
    expect(result!.effectiveStart.getUTCMonth()).toBe(0) // January
    expect(result!.effectiveStart.getUTCDate()).toBe(1)
  })

  // ── Covers AE3 / AE4: overrun behaviour ──────────────────────────────

  it('Covers AE3: 5Y on 6-month dataset → overrun=true, effectiveStart=navPoints[0]', () => {
    const result = calculateRupeeGap(shortNavPoints, 10000, '5Y')
    expect(result).not.toBeNull()
    expect(result!.overrun).toBe(true)
    expect(result!.effectiveStart).toEqual(shortNavPoints[0].date)
  })

  it('Covers AE4: Max is unconditional fallback — 10Y on 6-month dataset still uses navPoints[0], not a shorter preset', () => {
    const result10Y = calculateRupeeGap(shortNavPoints, 10000, '10Y')
    const resultMax = calculateRupeeGap(shortNavPoints, 10000, 'Max')
    // Both should produce the same effectiveStart (navPoints[0]) and gap
    expect(result10Y!.effectiveStart).toEqual(resultMax!.effectiveStart)
    expect(result10Y!.gap).toBeCloseTo(resultMax!.gap, 4)
    expect(result10Y!.overrun).toBe(true)
    expect(resultMax!.overrun).toBe(false)
  })

  // ── Covers AE6: no overrun when dataset is long enough ───────────────

  it('Covers AE6: 1Y, 3Y, 5Y, 10Y on 12-year dataset — none produce overrun', () => {
    for (const preset of ['1Y', '3Y', '5Y', '10Y'] as const) {
      const result = calculateRupeeGap(longNavPoints, 10000, preset)
      expect(result!.overrun).toBe(false)
    }
  })

  // ── Edge cases ────────────────────────────────────────────────────────

  it('empty navPoints → returns null', () => {
    expect(calculateRupeeGap([], 100000, 'Max')).toBeNull()
  })

  it('single-point dataset: effectiveStart and effectiveEnd are the same point', () => {
    const singlePoint = [makePoint(2020, 1, 1, 100, 95)]
    const result = calculateRupeeGap(singlePoint, 10000, 'Max')
    expect(result!.effectiveStart).toEqual(singlePoint[0].date)
    expect(result!.effectiveEnd).toEqual(singlePoint[0].date)
    // units × same NAV = original amount; gap from rounding only
    expect(result!.directFinal).toBeCloseTo(10000, 4)
    expect(result!.regularFinal).toBeCloseTo(10000, 4)
  })

  it('IST drift guard: theoretical cutoff uses UTC methods (getUTCFullYear vs getFullYear)', () => {
    // lastDate = 2024-03-15 (UTC midnight). 1Y back = 2023-03-15 UTC midnight.
    // Provide two points: 2023-03-14 and 2023-03-15. Correct (UTC) path picks 2023-03-15.
    // A local-time path in IST (+5:30) would compute 2023-03-14T18:30Z as the cutoff,
    // picking 2023-03-14 — but since tests run in UTC, we verify the UTC semantics directly.
    const points = [
      makePoint(2023, 3, 14, 10, 9.5),
      makePoint(2023, 3, 15, 11, 10.4),
      makePoint(2024, 3, 15, 20, 18.5),
    ]
    const result = calculateRupeeGap(points, 10000, '1Y')
    // 1Y from 2024-03-15 = 2023-03-15; first point >= 2023-03-15 is index 1
    expect(result!.effectiveStart.getUTCFullYear()).toBe(2023)
    expect(result!.effectiveStart.getUTCMonth()).toBe(2) // March (0-indexed)
    expect(result!.effectiveStart.getUTCDate()).toBe(15)
    expect(result!.overrun).toBe(false)
  })
})
