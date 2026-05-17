---
date: 2026-05-16
topic: fund-search
---

# Fund Search UI Component

## Summary

A combobox-style search widget that wraps the existing `useFundSearch` hook into a complete interaction: typing opens a floating dropdown of matched fund pairs, selecting a fund collapses the input to a chip showing the fund name and verifying spinner, and once verification completes the chip resolves to a confirmed state showing the category badge and ✕ button. All transient states (verifying, error) are surfaced inline without leaving the component.

---

## Problem Frame

The `useFundSearch` hook is fully implemented — debounced search, scheme pair matching, and post-selection verification are all in place. What does not exist is the visual component that renders that state and drives those actions.

Without a specified interaction model, implementation defaults to the minimum viable: a plain `<input>` with an `<ul>` of results and bare text on the chip. The spec gaps that produce the most drift are the transient states (what shows while verifying, what happens on failure) and the chip's visual detail (touch target size, truncation, badge placement). These are hard to retrofit after implementation because they require structural changes to the chip's DOM, not just style tweaks.

---

## Key Flows

- F1. **Search and select**
  - **Trigger:** User focuses the search input and types a query
  - **Steps:**
    1. Input calls `setQuery` on the hook on each keystroke; hook debounces and fires search
    2. While `isSearching` is true, a loading indicator appears inside the dropdown
    3. When results arrive, each matched fund name appears as an option in the dropdown
    4. User navigates to and selects a result (mouse click or keyboard Enter)
    5. Component calls `selectPair` on the hook and transitions to chip state
  - **Outcome:** Chip appears showing fund name + "Verifying…" + spinner; dropdown closes; input hidden
  - **Failure path:** If `searchError` is set, an inline Alert appears below the input; dropdown is not shown
  - **Covered by:** R1–R8, R18–R21

- F2. **Verification and chip confirmation**
  - **Trigger:** User selects a fund from the dropdown (F1 step 4)
  - **Steps:**
    1. Hook runs `selectPair`: fetches scheme detail for both Direct and Regular codes in parallel
    2. While `isVerifying` is true, chip shows fund name + spinner + "Verifying…"; ✕ is hidden
    3. On success (`selectedPair` set): chip shows fund name + category badge + ✕
    4. On failure (`verifyError` set): chip disappears; search input restores with focus; inline Alert shown
  - **Outcome:** Either a confirmed chip ready for the chart, or an error with the search input restored
  - **Covered by:** R9–R13, R16–R17

- F3. **Clear and re-search**
  - **Trigger:** User clicks ✕ on a confirmed chip
  - **Steps:**
    1. Component clears selected fund state
    2. Search input appears, empty, with focus
  - **Outcome:** Component is in the initial search state; parent receives no selected fund
  - **Covered by:** R12

---

## Requirements

**Search input and dropdown**

- R1. The component renders a text input that accepts free-text fund queries; query state is delegated entirely to the `useFundSearch` hook.
- R2. When the input is focused and results or a loading state are present, a floating dropdown panel appears immediately below the input, layered above other page content. The panel has a maximum height of 240px (approximately 4 results); overflow scrolls within that height, and the keyboard-focused option scrolls into view automatically. When insufficient space exists below the input, the dropdown flips to open above it.
- R3. The dropdown closes when the user clicks outside the component or when the query is cleared to empty (see R8 for fund-selection close, R19 for Escape). After Escape closes the dropdown a dismissed flag is set; re-focusing the input does not reopen it — the user must modify the query to reopen. This prevents accidental reopening on mobile when the virtual keyboard appears.

**Result list states**

- R4. While `isSearching` is true, the dropdown shows a loading indicator in place of results.
- R5. When results are available, each entry shows the fund's reconstructed base name as returned by the hook; no category badge is shown in result entries (badge appears in the confirmed chip only — see R16). Entries have three visual states: default (no background), keyboard-focused or hovered (project's `accent` background token), and active/pressed (same as keyboard-focused).
- R6. When a search returns zero results and the query is non-empty and `isSearching` is false, the dropdown shows a "No funds found" message.
- R7. When `searchError` is set, an inline Alert is shown below the input; the dropdown is not shown.

