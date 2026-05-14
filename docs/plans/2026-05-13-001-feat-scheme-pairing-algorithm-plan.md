---
title: "feat: Add token-based scheme name pairing algorithm"
type: feat
status: completed
date: 2026-05-13
origin: docs/brainstorms/scheme-pairing-requirements.md
---

# feat: Add token-based scheme name pairing algorithm

## Summary

Implement the scheme name pairing layer in `src/lib/mfapi/pair-schemes.ts` using a position-agnostic token classifier instead of suffix regex. The plan covers the type definitions, mfapi client (including the post-selection verification endpoint), expanded test fixtures covering all fund house naming patterns, the classifier and pairing algorithm, and the debounced search hook that wires the result to the UI.

---

## Problem Frame

mfapi search results carry 6+ inconsistent scheme name conventions across fund houses. A suffix-based matcher (the approach sketched in ARCHITECTURE-STANDARDS.md) fails silently on ~40% of observed fund houses and misclassifies lone no-marker schemes as Regular. The token classifier approach described in the requirements document is position-agnostic and applies R7's safer "Regular by pairing" rule to avoid silent misclassification. (See origin: `docs/brainstorms/scheme-pairing-requirements.md`)

The project is at implementation-zero — no source files exist yet. All files in this plan are created from scratch. Project scaffold (Next.js, package.json, tsconfig.json) is a prerequisite covered by `SETUP-INSTRUCTIONS.md`.

---

## Requirements

Traced from origin (docs/brainstorms/scheme-pairing-requirements.md):

- R1. Separator normalization before tokenization (any dash adjacent to a non-space character → ` - `)
- R2. Split on ` - ` to produce token list
- R3. Classify each token: `BaseFund | DirectMarker | RegularMarker | GrowthMarker | IDCWMarker | DividendMarker | Unknown` (case-insensitive)
- R4. Grouping key = lowercased BaseFund tokens joined; display name preserves input casing; schemes with empty BaseFund list excluded
- R5. Schemes with `IDCWMarker` or `DividendMarker` excluded before grouping
- R6. Direct = token list contains `DirectMarker`
- R7. Regular = confirmed Direct counterpart exists for same base name (absence of DirectMarker alone does not make a scheme Regular)
- R8. Include group only when exactly 1 Direct Growth scheme + ≥1 Regular Growth scheme; multiple Regulars → lowest scheme code wins
- R9. User-facing label = reconstructed base name (no plan/option tokens)
- R10. Multiple distinct base names appear as separate deduplicated entries
- R11. After selection, fetch scheme detail for both Direct and Regular codes before NAV load
- R12. Accept pair only if Direct `meta.scheme_type` is non-empty and contains "Direct" (case-insensitive), and Regular `meta.scheme_type` is non-empty and does not contain "Direct"
- R13. Verification failure shows inline error, clears selection, returns focus to search input — no crash

**Origin flows:** F1 (search and deduplication), F2 (post-selection pair verification)

**Origin acceptance examples:** AE1 (R6, R7 — Regular by pairing), AE2 (R7 — lone no-marker omitted), AE3 (R6, R8 — end-position DirectMarker detected), AE4 (R5 — IDCW excluded), AE5 (R12, R13 — Direct verification failure), AE6 (R8 — 2-Direct rejection), AE7 (R12, R13 — Regular scheme_type contains "Direct")

---

## Scope Boundaries

- Calculator logic (`rupee-gap.ts`, `projection.ts`) — separate feature
- NAV chart component — separate feature; this plan stops at the hook's output
- Playwright E2E tests — require full UI; deferred to a later integration pass
- localStorage NAV caching (`cache.ts`) — separate plan unit; pair-schemes has no caching concern
- IDCW/Dividend plan pairing — explicitly excluded in origin (Growth only in v1)
- Project scaffold (package.json, create-next-app, npm install) — prerequisite, see `SETUP-INSTRUCTIONS.md`

### Deferred to Follow-Up Work

- Expand keyword list for token classifier as new fund houses appear — planned update path noted in origin dependencies
- `ARCHITECTURE-STANDARDS.md` still documents the old suffix-matching stub for `pair-schemes.ts`; update it to reflect the token classifier approach in a follow-up doc PR

