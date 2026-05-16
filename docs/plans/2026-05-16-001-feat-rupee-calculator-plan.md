---
title: "feat: Add rupee calculator with preset date ranges"
type: feat
status: completed
date: 2026-05-16
origin: docs/brainstorms/rupee-calculator-requirements.md
---

# feat: Add rupee calculator with preset date ranges

## Summary

Introduces three new modules — a `format-currency` utility, a `rupee-gap` pure function, and the `RupeeCalculator` component — plus a new `Input` UI primitive. Extends the props-down, no-fetch pattern established by NavChart: the aligned `NavPoint[]` dataset stays in memory; the calculator is pure synchronous computation on it. Result is derived via `useMemo` in the component — no separate hook. Page assembly (`src/app/page.tsx`) is out of scope.

---

## Problem Frame

With scheme pairing and the indexed NAV chart in place, the product can show *which* plan grew faster — but cannot yet answer *by how much in rupees*. The rupee calculator closes this gap: given an investment amount and a time window, it surfaces the lump-sum rupee difference between the Direct and Regular plan as a concrete headline figure. (See origin for full problem frame.)

---

## Requirements

- R1. Amount input accepts positive integers only; value never leaves the browser.
- R2. Empty amount → placeholder text: "Enter an investment amount to see the rupee difference".
- R3. Five presets: 1Y, 3Y, 5Y, 10Y, Max. Max is selected by default on mount and on every new fund pair load.
- R4. Max is the unconditional fallback for all preset overruns — no intermediate shorter-preset fallback.
- R5. When Max is used as fallback for an overrun, an inline Alert appears below the preset buttons; it is dismissed when a non-overrunning preset is selected.
- R6. The visually selected button always reflects the user's last click, even when the effective window is Max.
- R7. Calculation model: lump-sum. Units = amount ÷ NAV at effective start; final value = units × NAV at last aligned date.
- R8. Rupee difference = Direct final value − Regular final value. If negative, show an error state — not a negative figure.
- R9. All rupee values use Indian number formatting (₹1,23,456).
- R10. Result panel shows: effective date range, Direct final value, Regular final value, and rupee difference as headline.
- R11. All date arithmetic uses `Date.UTC` methods throughout — no `new Date()` comparisons against aligned dates. (see origin: docs/brainstorms/rupee-calculator-requirements.md)

**Origin flows:** F1 (amount entry → result), F2 (preset selection → window change)

**Origin acceptance examples:** AE1 (R2 empty state), AE2 (R3 Max default), AE3–AE4 (R4 Max fallback), AE5 (R5 notice dismiss), AE6 (R4 sufficient data, no notice), AE7 (R7 lump-sum math), AE8 (R9 formatting), AE9 (R7 effective start date)

---

## Scope Boundaries

- SIP or recurring-investment calculations — lump-sum only in v1.
- Date picker for arbitrary custom start dates — presets only.
- Inflation adjustment or real-return calculations.
- Future-value projections or "what if I switch now" estimates.
- `src/app/page.tsx` page assembly — separate feature.
- `use-calculator` hook — computation is fully synchronous; hook adds indirection with no benefit. Deferred to a future SIP iteration if ever needed.

### Deferred to Follow-Up Work

- Page-level host (`src/app/page.tsx`) that threads `navPoints` from `useNavData` to both `NavChart` and `RupeeCalculator`: separate plan.

---

## Context & Research

### Relevant Code and Patterns