**Selection and chip transitions**

- R8. Clicking a result calls `selectPair` on the hook and immediately closes the dropdown; the input is hidden and the chip appears.
- R9. While `isVerifying` is true, the chip shows the fund name alongside a spinner and "Verifying…" text; the ✕ button is not rendered.
- R10. When verification succeeds (`selectedPair` is set and `isVerifying` is false), the chip shows the fund name, the category badge, and the ✕ button; spinner and "Verifying…" text are removed.
- R11. When `verifyError` is set, the chip is unmounted, the search input is restored and receives focus, and an inline Alert is shown below the input with the copy "Couldn't verify this fund — try searching again." The Alert has no manual dismiss button; it clears implicitly when the search input restores (which happens immediately on error).
- R12. Clicking ✕ on a confirmed chip clears the selected fund, unmounts the chip, and restores the search input in its empty state.

**Chip visual spec**

- R13. The fund name within the chip truncates with an ellipsis using `max-w-[60vw] sm:max-w-[240px]` so it adapts to narrow viewports without overflowing the chip container; the full name is accessible via the element's `title` attribute.
- R14. The ✕ button's interactive touch target is at least 44×44px; the visible button element may be smaller. Tapping or clicking the chip name area is a no-op — the ✕ button is the only clear trigger.
- R15. The chip has a visible focus indicator for keyboard users consistent with the project's focus-ring token (`ring` / `ring-offset`).
- R16. The category badge is displayed alongside the fund name inside the confirmed chip only; it is not shown in the dropdown results list.
- R17. The category badge is sourced from the scheme category field in the scheme detail response already fetched during `selectPair` verification — no additional API call is made.

**Keyboard and accessibility**

- R18. The component follows the WAI-ARIA combobox pattern: the input carries `role="combobox"`, the dropdown carries `role="listbox"`, and each result carries `role="option"`.
- R19. Arrow Down / Arrow Up moves keyboard focus through results; Enter confirms the focused result; Escape closes the dropdown without selecting.
- R20. `aria-expanded` on the input reflects the dropdown's open or closed state.
- R21. `aria-activedescendant` on the input tracks the currently keyboard-focused result option.
- R22. The chip container includes `aria-live="polite"` so state transitions (verifying, confirmed) are announced to screen readers without interrupting them. The inline Alert shown on verification failure (R11) carries `role="alert"` for immediate assertive announcement.

---

## Acceptance Examples

- AE1. **Covers R8, R9.** Given the dropdown is open and the user clicks "Mirae Asset Large Cap Fund", when `selectPair` is called, then the dropdown closes, the input disappears, and a chip appears immediately with the fund name, a spinner, and "Verifying…" text; the ✕ button is absent.

- AE2. **Covers R10, R16, R17.** Given verification completes successfully, when `selectedPair` is set, then the chip shows the fund name, a category badge sourced from the verification response, and the ✕ button; the spinner and "Verifying…" text are gone.

- AE3. **Covers R11.** Given verification fails (`verifyError` is set), when the error arrives, then the chip is unmounted, the search input is restored with focus, and an inline Alert appears below the input; no chart load is triggered.

- AE4. **Covers R12.** Given the chip is in the confirmed state, when the user clicks ✕, then the chip is unmounted, the search input is restored empty, and no fund is selected in the parent.

- AE5. **Covers R6.** Given the user types a query that matches no paired funds and `isSearching` is false, when results arrive, then the dropdown displays a "No funds found" message and no selectable options.

- AE6. **Covers R7.** Given `searchError` is set after a failed mfapi call, when the component renders, then an inline Alert appears below the input and no dropdown is shown.

- AE7. **Covers R14.** Given the chip is rendered, when the user taps anywhere within the ✕ button's 44×44px touch target, then the fund is cleared and the search input is restored — even if the tap lands outside the visible button boundary.