---

## Context & Research

### Relevant Code and Patterns

- ARCHITECTURE-STANDARDS.md — authoritative type definitions for `MfapiSearchResult`, `SchemePair`, `MfapiSchemeDetail`, `NavPoint`; the `pair-schemes.ts` stub there is illustrative/outdated and superseded by the requirements doc
- TESTING-STANDARDS.md — Vitest + React Testing Library; `vi.mock('@/lib/mfapi/client', ...)` mocking convention; 90%+ coverage target for pairing logic; existing mock-search-results fixture has only the standard Mirae Asset naming pattern and must be expanded
- SETUP-INSTRUCTIONS.md — vitest.config.ts starter config (`@vitejs/plugin-react`, jsdom environment, `globals: true`, `setupFiles: ['./src/test/setup.ts']`); `@/` path alias must map to `src/`

### External References

- mfapi.in search endpoint: `GET https://api.mfapi.in/mf/search?q={query}` → `MfapiSearchResult[]`
- mfapi.in scheme detail: `GET https://api.mfapi.in/mf/{schemeCode}` → `MfapiSchemeDetail` (same endpoint for both NAV history and post-selection verification)

---

## Key Technical Decisions

- **`fetchSchemeDetail` as a named function separate from `fetchNavHistory`**: Both call the same mfapi endpoint but serve different semantic purposes — `fetchNavHistory` returns historical NAV data, `fetchSchemeDetail` is called during post-selection verification to check `meta.scheme_type`. Naming them separately makes verification call sites unambiguous without duplicating the HTTP fetch logic (the implementation body can share a common fetch helper).
- **Grouping key vs. display name split (R4)**: The lowercased base name is used only as the grouping key. The user-facing `fundName` in the returned `SchemePair` preserves the original token casing from the input scheme name. This avoids displaying "nippon india small cap fund" to users while still enabling case-insensitive grouping.
- **Post-selection verification in the hook, not in `findSchemePairs`**: The classifier returns scheme codes from name analysis. Verification via `meta.scheme_type` (R11-R13) happens after the user selects a fund, at which point exactly two codes are known. This matches F2's structure and avoids an API call per search result.
- **Plan supersedes ARCHITECTURE-STANDARDS.md pair-schemes stub**: The stub in ARCHITECTURE-STANDARDS.md uses suffix matching and `cleanFundName()`. This plan replaces both with the token classifier approach. The old exports (`findSchemePairs`, `cleanFundName`) are still usable as names but their implementations change entirely.

---

## Open Questions

### Resolved During Planning

- **R8 tiebreak rule**: When multiple Regular Growth schemes share a base name, the one with the lowest scheme code wins. Resolved: user confirmed "lowest scheme code wins (oldest registration)."
- **R13 recovery path**: Verification failure clears the current fund selection and returns focus to the search input. No retry button. Resolved: user confirmed directly.
- **`fetchSchemeDetail` vs. reusing `fetchNavHistory`**: Named `fetchSchemeDetail` in client.ts to make the verification intent explicit at call sites.

### Deferred to Implementation

- **Complete keyword list for each token class**: The requirements doc notes this as `[Needs research]` in Outstanding Questions. The implementer should hit the live mfapi search endpoint for several queries and audit which tokens appear outside the known set (Direct Plan, Regular Plan, Growth, IDCW, Dividend, Direct, Growth Option, Growth Plan). New patterns discovered during implementation extend the keyword list.
- **Debounce interval for `use-fund-search`**: Standard debounce UX value (300-500ms) is appropriate; tune based on perceived search responsiveness during implementation.

---

## Output Structure

```
src/
├── types/
│   ├── mfapi.ts          (MfapiSearchResult, MfapiNavPoint, MfapiSchemeDetail)
│   ├── fund.ts           (SchemePair, NavPoint, FundMetadata)
│   └── index.ts          (barrel re-export)
├── lib/
│   └── mfapi/
│       ├── client.ts     (searchFunds, fetchNavHistory, fetchSchemeDetail)
│       ├── client.test.ts
│       ├── pair-schemes.ts
│       └── pair-schemes.test.ts
├── hooks/
│   ├── use-fund-search.ts
│   └── use-fund-search.test.ts
└── test/
    ├── setup.ts
    └── fixtures/
        ├── mock-search-results.ts   (all naming patterns for AE1–AE7)
        └── mock-scheme-details.ts   (for post-selection verification tests)

vitest.config.ts                     (at project root)
```

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

