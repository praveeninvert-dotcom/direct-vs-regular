---
title: "feat: Page Assembly, shadcn Init, and Vercel Deploy"
type: feat
status: completed
date: 2026-05-17
origin: docs/brainstorms/page-assembly-requirements.md
---

# feat: Page Assembly, shadcn Init, and Vercel Deploy

## Summary

Three thin files — `page.tsx`, `layout.tsx`, and a targeted fix to `FundSearch`'s `onPairSelect` type — wire the existing components into a runnable app: page-level state routes `selectedPair` through `useNavData` to both `NavChart` and `RupeeCalculator`, with `null` signaling the empty/welcome state. `shadcn init` registers `components.json` and installs `cn()` without touching the existing UI stubs.

---

## Problem Frame

The calculator components are complete but unconnected — there is no `layout.tsx` or `page.tsx`, so the app cannot be visited. This plan creates the page layer and ships the app to Vercel. See [origin](docs/brainstorms/page-assembly-requirements.md).

---

## Requirements

- R1. Header renders the tool name and a neutral, non-promotional one-line description.
- R2. Footer always visible: exact text "Data from mfapi.in · Not financial advice."
- R3. Single-column, max-width-centered layout (~800px / `max-w-2xl`).
- R4. `FundSearch` renders immediately below the header; always present.
- R5. When `FundSearch` calls `onPairSelect(pair)`, page updates `selectedPair`.
- R6. When the chip is cleared, `selectedPair` resets to `null`.
- R7. Welcome/instruction text visible when `selectedPair` is `null`.
- R8. Welcome state suppressed when `selectedPair` is non-null.
- R9. `useNavData(selectedPair)` is the state bridge to chart and calculator.
- R10. `NavChart` renders when `selectedPair` is non-null.
- R11. `RupeeCalculator` renders below `NavChart` when `selectedPair` is non-null.
- R12. `NavChart` and `RupeeCalculator` are not in the DOM when `selectedPair` is `null`.
- R13. `layout.tsx` wraps in `<html lang="en"><body>` with font-smoothing; imports `globals.css`.
- R14. Next.js Metadata API sets `<title>` and `<meta name="description">`.
- R15. `npx shadcn@latest init` creates `components.json`; accept the `cn()` utility; decline all prompts to overwrite existing UI stubs.
- R16. `Alert`, `Badge`, `Input`, `Skeleton` in `src/components/ui/` remain as-is.
- R17. GitHub repo connected to Vercel for zero-config Next.js deploy.

**Origin flows:** F1 (First visit — empty state), F2 (Fund selection and data load), F3 (Clear and re-search)

**Origin acceptance examples:** AE1 (R7, R8, R12), AE2 (R5, R8, R9, R10, R11, R12), AE3 (R6, R7, R12), AE4 (R2)

---

## Scope Boundaries

- No dark mode toggle (CSS vars support it; deferred per origin).
- No analytics, telemetry, or error monitoring.
- No "switch to direct" CTA or conversion funnel.
- No additional `npx shadcn add` component installations — `components.json` creation only.
- No `vercel.json`, environment variables, or CI configuration.
- No multi-page routing or navigation shell.

---

## Context & Research

### Relevant Code and Patterns

- `src/components/fund-search/fund-search.tsx` — `onPairSelect` currently typed non-null; clear is managed internally via `clearSelection`; stable-ref pattern wraps prop callbacks in the hook.
- `src/components/nav-chart/nav-chart.tsx` — accepts `onRetry` (not `retry`), `pair` (required, non-nullable), and standard data props.
- `src/components/rupee-calculator/rupee-calculator.tsx` — accepts `navPoints: NavPoint[] | null` only; manages all other state internally.
- `src/hooks/use-nav-data.ts` — returns `{ navPoints, isLoading, error, retry, constraintDate }`; short-circuits when `selectedPair` is `null`.
- `src/app/globals.css` — full shadcn-compatible CSS var set already in place for `:root` and `.dark`.
- `src/types/` — `SchemePair`, `NavPoint`, and related type definitions.
- `DESIGN-SYSTEM.md` — canonical layout: `<main className="min-h-screen bg-background">` with `<div className="container mx-auto px-4 sm:px-6 max-w-2xl py-8">`.
- `tailwind.config.js` — `chip-enter` keyframe animation registered; must not be overwritten by shadcn init.

### Institutional Learnings

