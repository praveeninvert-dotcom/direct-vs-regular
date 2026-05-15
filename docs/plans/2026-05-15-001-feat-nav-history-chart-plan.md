---
title: "feat: NAV history fetch, date alignment, and chart rendering"
type: feat
status: completed
date: 2026-05-15
origin: docs/brainstorms/nav-history-chart-requirements.md
---

# feat: NAV history fetch, date alignment, and chart rendering

## Summary

Four new modules close the gap between a verified `SchemePair` and what the user actually sees: a localStorage cache (`lib/mfapi/cache.ts`), a pure alignment and indexing function (`lib/mfapi/align-nav.ts`), a fetch-orchestration hook (`hooks/use-nav-data.ts`), and a Recharts-powered dual-line chart component (`components/nav-chart/`). Each layer is independently testable; chart rendering internals are intentionally not tested.

---

## Problem Frame

The scheme-pairing and verification layers already ship a `SchemePair` with two verified scheme codes. This plan closes the gap between that pair and what the user sees — the chart showing how far Direct and Regular NAVs have diverged over time. See the origin document for the full problem frame.

(see origin: `docs/brainstorms/nav-history-chart-requirements.md`)

---

## Requirements

- R1. After pair verification, NAV histories for both codes are fetched in parallel.
- R2. Fetch failure shows an inline error state with retry affordance.
- R3. Fetched data cached in localStorage under key `mfapi_nav_{schemeCode}`.
- R4. Cached entries expire after 24 hours.
- R5. localStorage unavailability is swallowed — in-memory result used, no user-visible error.
- R6. Alignment by inner join — only dates present in both plans are kept.
- R7. mfapi date strings (`DD-MM-YYYY`) parsed to `Date` objects before comparison.
- R8. Aligned dataset begins at the later of the two plans' earliest available dates.
- R9. Both series indexed to 100 at the first aligned date.
- R10. Indexed value formula: `(NAV_on_date / NAV_on_first_aligned_date) × 100`.
- R11. Chart renders two lines — Direct and Regular.
- R12. Chart has a visible legend identifying both lines.
- R13. Hover tooltip shows date, both indexed values, and both raw NAV values. Format: `Direct: 142.3 (NAV ₹245.67)` / `Regular: 138.1 (NAV ₹201.23)`.
- R17. A shaded region fills the vertical gap between the Direct and Regular lines — the single most important visual element (per DESIGN-SYSTEM.md). Rendered as a Recharts `ReferenceArea` between the two series.
- R14. Loading skeleton shown while fetching.
- R15. Inline Alert below chart when Regular history predates the aligned start date.
- R16. Zero valid parsed data points for either plan = same error path as fetch failure.

**Origin acceptance examples:** AE1 (covers R2), AE2 (covers R6, R8), AE3 (covers R9, R10), AE4 (covers R15), AE5 (covers R15 negative), AE6 (covers R5), AE7 (covers R16)

**Origin flow:** F1 — NAV history load for a verified pair

---

## Scope Boundaries

- Rupee calculator, projection panel, and page assembly — separate features
- Date range controls within the chart — rupee calculator's responsibility
- IDCW or dividend variant charts
- Chart export or share functionality
- Server-side caching or API proxying

### Deferred to Follow-Up Work

- Integration with `rupee-calculator` and `projection-panel`: separate plan after this ships

---

## Context & Research

### Relevant Code and Patterns

- `src/lib/mfapi/client.ts` — `fetchNavHistory()` already exists; U3 calls it directly
- `src/lib/mfapi/pair-schemes.ts` — pattern for pure functions with co-located tests; U2 mirrors this structure
- `src/hooks/use-fund-search.ts` — activeRef liveness pattern, error/loading/result state shape; U3 mirrors this
- `src/types/fund.ts` — `NavPoint` type needs `directIndexed` and `regularIndexed` fields added (U2); `SchemePair` type is an existing prop input to the chart component
- `src/test/fixtures/mock-search-results.ts` — pattern for test fixtures; `mock-nav-history.ts` follows the same shape
- shadcn/ui `Skeleton`, `Alert`, and `Tooltip` components — listed as needed in DESIGN-SYSTEM.md but not yet installed; add via `npx shadcn@latest add <component>`

