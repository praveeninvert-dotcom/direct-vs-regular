---
title: "Fund token guard: check 'fund' before any marker keyword in classify()"
date: 2026-05-14
category: docs/solutions/best-practices
module: mfapi/pair-schemes
problem_type: best_practice
component: tooling
severity: high
applies_when:
  - Adding new keywords to the classify() token classifier
  - Editing the order of branches in classify()
  - Extending scheme-pairing logic to handle new Indian MF naming patterns
tags:
  - token-classifier
  - mutual-fund
  - scheme-pairing
  - invariant-guard
  - naming-collision
  - mfapi
---

# Fund token guard: check 'fund' before any marker keyword in classify()

## Context

The scheme-pairing algorithm in `src/lib/mfapi/pair-schemes.ts` classifies each token of a scheme name into one of: `DirectMarker`, `RegularMarker`, `GrowthMarker`, `IDCWMarker`, `DividendMarker`, or `BaseFund`. `BaseFund` tokens are joined to form the grouping key that pairs a Direct scheme with its Regular counterpart; `IDCWMarker` and `DividendMarker` tokens trigger R5 exclusion, which drops dividend/IDCW variants before grouping.

The problem surface is the classifier's priority chain. Fund names like "Dividend Test Fund" and "Twin Direct Fund" contain option-marker words ("dividend", "direct") as part of the fund name itself. Without a guard, these trigger the wrong branch — excluding a valid Direct Growth scheme or inflating the DirectMarker count for a Regular scheme.

## Guidance

Check `t.includes('fund')` first in the classify priority chain. In Indian mutual fund naming conventions as used by mfapi.in, no option-marker phrase ("Direct Plan", "Regular Plan", "Growth", "IDCW", "Income Distribution cum Capital Withdrawal", "Dividend") ever contains the word "fund". Fund name segments frequently do. This makes `t.includes('fund')` a safe, cheap discriminant that gates the entire rest of the chain.

```typescript
// Broken — fund names containing marker words are misclassified
function classify(token: string): TokenClass {
  const t = token.toLowerCase()
  if (t.includes('direct')) return 'DirectMarker'
  if (t.includes('idcw') || t.includes('income distribution')) return 'IDCWMarker'
  if (t.includes('dividend')) return 'DividendMarker'
  if (t.includes('growth')) return 'GrowthMarker'
  if (t.includes('regular')) return 'RegularMarker'
  return 'BaseFund'
}

// Correct — fund-name tokens always win before any marker check
function classify(token: string): TokenClass {
  const t = token.toLowerCase()
  if (t.includes('fund')) return 'BaseFund'   // no Indian MF option marker contains "fund"
  if (t.includes('direct')) return 'DirectMarker'
  if (t.includes('idcw') || t.includes('income distribution')) return 'IDCWMarker'
  if (t.includes('dividend')) return 'DividendMarker'
  if (t.includes('growth')) return 'GrowthMarker'
  if (t.includes('regular')) return 'RegularMarker'
  return 'BaseFund'
}
```

## Why This Matters

Getting this wrong produces two classes of silent failure:

**False R5 exclusion.** A fund like `"Dividend Test Fund - Direct Plan - Growth"` is silently dropped from pairing results. The user never sees it in the comparison UI. No error is thrown; the scheme simply vanishes. This is especially harmful for lesser-known fund houses whose names happen to include common marker words.

**Miscounted marker cardinality.** A fund like `"Twin Direct Fund - Regular Plan - Growth"` gets a spurious `DirectMarker` token from the fund name, skewing the direct-candidate count. R8 requires exactly one `DirectMarker` per group; spurious markers break that check and silently drop otherwise-valid pairs.

Both failures are invisible at runtime — they produce missing data in results, not exceptions.

## When to Apply

Apply this guard whenever you extend the classifier to handle new token categories. The invariant to preserve: **any token containing "fund" is a fund-name token, not an option-type token**.

Recheck if mfapi changes its naming scheme. The invariant holds for all observed scheme names from mfapi.in as of 2025. If an option-type token containing "fund" is ever introduced upstream, the guard would need to become more specific (e.g. exact-match on known option-token phrases before falling through to the fund check).

## Examples

| Scheme name | Without guard | With guard |
|---|---|---|
| `Dividend Test Fund - Direct Plan - Growth` | "Dividend Test Fund" → `DividendMarker` → R5 excludes entire scheme | "Dividend Test Fund" → `BaseFund` (fund guard fires); "Direct Plan" → `DirectMarker`; pair forms correctly |
| `Twin Direct Fund - Regular Plan - Growth` | "Twin Direct Fund" → `DirectMarker`; inflates Direct count → R8 drops group | "Twin Direct Fund" → `BaseFund` (fund guard fires); "Regular Plan" → `RegularMarker`; Regular candidate correct |
| `HDFC Mid-Cap Opportunities Fund - Direct Plan - Growth` | No collision | No change — guard fires on fund name token either way |

The regression fixture in `pair-schemes.test.ts`: `'Dividend Test Fund - Direct Plan - Growth'` must produce a paired Direct result, not an empty set.

## Related

- `src/lib/mfapi/pair-schemes.ts` — classifier implementation
- `src/lib/mfapi/pair-schemes.test.ts` — "DividendMarker scheme excluded before grouping" test
- `docs/plans/2026-05-13-001-feat-scheme-pairing-algorithm-plan.md` — R3, R5 requirements that define classifier categories