**F1 — Search and deduplication pipeline (R1-R10):**

```mermaid
flowchart TD
    A["MfapiSearchResult[]<br/>from searchFunds()"] --> B["Normalize separators<br/>R1: dash adjacent to non-space → ' - '"]
    B --> C["Tokenize<br/>R2: split on ' - '"]
    C --> D["Classify each token<br/>R3: BaseFund | DirectMarker | ... | Unknown"]
    D --> E["Filter<br/>R5: drop schemes with IDCWMarker or DividendMarker"]
    E --> F["Filter<br/>R4: drop schemes with empty BaseFund list"]
    F --> G["Group by lowercased base name<br/>R4 grouping key"]
    G --> H{For each group}
    H --> |"≠1 Direct OR 0 Regular"| I["Drop group silently"]
    H --> |"Exactly 1 Direct + ≥1 Regular"| J["Select Regular:<br/>lowest scheme code wins (R8)"]
    J --> K["Build SchemePair<br/>directCode, regularCode,<br/>fundName (preserves casing, R4 / R9)"]
    K --> L["SchemePair[]"]
```

**F2 — Post-selection verification (R11-R13):**

```mermaid
sequenceDiagram
    participant Hook as use-fund-search
    participant Client as client.ts
    participant API as mfapi.in

    Hook->>Client: fetchSchemeDetail(directCode)
    Hook->>Client: fetchSchemeDetail(regularCode)
    Client->>API: GET /mf/{directCode}
    Client->>API: GET /mf/{regularCode}
    API-->>Client: MfapiSchemeDetail × 2
    Client-->>Hook: [directDetail, regularDetail]
    Hook->>Hook: Check meta.scheme_type (R12)
    alt Direct contains "Direct" AND Regular does not
        Hook-->>UI: Verification passed → expose SchemePair
    else Verification failed
        Hook-->>UI: Error state (R13): clear selection, focus search input
    end
```

---

## Implementation Units

### U1. Types, test infrastructure, and mfapi client

**Goal:** Create the type definitions, Vitest config, test setup file, and the three mfapi client functions that all subsequent units depend on.

**Requirements:** R11 (fetchSchemeDetail), R12 (MfapiSchemeDetail.meta.scheme_type accessible via type)

**Dependencies:** None. Project scaffold (package.json, tsconfig.json) must exist first — see `SETUP-INSTRUCTIONS.md`.

**Files:**
- Create: `src/types/mfapi.ts`
- Create: `src/types/fund.ts`
- Create: `src/types/index.ts`
- Create: `src/lib/mfapi/client.ts`
- Create: `vitest.config.ts`
- Create: `src/test/setup.ts`
- Test: `src/lib/mfapi/client.test.ts`

**Approach:**
- Types follow ARCHITECTURE-STANDARDS.md exactly: `MfapiSearchResult`, `MfapiNavPoint`, `MfapiSchemeDetail`, `SchemePair`, `NavPoint`, `FundMetadata`
- `client.ts` exports three functions: `searchFunds`, `fetchNavHistory`, and `fetchSchemeDetail`. The latter two call the same mfapi endpoint (`GET /mf/{schemeCode}`) and may share a private fetch helper; their signatures and return type (`Promise<MfapiSchemeDetail>`) are identical
- `searchFunds` returns `[]` without an API call when query is empty or whitespace-only (guard at the top of the function)
- All three functions throw a typed error on non-OK HTTP responses or unexpected response shapes — no silent failures
- `vitest.config.ts` must configure: `@vitejs/plugin-react`, `environment: 'jsdom'`, `globals: true`, `setupFiles: ['./src/test/setup.ts']`, and a path alias mapping `@/` to `src/`. The TESTING-STANDARDS.md starter config does not include a `resolve.alias` block; add it explicitly: `resolve: { alias: { '@/': new URL('./src/', import.meta.url).pathname } }`.
- `src/test/setup.ts` imports `@testing-library/jest-dom` (extends expect matchers)

