---
status: active
plan-type: feat
depth: standard
origin: docs/brainstorms/fund-search-requirements.md
created: 2026-05-16
sequence: "002"
---

# feat: Implement FundSearch combobox component

## Summary

Build the `FundSearch` combobox UI component that wraps the existing `useFundSearch` hook into a complete user-facing interaction: text input → floating dropdown of matched fund pairs → chip with verifying and confirmed states. Covers prerequisite infrastructure (Tailwind CSS, Lucide React), two hook extensions (`clearSelection`, `verifiedCategory`), a new `Badge` UI primitive, and the full component across all seven distinct visual states.

Origin: `docs/brainstorms/fund-search-requirements.md`

---

## Problem Frame

The `useFundSearch` hook is fully implemented — debounced search, scheme-pair matching, and post-selection verification are all in place. What does not exist is the visual component that renders that state and drives those actions. Tailwind CSS is also absent from `package.json` despite every design-system doc assuming it — no styled component can render correctly until it is installed.

The primary risk in implementing the component without an upfront spec is DOM structure: the verifying-chip and confirmed-chip are the same element transitioning through states, and retrofitting chip DOM changes (touch-target sizing, truncation, `aria-live` placement) after the first implementation requires structural surgery. This plan locks in the chip's DOM and state machine before a line of component code is written.

---

## Scope Boundaries

**In scope:**
- Tailwind CSS v3, PostCSS, and Lucide React installation; CSS token layer (`src/app/globals.css`)
- `useFundSearch` hook extensions: `clearSelection()` and `verifiedCategory`
- `Badge` UI primitive
- `FundSearch` component: all result-list states, chip (verifying → confirmed → ✕ clear), keyboard navigation, full WAI-ARIA combobox attribute set

**Deferred to follow-up work:**
- Dropdown flip when insufficient space below (R2 flip) — dropdown always opens downward; `@floating-ui/react` integration is a follow-up task
- `src/app/layout.tsx` and `src/app/page.tsx` — deferred to the page-assembly plan; `layout.tsx` will import `globals.css` there (creating it here risks a rewrite during assembly)
- URL persistence of the selected fund
- Keyboard shortcut to focus the search input (e.g., `/`)
- `cn()` utility — class conditionals in this component are simple enough for inline ternaries

**Outside scope (from origin):**
- Category badge in the dropdown results list (requires per-result API calls while the user is still typing)
- Any loading skeleton for the chip itself (chip appears immediately on click; verifying state communicates progress via spinner + text)

---

## Key Technical Decisions

- **`@floating-ui/react` not installed.** Dropdown always opens downward for now. The flip requirement (R2 flip) is deferred. No new positioning library dependency in this plan.
- **Lucide React installed for spinner.** Design system lists it as the intended icon library (DESIGN-SYSTEM.md). `Loader2` with `animate-spin` covers the chip verifying state (R9); the library is available for future use.
- **`verifiedCategory` displayed as raw string.** `meta.scheme_category` is typed as `string`; the live API format is unconfirmed. Badge renders the value verbatim without parsing or splitting. If live values contain subcategory information, the badge shows it as-is.
- **`useFundSearch` owns all state.** `FundSearch` holds no local state for search results, selected pair, or verification status — it renders entirely from hook state and calls hook actions.
- **`onPairSelect` prop notifies parent.** When `selectedPair` becomes non-null after successful verification, the component calls `onPairSelect(pair)`. The parent (`page.tsx`, out of scope) uses this to drive `useNavData`.
- **Inline `Alert` for errors.** No toast. Search error (R7) and verify error (R11) both use `Alert` + `AlertDescription` below the input, consistent with the rupee calculator error pattern (see origin Key Decisions).
- **`dismissed` ref on Escape.** After Escape closes the dropdown, a `useRef` boolean prevents re-opening on re-focus (R3). `useRef` not `useState` — the dismissed state must not trigger a re-render.

