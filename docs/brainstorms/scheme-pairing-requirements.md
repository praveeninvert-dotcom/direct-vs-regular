---
date: 2026-05-13
topic: scheme-pairing
---

# Scheme Name Pairing

## Summary

Define the algorithm that converts raw mfapi search results — with 6+ inconsistent naming conventions across fund houses — into a deduplicated list of clean fund names, each backed by a verified Direct+Regular Growth pair. Name-based token classification drives search; API verification gates chart display.

---

## Problem Frame

mfapi's `/mf/search` endpoint returns scheme names that vary significantly by fund house in how they signal Direct vs Regular plans and Growth vs IDCW options. The same fund can appear as:

- `Mirae Asset Large Cap Fund - Growth Plan` (Regular implied, no keyword)
- `HDFC Mid Cap Fund - Growth Option - Direct Plan` (plan marker at the end)
- `Parag Parikh ELSS Tax Saver Fund- Direct Growth` (no "Plan" keyword, single-dash separator)
- `NIPPON INDIA SMALL CAP FUND - Direct Plan - IDCW Option` (ALL CAPS)
- `Nippon India Small Cap Fund - Direct Plan Growth Plan - Growth Option` (compound token)

The architecture doc's suggested approach — matching on `"Direct Plan"` / `"Regular Plan"` substrings in a fixed position — fails on approximately 40% of real fund houses observed in live API responses. This creates a silent correctness risk: funds get omitted from results or misclassified without the user understanding why.

The second failure mode is classification by absence: inferring that any scheme without a Direct marker is Regular. A fund that returns a single result with no plan marker at all would be silently misclassified as Regular and paired with nothing.

---

## Key Flows

- F1. **Search and deduplication**
  - **Trigger:** User types into the fund search input (debounced)
  - **Steps:**
    1. Fetch raw results from mfapi search endpoint
    2. Normalize separators across all results
    3. Tokenize each result and classify tokens
    4. Filter out IDCW and Dividend-option results
    5. Group Growth results by reconstructed base name
    6. Retain only groups with exactly one confirmed Direct and at least one Regular
    7. Return deduplicated list of clean fund names
  - **Outcome:** User sees a list of fund names they can select; each name is backed by a ready-to-use Direct+Regular pair
  - **Failure path:** mfapi HTTP errors surface as a search-unavailable inline error state; classification failures drop groups silently. If all groups fail or the call fails, the search returns empty.
  - **Covered by:** R1–R8

- F2. **Post-selection pair verification**
  - **Trigger:** User selects a fund name from the deduplicated list
  - **Steps:**
    1. Retrieve the Direct and Regular scheme codes for the selected base name (from F1 output)
    2. Fetch scheme detail for both codes (parallel requests)
    3. Confirm that `meta.scheme_type` on the Direct result contains "Direct" and the Regular result does not
    4. If confirmed, proceed to NAV fetch
    5. If verification fails, show an error state for that fund
  - **Outcome:** Chart proceeds with a verified pair, or user sees an inline error with no crash
  - **Covered by:** R11–R13

---

## Requirements

**Token classification**

- R1. Scheme names are normalized before tokenization: leading/trailing whitespace stripped, multi-space runs collapsed, any dash adjacent to a non-space character (e.g., `Fund-` or `-Direct`) standardized to ` - ` (space-dash-space).
- R2. Normalized names are split on ` - ` to produce a token list.
- R3. Each token is classified into one of: `BaseFund`, `DirectMarker`, `RegularMarker`, `GrowthMarker`, `IDCWMarker`, `DividendMarker`, or `Unknown`. Classification is case-insensitive.
- R4. The reconstructed base name for a scheme is the `BaseFund` tokens joined with a space and whitespace-normalized. The grouping key is this value lowercased; the user-facing display name preserves the casing of the input tokens. Schemes whose `BaseFund` token list is empty (all tokens classified as `Unknown`) are excluded before grouping.

**Growth filtering**

- R5. Any scheme whose token list contains an `IDCWMarker` or `DividendMarker` is excluded before grouping. This exclusion happens on raw results, before deduplication.

**Direct / Regular classification**

- R6. A scheme is classified as Direct if its token list contains a `DirectMarker` token (e.g. "Direct", "Direct Plan").
- R7. A scheme is classified as Regular **only if** it shares a reconstructed base name with at least one confirmed Direct scheme. A scheme with no plan marker and no Direct-marked counterpart for the same base name is **omitted entirely** — it is never inferred as Regular.

**Grouping and deduplication**

- R8. Results are grouped by reconstructed base name. A group is included in the deduplicated list only when it contains exactly one Direct Growth scheme and at least one Regular Growth scheme. Groups with zero Direct or zero Regular members are dropped silently. When multiple Regular Growth schemes share a base name, the one with the lowest scheme code is selected (oldest registered scheme).
- R9. The user-facing label for each deduplicated result is the reconstructed base name (no plan or option tokens).
- R10. When a single search query matches multiple distinct base names (e.g. "HDFC Mid Cap Fund" and "HDFC Large and Mid Cap Fund"), each appears as a separate entry in the deduplicated list.

