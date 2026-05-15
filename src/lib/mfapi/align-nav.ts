import type { MfapiSchemeDetail, NavPoint } from '@/types'

export interface AlignNavResult {
  navPoints: NavPoint[]
  constraintDate: Date | null
}

// Parses "DD-MM-YYYY" via Date.UTC to avoid IST (+5:30) timezone drift.
export function parseMfapiDate(s: string): Date | null {
  const parts = s.split('-')
  if (parts.length !== 3) return null
  const day = Number(parts[0])
  const month = Number(parts[1])
  const year = Number(parts[2])
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return null
  if (day < 1 || day > 31 || month < 1 || month > 12) return null
  return new Date(Date.UTC(year, month - 1, day))
}

export function alignNavHistories(
  direct: MfapiSchemeDetail,
  regular: MfapiSchemeDetail
): AlignNavResult {
  // Parse each plan's data; drop rows with invalid date or non-finite nav.
  function parseRows(detail: MfapiSchemeDetail): Map<string, number> {
    const map = new Map<string, number>()
    for (const row of detail.data) {
      const date = parseMfapiDate(row.date)
      if (!date) continue
      const nav = parseFloat(row.nav)
      if (!Number.isFinite(nav)) continue
      map.set(date.toISOString(), nav)
    }
    return map
  }

  const directMap = parseRows(direct)
  const regularMap = parseRows(regular)

  if (directMap.size === 0 || regularMap.size === 0) {
    throw new Error('Alignment failed: one or both plans have zero valid data rows')
  }

  // Inner join: keep only ISO date keys present in both.
  const sharedKeys: string[] = []
  for (const key of directMap.keys()) {
    if (regularMap.has(key)) sharedKeys.push(key)
  }

  if (sharedKeys.length === 0) {
    throw new Error('Alignment failed: no shared dates between Direct and Regular plans')
  }

  // Sort ascending.
  sharedKeys.sort()

  const firstDirectNav = directMap.get(sharedKeys[0])!
  const firstRegularNav = regularMap.get(sharedKeys[0])!

  const navPoints: NavPoint[] = sharedKeys.map((key) => {
    const directNav = directMap.get(key)!
    const regularNav = regularMap.get(key)!
    return {
      date: new Date(key),
      directNav,
      regularNav,
      directIndexed: (directNav / firstDirectNav) * 100,
      regularIndexed: (regularNav / firstRegularNav) * 100,
    }
  })

  // Constraint date: set when Regular has history predating the aligned start.
  const alignedStart = new Date(sharedKeys[0])
  const earliestRegularKey = [...regularMap.keys()].sort()[0]
  const constraintDate =
    earliestRegularKey < sharedKeys[0] ? alignedStart : null

  return { navPoints, constraintDate }
}
