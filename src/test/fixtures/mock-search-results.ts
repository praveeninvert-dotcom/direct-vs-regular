import type { MfapiSearchResult } from '@/types'

// AE1: Standard naming (Mirae Asset) — Regular scheme intentionally has NO plan
// marker ("Growth Plan" only). Tests the "Regular by pairing" rule (R7).
// Group 1 also contains an IDCW variant to exercise the R5 filter (AE4 variant).
export const miraeSearchResults: MfapiSearchResult[] = [
  { schemeCode: 118989, schemeName: 'Mirae Asset Large Cap Fund - Direct Plan - Growth' },
  { schemeCode: 118988, schemeName: 'Mirae Asset Large Cap Fund - Growth Plan' },
  { schemeCode: 118990, schemeName: 'Mirae Asset Large Cap Fund - Direct Plan - IDCW' },
]

// AE3: End-position DirectMarker (HDFC) — "Direct Plan" is the last token.
// Verifies that classification is position-agnostic (R6).
export const hdfcSearchResults: MfapiSearchResult[] = [
  { schemeCode: 200001, schemeName: 'HDFC Mid Cap Opportunities Fund - Growth Option - Direct Plan' },
  { schemeCode: 200002, schemeName: 'HDFC Mid Cap Opportunities Fund - Growth Option' },
]

// R1 normalization: bare dash (no "Plan" keyword, Parag Parikh style).
// "Fund- Direct Growth" normalizes "Fund-" → "Fund - " before tokenization.
export const paragParikhSearchResults: MfapiSearchResult[] = [
  { schemeCode: 300001, schemeName: 'Parag Parikh ELSS Tax Saver Fund- Direct Growth' },
  { schemeCode: 300002, schemeName: 'Parag Parikh ELSS Tax Saver Fund- Regular Growth' },
]

// ALL CAPS (Nippon India) — case-insensitive classification.
// Group includes an ALL CAPS IDCW variant (dropped by R5) and a Growth variant.
export const nipponAllCapsResults: MfapiSearchResult[] = [
  { schemeCode: 400001, schemeName: 'NIPPON INDIA SMALL CAP FUND - DIRECT PLAN - GROWTH OPTION' },
  { schemeCode: 400002, schemeName: 'NIPPON INDIA SMALL CAP FUND - REGULAR PLAN - GROWTH OPTION' },
  { schemeCode: 400003, schemeName: 'NIPPON INDIA SMALL CAP FUND - DIRECT PLAN - IDCW OPTION' },
]

// Compound token (Nippon India) — "Direct Plan Growth Plan" is a single token
// after normalization; DirectMarker wins and scheme is classified Direct.
export const nipponCompoundResults: MfapiSearchResult[] = [
  { schemeCode: 500001, schemeName: 'Nippon India Small Cap Fund - Direct Plan Growth Plan - Growth Option' },
  { schemeCode: 500002, schemeName: 'Nippon India Small Cap Fund - Regular Plan - Growth Option' },
]

// AE2: Lone no-marker scheme — "Some Fund - Growth Plan" with no Direct counterpart
// in the same result set. Must be omitted (not classified as Regular).
export const loneNoMarkerResults: MfapiSearchResult[] = [
  { schemeCode: 600001, schemeName: 'Some Obscure Fund - Growth Plan' },
]

// AE6: Two-Direct group — both schemes carry a DirectMarker. The group must be
// rejected (R8 requires exactly one Direct Growth scheme).
export const twoDirectResults: MfapiSearchResult[] = [
  { schemeCode: 700001, schemeName: 'Twin Direct Fund - Direct Plan - Growth' },
  { schemeCode: 700002, schemeName: 'Twin Direct Fund - Direct Growth' },
]

// AE4: SBI IDCW — full IDCW name with parenthetical. Excluded by R5 before grouping.
// Includes a non-IDCW Regular so the pair can still form if Direct exists.
export const sbiSearchResults: MfapiSearchResult[] = [
  { schemeCode: 800001, schemeName: 'SBI Small Cap Fund - Direct Plan - Growth' },
  { schemeCode: 800002, schemeName: 'SBI Small Cap Fund - Regular Plan - Growth' },
  {
    schemeCode: 800003,
    schemeName:
      'SBI Small Cap Fund - Regular Plan - Income Distribution cum Capital Withdrawal Option (IDCW)',
  },
]

// R8 tiebreak fixture: two Regular Growth schemes with the same base name.
// The one with the lowest schemeCode (201) should win.
export const tiebreakResults: MfapiSearchResult[] = [
  { schemeCode: 100, schemeName: 'Tiebreak Test Fund - Direct Plan - Growth' },
  { schemeCode: 300, schemeName: 'Tiebreak Test Fund - Regular Plan - Growth' },
  { schemeCode: 201, schemeName: 'Tiebreak Test Fund - Growth Plan' },
]

// DividendMarker fixture: scheme with "Dividend" keyword — excluded by R5.
export const dividendResults: MfapiSearchResult[] = [
  { schemeCode: 900001, schemeName: 'Dividend Test Fund - Direct Plan - Growth' },
  { schemeCode: 900002, schemeName: 'Dividend Test Fund - Regular Plan - Dividend' },
  { schemeCode: 900003, schemeName: 'Dividend Test Fund - Regular Plan - Growth' },
]