- `src/components/nav-chart/nav-chart.tsx` — props-down pattern and Alert usage to mirror; `navPoints: NavPoint[]` received as prop, never fetched internally.
- `src/components/ui/alert.tsx` — `<Alert><AlertDescription>…</AlertDescription></Alert>` (default variant for constraint notices, destructive for errors). No `AlertTitle` component exists.
- `src/components/ui/skeleton.tsx` — loading state pattern; `data-testid="skeleton"` for test assertions.
- `src/hooks/use-nav-data.ts` — canonical hook that owns `navPoints: NavPoint[] | null`; calculator receives this as a prop from the page, does not call the hook itself.
- `src/types/fund.ts` — `NavPoint` interface: `{ date: Date, directNav: number, regularNav: number, directIndexed: number, regularIndexed: number }`. Dates are UTC midnight `Date` objects built with `Date.UTC`.
- `src/lib/mfapi/align-nav.ts` — contains `parseMfapiDate`; do not duplicate date parsing in the calculator.
- DESIGN-SYSTEM.md §Numbers and Currency — canonical `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })` pattern.
- ACCESSIBILITY-STANDARDS.md — `<input>` markup pattern for the amount field including `₹` prefix span, `aria-describedby`, `inputMode="numeric"`.

### Institutional Learnings

- `docs/solutions/logic-errors/mfapi-date-parsing-utc-ist-timezone-drift-2026-05-15.md` — all date arithmetic must use `.getUTCFullYear()` / `.getUTCMonth()` / `.getUTCDate()`, not local-time equivalents. Computing a preset cutoff via `new Date()` against UTC-midnight aligned dates will silently drift by one day for IST users.
- `docs/solutions/logic-errors/useref-counter-does-not-trigger-rerender-2026-05-15.md` — `investmentAmount` and `selectedPreset` must be `useState`, not `useRef`. `useRef` mutations do not re-trigger `useMemo` deps in React 18.
- `docs/solutions/best-practices/recharts-jsdom-mobile-constraints-2026-05-15.md` — `ResizeObserver` mock already exists in `src/test/setup.ts`; do not assert on Recharts internals in any test in the repo. Calculator tests are pure DOM — this is informational.

---

## Key Technical Decisions

- **useMemo in component over use-calculator hook:** Calculation is fully synchronous on an already-derived `NavPoint[]`; a dedicated hook adds abstraction with no async lifecycle, testability, or reuse benefit at this stage. If SIP mode is added later, the hook can be introduced then.
- **Max as unconditional fallback:** Any preset that overruns falls to Max — not to the next shorter available preset. Falling to a shorter preset would silently change the window without the user noticing; Max with an explicit Alert is the legible path. (see origin: docs/brainstorms/rupee-calculator-requirements.md)
- **Button stays on user's click (R6):** Tracking `selectedPreset` and `effectiveWindow` separately (or deriving effective window from `selectedPreset + navPoints`) is intentional — the visual selection preserves user intent while the Alert signals the mismatch.
- **Cutoff date from last aligned date, not `new Date()`:** mfapi data typically lags one business day. Using `navPoints[navPoints.length - 1].date` as the "today" anchor for preset windows keeps the window stable and anchored to actual available data.
- **Intl.NumberFormat('en-IN'):** Specified in DESIGN-SYSTEM.md. A dedicated `formatRupees()` utility prevents inline duplication and gives a single test surface for locale behavior.
- **Negative gap is an error state:** Direct plans compound faster than Regular due to lower expense ratios. A computed negative gap signals a data or pairing failure — surfacing it as an error rather than a negative rupee figure avoids misleading the user.

---

## Open Questions

### Resolved During Planning

- **Hook vs. useMemo:** Skip the `use-calculator` hook; derive result via `useMemo` in the component. Computation is synchronous.
- **Input primitive:** Create minimal `src/components/ui/input.tsx` to match DESIGN-SYSTEM.md spec and ACCESSIBILITY-STANDARDS.md markup pattern.
- **Date cutoff anchor:** Use `navPoints[navPoints.length - 1].date` (last aligned date), not `new Date()`.

### Deferred to Implementation

- Exact Tailwind classes for active vs. inactive preset button visual states — determined during component implementation.
- Whether to show a skeleton placeholder while `navPoints` is loading, or simply hide the calculator until data is ready — either is correct; decide based on the layout once the page host exists.

---