**Post-selection verification**

- R11. After the user selects a fund, scheme detail is fetched for both Direct and Regular codes before NAV history is loaded.
- R12. The pair is accepted only if `meta.scheme_type` on the Direct result is non-empty and contains the string "Direct" (case-insensitive), and `meta.scheme_type` on the Regular result is non-empty and does not contain "Direct".
- R13. If verification fails, an inline error state is shown for that fund. The error clears the current fund selection and returns focus to the search input; the user picks a different fund or searches again. The error does not crash the application and does not propagate to unrelated UI areas.

---

## Acceptance Examples

- AE1. **Covers R6, R7.** Given a search returning `"Mirae Asset Large Cap Fund - Growth Plan"` (no Direct marker) and `"Mirae Asset Large Cap Fund - Direct Plan - Growth"` (Direct marker), when grouped by base name `"mirae asset large cap fund"`, then the first is classified Regular (it shares a base name with a confirmed Direct scheme) and the pair is retained.

- AE2. **Covers R7.** Given a search returning a single result `"Some Obscure Fund - Growth Plan"` with no plan marker and no Direct-marked counterpart in the result set, when processed, then the scheme is omitted entirely — not classified as Regular.

- AE3. **Covers R6, R8.** Given results for HDFC where `"HDFC Mid Cap Fund - Growth Option - Direct Plan"` has the Direct marker at the end (last token), when tokenized, then the `DirectMarker` token is detected regardless of position and the scheme is correctly classified as Direct.

- AE4. **Covers R5.** Given `"SBI Small Cap Fund - Regular Plan - Income Distribution cum Capital Withdrawal Option (IDCW)"`, when filtered, then this result is excluded before grouping and does not affect the base name group for SBI Small Cap Fund.

- AE5. **Covers R12, R13.** Given a user selects a fund and the scheme detail fetch for the Direct code returns `meta.scheme_type` that does not contain "Direct", when verified, then an inline error is shown and NAV fetch does not proceed.

- AE6. **Covers R8.** Given a search returning two results with the same reconstructed base name that both carry a `DirectMarker` token, when grouped, then the group is rejected (R8 requires exactly one Direct Growth scheme) and neither scheme appears in the deduplicated list.

- AE7. **Covers R12, R13.** Given a user selects a fund and the scheme detail fetch for the Regular code returns `meta.scheme_type` that contains "Direct", when verified, then an inline error is shown and NAV fetch does not proceed.

---

## Success Criteria

- All naming patterns observed in live mfapi data across fund houses (SBI, HDFC, Mirae Asset, Parag Parikh, Nippon India) produce correct deduplicated entries.
- A search that returns only IDCW variants, or only a single unclassifiable result, returns an empty list — no misclassified funds appear.
- A misclassified pair (name-based classification wrong) is caught at post-selection verification before NAV data is fetched.
- Unit tests covering all observed fund house naming patterns plus the lone-no-marker edge case pass before the feature ships.

---

## Scope Boundaries

- IDCW and Dividend plan pairing — Growth only in v1.
- Warning or partial-match UI states for funds where pairing is uncertain — uncertain pairs are omitted, not surfaced.
- Using the scheme detail endpoint during search result processing — name-based only during search; API verification applies post-selection only.
- Bonus option schemes (`"Direct Plan Growth Plan - Bonus Option"`) — treated as non-Growth and excluded by the Growth filter.

---

## Key Decisions

- **Token classifier over regex suffix stripping:** Live mfapi data shows "Direct Plan" appears in at least three positions (middle, end, and as a compound token). Suffix-based matching fails silently on ~40% of observed fund houses. Token classification is position-agnostic.
- **Regular by pairing, not by absence:** Classifying Regular purely by absence of a Direct marker risks misclassifying lone no-marker results. Requiring a Direct-marked counterpart in the same base name group is the safer rule at the cost of omitting edge cases.
- **API verification post-selection:** Fetching scheme detail on every search keystroke would be expensive and violates the no-extra-call-per-result constraint. Verification is deferred to the single post-selection moment where two codes are known and cost is one parallel request pair.
- **Growth only:** Removes the option-selection step from the UX and eliminates a class of cross-option pairing bugs (e.g. pairing a Direct IDCW with a Regular Growth).

---

## Dependencies / Assumptions

- mfapi `/mf/search` returns all plan variants for a fund in a single query — no second search call is needed to find the counterpart.
- `meta.scheme_type` in mfapi scheme detail reliably contains "Direct" for Direct plan schemes. This assumption is verified post-selection (R12) but not audited at build time.
- mfapi naming patterns may expand over time as new fund houses list schemes. The token classifier's keyword list will need updating when new patterns appear; this is preferable to maintaining an exhaustive suffix list.

---

## Outstanding Questions

### Deferred to Planning

- [Affects R3][Needs research] What is the complete keyword list for each token class (`DirectMarker`, `GrowthMarker`, `IDCWMarker`)? The five fund houses observed give a starting set; a broader mfapi dump would surface additional patterns.
