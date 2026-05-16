import type { NavPoint } from '@/types'

export type Preset = '1Y' | '3Y' | '5Y' | '10Y' | 'Max'

export interface CalculationResult {
  directFinal: number
  regularFinal: number
  gap: number
  effectiveStart: Date
  effectiveEnd: Date
  overrun: boolean
}

const PRESET_YEARS: Record<Exclude<Preset, 'Max'>, number> = {
  '1Y': 1,
  '3Y': 3,
  '5Y': 5,
  '10Y': 10,
}

export function calculateRupeeGap(
  navPoints: NavPoint[],
  amount: number,
  preset: Preset
): CalculationResult | null {
  if (navPoints.length === 0) return null

  const firstPoint = navPoints[0]
  const lastPoint = navPoints[navPoints.length - 1]

  let effectiveStartIndex = 0
  let overrun = false

  if (preset !== 'Max') {
    const years = PRESET_YEARS[preset]
    const theoreticalStart = new Date(
      Date.UTC(
        lastPoint.date.getUTCFullYear() - years,
        lastPoint.date.getUTCMonth(),
        lastPoint.date.getUTCDate()
      )
    )

    if (theoreticalStart.getTime() < firstPoint.date.getTime()) {
      overrun = true
      effectiveStartIndex = 0
    } else {
      const idx = navPoints.findIndex((p) => p.date.getTime() >= theoreticalStart.getTime())
      effectiveStartIndex = idx === -1 ? 0 : idx
    }
  }

  const startPoint = navPoints[effectiveStartIndex]

  const directUnits = amount / startPoint.directNav
  const regularUnits = amount / startPoint.regularNav
  const directFinal = directUnits * lastPoint.directNav
  const regularFinal = regularUnits * lastPoint.regularNav

  return {
    directFinal,
    regularFinal,
    gap: directFinal - regularFinal,
    effectiveStart: startPoint.date,
    effectiveEnd: lastPoint.date,
    overrun,
  }
}