## Output Structure

    src/
      lib/
        utils/
          format-currency.ts        (new)
          format-currency.test.ts   (new)
        calculator/
          rupee-gap.ts              (new)
          rupee-gap.test.ts         (new)
      components/
        ui/
          input.tsx                 (new)
        rupee-calculator/
          rupee-calculator.tsx      (new)
          rupee-calculator.test.tsx (new)
          index.ts                  (new)

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

Data flows top-down from the page into the component; computation flows bottom-up through `useMemo`:

```
Page (future)
  navPoints: NavPoint[] | null   ← from useNavData hook
       │
       ▼
RupeeCalculator (component)
  state:  investmentAmount: string   (controlled input)
          selectedPreset: Preset     (button group)
  
  useMemo([navPoints, investmentAmount, selectedPreset]):
    if !navPoints || !amount → null
    else → calculateRupeeGap(navPoints, amount, selectedPreset)
           └─ returns CalculationResult | null

  renders:
    <AmountInput>           (Input primitive + ₹ prefix)
    <PresetButtons>         (1Y 3Y 5Y 10Y Max — Max selected by default)
    [overrun Alert]         (when result.overrun === true)
    <ResultPanel>           (empty state OR Direct/Regular/gap)
    [negative-gap Alert]    (when result.gap < 0)
```

`calculateRupeeGap` internals (in `rupee-gap.ts`):
```
theoreticalStart ← lastDate - N years  (Date.UTC arithmetic)
if theoreticalStart < firstDate  → overrun = true, use firstDate
effectiveStart   ← first navPoint where date ≥ theoreticalStart
effectiveEnd     ← navPoints[last]

directUnits  = amount / effectiveStart.directNav
regularUnits = amount / effectiveStart.regularNav
directFinal  = directUnits  × effectiveEnd.directNav
regularFinal = regularUnits × effectiveEnd.regularNav
gap          = directFinal - regularFinal
```

---

## Implementation Units

### U1. format-currency utility

**Goal:** Provide a single `formatRupees(amount: number): string` function using Indian locale formatting so the component never inlines locale logic.

**Requirements:** R9

**Dependencies:** None

**Files:**
- Create: `src/lib/utils/format-currency.ts`
- Test: `src/lib/utils/format-currency.test.ts`

**Approach:**
- Single named export `formatRupees` wrapping `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })`.
- The function is pure — no side effects, no state.

**Patterns to follow:**
- DESIGN-SYSTEM.md §Numbers and Currency example.

**Test scenarios:**
- Happy path: `formatRupees(123456)` → `"₹1,23,456"` (verifies Indian grouping).
- Happy path: `formatRupees(100000)` → `"₹1,00,000"`.
- Edge case: `formatRupees(0)` → `"₹0"`.
- Edge case: `formatRupees(10000000)` → `"₹1,00,00,000"` (crore boundary).
- Edge case: `formatRupees(1)` → `"₹1"`.

**Verification:**
- All five test scenarios pass.
- `formatRupees(100000)` produces `"₹1,00,000"` — not `"₹100,000"` — confirming Indian grouping, not US grouping.

---

### U2. rupee-gap pure calculation function

**Goal:** Implement `calculateRupeeGap(navPoints, amount, preset)` — the single source of truth for lump-sum Direct vs. Regular outcome math, preset-to-date-window resolution, and overrun detection.

**Requirements:** R3, R4, R6, R7, R8, R11; covers F1, F2; enforces AE3, AE4, AE7, AE9

**Dependencies:** None (uses existing `NavPoint` and `SchemePair` types from `src/types/`)

**Files:**
- Create: `src/lib/calculator/rupee-gap.ts`
- Test: `src/lib/calculator/rupee-gap.test.ts`