**Patterns to follow:**
- ARCHITECTURE-STANDARDS.md client.ts sketch (lines 163-183) — implement as specified; add `fetchSchemeDetail` alongside the two existing functions
- TESTING-STANDARDS.md mocking convention — `vi.mock('@/lib/mfapi/client', ...)` with `vi.fn()` factory

**Test scenarios:**
- Happy path: `searchFunds("mirae")` returns `MfapiSearchResult[]` when API returns a valid array
- Happy path: `fetchNavHistory(118989)` returns `MfapiSchemeDetail` when API returns `{ meta: {…}, data: […], status: "SUCCESS" }`
- Happy path: `fetchSchemeDetail(118989)` returns `MfapiSchemeDetail` with `meta.scheme_type` populated
- Edge case: `searchFunds("")` returns `[]` without making an HTTP request (use `vi.fn()` spy to assert no call)
- Edge case: `searchFunds("  ")` (whitespace only) returns `[]` without an HTTP request
- Error path: `searchFunds` throws when HTTP status is not OK (mock `fetch` returning `{ ok: false, status: 500 }`)
- Error path: `searchFunds` throws when response body is not an array
- Error path: `fetchNavHistory` throws when `data` field is missing from response body
- Error path: `fetchNavHistory` throws when `data` is not an array
- Error path: `fetchSchemeDetail` throws when `meta` field is absent from response

**Verification:**
- `tsc --noEmit` passes with strict mode on all created type files
- All client.test.ts scenarios pass with `vi.fn()` replacing `fetch` — no real network calls
- The `@/` alias resolves correctly in vitest (test can import `@/lib/mfapi/client` without module-not-found error)

---

### U2. Test fixtures covering all fund house naming patterns

**Goal:** Build mock data that covers every naming pattern required to test AE1-AE7 and the success criteria. The existing `mockSearchResults` fixture from TESTING-STANDARDS.md covers only the standard `"- Direct Plan -"` convention; this unit expands it to all observed patterns.

**Requirements:** Success criteria — all naming patterns produce correct deduplicated entries; AE1 (Mirae), AE2 (lone no-marker), AE3 (HDFC end-position), AE4 (SBI IDCW), AE5/AE7 (scheme detail verification), AE6 (two-Direct rejection)

**Dependencies:** U1 (types must exist for fixture typing)

**Files:**
- Create: `src/test/fixtures/mock-search-results.ts`
- Create: `src/test/fixtures/mock-scheme-details.ts`

**Approach:**

`mock-search-results.ts` must include fixture groups for:
1. **Standard (Mirae Asset)** — `"Fund - Direct Plan - Growth"` / `"Fund - Growth Plan"` / `"Fund - Direct Plan - IDCW"` (IDCW filter test, AE4 variant; the Regular scheme intentionally has no plan marker — AE1 tests the "Regular by pairing" rule)
2. **End-position DirectMarker (HDFC)** — `"Fund - Growth Option - Direct Plan"` (AE3)
3. **Bare dash, no "Plan" keyword (Parag Parikh ELSS)** — `"Fund- Direct Growth"` / `"Fund- Regular Growth"` (R1 normalization test)
4. **ALL CAPS (Nippon India)** — `"FUND - DIRECT PLAN - IDCW OPTION"` / `"FUND - DIRECT PLAN - GROWTH OPTION"` (case-insensitive classification)
5. **Compound token (Nippon India)** — `"Fund - Direct Plan Growth Plan - Growth Option"` (compound token classifier test)
6. **Lone no-marker scheme** — `"Some Fund - Growth Plan"` with no Direct counterpart (AE2 — should be omitted)
7. **Two-Direct group** — two schemes with same base name both having `DirectMarker` (AE6 — group rejected)
8. **SBI IDCW** — `"SBI Fund - Regular Plan - Income Distribution cum Capital Withdrawal Option (IDCW)"` (AE4)

