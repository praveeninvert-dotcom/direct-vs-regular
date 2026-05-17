---
date: 2026-05-17
topic: page-assembly
---

# Page Assembly, shadcn Init, and Vercel Deployment

## Summary

Wire the three fully-built components (FundSearch, NavChart, RupeeCalculator) onto a single Next.js App Router page, initialize the shadcn component system via CLI, and set up the project for standard Vercel deployment via GitHub. The page includes a header, an empty/welcome state before fund selection, the calculator sections after selection, and a mandatory footer disclaimer.

---

## Problem Frame

The core calculator logic is complete — FundSearch, NavChart, and RupeeCalculator are all built and tested in isolation. What's missing is the page that wires them into a product a user can actually visit. Without `layout.tsx` and `page.tsx`, there's no runnable app — just a collection of components.

The three components have a clear dependency chain: FundSearch produces a `SchemePair`, which feeds `useNavData`, which feeds both NavChart and RupeeCalculator. That chain doesn't exist at the page level yet. A first-time visitor would also see a half-empty page below the search input with no indication of what to do — the empty/welcome state closes that gap.

The tool displays rupee figures people will act on. A visible disclaimer and data attribution are legal and trust requirements, not optional polish. Without the footer, the page implicitly claims more authority over financial outcomes than it has.

---

## Key Flows

- F1. **First visit — empty state**
  - **Trigger:** User navigates to the page with no prior selection
  - **Steps:** Page renders with header, FundSearch input, empty/welcome state, and footer visible
  - **Outcome:** User sees a clear prompt to search for a fund; no chart or calculator is shown
  - **Covered by:** R1, R2, R7, R8, R15

- F2. **Fund selection and data load**
  - **Trigger:** User selects a verified fund pair from FundSearch
  - **Steps:**
    1. FundSearch calls `onPairSelect(pair)` on the page
    2. Page sets `selectedPair`; welcome state disappears
    3. `useNavData(selectedPair)` fetches NAV histories in parallel
    4. NavChart renders below the search input, showing loading → chart on success or error state on failure
    5. RupeeCalculator renders below NavChart, waiting for `navPoints`
  - **Outcome:** User sees the dual-line indexed chart and the rupee calculator for the selected fund
  - **Covered by:** R4, R5, R8, R9, R10, R11, R12

- F3. **Clear and re-search**
  - **Trigger:** User clicks ✕ on the confirmed FundSearch chip
  - **Steps:**
    1. FundSearch calls `onPairSelect(null)` (via `clearSelection` propagation)
    2. Page sets `selectedPair` to `null`; NavChart and RupeeCalculator unmount
    3. Welcome state reappears below the search input
  - **Outcome:** Page returns to the empty state; user can search for a different fund
  - **Covered by:** R6, R7, R8, R12

---

## Requirements

**Page structure**

- R1. The page renders a header with the tool name and a one-line neutral, non-promotional description (e.g., "See how much you'd have saved in a Direct plan over time.").
- R2. The page renders a footer that is always visible at the bottom of the page — regardless of fund selection state — containing the exact text: "Data from mfapi.in · Not financial advice."
- R3. The page uses a single-column centered layout with a readable max-width (~800px); the footer spans the full viewport width or matches the content column, at implementer discretion.

**FundSearch integration**

- R4. `FundSearch` renders immediately below the header and is the primary interactive element before a fund is selected.
- R5. When `FundSearch` calls `onPairSelect(pair)`, the page updates `selectedPair` in page-level state.
- R6. When the user clears the chip, `selectedPair` resets to `null`; the page treats `null` the same as initial state.

**Empty/welcome state**

- R7. When `selectedPair` is `null`, a brief instructional line renders below the search input — e.g., "Search for a fund above to see the Direct vs Regular comparison." The exact wording is left to the implementer; the content must instruct rather than decorate.
- R8. The empty/welcome state is suppressed (not rendered) whenever `selectedPair` is non-null.

**Chart and calculator**

- R9. When `selectedPair` is non-null, `useNavData(selectedPair)` is the state bridge: its `navPoints`, `isLoading`, `error`, `retry`, and `constraintDate` outputs are wired to `NavChart`.
- R10. `NavChart` renders below the search input when `selectedPair` is non-null; it handles its own loading, error, and data states per its existing implementation.
- R11. `RupeeCalculator` renders below `NavChart` when `selectedPair` is non-null, receiving `navPoints` from `useNavData`.
- R12. `NavChart` and `RupeeCalculator` are not rendered — not mounted in the DOM — when `selectedPair` is `null`.