- AE8. **Covers R13.** Given a fund with a long name is selected on a 375px viewport, when the chip renders, then the fund name is truncated with an ellipsis and does not overflow the chip; the full name is accessible via `title`.

- AE9. **Covers R15.** Given the chip is in the confirmed state, when the user Tabs to the ✕ button, then a visible focus ring consistent with the project's `ring`/`ring-offset` tokens appears around the button.

- AE10. **Covers R18, R19, R20, R21.** Given the dropdown is open with three results, when the user presses Arrow Down twice, then the second result is keyboard-focused, `aria-activedescendant` on the input points to that option's id, and `aria-expanded` is `true`; when the user presses Enter, that result is selected, the dropdown closes, and `aria-expanded` becomes `false`.

- AE11. **Covers R22.** Given the chip is in the verifying state, when verification succeeds, then the `aria-live="polite"` region on the chip container updates so screen readers announce the confirmed state; when verification fails, the restored Alert with `role="alert"` announces immediately without waiting for focus.

---

## Success Criteria

- A user can find and confirm a fund entirely by keyboard: Tab to focus the input, type to search, arrow keys to navigate the dropdown, Enter to select, and Escape to dismiss.
- On a 375px viewport, the chip truncates long fund names without overflow and the ✕ button is tappable without mis-taps.
- The category badge confirms the fund category (e.g., Equity · Mid Cap) at the moment of selection, reducing mis-selection without requiring users to already know fund classifications.
- A planning agent reading this document does not need to invent any interaction state, component boundary, chip visual detail, or error placement.

---

## Scope Boundaries

- Category badge in the dropdown results list — omitted to avoid per-result fetches while the user is still typing.
- Keyboard shortcut to focus the search input (e.g., `/`).
- Persisting search state or selected fund in the URL.
- Any loading skeleton for the chip itself (chip appears immediately on click; verification state is communicated via spinner + text within the chip).

---

## Key Decisions

- **Badge in chip only, not dropdown:** Dropdown entries need no extra API call per result; the badge adds the most trust at the moment of confirmation, not during scanning.
- **Category sourced from verification fetch:** `selectPair` already fetches scheme detail for both codes; the category field is available in that response at zero marginal cost.
- **"Verifying…" text alongside spinner:** A spinner alone provides no semantic cue to screen readers or low-vision users; the text label makes the transient state unambiguous.
- **Inline Alert for errors (not toast):** The design system has no toast component. Alert positioned below the input is consistent with how the rupee calculator surfaces errors and keeps the error spatially anchored to the action that caused it.

---

## Dependencies / Assumptions

- `useFundSearch` is the sole state owner — the component renders from hook state and calls hook actions. It does not re-implement fetch or debounce logic.
- The hook must expose a `verifiedCategory: string | null` state slot (or extend `SchemePair` with a `category` field), populated by `selectPair` from `directDetail.meta.scheme_category` after successful verification. Without this, R16 and R17 cannot be implemented. Planning must decide the exact type approach before building the badge.
- The hook must expose a `clearSelection(): void` action that atomically resets `selectedPair`, `verifyError`, and `isVerifying` to their initial values. R11 (error recovery) and R12 (✕ clear) both depend on this action.
- The mfapi scheme detail response exposes `meta.scheme_category` as a string field (confirmed in `MfapiSchemeDetail` type and test fixtures). The exact value format is unconfirmed — planning must inspect a live response to verify the format before implementing badge display logic.
- No shadcn Combobox or Command component is used. The dropdown is a custom panel built on the project's existing shadcn `Input` and unstyled list elements.

---

## Outstanding Questions

### Deferred to Planning

- [Affects R16, R17] `meta.scheme_category` is the field (already typed in `MfapiSchemeDetail`). Planning should inspect a live mfapi response to confirm the value format (e.g., whether subcategories are separated by ` · `, `-`, or `/`) before implementing badge display logic.
