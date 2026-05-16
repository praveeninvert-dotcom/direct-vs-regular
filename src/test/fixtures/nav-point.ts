import type { NavPoint } from '@/types'

export function makeNavPoint(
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