**Layout and metadata**

- R13. `layout.tsx` wraps all pages in `<html lang="en"><body>` with font-smoothing classes and imports `globals.css`.
- R14. Page metadata uses the Next.js Metadata API to set a `<title>` and `<meta name="description">` appropriate to the tool.

**shadcn init**

- R15. `npx shadcn@latest init` is run to create `components.json` and register the existing CSS variable setup as the canonical token source. During init: accept the `cn()` utility; decline all prompts to overwrite existing UI stubs.
- R16. The existing hand-rolled UI components (`Alert`, `Badge`, `Input`, `Skeleton`) in `src/components/ui/` are not replaced or overridden during init — they remain as-is.

**Deployment**

- R17. The GitHub repo is connected to the Vercel dashboard for a standard Next.js deploy. No `vercel.json`, static export config, or manual build configuration is required.

---

## Acceptance Examples

- AE1. **Covers R7, R8, R12.** Given the page loads with no prior fund selection, the welcome instruction is visible below the search input; `NavChart` and `RupeeCalculator` are not in the DOM.

- AE2. **Covers R5, R8, R9, R10, R11, R12.** Given the user selects a verified fund pair, the welcome instruction disappears; `NavChart` mounts and shows a loading state while `useNavData` fetches; `RupeeCalculator` mounts below it. When data arrives, the chart renders.

- AE3. **Covers R6, R7, R12.** Given a fund chip is visible and the user clicks ✕, `selectedPair` returns to `null`, the welcome instruction reappears, and `NavChart` and `RupeeCalculator` unmount.

- AE4. **Covers R2.** Given any page state — with or without a fund selected — the footer "Data from mfapi.in · Not financial advice." is visible at the bottom of the page.

---

## Success Criteria

- A user can visit the page, read the welcome prompt, search for a fund, see the dual-line chart and rupee calculator, and identify the data source and disclaimer — without any additional orientation.
- A downstream planner can implement `page.tsx` and `layout.tsx` from this doc without inventing user-visible behavior, state flow, or copy.
- The page passes `npm run lint` and `npm run typecheck` without errors.

---

## Scope Boundaries

- No dark mode UI toggle (CSS vars support it; the switch is deferred).
- No "switch to direct via us" CTA or conversion funnel (excluded by project constraints in CLAUDE.md).
- No analytics, error monitoring, or telemetry.
- No `vercel.json`, environment variable configuration, or CI setup beyond what already exists.
- No multi-page routing or navigation shell.
- Existing UI components not migrated to CLI-managed shadcn registry — init creates `components.json` only.
- No mobile-specific breakpoints beyond a readable single-column layout at small widths.

---

## Key Decisions

- **Single `onPairSelect` callback, no separate `onClear`:** `(pair: SchemePair | null) => void` handles both selection and clear in one prop. `null` is the clear signal. A second `onClear` prop would split one conceptual event into two without adding information.
- **shadcn init: accept `cn()`, decline all UI stub overwrites:** The hand-rolled `Alert`, `Badge`, `Input`, and `Skeleton` stubs already match shadcn's API exactly — that was deliberate. Accepting the CLI-generated versions adds no value and risks subtle divergence. Accept the `cn()` utility only.
- **shadcn init via CLI, not manual:** Creates `components.json` and canonicalizes the existing CSS var setup, enabling `npx shadcn add` for future components without re-doing the token layer.
- **Standard Next.js Vercel deploy, not static export:** Simpler, requires no `output: 'export'` config, and is the correct default for an App Router project. Static export would work but adds config complexity with no benefit for a purely client-side tool.
- **Footer is non-optional:** The tool displays rupee figures users will act on; a visible data source credit and disclaimer are trust requirements. Placed in the page layout so it cannot be accidentally omitted from future pages.

---

## Dependencies / Assumptions

- `FundSearch`, `NavChart`, and `RupeeCalculator` are fully built and exported from their respective `index.ts` files.
- `useNavData(selectedPair: SchemePair | null)` is the correct state bridge — it handles fetch, cache, alignment, and error internally.
- `FundSearch` accepts an `onPairSelect: (pair: SchemePair | null) => void` prop (or equivalent) to signal both selection and clear events to the page.
- `globals.css` CSS variables already match the shadcn default token set — `shadcn init` will confirm rather than override them.
- Next.js 14 App Router is already configured (`next.config.js`, `tsconfig.json`, `package.json` are in place).
