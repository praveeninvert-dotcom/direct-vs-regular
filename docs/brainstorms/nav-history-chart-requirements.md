---
date: 2026-05-15
topic: nav-history-chart
---

# NAV History Fetch, Alignment, and Chart Rendering

## Summary

Fetch NAV histories for a verified Direct+Regular pair in parallel, align them to shared dates via inner join, index both to 100 at the shared start, and render a dual-line Recharts chart with legend, hover tooltip, and an inline constraint notice when the alignment cut excludes pre-2013 Regular plan history.

---

## Problem Frame

Once a Direct+Regular pair is verified, the product has nothing to show — the entire value proposition (the divergence between Direct and Regular NAV over time) depends on having both histories fetched, aligned, and rendered. The mfapi endpoint returns each scheme's full NAV history as a flat array of date/value pairs, but the two plans rarely share identical date ranges: Direct plans were introduced in India in January 2013, so many Regular plans predate the Direct counterpart by years. A naïve render of both raw histories would either crash on mismatched lengths or silently start the two lines at different base values, making the divergence unreadable.

Date alignment by inner join produces a correct paired dataset, and indexing both to 100 at the shared start date makes divergence legible regardless of each plan's absolute NAV scale.

---

## Key Flows

- F1. **NAV history load for a verified pair**
  - **Trigger:** Pair verification (R11–R13 from scheme-pairing-requirements) succeeds and a `SchemePair` is available
  - **Steps:**
    1. Check localStorage for cached NAV history for the Direct scheme code
    2. Check localStorage for cached NAV history for the Regular scheme code
    3. Fetch whichever histories are missing or stale from mfapi in parallel
    4. Write freshly-fetched results to localStorage cache
    5. Align the two histories by inner join on shared dates
    6. Index both aligned series to 100 at the first shared date
    7. Render the chart with both lines, legend, and hover tooltip
    8. If the Regular plan's raw history predates the aligned dataset's start, render the constraint Alert inline below the chart
  - **Outcome:** User sees a dual-line indexed chart showing the aligned history of both plans, with a data-constraint notice when applicable
  - **Covered by:** R1–R16

---

## Requirements

**NAV fetch**

- R1. After pair verification succeeds, NAV histories for the Direct and Regular scheme codes are fetched in parallel. No sequential dependency between the two fetches.
- R2. If either fetch fails (network error or non-2xx response), the chart shows an inline error state with a retry affordance. The error does not crash the page or affect other components.

**Caching**

- R3. Fetched NAV history is written to localStorage under the key `mfapi_nav_{schemeCode}`, where `{schemeCode}` is the numeric scheme code. The stored value is a wrapper object containing the data and a cache timestamp.
- R4. Cached entries carry a timestamp; entries older than 24 hours are treated as stale and refetched.
- R5. If localStorage is unavailable (storage quota exceeded or access denied), the fetch proceeds and the chart renders from the in-memory result. No error is surfaced to the user for the cache miss alone.

**Date alignment**

- R6. The two NAV histories are aligned by inner join: only dates present in both the Direct and Regular raw datasets are retained. Dates present in one but not the other are dropped from both.
- R7. mfapi date strings (`DD-MM-YYYY`) are parsed to `Date` objects before comparison; all date comparisons use parsed values, not raw strings.
- R8. The aligned dataset begins at the later of the two plans' earliest available dates.

**Indexing**

- R9. Both aligned series are indexed to 100 at the first date in the aligned dataset.
- R10. The indexed value for any date is `(NAV_on_that_date / NAV_on_first_aligned_date) × 100`.

**Chart rendering**

- R11. The chart renders two lines: one for the Direct plan, one for the Regular plan.
- R12. A visible legend is present in the chart, identifying which line is Direct and which is Regular.
- R13. A hover tooltip displays the date and both indexed values (Direct and Regular) for the hovered data point.
- R14. While NAV histories are being fetched, a loading skeleton is shown in place of the chart.
- R15. If the Regular plan's raw history predates the first date in the aligned dataset, an Alert is rendered inline below the chart. The Alert states the earliest date from which Direct plan data is available and that Regular plan performance before that date is not shown. The Alert is not a toast — it is a persistent inline element, visible for as long as the chart is displayed.
- R16. Individual date strings or NAV values that fail to parse are dropped silently as isolated data points. However, if the parsed dataset for either plan contains zero valid data points after parsing — indicating a response format change or a bulk parse failure — the chart treats this the same as a fetch failure: show the error state with a retry affordance (R2). A broken history is not a recoverable edge case; the chart cannot render correctly with one unusable plan.