### Institutional Learnings

- **activeRef liveness flag** (`docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md`): apply directly to `use-nav-data.ts`. Two-effect pattern: unmount effect sets `activeRef.current = false` once; fetch effect checks the ref in every async callback. Critical: do NOT reset `activeRef.current = true` inside the fetch effect — this re-arms the guard and lets stale responses through.
- **Named constant convention** (`GLOBAL-STANDARDS.md`): use `CACHE_PREFIX = 'mfapi_nav_'` and `CACHE_TTL_MS` as named constants; key format `${CACHE_PREFIX}${schemeCode}` matches ARCHITECTURE-STANDARDS.md `CACHE_PREFIX`.
- **Chart rendering internals: skip** (`TESTING-STANDARDS.md`): "test the data going in, not Recharts' output." Nav chart tests cover loading, error, alert, and the data arriving at the component — not Recharts SVG internals.
- **`'use client'` required for Recharts** in Next.js App Router: Recharts accesses `window` and browser APIs. `nav-chart.tsx` must declare `'use client'` at the top.

### External References

- `recharts` is not yet installed; add as a runtime dependency. GLOBAL-STANDARDS.md already designates it as the chart library for this project.

---

## Key Technical Decisions

- **Alignment in a pure function, not inside the hook**: separating transformation from data-fetching makes alignment independently unit-testable with fixture data and no React harness. Same rationale as `pair-schemes.ts`.
- **`NavPoint` carries both raw NAV and pre-computed indexed values**: the hook returns a single `NavPoint[]` consumed by both the chart (indexed values) and the future rupee calculator (raw values). Extending `NavPoint` rather than creating a parallel type keeps the data model flat.
- **Empty inner join treated as error**: if both plans parse successfully but share zero dates, the alignment function throws the same structured error as a bulk parse failure. The user sees the error state with retry rather than a misleading empty chart.
- **Constraint detection inside `align-nav.ts`**: comparing the earliest Regular raw date to the aligned start is a pure comparison with no side effects. Keeping it in the alignment function means the hook only needs to check for a returned `constraintDate` rather than re-derive it.

---

## Open Questions

### Resolved During Planning

- **Cache key format** — `mfapi_nav_{schemeCode}`, per ARCHITECTURE-STANDARDS.md `CACHE_PREFIX` and GLOBAL-STANDARDS.md naming conventions.
- **Bulk parse failure behavior** — surface as error with retry (R16). Zero valid points after parsing = unusable history.
- **Chart library** — Recharts, already designated in GLOBAL-STANDARDS.md.

### Deferred to Implementation

- **`ResponsiveContainer` sizing**: exact parent container dimensions and responsive breakpoints depend on the final page layout — settle during page assembly.
- **Tooltip date display format**: exact format (`DD MMM YYYY` vs locale string) to be settled during implementation based on visual fit with the chart.

---

## Output Structure

```
src/
  lib/
    mfapi/
      cache.ts              ← new
      cache.test.ts         ← new
      align-nav.ts          ← new
      align-nav.test.ts     ← new
  hooks/
    use-nav-data.ts         ← new
    use-nav-data.test.ts    ← new
  components/
    nav-chart/
      nav-chart.tsx         ← new
      nav-chart.test.tsx    ← new
      index.ts              ← new
  test/
    fixtures/
      mock-nav-history.ts   ← new
    setup.ts                ← modify (add ResizeObserver mock for U4)
  types/
    fund.ts                 ← modify (extend NavPoint with indexed fields)
```

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification.*

Data flow for F1 (NAV history load for a verified pair):