`mock-scheme-details.ts` must include:
- A `MfapiSchemeDetail` with `meta.scheme_type` containing `"Direct Plan"` (passes verification)
- A `MfapiSchemeDetail` with `meta.scheme_type` containing `"Regular Plan"` (passes verification for Regular side)
- A `MfapiSchemeDetail` with `meta.scheme_type = ""` (empty — triggers R12 non-empty guard)
- A `MfapiSchemeDetail` with `meta.scheme_type` containing `"Direct"` on the Regular side (AE7 failure case)
- A `MfapiSchemeDetail` with `meta.scheme_type` not containing `"Direct"` on the Direct side (AE5 failure case)

**Test expectation:** none — this unit creates fixture data only; the unit is verified by U3's test pass consuming it.

**Verification:**
- `tsc --noEmit` passes (fixtures are fully typed as `MfapiSearchResult[]` and `MfapiSchemeDetail`)
- Each fixture group is labelled with a comment referencing the AE it covers

---

### U3. Token classifier and scheme pairing algorithm

**Goal:** Implement `findSchemePairs(results: MfapiSearchResult[]): SchemePair[]` using the token classification pipeline (R1-R10). This is the primary deliverable of the requirements doc.

**Requirements:** R1, R2, R3, R4, R5, R6, R7, R8, R9, R10

**Dependencies:** U1 (types), U2 (test fixtures)

**Files:**
- Create: `src/lib/mfapi/pair-schemes.ts`
- Test: `src/lib/mfapi/pair-schemes.test.ts`

**Approach:**
- Expose one public function: `findSchemePairs(results: MfapiSearchResult[]): SchemePair[]`. Internal helpers (normalizer, tokenizer, classifier, reconstructor) are module-private.
- **Normalization (R1)**: replace any occurrence of a dash adjacent to a non-space character (either side) with ` - `. Then strip leading/trailing whitespace and collapse multi-space runs.
- **Tokenization (R2)**: split normalized name on ` - `. Each segment is a token candidate.
- **Classification (R3)**: match each token against keyword lists (case-insensitive). Keyword lists are constants at module scope. Any token that matches no keyword list remains `Unknown`; tokens that contain both a plan marker and a option marker (compound tokens like `"Direct Plan Growth Plan"`) should be split or partially classified — the presence of any `DirectMarker` keyword in the token is sufficient to classify the token as `DirectMarker`.
- **Filtering (R5)**: drop schemes whose classified token list contains `IDCWMarker` or `DividendMarker`. This filter runs before grouping.
- **Base name reconstruction (R4)**: `BaseFund` tokens joined with a single space. If empty (all-Unknown scheme), the scheme is excluded. The grouping key is the base name lowercased. The `SchemePair.fundName` uses the base name with original casing.
- **Grouping and selection (R7, R8)**: group surviving schemes by lowercased base name. For each group, check: exactly 1 DirectMarker scheme present? At least 1 non-Direct scheme (Regular)? If both, select the Regular with the lowest `schemeCode`. If not, drop the group silently.
- **Output (R9, R10)**: return one `SchemePair` per valid group with `fundName` (original casing base name), `directCode`, `regularCode`, and the `directSchemeName` / `regularSchemeName` strings for display.

**Execution note:** Implement test-first — write `pair-schemes.test.ts` with AE-linked scenarios before implementing `pair-schemes.ts`. The acceptance examples in the requirements doc map directly to test cases; start with AE1 (simplest happy path) and work to AE6/AE7.

**Patterns to follow:**
- ARCHITECTURE-STANDARDS.md `findSchemePairs` and `cleanFundName` function signatures (names reused; implementations replaced entirely)
- TypeScript strict mode — no `any`, enums or string literal unions for token class

**Test scenarios:**

Happy path:
- Covers AE1. Given Mirae Asset `"Fund - Growth Plan"` (no Direct marker) + `"Fund - Direct Plan - Growth"`, `findSchemePairs` returns one `SchemePair` with the Mirae base name, correct `directCode` and `regularCode`
- Covers AE3. Given HDFC `"Fund - Growth Option - Direct Plan"` (DirectMarker at last position) + matching Regular, the pair is returned with `directCode` pointing to the end-position scheme
- Multiple distinct base names in one search result batch → multiple `SchemePair` entries returned, one per base name (R10)
- R8 tiebreak: given two Regular Growth schemes with the same base name (`schemeCode` 200 and 300), `regularCode` on the returned pair is 200