- `docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md` — Pattern 6: `onPairSelect` from the page must be wrapped in a stable ref inside `use-fund-search` to prevent spurious effect re-runs on page re-renders. Verify this is in place before extending `clearSelection`.
- `docs/solutions/logic-errors/useref-counter-does-not-trigger-rerender-2026-05-15.md` — `retry` counter in `useNavData` must be `useState`, not `useRef`; verify before wiring `onRetry`.
- `docs/solutions/best-practices/recharts-jsdom-mobile-constraints-2026-05-15.md` — `ResizeObserver` mock must be in `src/test/setup.ts`; page tests must mock `NavChart` to avoid jsdom crash at import.
- `docs/solutions/best-practices/fund-token-guard-classify-invariant-2026-05-14.md` — classifier guard in `pair-schemes.ts` is relevant when `FundSearch` exercises the full search/pair flow in production.

---

## Key Technical Decisions

- **FundSearch prop widened to accept `null`:** `onPairSelect: (pair: SchemePair | null) => void`; `clearSelection` calls `onPairSelect(null)`. The brainstorm explicitly rejected a separate `onClear` prop — one callback, one event, `null` signals clear. This requires a targeted modification to `fund-search.tsx` (and the hook if `clearSelection` lives there).

- **`retry` aliased as `onRetry` at the call site:** `useNavData` returns `retry`; `NavChart` expects `onRetry`. Wire with `onRetry={retry}` at the page level — no rename to either component needed.

- **`pair={selectedPair}` safe inside the non-null gate:** `NavChart`'s required `pair` prop receives `selectedPair` directly; inside the `selectedPair !== null` conditional, TypeScript narrows the type and no cast is needed.

- **`page.tsx` is `'use client'`; `layout.tsx` is a Server Component:** `page.tsx` calls `useState` and `useNavData`. `layout.tsx` has no interactivity and imports `globals.css` as a side effect — no `'use client'` directive.

- **shadcn init: accept `cn()` only:** The only new artifact the init should produce is `components.json` (root) and `src/lib/utils/cn.ts` (installs `clsx` + `tailwind-merge`). Decline every overwrite prompt: `tailwind.config.js` (protects `chip-enter` animation), `globals.css` (protects custom easing vars), and all four UI stubs.

- **Page tests mock all three components:** Avoids the Recharts/ResizeObserver jsdom crash and keeps page-level tests focused on state orchestration. `NavChart`, `FundSearch`, and `RupeeCalculator` are mocked at the module level.

---

## Open Questions

### Resolved During Planning

- **Which prop shape signals clear?** `onPairSelect(null)` — single callback, `null` = clear. Separate `onClear` rejected (stated by user; confirmed in origin Key Decisions).
- **Does `FundSearch` currently call `onPairSelect(null)`?** No — requires a targeted fix in U2. Confirmed by codebase research.
- **Does `components.json` already exist?** No — `shadcn init` has not been run. Confirmed by codebase research.
- **Do `layout.tsx` / `page.tsx` exist?** Neither — only `globals.css` exists in `src/app/`. Both are net-new.

### Deferred to Implementation

- **Exact enter animation for content reveal:** CLAUDE.md mandates animation quality on all transitions. The specific approach for revealing `NavChart` + `RupeeCalculator` when `selectedPair` becomes non-null (fade, slide-up, stagger) is left to the implementer per the installed animation skills.
- **Exact header and welcome copy:** Origin intentionally leaves wording to the implementer ("See how much you'd have saved in a Direct plan" / "Search for a fund above to see the Direct vs Regular comparison" as examples). Final copy chosen during implementation.

---

## High-Level Technical Design

> *This illustrates the intended approach and is directional guidance for review, not implementation specification. The implementing agent should treat it as context, not code to reproduce.*

```
FundSearch
  └─ onPairSelect(SchemePair | null)
       └─ page: selectedPair (useState<SchemePair | null>)
            │
            ├─ [null]  → welcome/instruction text
            │            NavChart not in DOM
            │            RupeeCalculator not in DOM
            │
            └─ [non-null] → useNavData(selectedPair)
                              └─ { navPoints, isLoading, error, retry, constraintDate }
                                   ├─ NavChart(navPoints, isLoading, error,
                                   │           onRetry=retry, constraintDate,
                                   │           pair=selectedPair)
                                   └─ RupeeCalculator(navPoints)

Footer: always rendered, outside the conditional gate.
layout.tsx: <html lang="en"><body> + globals.css — no state, no directives.
```