```
SchemePair (from use-fund-search, post-verification)
   ↓
use-nav-data.ts
   ├── cache.ts: getCachedNav(directCode)   ─┐ parallel
   ├── cache.ts: getCachedNav(regularCode)  ─┘ cache check
   ├── client.ts: fetchNavHistory(missing/stale codes) — parallel fetch
   ├── cache.ts: setCachedNav(code, data)   — write fresh results
   └── align-nav.ts: alignNavHistories(directDetail, regularDetail)
          ├── parse DD-MM-YYYY → Date (drop isolated failures)
          ├── bulk failure check → throws if either plan has 0 valid points
          ├── inner join on shared dates
          ├── empty join check → throws if intersection is empty
          ├── sort ascending, compute indexed values (NAV / first NAV × 100)
          └── returns { navPoints: NavPoint[], constraintDate: Date | null }
   ↓
NavChart component (consumer, assembled by page)
   ├── isLoading  → <Skeleton />
   ├── error      → inline error message + retry button
   ├── navPoints  → <ResponsiveContainer><LineChart> (Direct + Regular indexed lines)
   │                <Legend /> (R12)   <Tooltip trigger="click" /> (R13)   <ReferenceArea /> (R17)
   └── constraintDate → <Alert> below chart (R15)
```

---

## Implementation Units

### U1. localStorage cache module

**Goal:** Read/write TTL-guarded NAV history cache with graceful localStorage failure handling.

**Requirements:** R3, R4, R5

**Dependencies:** None — uses existing `MfapiSchemeDetail` from `src/types/mfapi.ts`

**Files:**
- Create: `src/lib/mfapi/cache.ts`
- Test: `src/lib/mfapi/cache.test.ts`

**Approach:**
- Named constants `CACHE_PREFIX = 'mfapi_nav_'` and `CACHE_TTL_MS = 24 * 60 * 60 * 1000` (GLOBAL-STANDARDS.md naming convention)
- `getCachedNav(schemeCode: number): MfapiSchemeDetail | null` — reads from localStorage, checks `timestamp` against `Date.now() - CACHE_TTL_MS`, returns `null` on any miss, expiry, parse error, or localStorage exception
- `setCachedNav(schemeCode: number, data: MfapiSchemeDetail): void` — writes `{ data, timestamp: Date.now() }` as JSON; catches and swallows any thrown error (R5)

**Patterns to follow:**
- `src/lib/mfapi/client.ts` — module structure, TypeScript strict mode, no `any`

**Test scenarios:**
- Happy path: `setCachedNav` writes; `getCachedNav` returns the same value for the same code
- TTL expired: `timestamp` set to 25 hours ago → `getCachedNav` returns `null`
- TTL fresh: `timestamp` set to 1 minute ago → `getCachedNav` returns data
- Cache miss: scheme code never written → `getCachedNav` returns `null`
- localStorage write throws (quota error) → `setCachedNav` does not rethrow; no error surfaces (Covers AE6)
- localStorage read throws → `getCachedNav` returns `null`, no rethrow
- Malformed cached JSON → `getCachedNav` returns `null`, no rethrow

**Verification:**
- All test scenarios pass with `npm run test`
- `getCachedNav` never propagates an exception for any failure case

---

### U2. NAV alignment, indexing, and test fixture

**Goal:** Transform two raw `MfapiSchemeDetail` histories into an aligned, indexed `NavPoint[]` via inner join; detect the constraint date when Regular history predates the aligned start.

**Requirements:** R6, R7, R8, R9, R10, R16; plus `NavPoint` type extension

**Dependencies:** None — pure functions; uses `MfapiSchemeDetail` and `NavPoint` types

**Files:**
- Modify: `src/types/fund.ts` — add `directIndexed: number` and `regularIndexed: number` to `NavPoint`
- Create: `src/lib/mfapi/align-nav.ts`
- Test: `src/lib/mfapi/align-nav.test.ts`
- Create: `src/test/fixtures/mock-nav-history.ts` — two fixture objects: Direct plan data starting Mar 2013 (~30 points), Regular plan data starting Jan 2009 (~50 points); Direct NAV measurably higher than Regular across the shared range to make gap visible in tests

**Execution note:** Implement test-first — write all alignment test scenarios with the fixture data before writing the function bodies. The input/output contracts are fully specified in requirements.