**Approach:**
- Export a `Preset` type: `'1Y' | '3Y' | '5Y' | '10Y' | 'Max'`.
- Export a `CalculationResult` type: `{ directFinal: number; regularFinal: number; gap: number; effectiveStart: Date; effectiveEnd: Date; overrun: boolean }`.
- `calculateRupeeGap(navPoints: NavPoint[], amount: number, preset: Preset): CalculationResult | null` — returns `null` when `navPoints` is empty.
- For 1Y/3Y/5Y/10Y: compute theoretical start as `Date.UTC(lastDate.getUTCFullYear() - N, lastDate.getUTCMonth(), lastDate.getUTCDate())`.
- Effective start: first `NavPoint` where `navPoint.date.getTime() >= theoreticalStart`. If none found (theoreticalStart precedes the dataset's first date), set `overrun = true` and use `navPoints[0]`.
- For Max preset: effective start is always `navPoints[0]`; `overrun = false`.
- Lump-sum math: `units = amount / nav_at_effectiveStart`; `finalValue = units * nav_at_effectiveEnd` — computed independently for `directNav` and `regularNav`.
- `gap = directFinal - regularFinal`.
- Use `useFixtures` from `src/test/fixtures/mock-nav-history.ts` for test data where available; supplement with inline fixtures for calculator-specific edge cases.

**Patterns to follow:**
- `src/lib/mfapi/align-nav.ts` — structure of a pure transform function with named exports and a companion test file.
- Date UTC arithmetic as documented in `docs/solutions/logic-errors/mfapi-date-parsing-utc-ist-timezone-drift-2026-05-15.md`.

**Test scenarios:**
- Covers AE7. Happy path: amount=₹1,00,000, effectiveStart directNav=50 regularNav=49, effectiveEnd directNav=150 regularNav=143 → directFinal=₹3,00,000, regularFinal≈₹2,91,837, gap≈₹8,163.
- Covers AE9. Happy path (1Y window): last aligned date = 2026-05-12, selecting 1Y → theoretical start = 2025-05-12; effective start is first navPoint with date ≥ 2025-05-12. Verify using `getUTCFullYear()` on both dates — not `getFullYear()`.
- Covers AE3. Edge case (overrun): 5Y selected but dataset only covers 3 years → `overrun: true`, effective start = `navPoints[0]`.
- Covers AE4. Edge case (Max unconditional): 10Y selected with 3-year dataset → falls to Max (`navPoints[0]`), not to 5Y or 3Y.
- Covers AE6. Edge case (no overrun): dataset covers 12 years; selecting 1Y, 3Y, 5Y, 10Y in sequence — none produce `overrun: true`.
- Happy path (Max): preset='Max' always uses navPoints[0] regardless of dataset length; `overrun` is always false.
- Edge case: `navPoints` empty → returns `null`.
- Edge case: dataset has exactly one entry → both effectiveStart and effectiveEnd point to navPoints[0]; result is computed (gap = 0 after rounding from identical NAV values).
- Edge case: IST drift guard — construct a test where `new Date()` arithmetic would produce a different cutoff than `Date.UTC` arithmetic for the same calendar date; verify the UTC path is taken.

**Verification:**
- AE7 numeric fixture passes to within floating-point precision (gap within ₹1 of the expected ≈₹8,163).
- An IST timezone simulation test passes — the cutoff date does not shift when run in UTC vs. IST-offset environments.
- All overrun cases produce `overrun: true` and land on `navPoints[0]`, never on a shorter non-Max preset.
- Coverage ≥ 90% per TESTING-STANDARDS.md target for `src/lib/calculator/`.

---

### U3. Input UI primitive

**Goal:** Add the `Input` component to `src/components/ui/` so the amount field has a consistent, accessible primitive to build on.

**Requirements:** R1 (amount field host)

**Dependencies:** None

**Files:**
- Create: `src/components/ui/input.tsx`

**Approach:**
- Minimal shadcn-style wrapper: forwards `ref`, applies Tailwind base classes, accepts all standard `<input>` HTML attributes.
- No internal state, no validation logic — those belong in the consumer.
- Named export `Input`.

**Patterns to follow:**
- `src/components/ui/skeleton.tsx` and `src/components/ui/alert.tsx` — same file shape: one named export, Tailwind-only styling, no JS logic.

**Test scenarios:**
- Test expectation: none — pure styling primitive with no behavioral logic. The component renders an `<input>` element; behavior is tested through `RupeeCalculator` (U4).

**Verification:**
- `Input` renders an `<input>` element and passes arbitrary HTML props (including `type`, `min`, `inputMode`, `aria-describedby`) to the underlying element.

---

### U4. RupeeCalculator component

**Goal:** Compose the amount input, preset button group, overrun notice, and result panel into the `RupeeCalculator` component. Derives the calculation result via `useMemo` calling `calculateRupeeGap`.

**Requirements:** R1–R11; all F1, F2 steps; all AE1–AE9

**Dependencies:** U1, U2, U3

**Files:**
- Create: `src/components/rupee-calculator/rupee-calculator.tsx`
- Create: `src/components/rupee-calculator/rupee-calculator.test.tsx`
- Create: `src/components/rupee-calculator/index.ts`

**Approach:**
- Props: `navPoints: NavPoint[] | null`.
- Local state: `investmentAmount: string` (controlled input, empty string is the initial value); `selectedPreset: Preset` (initial value `'Max'`).
- On new `navPoints` arrival (e.g., different fund selected), reset `selectedPreset` to `'Max'` — use a `useEffect` keyed on an identity signal from `navPoints` (first date's `.getTime()` is a stable, cheap key).
- `useMemo` over `[navPoints, investmentAmount, selectedPreset]`: parse `investmentAmount` to integer; if `!navPoints || !parsedAmount` → return `null`; else call `calculateRupeeGap(navPoints, parsedAmount, selectedPreset)`.
- Amount input: `Input` primitive with `type="number"`, `inputMode="numeric"`, a `₹` prefix span (`aria-hidden`), and `aria-describedby` pointing to a hint element, per ACCESSIBILITY-STANDARDS.md.
- Preset buttons: `<div role="group" aria-label="Time period">` containing five `<button>` elements. Active state driven by `selectedPreset` (not by effective window). On click: update `selectedPreset`. Tailwind active/inactive classes applied conditionally.
- Overrun notice: when `result?.overrun === true`, render `<Alert>` (default variant) below the preset buttons. Dismiss (unmount) when `result?.overrun` is false.
- Result panel states:
  - `result === null` and `investmentAmount === ''` → placeholder: "Enter an investment amount to see the rupee difference".
  - `result !== null && result.gap < 0` → error Alert (destructive variant): data error, not a negative figure.
  - `result !== null && result.gap >= 0` → Direct final value (formatted), Regular final value (formatted), rupee difference as headline (formatted) — all via `formatRupees` from U1.
  - `navPoints === null` → nothing / invisible (page host controls loading state; calculator does not re-render loading UI if `navPoints` is absent; deferred to page assembly).
- Reset `investmentAmount` to `''` when `navPoints` changes identity (same `useEffect` as preset reset).

**Patterns to follow:**
- `src/components/nav-chart/nav-chart.tsx` — props interface shape, Alert usage, inline error state with retry, constraint date Alert below the chart.
- `src/test/fixtures/mock-nav-history.ts` — use existing fixture `NavPoint[]` arrays in component tests.

**Test scenarios:**
- Covers AE1. Empty amount: render with `navPoints` populated and `investmentAmount` empty → result panel shows "Enter an investment amount to see the rupee difference", no calculation displayed.
- Covers AE2. Default preset: on mount with `navPoints` present → Max button has active styling, no overrun Alert present.
- Covers AE3/AE5. Overrun notice: render with a 3-year dataset; click "5Y" → overrun Alert appears. Click "1Y" (which does not overrun on a 3-year dataset… actually 1Y would not overrun, 3Y might not either) — actually for a 3-year dataset: 1Y and 3Y wouldn't overrun, but 5Y/10Y would. Click 5Y → overrun Alert appears. Click 1Y → overrun Alert dismissed.
- Covers AE2. Max preset reset: simulate `navPoints` identity change (swap in a different `NavPoint[]` array) → `selectedPreset` resets to `'Max'`, `investmentAmount` resets to `''`.
- Happy path (full result): enter amount "100000", Max selected, valid `navPoints` → result panel displays three formatted rupee values; Direct and Regular final values are both `> 0`; gap value is displayed as headline.
- Error state (negative gap): render with a mocked `calculateRupeeGap` that returns `gap: -1000` → result panel shows destructive Alert, no rupee figures.
- R3 (Max default): `selectedPreset` is `'Max'` on initial render — Max button is styled active.
- R1 (amount validation): type a decimal value (e.g., "1000.50") → only integer is submitted to the calculation (input `type="number"` with `step` omitted; parsing truncates); or alternatively the input rejects non-integers visually. Decide during implementation which UX is cleaner.
- Integration: `calculateRupeeGap` is called with the correct `[navPoints, amount, selectedPreset]` triple when all three are valid. The `useMemo` re-derives when any of the three changes.

**Verification:**
- Overrun Alert appears exactly when `result.overrun === true` and is absent when false.
- Placeholder text matches the spec exactly: "Enter an investment amount to see the rupee difference".
- Max button carries active styling on mount without user interaction.
- All three rupee values in the result panel use Indian number formatting (verified via `formatRupees` from U1).
- No `amount` value appears in any network request or analytics event (trivially true for a pure-computation component — confirm no accidental side effects via test assertions on fetch mock call counts).

---

## System-Wide Impact

- **Interaction graph:** `RupeeCalculator` is a leaf component — it calls no hooks that trigger fetches, dispatches no events, and has no callbacks. Its only interaction with the broader system is the `navPoints: NavPoint[] | null` prop it receives from its parent.
- **Error propagation:** Errors from NAV fetch are handled in `useNavData` / `NavChart`; the calculator receives `null` `navPoints` in that state and renders nothing (or its empty state). No error propagation path from the calculator to the page.
- **State lifecycle risks:** The `useEffect` that resets `investmentAmount` and `selectedPreset` on `navPoints` identity change must use a stable, cheap signal (e.g., `navPoints?.[0]?.date.getTime() ?? null`) rather than the full array reference — `NavPoint[]` arrays may be re-created on every render by the parent.
- **Unchanged invariants:** `useNavData` and the aligned dataset pipeline (`align-nav.ts`, `pair-schemes.ts`) are not touched. `NavChart` receives the same props it always did; the calculator is an additive sibling.
- **Integration coverage:** Once the page host (`src/app/page.tsx`) exists, verify that a fund pair selection triggers a NavChart render AND a RupeeCalculator render, and that changing the selected fund resets both preset and amount.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| `Intl.NumberFormat('en-IN')` grouping may differ across CI locales | Write at least one test that asserts the exact output string `"₹1,00,000"` — if CI breaks this, it surfaces the locale issue immediately |
| IST date drift in preset cutoff computation | U2 includes an explicit IST-drift guard test; all arithmetic uses `Date.UTC` methods, mirroring the established pattern in `align-nav.ts` |
| `useMemo` not re-deriving on `navPoints` identity swap | U4's `useEffect` reset depends on a stable identity signal from `navPoints`; if the parent re-creates the array every render, the effect fires too often. Use a primitive key (first date timestamp) to avoid this. |
| `src/app/page.tsx` does not yet exist | The component is fully testable in isolation via test fixtures. Integration with the page is deferred and does not block this plan. |

---

## Sources & References

- **Origin document:** [docs/brainstorms/rupee-calculator-requirements.md](docs/brainstorms/rupee-calculator-requirements.md)
- Related code: `src/components/nav-chart/nav-chart.tsx`, `src/hooks/use-nav-data.ts`, `src/types/fund.ts`
- Institutional learnings: `docs/solutions/logic-errors/mfapi-date-parsing-utc-ist-timezone-drift-2026-05-15.md`, `docs/solutions/logic-errors/useref-counter-does-not-trigger-rerender-2026-05-15.md`