---

## Implementation Units

### U1. Run shadcn init

**Goal:** Create `components.json` and install the `cn()` utility (`clsx` + `tailwind-merge`) as the only new artifacts — without touching the existing CSS variable setup or UI primitive stubs.

**Requirements:** R15, R16

**Dependencies:** None

**Files:**
- Create: `components.json` (generated by shadcn CLI)
- Create: `src/lib/utils/cn.ts` (generated by shadcn CLI)
- Modify: `package.json` (`clsx` + `tailwind-merge` added as dependencies)

**Approach:**
- Before running, back up `tailwind.config.js` (`cp tailwind.config.js tailwind.config.js.bak`) as a safeguard against accidental overwrites — the `chip-enter` keyframe lives here.
- Run `npx shadcn@latest init` interactively.
- Accept: TypeScript, CSS variables, base color (Slate or closest match to existing tokens), `cn()` utility.
- Decline every overwrite prompt: `tailwind.config.js`, `globals.css`, `Alert`, `Badge`, `Input`, `Skeleton`.
- Verify `components.json` is created with the correct `tailwind.config` path and CSS variable references.
- Verify `src/lib/utils/cn.ts` exists and exports `cn`.

**Patterns to follow:**
- `SETUP-INSTRUCTIONS.md` — documents the shadcn init command and expected answers.

**Test scenarios:**
- Test expectation: none — this is a CLI setup operation. Verification is structural (file existence, `typecheck` pass).

**Verification:**
- `components.json` exists at repo root.
- `src/lib/utils/cn.ts` exists and exports `cn`.
- `clsx` and `tailwind-merge` appear in `package.json`.
- `tailwind.config.js` and `globals.css` are byte-for-byte unchanged.
- `src/components/ui/` stubs are unchanged.
- `npm run typecheck` passes.

---

### U2. Fix FundSearch clear callback

**Goal:** Widen `FundSearch`'s `onPairSelect` prop to `(pair: SchemePair | null) => void` and have `clearSelection` call `onPairSelect(null)`, so the page can detect clears through the single callback.

**Requirements:** R6, R12 (via F3 / AE3)

**Dependencies:** None

**Files:**
- Modify: `src/components/fund-search/fund-search.tsx`
- Modify: `src/hooks/use-fund-search.ts` (if `clearSelection` is defined in the hook)
- Test: `src/components/fund-search/fund-search.test.tsx`

**Approach:**
- Widen `FundSearchProps`: `onPairSelect: (pair: SchemePair | null) => void`.
- Add `onPairSelectRef.current?.(null)` in the effect in `fund-search.tsx` — specifically in the `prev !== null && selectedPair === null` branch (the non-null→null transition). Do NOT add it in `use-fund-search.ts`'s `clearSelection`, which has no access to the prop.
- Before adding the call, confirm the stable ref (`onPairSelectRef`) that wraps `onPairSelect` exists at the top of the effect hook (per institutional learning). If absent, add it first.
- The existing `onPairSelect(pair)` call on successful selection is unchanged.

**Patterns to follow:**
- `docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md` — Pattern 6: stable ref for prop callbacks.

**Test scenarios:**
- Happy path: selecting a verified fund pair calls `onPairSelect` with a `SchemePair` object (regression — existing behavior preserved). Covers F2.
- Happy path: clicking (or keyboard-activating) the chip's dismiss button calls `onPairSelect(null)` exactly once. Covers F3 / AE3.
- Edge case: `onPairSelect` is not called during intermediate search states (while typing, while results are loading).
- Edge case: clearing twice without selecting in between calls `onPairSelect(null)` once per actual clear action — not spuriously on second clear of already-empty state.

**Verification:**
- `npm run typecheck` passes — no TypeScript errors from the widened type.
- `npm test -- fund-search` passes — all existing tests green; new clear-propagation test green.
- `onPairSelect(null)` fires on dismiss via both pointer and keyboard activation.

---

### U3. Create layout.tsx

**Goal:** Create the App Router root layout with `<html lang="en">`, `<body>` with font-smoothing, `globals.css` import, and Next.js Metadata.

**Requirements:** R13, R14

**Dependencies:** None

**Files:**
- Create: `src/app/layout.tsx`

