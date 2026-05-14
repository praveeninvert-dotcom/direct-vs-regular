import type { MfapiSearchResult, SchemePair } from '@/types'

type TokenClass =
  | 'DirectMarker'
  | 'RegularMarker'
  | 'GrowthMarker'
  | 'IDCWMarker'
  | 'DividendMarker'
  | 'BaseFund'

// R1: normalize dashes adjacent to non-space characters → ' - '
function normalize(name: string): string {
  return name
    .replace(/(?<=[^ ])-|-(?=[^ ])/g, ' - ')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

// R3: classify a single token; DirectMarker wins when compound (e.g. "Direct Plan Growth Plan").
// Tokens containing "fund" are always BaseFund — fund-name words take precedence over
// option markers (handles names like "Dividend Test Fund", "Twin Direct Fund").
function classify(token: string): TokenClass {
  const t = token.toLowerCase()
  if (t.includes('fund')) return 'BaseFund'
  if (t.includes('direct')) return 'DirectMarker'
  if (t.includes('idcw') || t.includes('income distribution')) return 'IDCWMarker'
  if (t.includes('dividend')) return 'DividendMarker'
  if (t.includes('growth')) return 'GrowthMarker'
  if (t.includes('regular')) return 'RegularMarker'
  return 'BaseFund'
}

interface ProcessedScheme {
  result: MfapiSearchResult
  baseFundTokens: string[]
  baseFundKey: string
  isDirect: boolean
  hasIDCW: boolean
  hasDividend: boolean
}

function processScheme(result: MfapiSearchResult): ProcessedScheme {
  const tokens = normalize(result.schemeName)
    .split(' - ')
    .map((t) => ({ token: t, cls: classify(t) }))

  const baseFundTokens = tokens
    .filter((t) => t.cls === 'BaseFund')
    .map((t) => t.token)

  return {
    result,
    baseFundTokens,
    baseFundKey: baseFundTokens.join(' ').toLowerCase(),
    isDirect: tokens.some((t) => t.cls === 'DirectMarker'),
    hasIDCW: tokens.some((t) => t.cls === 'IDCWMarker'),
    hasDividend: tokens.some((t) => t.cls === 'DividendMarker'),
  }
}

// R1-R10: classify, filter, group, and pair search results into Direct+Regular pairs
export function findSchemePairs(results: MfapiSearchResult[]): SchemePair[] {
  const processed = results.map(processScheme)

  // R5: exclude IDCW and Dividend schemes before grouping
  // R4: exclude schemes with no BaseFund tokens (empty grouping key)
  const candidates = processed.filter(
    (s) => !s.hasIDCW && !s.hasDividend && s.baseFundKey.length > 0,
  )

  // R4: group by lowercased base name
  const groups = new Map<string, ProcessedScheme[]>()
  for (const scheme of candidates) {
    const bucket = groups.get(scheme.baseFundKey) ?? []
    bucket.push(scheme)
    groups.set(scheme.baseFundKey, bucket)
  }

  const pairs: SchemePair[] = []

  for (const group of groups.values()) {
    const directCandidates = group.filter((s) => s.isDirect)
    // R7: Regular only by pairing — a scheme without a DirectMarker is a Regular candidate
    const regularCandidates = group.filter((s) => !s.isDirect)

    // R8: require exactly 1 Direct and at least 1 Regular; drop group otherwise
    if (directCandidates.length !== 1 || regularCandidates.length === 0) continue

    const direct = directCandidates[0]

    // R8 tiebreak: lowest scheme code wins among Regular candidates
    const regular = regularCandidates.reduce((min, s) =>
      s.result.schemeCode < min.result.schemeCode ? s : min,
    )

    // R9: fundName uses original casing from DirectMarker scheme's BaseFund tokens
    pairs.push({
      fundName: direct.baseFundTokens.join(' '),
      directCode: direct.result.schemeCode,
      regularCode: regular.result.schemeCode,
      directSchemeName: direct.result.schemeName,
      regularSchemeName: regular.result.schemeName,
    })
  }

  return pairs
}