---

## Acceptance Examples

- AE1. **Covers R2.** Given NAV fetch for the Regular code returns a 500 error, when the component renders, then an inline error state with a retry affordance is shown and no chart is drawn. The fund search component and any other UI elements are unaffected.

- AE7. **Covers R16.** Given the mfapi response for the Direct plan returns data where every `date` field is in an unrecognised format (zero valid data points after parsing), when the chart processes the response, then it shows the same error state and retry affordance as a fetch failure — no chart is drawn, no partial line is shown.

- AE2. **Covers R6, R8.** Given the Direct plan has data from 01-Mar-2013 and the Regular plan has data from 15-Jan-2009, when aligned, then the aligned dataset starts on the first date ≥ 01-Mar-2013 present in both plans' data.

- AE3. **Covers R9, R10.** Given the first aligned date has Direct NAV = 18.50 and Regular NAV = 17.80, when indexed, then both series start at exactly 100 on that date. On a later date with Direct NAV = 37.00, the Direct indexed value is 200.

- AE4. **Covers R15.** Given the Regular plan has raw history from 15-Jan-2009 but the aligned dataset starts from 01-Mar-2013, when the chart renders, then an Alert below the chart states that Direct plan data is available from 01-Mar-2013 and that earlier Regular plan history is not shown.

- AE5. **Covers R15 (negative case).** Given Direct and Regular plans share the same inception date and no alignment cut occurs, when the chart renders, then no Alert is shown below the chart.

- AE6. **Covers R5.** Given localStorage throws a quota-exceeded error on write, when the cache write fails, then the chart renders using the in-memory fetch result and no error is surfaced to the user.

---

## Success Criteria

- A fund pair where Direct and Regular have different inception dates renders correctly, the chart starting at the later date, with the constraint Alert visible below.
- A fund pair where both plans share inception date coverage renders with no Alert.
- Both lines are exactly 100 on the first aligned date; divergence is legible as a percentage gap.
- A cache hit (both scheme codes found in valid localStorage entries within TTL) results in zero mfapi fetches.
- If one or both fetches fail, the chart shows an error state with retry and all other UI is unaffected.
- If a plan's entire parsed dataset is empty after parsing (bulk format failure), the error state fires identically to a network failure — no partial chart is shown.

---

## Scope Boundaries

- Date range controls within the chart — user-selectable start date for the rupee calculator is that component's responsibility.
- Rupee calculator, projection panel, and full page assembly — separate features.
- IDCW or dividend variant charts.
- Chart export or share functionality.
- Server-side caching or API proxying.

---

## Key Decisions

- **Inner join over carry-forward:** Carry-forward introduces synthetic NAV values for dates where one plan has no official record. Inner join drops those dates from both series, preserving data accuracy at the cost of fewer points in sparse stretches. For a trust-first tool, data fidelity outweighs density.
- **Indexed to 100, not raw NAV:** Raw Direct and Regular NAVs are close in absolute value; plotted together the lines nearly overlap, making divergence invisible. Indexing to 100 at a shared origin makes the gap legible as a percentage without dual Y-axes.
- **Recharts over native SVG:** Writing axis scaling, path generation, and tooltip positioning from scratch is significant surface area for a project that already has a substantial data layer. Recharts covers the needed chart primitives and integrates with the shadcn Tooltip component.
- **Inline Alert, not toast:** The "Direct plan data from 2013" constraint is a permanent fact about the dataset, not a transient action result. A toast would disappear before the user finishes reading the chart. The Alert stays visible for the lifetime of the chart.

---

## Dependencies / Assumptions

- Pair verification (scheme-pairing-requirements R11–R13) completes before NAV fetch starts. NAV history is never fetched for an unverified pair.
- mfapi's NAV history endpoint returns all available historical data in a single response — no pagination.
- mfapi `date` fields are consistently formatted as `DD-MM-YYYY` across all fund houses. Isolated parse failures are dropped silently; a full dataset of unparseable dates triggers the error state (R16).
- mfapi NAV values are string-encoded floats (e.g. `"18.5023"`). Isolated parse failures are dropped silently; a full dataset of unparseable values triggers the error state (R16).

---

## Outstanding Questions

None — all open questions resolved before planning.