IDCW/Dividend filtering:
- Covers AE4. Given `"SBI Fund - Regular Plan - Income Distribution cum Capital Withdrawal Option (IDCW)"` + a Direct counterpart, the IDCW scheme is absent from output; only if a non-IDCW Regular exists does the pair appear
- `DividendMarker` scheme is excluded before grouping

Edge cases:
- Covers AE2. Lone scheme with no plan marker and no Direct counterpart → omitted entirely (not classified as Regular)
- Covers AE6. Group with two schemes both having `DirectMarker` → entire group dropped; neither appears in output
- Bare dash separator (`"Parag Parikh ELSS Tax Saver Fund- Direct Growth"`) normalizes correctly before tokenization; `DirectMarker` is detected
- ALL CAPS input (`"NIPPON INDIA SMALL CAP FUND - DIRECT PLAN - GROWTH OPTION"`) classifies correctly via case-insensitive matching
- Compound token (`"Fund - Direct Plan Growth Plan - Growth Option"`) — `DirectMarker` detected; scheme is classified Direct
- Empty input array `[]` → returns `[]`
- All results are IDCW variants → returns `[]`
- Scheme whose all tokens are `Unknown` → base name empty → scheme excluded; if this was the only Regular candidate, group drops

Error paths:
- Group with 0 Direct schemes → dropped silently; no exception thrown
- Group with exactly 0 Regular Growth schemes → dropped silently

**Verification:**
- All 7 AE-linked test scenarios in `pair-schemes.test.ts` pass
- `tsc --noEmit` clean with strict mode
- Vitest coverage report: `pair-schemes.ts` ≥ 90% line coverage

---

### U4. Debounced fund search hook

**Goal:** Implement `use-fund-search.ts` — a debounced React hook that calls `searchFunds` + `findSchemePairs` to expose `SchemePair[]` to the UI, and handles post-selection verification via `fetchSchemeDetail` (F1 + F2).

**Requirements:** R11, R12, R13; F1 (search and deduplication), F2 (post-selection verification)

**Dependencies:** U1 (client.ts with fetchSchemeDetail), U3 (pair-schemes.ts)

**Files:**
- Create: `src/hooks/use-fund-search.ts`
- Test: `src/hooks/use-fund-search.test.ts`

**Approach:**
- Hook signature: `useFundSearch()` returns `{ query, setQuery, results, isSearching, searchError, selectPair, selectedPair, isVerifying, verifyError }`. State managed with `useState`; no external state library.
- **Debounce**: use `useEffect` with a `setTimeout` cleanup. Fire `searchFunds` only when the debounced query is non-empty. Do not use an external debounce library.
- **F1 search pipeline**: on debounced query change, call `searchFunds(query)` → pass results to `findSchemePairs` → set `results`. On HTTP error from `searchFunds`, set `searchError` (non-empty string) and `results: []`. On success, clear `searchError`.
- **F2 verification**: `selectPair(pair: SchemePair)` is called when the user picks a fund. It calls `fetchSchemeDetail` for both `directCode` and `regularCode` in parallel. On success and passing R12 check, sets `selectedPair`. On R12 failure, sets `verifyError`, clears `selectedPair`, and restores focus to the search input (R13 recovery).
- The hook does not manage localStorage caching — that is `cache.ts`'s concern (separate plan).

**Patterns to follow:**
- ARCHITECTURE-STANDARDS.md state architecture: all state local to the consuming component/hook; no global store
- `vi.mock('@/lib/mfapi/client', ...)` in tests per TESTING-STANDARDS.md mocking rules. The existing mock factory in TESTING-STANDARDS.md exports only `searchFunds` and `fetchNavHistory` — extend it to include `fetchSchemeDetail: vi.fn()` so F2 test scenarios (`selectPair` → `fetchSchemeDetail`) are not undefined at test runtime.

**Test scenarios:**