---

## High-Level Technical Design

*This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

### Component state machine

```mermaid
stateDiagram-v2
    [*] --> Idle
    Idle --> Searching : user types (setQuery)
    Searching --> Results : isSearching=false, results.length > 0
    Searching --> Empty : isSearching=false, results.length = 0, query non-empty
    Searching --> SearchError : searchError set
    Results --> Verifying : user selects result (selectPair)
    Empty --> Idle : query cleared
    SearchError --> Idle : query cleared
    Verifying --> Confirmed : selectedPair set, isVerifying=false
    Verifying --> VerifyError : verifyError set
    VerifyError --> Idle : chip unmounts, input restored with focus
    Confirmed --> Idle : user clicks ✕ (clearSelection)
```

### Component view tree

```
FundSearch (root, data-testid="fund-search")
├─ [input view — while selectedPair null and not verifying]
│   ├─ Input (role="combobox", aria-expanded, aria-activedescendant, aria-controls)
│   └─ Dropdown panel (role="listbox") [open when query active and not dismissed]
│       ├─ Loading indicator (when isSearching)
│       ├─ <li role="option"> × N (when results present)
│       └─ "No funds found" (when results empty and query non-empty)
├─ Alert (when searchError or verifyError)
└─ [chip view — while isVerifying or selectedPair set]
    └─ div (aria-live="polite")
        ├─ [Verifying] fund name + Loader2 spinner + "Verifying…"
        └─ [Confirmed] fund name (truncated) + Badge(verifiedCategory) + ✕ button
```

---

## Implementation Units

### U1. Infrastructure — Tailwind, CSS tokens, Lucide React

**Goal:** Install Tailwind CSS v3, PostCSS, and Lucide React; define the CSS token layer in `globals.css`.

**Requirements:** Prerequisite for all visual requirements (R5, R9, R10, R13–R17).

**Dependencies:** None.

**Files:**
- `package.json` (add `tailwindcss`, `postcss`, `autoprefixer`, `lucide-react`)
- `tailwind.config.js` (created)
- `postcss.config.js` (created)
- `src/app/globals.css` (created — CSS custom property definitions)

**Approach:** Install Tailwind CSS v3 per its Next.js guide. Define all CSS custom properties in `globals.css` under `:root`, matching the token names in DESIGN-SYSTEM.md (`--background`, `--foreground`, `--muted`, `--muted-foreground`, `--accent`, `--accent-foreground`, `--border`, `--input`, `--ring`). Tailwind's `content` array in `tailwind.config.js` must include `./src/**/*.{ts,tsx}` to pick up component class names. `globals.css` will be imported by `layout.tsx` in the page-assembly plan — it is created here so the token layer exists before any component is styled.

**Test scenarios:**
- Test expectation: none — CSS infrastructure and library installation; verified by TypeScript compilation and test suite startup.

**Verification:** `npm run build` (or `tsc --noEmit`) completes without error. `import { Loader2 } from 'lucide-react'` resolves without TypeScript error. Visual dev-server verification deferred to the page-assembly plan (requires `layout.tsx` to import `globals.css`).

---

### U2. Extend `useFundSearch` — `clearSelection` and `verifiedCategory`

**Goal:** Add `clearSelection(): void` and `verifiedCategory: string | null` to the hook so the component can implement the chip's clear action and category badge.

**Requirements:** R11, R12, R16, R17 (Covers origin Dependencies / Assumptions for these two slots).

**Dependencies:** None.

**Files:**
- `src/hooks/use-fund-search.ts` (modified)
- `src/hooks/use-fund-search.test.ts` (modified — new test cases added)