**Approach:**
- `parseMfapiDate(s: string): Date | null` — parses `DD-MM-YYYY` using `Date.UTC(year, month-1, day)` to avoid IST (+5:30) timezone drift producing wrong display dates; returns `null` on failure (R7)
- `alignNavHistories(direct: MfapiSchemeDetail, regular: MfapiSchemeDetail)`:
  1. Parse and filter each plan's data; drop individual rows with `null` date or `NaN` nav (isolated failures, silent)
  2. If either plan has zero valid rows after filtering → throw structured alignment error (R16)
  3. Build date-key maps using ISO date string as key (reliable equality, no timezone drift)
  4. Inner join: retain only keys present in both maps (R6)
  5. If intersection is empty → throw same structured alignment error
  6. Sort ascending by date
  7. Compute `directIndexed` and `regularIndexed` using first-point NAVs as the base (R9, R10)
  8. Compare earliest Regular raw date to earliest aligned date — if earlier, set `constraintDate` (R15)
  9. Return `{ navPoints: NavPoint[], constraintDate: Date | null }`

**Patterns to follow:**
- `src/lib/mfapi/pair-schemes.ts` — pure function structure, co-located tests, no side effects, no external calls

**Test scenarios:**
- Happy path: Direct and Regular each have 10 overlapping dates → 10 aligned points returned
- Inner join drops non-overlapping dates: Direct has dates A, B, C; Regular has B, C, D → result has only B, C (Covers AE2)
- Date ordering: result sorted ascending regardless of mfapi's newest-first return order
- Indexing correctness: first aligned point → both indexed values are exactly 100; later point where Direct NAV has doubled → `directIndexed = 200` (Covers AE3)
- Bulk Direct parse failure: all `date` fields unparseable → throws (Covers AE7)
- Bulk Regular parse failure: all `nav` fields unparseable → throws (Covers AE7)
- Empty inner join: both plans parse fine but share zero dates → throws
- Constraint date set: Regular earliest raw date is Jan 2009, aligned starts Mar 2013 → `constraintDate` is the earliest aligned date (Covers AE4)
- Constraint date absent: Regular and Direct share the same earliest date → `constraintDate` is `undefined` (Covers AE5)
- Isolated failure dropped silently: one bad date row in a 30-row dataset → 29 points aligned, no error thrown

**Verification:**
- All test scenarios pass
- `NavPoint` type change is additive — `npm run typecheck` passes with no regressions

---

### U3. `use-nav-data` hook

**Goal:** Orchestrate parallel cache-check + fetch, alignment, and expose loading/error/retry state for a verified pair.

**Requirements:** R1, R2, R3, R4, R5, R14, R15, R16 (via alignment error propagation)

**Dependencies:** U1 (`cache.ts`), U2 (`align-nav.ts`), existing `src/lib/mfapi/client.ts`

**Files:**
- Create: `src/hooks/use-nav-data.ts`
- Test: `src/hooks/use-nav-data.test.ts`

**Approach:**
- Input: `selectedPair: SchemePair | null`
- Return: `{ navPoints: NavPoint[] | null, isLoading: boolean, error: string | null, retry: () => void, constraintDate: Date | null }`
- When `selectedPair` is `null`: return idle/empty state immediately without fetching
- On pair available: reset to loading state; check cache for both codes; fetch any missing or stale codes in parallel (R1); write fresh responses to cache (R3, R4); call `alignNavHistories()` — catch alignment throws and route to `error` state (R2, R16); surface `constraintDate` from successful alignment (R15)
- `isLoading = true` covers the entire window from fetch start to alignment complete (R14)
- `retry()`: increments a `useState` counter that the `useEffect` dependency array includes, causing a re-render and re-run; `useRef` silently does nothing in React 18 because refs do not trigger re-renders — non-negotiable
- **activeRef liveness guard**: same two-effect pattern as `use-fund-search.ts`. Unmount effect sets `activeRef.current = false` once; fetch effect checks the ref in every async callback and in the `finally` block. Do NOT reset `activeRef.current` inside the fetch effect.
- localStorage failure paths are already handled by `cache.ts` (R5) — the hook needs no additional handling

