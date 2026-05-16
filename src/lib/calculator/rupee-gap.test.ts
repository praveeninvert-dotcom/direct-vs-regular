import { describe, it, expect } from 'vitest'
import { calculateRupeeGap } from './rupee-gap'
import { makeNavPoint } from '@/test/fixtures/nav-point'

// Covers AE7: amount=₹1,00,000 with specific NAV values
const aeNavPoints = [
  makeNavPoint(2015, 1, 1, 50, 49),
  makeNavPoint(2020, 1, 1, 150, 143),
]

// 12-year dataset — all presets (1Y through 10Y) fit without overrunning
const longNavPoints = [
  makeNavPoint(2012, 1, 1, 10, 9.5),
  makeNavPoint(2015, 1, 1, 15, 14),
  makeNavPoint(2018, 1, 1, 25, 23),
  makeNavPoint(2021, 1, 1, 40, 36),
  makeNavPoint(2024, 1, 1, 60, 54),
]

// 6-month dataset — all non-Max presets overrun
const shortNavPoints = [
  makeNavPoint(2024, 1, 1, 10, 9.5),
  makeNavPoint(2024, 6, 1, 11, 10.4),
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
    // lastDate = 2024-01-01. 1Y back = 2023-01-01.
    // Points at 2012, 2015, 2018, 2021, 2024: first >= 2023-01-01 is 2024-01-01 (index 4).
    const result = calculateRupeeGap(longNavPoints, 50000, '1Y')
    expect(result).not.toBeNull()
    expect(result!.overrun).toBe(false)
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

  it('Covers AE4: Max is unconditional fallback — 10Y on 6-month dataset uses navPoints[0], not a shorter preset', () => {
    const result10Y = calculateRupeeGap(shortNavPoints, 10000, '10Y')
    const resultMax = calculateRupeeGap(shortNavPoints, 10000, 'Max')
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
    const singlePoint = [makeNavPoint(2020, 1, 1, 100, 95)]
    const result = calculateRupeeGap(singlePoint, 10000, 'Max')
    expect(result!.effectiveStart).toEqual(singlePoint[0].date)
    expect(result!.effectiveEnd).toEqual(singlePoint[0].date)
    expect(result!.directFinal).toBeCloseTo(10000, 4)
    expect(result!.regularFinal).toBeCloseTo(10000, 4)
  })

  it('IST drift guard: theoretical cutoff uses UTC methods (getUTCFullYear vs getFullYear)', () => {
    // lastDate = 2024-03-15. 1Y back = 2023-03-15 UTC midnight.
    // Two points at 2023-03-14 and 2023-03-15: correct UTC path picks the 15th.
    const points = [
      makeNavPoint(2023, 3, 14, 10, 9.5),
      makeNavPoint(2023, 3, 15, 11, 10.4),
      makeNavPoint(2024, 3, 15, 20, 18.5),
    ]
    const result = calculateRupeeGap(points, 10000, '1Y')
    expect(result!.effectiveStart.getUTCFullYear()).toBe(2023)
    expect(result!.effectiveStart.getUTCMonth()).toBe(2) // March (0-indexed)
    expect(result!.effectiveStart.getUTCDate()).toBe(15)
    expect(result!.overrun).toBe(false)
  })
})