**Approach:**
- Add `verifiedCategory: string | null` to `FundSearchState` and initialize to `null`.
- In `selectPair`, after successful verification, set `verifiedCategory` from `directDetail.meta.scheme_category`. On failure or before resolution, leave it `null`.
- Add `clearSelection(): void` to `FundSearchState`. Implement with `useCallback`: atomically resets `selectedPair → null`, `verifyError → null`, `isVerifying → false`, `verifiedCategory → null`, `query → ''`, `results → []`. R12 and AE4 both specify the search input restores to the "empty state" — resetting query and results is required.
- `clearSelection` does not touch `activeRef` — it resets display state only, not async lifecycle guards.
- A `clearSelection`-while-verifying race is unreachable: R9 hides the ✕ button while `isVerifying` is true, so `clearSelection` can only be called from the confirmed state (`isVerifying` false, `selectedPair` non-null).
- **`verifyError` reset on retype**: extend the hook's existing search `useEffect` (the effect that fires on `query` changes) to also reset `verifyError` alongside `searchError`. This ensures a stale verification-failure Alert clears the moment the user starts typing a new search — without requiring a separate component-level effect or a dedicated `clearVerifyError` action.

**Patterns to follow:** `src/hooks/use-fund-search.ts` — existing `selectPair` `useCallback` shape. Learnings doc `docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md` — do not share the async lifecycle `activeRef` with synchronous reset actions.

**Test scenarios:**
- Happy path: after `selectPair` resolves successfully, `verifiedCategory` equals the `scheme_category` value from the mock fixture
- Clear from confirmed state: after `clearSelection()`, `selectedPair` is `null`, `verifyError` is `null`, `isVerifying` is `false`, `verifiedCategory` is `null`
- Error path: after `selectPair` resolves with a verify error, `verifiedCategory` remains `null`
- Clear resets search state: after `clearSelection()`, `query` is `''` and `results` is `[]`

**Verification:** All existing `use-fund-search.test.ts` cases pass. The four new cases pass. TypeScript compiles with no errors on the updated `FundSearchState` interface.

---

### U3. `Badge` UI primitive

**Goal:** Create a thin `Badge` wrapper component that renders a short string label with a muted pill style, following the existing UI primitive pattern.

**Requirements:** R16, R17 (category badge in confirmed chip).

**Dependencies:** U1 (Tailwind for styling).

**Files:**
- `src/components/ui/badge.tsx` (created)
- `src/components/ui/badge.test.tsx` (created)
- `src/components/ui/index.ts` (created — re-export `Badge`)

**Approach:** Follow the same thin-wrapper pattern as `Alert` and `Skeleton`. `Badge` renders a `<span>` with `data-testid="badge"`. Default classes: `inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground`. Accepts `className` override. No variant prop needed — the category badge has one visual treatment.

**Patterns to follow:** `src/components/ui/alert.tsx`, `src/components/ui/skeleton.tsx`.

**Test scenarios:**
- Renders its children as text content
- Applies caller-provided `className` in addition to defaults
- `data-testid="badge"` is accessible via `getByTestId`

**Verification:** Badge renders with correct text in isolation. TypeScript compiles without error.

---

### U4. `FundSearch` — search input + dropdown panel

**Goal:** Render the search input and dropdown across all result-list states (loading, results, empty, search error). Handle click-outside-to-close. Clicking a result calls `selectPair` and transitions to chip view (U5).