**Patterns to follow:**
- `src/hooks/use-fund-search.ts` — activeRef two-effect pattern, `useCallback`, error/loading/result state shape
- `docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md` — liveness guard rules, specifically the `finally` block guard

**Test scenarios:**
- Happy path (both codes cached, fresh): zero `fetchNavHistory` calls; `navPoints` populated; `isLoading` false
- Cache miss (neither cached): `fetchNavHistory` called exactly twice in parallel; results written to cache; `navPoints` populated (R1)
- Partial cache hit (one stale, one fresh): only the stale code is fetched; fresh code not re-fetched
- Fetch error (Direct code rejects): `error` set; `navPoints` null; `isLoading` false (Covers AE1)
- Alignment error (bulk parse throws): `error` set; same state shape as fetch error (Covers AE7)
- Retry: calling `retry()` after error triggers re-fetch; `isLoading` becomes `true` again
- `selectedPair` changes: previous state cleared; fresh load begins for new pair
- Unmount during fetch: resolve fires after unmount; no state update (activeRef guard)
- `constraintDate` propagated: when `alignNavHistories` returns a `constraintDate`, hook exposes it (Covers AE4)
- `constraintDate` null: not present in alignment result → hook returns `null` (Covers AE5)
- `isLoading` true throughout fetch + align window; false after settlement (R14)

**Integration test note:** Mock `cache.ts` and `client.ts` at the boundary but let `align-nav.ts` run real — this gives integration-level confidence that the hook correctly assembles cache hits, partial fetches, and alignment in sequence without mocking the transformation away.

**Verification:**
- All test scenarios pass
- `npm run test` with no regressions in `use-fund-search.test.ts`

---

### U4. NavChart component

**Goal:** Render the dual-line indexed chart with legend, tooltip, loading skeleton, error state with retry, and constraint Alert.

**Requirements:** R11, R12, R13, R14, R15, R17, R2/R16 (error + retry surface)

**Dependencies:** U3 (`use-nav-data`); `recharts` npm dependency; shadcn `Skeleton`, `Alert`, `Tooltip` components

**Files:**
- Create: `src/components/nav-chart/nav-chart.tsx`
- Test: `src/components/nav-chart/nav-chart.test.tsx`
- Create: `src/components/nav-chart/index.ts`
- Modify: `package.json` — add `recharts` to `dependencies`

**Approach:**
- `'use client'` directive at the top of `nav-chart.tsx` (Recharts uses browser APIs; required for Next.js App Router)
- Props: `{ navPoints: NavPoint[] | null, isLoading: boolean, error: string | null, onRetry: () => void, constraintDate: Date | null, pair: SchemePair }` — component is presentational; it does not call `use-nav-data` itself; the parent page wires the hook to the component
- Loading: shadcn `Skeleton` fills the chart area (R14)
- Error: inline message with a "Retry" button that calls `onRetry` (R2, R16)
- Chart: Recharts `ResponsiveContainer` wrapping `LineChart`; two `Line` elements — one for `directIndexed`, one for `regularIndexed`; data is `navPoints`
- Legend: Recharts `Legend` component with "Direct Plan" and "Regular Plan" labels (R12)
- Tooltip: Recharts `Tooltip` with `trigger="click"` — required for mobile since hover does not fire on touch devices and this tool's primary share vector is WhatsApp on mobile; custom content renders date, both indexed values, and both raw NAV values in the format `Direct: 142.3 (NAV ₹245.67)` (R13)
- Gap shading: Recharts `ReferenceArea` fills the vertical area between the Direct and Regular lines to make the cost gap visually obvious — the single most important visual element per DESIGN-SYSTEM.md (R17)
- Constraint Alert: shadcn `Alert` rendered as a DOM sibling below the `ResponsiveContainer` (not inside it) when `constraintDate` is set; states the earliest Direct plan date and that earlier Regular history is excluded (R15)
- `data-testid="nav-chart"` on the outermost chart container (referenced by E2E tests in TESTING-STANDARDS.md)

**Patterns to follow:**
- shadcn component usage per DESIGN-SYSTEM.md — import from `@/components/ui/`, never from shadcn directly
- TESTING-STANDARDS.md: "Chart rendering internals — skip. Test the data going in, not Recharts' output."