**Approach:**
- Server Component — no `'use client'` directive.
- Import `globals.css` as a side-effect import — this is the only place it should be imported.
- `<html lang="en">` is required for accessibility (R13).
- Apply `antialiased` class on `<body>` (font-smoothing is already set in `globals.css` on `body`, so the class is redundant but keeps the Tailwind token readable).
- Export `metadata: Metadata` with a tool-appropriate `title` and neutral `description` — no financial advice claim, no promotional copy.
- No `ThemeProvider` — dark mode toggle is out of scope.

**Patterns to follow:**
- Next.js 14 App Router `export const metadata: Metadata` pattern.

**Test scenarios:**
- Test expectation: none — Server Component with no behavioral logic; verified by `typecheck` and visual inspection via `npm run dev`.

**Verification:**
- `src/app/layout.tsx` exports a default function.
- `npm run typecheck` passes.
- `<html lang="en">` present in rendered HTML (visible via `npm run dev` page source).
- `<title>` and `<meta name="description">` present in page source.

---

### U4. Create page.tsx

**Goal:** Wire `FundSearch`, `NavChart`, and `RupeeCalculator` onto a single page with page-level `selectedPair` state, empty/welcome state, footer, and the `useNavData` state bridge.

**Requirements:** R1, R2, R3, R4, R5, R6, R7, R8, R9, R10, R11, R12

**Dependencies:** U2 (`FundSearch` can now propagate null)

**Files:**
- Create: `src/app/page.tsx`
- Create: `src/app/page.test.tsx`

**Approach:**
- `'use client'` directive required — uses `useState` and `useNavData`.
- Single state: `selectedPair: SchemePair | null`, initialized to `null`.
- `useNavData(selectedPair)` called unconditionally — it short-circuits when null.
- `FundSearch` receives `onPairSelect` wired to the state setter (or a stable handler).
- Header: `<h1>` for the tool name, `<p>` for the neutral one-line description. Match text scale from DESIGN-SYSTEM.md.
- Conditional render: `{selectedPair !== null ? (<NavChart … /><RupeeCalculator … />) : (<welcome instruction>)}`. The wrapper for this conditional block should carry `aria-live="polite"` so screen readers announce content changes on selection and clear.
- Footer rendered after the conditional block and outside any gate — always visible (R2).
- Layout follows DESIGN-SYSTEM.md: outer `<main className="min-h-screen bg-background">` with inner `<div className="container mx-auto px-4 sm:px-6 max-w-2xl py-8">`.
- `NavChart` wired as: `navPoints={navPoints} isLoading={isLoading} error={error} onRetry={retry} constraintDate={constraintDate} pair={selectedPair}` — note `onRetry={retry}` alias.
- `RupeeCalculator` wired as: `navPoints={navPoints}`.
- Apply an enter animation to the content reveal block when `selectedPair` transitions from `null` to non-null, per CLAUDE.md animation standards.

**Patterns to follow:**
- DESIGN-SYSTEM.md — layout structure and `max-w-2xl` column.
- `src/components/*/` test files — module-level mock pattern.
- `docs/solutions/best-practices/recharts-jsdom-mobile-constraints-2026-05-15.md` — mock `NavChart`, `FundSearch`, and `RupeeCalculator` at the module level in `page.test.tsx`.

**Test scenarios:**
- Happy path (Covers AE1 / F1): initial render — `FundSearch` is in DOM; welcome instruction text is in DOM; `NavChart` is NOT in DOM; `RupeeCalculator` is NOT in DOM.
- Happy path (Covers AE4): initial render — footer "Data from mfapi.in · Not financial advice." is in DOM.
- Happy path (Covers AE2 / F2): after `onPairSelect` fires with a `SchemePair` — welcome instruction is NOT in DOM; `NavChart` is in DOM; `RupeeCalculator` is in DOM.
- Happy path (Covers AE3 / F3): after `onPairSelect(null)` — `NavChart` is NOT in DOM; `RupeeCalculator` is NOT in DOM; welcome instruction IS in DOM.
- Happy path (Covers AE4): with a fund selected — footer is still in DOM (both branches).
- Integration: `useNavData` is called with `null` on initial render; called with the `SchemePair` after selection.
- Integration: `NavChart` mock receives `navPoints`, `isLoading`, `error`, `onRetry` (aliased from `retry`), `constraintDate`, and `pair` matching what `useNavData` returned plus `selectedPair`.
- Integration: `RupeeCalculator` mock receives `navPoints` from `useNavData`.