**Requirements:** R1, R2 (minus flip), R3, R4, R5, R6, R7, R8 (Covers F1 input and selection path; R18–R21 in U6 complete F1's keyboard and ARIA coverage).

**Dependencies:** U1, U2.

**Files:**
- `src/components/fund-search/fund-search.tsx` (created)
- `src/components/fund-search/fund-search.test.tsx` (created)
- `src/components/fund-search/index.ts` (created)

**Approach:**
- Component prop: `{ onPairSelect: (pair: SchemePair) => void }`. Add `'use client'` directive.
- Calls `useFundSearch()` internally. Renders input view when `selectedPair` is null and `isVerifying` is false; renders chip view otherwise (added in U5).
- **Dropdown open condition:** input is focused AND (results present OR `isSearching`) AND query is non-empty AND `dismissed` ref is false. Track focus with `useState(inputFocused)`.
- **Click-outside close:** `useEffect` attaches a `mousedown` listener on `document`; if the event target is outside the component root ref (`useRef<HTMLDivElement>`), close the dropdown and reset `dismissed`.
- **Result entries:** `<li role="option" id={`fund-option-${pair.directCode}`}>` containing the fund name string. Classes: `hover:bg-accent active:bg-accent` (R5 specifies three states: default / hovered or keyboard-focused / active-pressed). Click calls `selectPair(pair)`.
- **Dropdown panel:** `max-h-60 overflow-y-auto` (240px maximum height with internal scroll), per R2. Position `absolute` below the input, full width.
- **`dismissed` ref:** `useRef(false)` — set to `true` on Escape (added in U6), reset to `false` when `query` changes (add a `useEffect` on `query`). When query empties, the dropdown closes implicitly — the open condition already requires `query non-empty`, so no separate close-on-empty effect is needed (R3).
- `data-testid="fund-search"` on root wrapper.
- **Component tests mock `useFundSearch`:** Use `vi.mock('@/hooks/use-fund-search')` at the top of the test file. Per-test, call `vi.mocked(useFundSearch).mockReturnValue(...)` with the hook state shape to test each visual scenario in isolation.

**Patterns to follow:** `src/components/rupee-calculator/rupee-calculator.tsx` — `'use client'` placement, `data-testid` convention. `src/components/ui/alert.tsx` — error state rendering.

**Test scenarios:**
- Loading state: when `isSearching` is true, dropdown shows a loading indicator and no result `<li>` items (Covers R4)
- Results state: when results are non-empty and `isSearching` is false, each fund name appears as a list item with `role="option"` (Covers R5)
- Empty state: query non-empty, `isSearching` false, results empty → "No funds found" message appears in dropdown (Covers R6, AE5)
- Search error state: when `searchError` is set, `Alert` appears below input; no dropdown renders (Covers R7, AE6)
- Click outside: simulate a `mousedown` event outside the root div; dropdown is no longer shown
- Click result: clicking a result `<li>` calls `selectPair` with the correct `SchemePair` object (Covers R8)

**Verification:** All six result-list states render as expected. Clicking a result calls `selectPair`. Click-outside closes the dropdown. Test file passes.

---

### U5. `FundSearch` — chip state machine

**Goal:** Render the chip in verifying and confirmed states, handle the ✕ clear action and verification error recovery, and call `onPairSelect` when a fund is confirmed.

**Requirements:** R9, R10, R11, R12, R13, R14, R15, R16, R17 (Covers F2, F3; AE1–AE4, AE7–AE9).

**Dependencies:** U2 (`clearSelection`, `verifiedCategory`), U3 (`Badge`), U4 (same component file).

**Files:**
- `src/components/fund-search/fund-search.tsx` (modified — chip render branch added)
- `src/components/fund-search/fund-search.test.tsx` (modified — chip test cases added)

**Approach:**
- Input view and chip view use **conditional rendering** (not CSS `display: none`). The input element tree is unmounted while the chip is active, keeping it out of the tab order.
- Chip view renders when `isVerifying` is true OR (`selectedPair` is non-null AND `verifyError` is null).
- Both chip states share a `<div aria-live="polite">` container (chip container).
- **Verifying chip:** fund name + `<Loader2 className="animate-spin h-4 w-4" aria-hidden="true" />` + `<span>Verifying…</span>`. No ✕ button (R9). Fund name `title` attribute set to full name.
- **Confirmed chip:** same container. Fund name `<span className="max-w-[60vw] sm:max-w-[240px] truncate" title={fullName}>` + `<Badge>{verifiedCategory}</Badge>` + ✕ `<button>` (R10, R13, R16).
- **✕ button touch target (R14):** visible button element can be smaller; wrap it in a `<span>` with `p-3` padding to achieve the 44×44px minimum touch target. Use `data-testid="clear-button"`.
- **✕ button focus ring (R15):** `focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2` on the button element.
- **`onPairSelect` call:** `useEffect` watching `selectedPair`; when it becomes non-null, call `onPairSelect(selectedPair)`. Use a `useRef` to hold the previous `selectedPair` and only fire when it transitions from null to non-null — prevents double-calling on re-renders.
- **Verify error (R11):** when `verifyError` is set, the chip view is not rendered. Alert with "Couldn't verify this fund — try searching again." appears below the input. `useEffect` on `verifyError` focuses the input when it becomes non-null.
- **Clear (R12):** ✕ click calls `clearSelection()`. The hook resets `selectedPair` to null (and query/results to empty), causing the component to switch back to input view. A `useEffect` watching `selectedPair` focuses the input when `selectedPair` transitions from non-null to null and `verifyError` is null (the ✕ clear path, distinct from the verifyError path which has its own focus effect).

**Patterns to follow:** `src/components/ui/alert.tsx` — destructive variant for verify error. `src/test/fixtures/mock-scheme-details.ts` — `directSchemeDetail.meta.scheme_category` value for test assertions.

**Test scenarios:**
- Covers AE1: after `isVerifying` becomes true, chip shows fund name + spinner + "Verifying…"; ✕ button is absent; `role="combobox"` input is hidden
- Covers AE2: after `selectedPair` set and `isVerifying` false, chip shows fund name + `Badge` with category text + ✕ button; spinner and "Verifying…" absent
- Covers AE3: when `verifyError` is set, chip is absent; input view is present; Alert shows error copy; input receives focus (assert via `document.activeElement`)
- Covers AE4: clicking the ✕ button calls `clearSelection`; chip is absent; input view is restored
- Covers AE7: the element with `data-testid="clear-button"` has a click area of at least 44×44px (assert via `getBoundingClientRect` on the wrapper span, or assert the `p-3` padding class is present)
- Covers AE8: given a 50-character fund name, the name `<span>` carries `truncate` class and `title` attribute equals the full name; does not overflow the chip (assert class presence)
- Covers AE9: ✕ button has `focus-visible:ring-2 focus-visible:ring-ring` class applied
- `onPairSelect` is called exactly once when `selectedPair` transitions from null to a value; not re-called on subsequent re-renders

**Verification:** All chip state transitions render correctly. `onPairSelect` fires once on confirmation. Focus returns to input on verify error and on clear. Test cases pass.

---

### U6. `FundSearch` — keyboard navigation + full ARIA

**Goal:** Add arrow-key navigation through the dropdown, Enter to confirm, Escape to close, and the complete WAI-ARIA combobox attribute set including `aria-live` and `aria-activedescendant`.

**Requirements:** R18, R19, R20, R21, R22 (Covers AE10, AE11).

**Dependencies:** U4, U5 (within same component file).

**Files:**
- `src/components/fund-search/fund-search.tsx` (modified — keyboard handlers, ARIA attributes)
- `src/components/fund-search/fund-search.test.tsx` (modified — keyboard and ARIA test cases)

**Approach:**
- Track `focusedIndex: number` with `useState(-1)`. Reset to `-1` when results change or dropdown closes.
- `onKeyDown` handler on the input:
  - `ArrowDown`: increment `focusedIndex`, clamped to `results.length - 1`
  - `ArrowUp`: if `focusedIndex === -1`, no-op (does not jump to 0); otherwise decrement, clamped to `0`
  - `Enter`: if `focusedIndex >= 0` and dropdown is open, call `selectPair(results[focusedIndex])`
  - `Escape`: close dropdown, set `dismissed.current = true`
- Each `<li role="option">` gets `id={`fund-option-${pair.directCode}`}`, `aria-selected={index === focusedIndex}`, and a conditional `bg-accent` class when `index === focusedIndex`. `hover:bg-accent` only fires on pointer devices — the conditional class ensures keyboard navigation is visually indicated (R5 keyboard-focused state).
- **ARIA attributes on input:** `role="combobox"`, `aria-label="Search mutual funds"`, `aria-expanded={dropdownOpen}`, `aria-controls="fund-search-listbox"`, `aria-activedescendant={focusedIndex >= 0 ? `fund-option-${results[focusedIndex].directCode}` : undefined}`. The `aria-label` is required — WAI-ARIA combobox pattern requires an accessible name on the input element.
- **Listbox attributes:** `role="listbox"` with `id="fund-search-listbox"`.
- **Auto-scroll focused option into view:** `useEffect` on `focusedIndex`; call `optionRefs.current[focusedIndex]?.scrollIntoView({ block: 'nearest' })`. Store option element refs in a `useRef<(HTMLLIElement | null)[]>`.
- **`aria-live` on chip container** and **`role="alert"` on error Alert**: both are already provided by the markup added in U5 (`aria-live="polite"` on chip container; `Alert` primitive renders `<div role="alert">`).

**Patterns to follow:** WAI-ARIA Authoring Practices Guide combobox pattern. `src/test/setup.ts` — `ResizeObserver` stub is already registered; if `scrollIntoView` triggers it during tests, no additional setup needed.

**Test scenarios:**
- Covers AE10: with dropdown open and three results, pressing `ArrowDown` twice sets `focusedIndex` to 1; `aria-activedescendant` on the input equals `fund-option-{results[1].directCode}`; pressing `Enter` calls `selectPair` with `results[1]`; `aria-expanded` becomes `false` afterward
- `ArrowDown` at last item stays on last item (boundary clamp — `focusedIndex` does not exceed `results.length - 1`)
- `ArrowUp` at index 0 stays at 0 (clamp)
- `ArrowUp` when `focusedIndex === -1` is a no-op — `focusedIndex` remains `-1`; does not jump to 0
- Escape: with dropdown open, pressing Escape closes it (`aria-expanded` becomes `false`); re-focusing input does not reopen it; modifying the query reopens it
- `aria-expanded` is `"true"` when dropdown is open, `"false"` when closed
- `aria-activedescendant` is absent when no item is keyboard-focused (`focusedIndex === -1`)
- Covers AE11: chip container renders with `aria-live="polite"` attribute; Alert element for verify error has `role="alert"` (provided by `Alert` primitive)

**Verification:** Full keyboard flow navigates and selects a fund end-to-end. All ARIA attributes are queryable via testing-library `getByRole`. Keyboard and ARIA test cases pass.

---

## Deferred Implementation Notes

- **`meta.scheme_category` live format**: typed as `string`; test fixtures use `'Large Cap Fund'`. If live mfapi responses include subcategory separators or a two-part format (e.g., `'Equity · Large Cap Fund'`), the badge still displays the raw value verbatim. Splitting the display into category + subcategory is a follow-up UX decision.
- **Dropdown flip (R2 flip)**: install `@floating-ui/react` when the flip behavior is prioritized. Replace the inline CSS `position: absolute` panel with `useFloating()` providing `x`, `y`, and `placement` — the panel's `top`/`bottom` would be driven by the computed placement.
- **`onPairSelect` double-call guard**: implemented in U5 via a `useRef` tracking the previous `selectedPair` value — the callback fires only when `selectedPair` transitions from null to non-null, preventing double-calling on re-renders.
- **`scrollIntoView` in jsdom**: jsdom does not implement `HTMLElement.prototype.scrollIntoView`. The U6 `useEffect` calls it unconditionally on every `ArrowDown` press — not only when tests assert scroll behavior — so every keyboard-navigation test will encounter the missing method. Add `HTMLElement.prototype.scrollIntoView = vi.fn()` to `src/test/setup.ts` (not per-test file) before writing U6 keyboard tests.