**Pre-test setup:** Add a `ResizeObserver` mock to `src/test/setup.ts` before U4 tests run — jsdom does not implement `ResizeObserver` and Recharts' `ResponsiveContainer` throws without it.

**Test scenarios:**
- Loading state: `isLoading=true` → `Skeleton` visible; chart container absent
- Error state: `error="fetch failed"` → error message and retry button rendered; chart not rendered
- Retry interaction: clicking the retry button calls `onRetry` once (Covers AE1 component surface)
- Chart present: `navPoints` has data → element with `data-testid="nav-chart"` is in the DOM
- Legend present: `navPoints` has data → legend container rendered with both line labels (R12)
- Constraint Alert shown: `constraintDate` is a `Date` → Alert rendered below chart; date string visible (Covers AE4)
- Constraint Alert absent: `constraintDate` is `null` → no Alert in DOM (Covers AE5)

**Test expectation (Recharts internals):** Not tested — `LineChart` SVG paths, axis ticks, and tooltip DOM are Recharts internals per TESTING-STANDARDS.md. Tests verify wrapping states and component API interactions only.

**Verification:**
- All test scenarios pass
- `'use client'` is present — no SSR error when importing in Next.js App Router
- `recharts` in `package.json`; `npm install` and `npm run typecheck` succeed

---

## System-Wide Impact

- **Interaction graph:** `use-nav-data.ts` consumes `cache.ts`, `client.ts`, and `align-nav.ts`. It is consumed by the future page assembly. No new callbacks, observers, or middleware.
- **Error propagation:** Fetch errors and alignment errors both resolve to `error: string | null` from the hook. The chart exposes a retry button; errors do not propagate beyond the chart area.
- **State lifecycle risks:** The `activeRef` guard prevents stale in-flight fetches from updating state after unmount. Cache writes are fire-and-forget; a failed write means re-fetch on next visit — no data corruption.
- **API surface parity:** `NavPoint` type extension is additive. Existing consumers (`use-fund-search.ts`, `pair-schemes.ts`) neither produce nor consume `NavPoint` and are unaffected.
- **Integration coverage:** `use-nav-data.test.ts` mocks `cache.ts` and `client.ts` but runs `align-nav.ts` real — giving integration confidence that the hook correctly assembles cache hits, partial fetches, and alignment in sequence.
- **Unchanged invariants:** `pair-schemes.ts`, `client.ts`, and `use-fund-search.ts` are not modified. Post-selection verification behavior (R11–R13 from scheme-pairing-requirements) is unchanged.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| Recharts SSR error in Next.js App Router | `'use client'` on `nav-chart.tsx` is required; omitting it produces a hard runtime error |
| mfapi response format change silently breaks date parsing | R16 bulk-failure check surfaces the break as a visible error state with retry rather than a silent bad-data chart |
| Very large NAV history (15+ years ≈ 3,500+ daily points) | Recharts handles this range without issue; no downsampling needed in v1 |
| Inner join eliminating nearly all points on sparse funds | Treated as empty-join error (same path as R16); user sees error + retry rather than a 2-point misleading chart |
| shadcn components (`Skeleton`, `Alert`, `Tooltip`) not yet installed | Must be installed via `npx shadcn@latest add` before U4; install can happen at the start of U4 |
| `ResponsiveContainer` throws in jsdom (no `ResizeObserver`) | Add `ResizeObserver` mock to `src/test/setup.ts` before U4 test suite runs |

---

## Sources & References

- **Origin document:** [`docs/brainstorms/nav-history-chart-requirements.md`](docs/brainstorms/nav-history-chart-requirements.md)
- `src/lib/mfapi/client.ts` — `fetchNavHistory` (used in U3)
- `src/hooks/use-fund-search.ts` — activeRef pattern reference for U3
- `docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md` — liveness guard rules
- GLOBAL-STANDARDS.md — naming conventions, Recharts designation, localStorage prefix
- TESTING-STANDARDS.md — chart test scope boundary