Happy path:
- After `setQuery("mirae")` and debounce wait, `searchFunds` is called once and `results` contains the paired `SchemePair[]`
- `selectPair(pair)` calls `fetchSchemeDetail` for both codes; when both pass R12, `selectedPair` is set and `verifyError` is null
- Covers F2 / AE5. Given `fetchSchemeDetail` returns `meta.scheme_type` without "Direct" for the direct code, `verifyError` is set and `selectedPair` remains null
- Covers F2 / AE7. Given `fetchSchemeDetail` returns `meta.scheme_type` containing "Direct" for the regular code, `verifyError` is set

Error paths:
- F1 failure path: `searchFunds` rejects (HTTP error) → `searchError` is set; `results` is empty; hook does not throw
- `searchFunds` returns valid results but `findSchemePairs` returns `[]` → `results` is `[]`; `searchError` is null (not an error)

Edge cases:
- `setQuery("")` or whitespace-only → `searchFunds` is not called; `results` is `[]`
- Rapid query changes within the debounce window result in exactly one `searchFunds` call for the final value (debounce correctness)
- `isSearching` is `true` while `searchFunds` is in flight and `false` after resolution
- `isVerifying` is `true` while `fetchSchemeDetail` calls are in flight

**Verification:**
- Hook tests pass with `vi.mock` replacing the client module — no real network calls
- `tsc --noEmit` clean
- `searchError` and `verifyError` are distinct state slots that do not bleed into each other

---

## System-Wide Impact

- **Error propagation:** HTTP failures from `searchFunds` → `searchError` string in hook (non-blocking, non-crashing). `fetchSchemeDetail` failure → `verifyError` string (clears selection, returns focus to search input). Neither propagates beyond the hook.
- **State lifecycle risks:** Stale `results` from a previous query can appear briefly if the debounce fires a new search before the previous one resolves — implement with a cleanup flag in `useEffect` to discard responses from superseded queries.
- **Unchanged invariants:** `cache.ts`, `rupee-gap.ts`, `projection.ts`, `use-nav-data.ts`, and the NAV chart component are not touched by this plan. Their inputs (`SchemePair.directCode`, `SchemePair.regularCode`) are stable contract outputs of `findSchemePairs`.
- **Integration coverage:** `pair-schemes.test.ts` covers the classifier in isolation (mocked inputs). `use-fund-search.test.ts` covers F1 and F2 with mocked `searchFunds` and `fetchSchemeDetail`. The integration path (real mfapi → classifier → hook) is not covered at unit test tier — it is covered by Playwright E2E (deferred).
- **API surface parity:** The `SchemePair` type is the contract between this plan and the NAV chart / calculator layers. The type shape must not change without a corresponding update to consumers.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| mfapi naming patterns expand with new fund houses — keyword list becomes incomplete | Classifier treats unknown tokens as `Unknown`; group drops silently. `[Needs research]` question in origin outstanding questions flags this for ongoing vigilance. |
| mfapi returns `meta.scheme_type` values that evolve (e.g., "Direct Plan (G)" instead of "Direct Plan") | R12's check is a substring match (`contains "Direct"`) rather than exact match, providing resilience to minor additions. |
| Stale results from in-flight `searchFunds` displayed after query changes | Cleanup flag in `useEffect` discards results from superseded queries (see System-Wide Impact). |
| Lowest-scheme-code tiebreak assumes mfapi scheme codes are stable identifiers | mfapi scheme codes are assigned at registration and are not renumbered. Acceptable assumption per origin Dependencies/Assumptions. |
| Project scaffold not in place before implementation starts | `SETUP-INSTRUCTIONS.md` covers full setup; plan is explicitly gated on scaffold completion. |

---

## Sources & References

- **Origin document:** [docs/brainstorms/scheme-pairing-requirements.md](docs/brainstorms/scheme-pairing-requirements.md)
- Architecture reference: `ARCHITECTURE-STANDARDS.md` (type definitions, client stub)
- Testing reference: `TESTING-STANDARDS.md` (Vitest config, mock conventions, coverage targets)
- Setup reference: `SETUP-INSTRUCTIONS.md` (project scaffold prerequisites)