**Verification:**
- `npm run typecheck` passes.
- `npm test -- page` passes — all scenarios above green.
- `npm run dev` — F1/F2/F3 key flows work end-to-end: empty state on load; fund selection shows chart + calculator; chip clear returns to empty state; footer always visible.

---

### U5. Connect GitHub repo to Vercel

**Goal:** Link the GitHub repository to Vercel for a standard, zero-config Next.js deployment.

**Requirements:** R17

**Dependencies:** None (independent of code units; can be done at any point after the repo exists)

**Files:** None — Vercel dashboard operation only.

**Approach:**
- In the Vercel dashboard, import the GitHub repository.
- Vercel auto-detects Next.js and configures `next build` as the build command with no additional settings.
- No `vercel.json`, no `next.config.js` changes, no environment variables — the app is client-only.
- Production domain is Vercel-assigned; no custom domain required for this task.

**Test scenarios:**
- Test expectation: none — verified by successful Vercel preview deploy.

**Verification:**
- Vercel dashboard shows the project connected to the GitHub repo.
- A triggered deploy completes without build errors.
- The preview URL renders the app: empty state visible, `FundSearch` usable, footer present.

---

## System-Wide Impact

- **Interaction graph:** `FundSearch` is the sole entry point for `selectedPair`. The `onPairSelect` type change is additive — existing non-null call sites continue to work; only the clear path is new. No other component currently reads or sets `selectedPair`.
- **Error propagation:** `useNavData` errors flow through its return value to `NavChart`'s `error` prop. `page.tsx` does not intercept errors — error display is `NavChart`'s responsibility. `RupeeCalculator` receives `null` for `navPoints` during loading/error and handles that state internally.
- **State lifecycle risks:** `useNavData` short-circuits on `null` — no fetch is triggered until a fund is selected. The localStorage NAV cache (24 h TTL) means a returning user may see instant data for a previously viewed fund.
- **Unchanged invariants:** `FundSearch`'s internal search, debounce, cache, and dropdown behavior are unchanged. `NavChart`'s chart rendering is unchanged. `RupeeCalculator`'s calculator logic is unchanged. Only the `onPairSelect` type and one `clearSelection` call site change in `FundSearch`.
- **Integration coverage:** Unit tests on `page.tsx` with mocked components will not prove the real `FundSearch → NavChart → RupeeCalculator` data flow end-to-end. The Vercel preview deploy + manual smoke test of F1, F2, F3 is the integration verification.

---

## Risks & Dependencies

| Risk | Mitigation |
|------|------------|
| `shadcn init` overwrites `tailwind.config.js` or `globals.css` | Explicitly decline all overwrite prompts; verify both files are unchanged after init |
| `shadcn init` overwrites existing UI stubs | Explicitly decline all overwrite prompts; verify `src/components/ui/` stubs after init |
| FundSearch prop type widening breaks TypeScript in existing tests | Run `npm run typecheck` immediately after U2; test mocks are typically `jest.fn()` (untyped) and will pass |
| Page tests import `NavChart` directly, triggering `ResizeObserver` crash | Mock `NavChart`, `FundSearch`, and `RupeeCalculator` at the module level in `page.test.tsx` |
| `NavChart` `Tooltip trigger="hover"` broken on mobile | Verify `trigger="click"` is set in `NavChart` before preview deploy goes live; fix if absent |
| Stable-ref pattern missing for `onPairSelect` in the hook | Verify presence before adding the null call in `clearSelection`; add if missing |

---

## Sources & References

- **Origin document:** [docs/brainstorms/page-assembly-requirements.md](docs/brainstorms/page-assembly-requirements.md)
- [docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md](docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md)
- [docs/solutions/logic-errors/useref-counter-does-not-trigger-rerender-2026-05-15.md](docs/solutions/logic-errors/useref-counter-does-not-trigger-rerender-2026-05-15.md)
- [docs/solutions/best-practices/recharts-jsdom-mobile-constraints-2026-05-15.md](docs/solutions/best-practices/recharts-jsdom-mobile-constraints-2026-05-15.md)
- [docs/solutions/best-practices/fund-token-guard-classify-invariant-2026-05-14.md](docs/solutions/best-practices/fund-token-guard-classify-invariant-2026-05-14.md)
- [DESIGN-SYSTEM.md](DESIGN-SYSTEM.md)
- [ARCHITECTURE-STANDARDS.md](ARCHITECTURE-STANDARDS.md)
