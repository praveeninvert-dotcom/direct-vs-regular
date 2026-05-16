---
date: 2026-05-15
topic: rupee-calculator
---

# Rupee Calculator

## Summary

Given a verified Direct+Regular NAV pair and the user's investment amount, compute the lump-sum rupee outcome for each plan over a selected time window (1Y / 3Y / 5Y / 10Y / Max), and display the rupee difference as the headline result. The calculator sits below the indexed chart and reuses the same aligned dataset — no additional fetches.

---

## Problem Frame

The indexed chart answers "which plan grew faster?"; the rupee calculator answers "by how much, in actual money?". These are different questions and need different output: a percentage gap is legible on a chart but abstract when a user is deciding whether switching cost is worth it. A specific rupee figure — "₹23,400 more in your pocket over 10 years on a ₹1 lakh investment" — is concrete enough to act on.

The aligned NAV dataset is already in memory from the chart feature. The calculator is a pure transformation of that dataset: select a date window, look up NAV values at start and end, compute units × NAV for each plan, and subtract. No additional API call, no new cache, no new state beyond what the chart already holds.

---

## Key Flows

- F1. **Amount entry → result display**
  - **Trigger:** User types a valid rupee amount into the investment amount input while a fund pair is loaded and a preset is selected
  - **Steps:**
    1. Validate the entered amount (numeric, positive, non-zero)
    2. Determine the effective date window from the selected preset (Max by default)
    3. Find the effective start date in the aligned dataset: the first date ≥ the preset's computed start
    4. Use the last date in the aligned dataset as the end date
    5. Look up Direct and Regular NAV values at the effective start and end dates
    6. Compute units purchased: `amount / NAV_at_effective_start` for each plan
    7. Compute final value: `units × NAV_at_end` for each plan
    8. Compute rupee difference: Direct final value − Regular final value
    9. Render the result panel with both plan outcomes and the rupee difference as the headline
  - **Outcome:** User sees the rupee difference their investment would have produced between Direct and Regular over the selected period
  - **Covered by:** R1–R13

- F2. **Preset selection → window change**
  - **Trigger:** User clicks a preset button (1Y, 3Y, 5Y, 10Y, Max)
  - **Steps:**
    1. Compute the theoretical start date: last date in aligned dataset minus N years (or first date for Max)
    2. If the theoretical start date is earlier than the first date in the aligned dataset, the preset exceeds available data — use Max as the effective window instead
    3. If Max is substituted for an overrun preset, display an inline notice that the selected period exceeds available data and the full history is being shown
    4. Dismiss the notice when the user selects a preset that does not overrun
    5. Recalculate and render the updated result
  - **Outcome:** Result updates immediately on every preset change; overrunning presets defer to Max with a visible notice
  - **Covered by:** R5–R9

---

## Requirements

**Amount input**

- R1. The amount input accepts positive integers only. Non-numeric characters, decimals, and negative values are rejected at input level. The maximum accepted value is ₹10,00,00,000 (10 crore).
- R2. When the amount input is empty, the result panel shows: "Enter an investment amount to see the rupee difference". No calculation result is displayed.
- R3. The entered amount is never sent outside the browser. No analytics event or network request carries the amount value.

**Presets**

- R4. Five preset buttons are displayed: 1Y, 3Y, 5Y, 10Y, Max.
- R5. Max is selected by default when the calculator mounts and whenever a new fund pair is loaded. It is also the explicit fallback when any other preset exceeds available data — there is no intermediate fallback (e.g., falling back from 10Y to 5Y is not permitted).
- R6. For presets 1Y, 3Y, 5Y, 10Y: the theoretical start date is computed as the last date in the aligned dataset minus N calendar years.
- R7. If the theoretical start date for a selected preset falls before the first date in the aligned dataset, the preset exceeds available data. Max is used as the effective window.
- R8. When Max is used as a fallback for an overrun preset, an inline notice appears below the preset buttons stating that the selected period exceeds available data and the full available history is being used. The notice is dismissed when the user selects a preset that does not overrun.
- R9. The visually selected preset button always reflects the user's last click, even when Max is the effective window due to an overrun. The inline notice (R8) is the signal that the effective window differs from the selection.

**Calculation**

- R10. The calculation model is lump-sum: the full entered amount is assumed to be invested on the effective start date.
- R11. Units purchased for each plan: `amount / NAV_on_effective_start_date`. The effective start date is the first date in the aligned dataset that is ≥ the preset's theoretical start date.
- R12. Final value for each plan: `units × NAV_on_last_aligned_date`.
- R13. Rupee difference: Direct final value − Regular final value.

**Result display**

- R14. The result panel shows: the effective date range (start date to end date in readable format), the Direct plan's final value, the Regular plan's final value, and the rupee difference (Direct − Regular) as the headline figure.
- R15. All rupee values use Indian number formatting (e.g., ₹1,23,456).
- R16. If the computed rupee difference is negative — Direct final value is lower than Regular — the result panel shows an error state rather than a negative figure. A negative difference indicates a data or pairing error, not a valid outcome.

---

## Acceptance Examples

- AE1. **Covers R2.** Given the amount input is empty, when the result panel renders, then it shows "Enter an investment amount to see the rupee difference" and no calculation result is displayed.

- AE2. **Covers R5.** Given a fund pair is loaded for the first time, when the calculator mounts, then Max is visually selected and the full aligned history is used for calculation once an amount is entered.

- AE3. **Covers R5, R7, R8.** Given the aligned dataset covers only 3 years (Direct plan launched in 2022), when the user clicks the 5Y preset, then Max is used as the effective window, the 5Y button appears selected, and an inline notice states that the selected period exceeds available data and the full history is shown.

- AE4. **Covers R5, R7.** Given the aligned dataset covers only 3 years, when the user clicks 10Y, then Max is the fallback — not 5Y or 3Y. The calculator does not silently drop to the next shorter available preset.

- AE5. **Covers R8.** Given the user has selected 10Y and the overrun notice is showing, when the user clicks 1Y (which does not overrun), then the notice is dismissed and the 1Y window is used.

- AE6. **Covers R7.** Given the aligned dataset covers 12 years, when the user clicks 1Y, 3Y, 5Y, and 10Y in sequence, then none overrun and no notice appears for any selection.

- AE7. **Covers R10, R11, R12, R13.** Given an amount of ₹1,00,000, effective start date Direct NAV = 50.00 and Regular NAV = 49.00, end date Direct NAV = 150.00 and Regular NAV = 143.00, then: Direct final value = 2000 × 150 = ₹3,00,000; Regular final value = 2040.816... × 143 ≈ ₹2,91,836; rupee difference ≈ ₹8,164.

- AE8. **Covers R15.** Given Direct final value is ₹3,12,450 and Regular final value is ₹2,89,300, when displayed, then values appear as "₹3,12,450" and "₹2,89,300" in Indian number format.

- AE9. **Covers R6, R11.** Given the last date in the aligned dataset is 12-May-2026 and the user selects 3Y, then the theoretical start is 12-May-2023, and the effective start date is the first date in the aligned dataset that is ≥ 12-May-2023.

---

## Success Criteria

- Max is selected by default on every fund load; result computes over the full aligned history the moment an amount is entered.
- A preset that overruns shows the inline notice; the effective window is Max; selecting a non-overrunning preset dismisses the notice.
- Overrunning presets always fall back to Max — never to an intermediate shorter preset.
- Rupee difference matches a manual calculation (amount / start NAV × end NAV for each plan, then subtract) within floating-point rounding.
- Indian number formatting is applied consistently to all three rupee values in the result panel.
- The entered amount produces no outbound network request and appears in no analytics payload.

---

## Scope Boundaries

- SIP (systematic investment plan) calculations — lump-sum only in v1.
- Historical lump-sum at arbitrary custom dates — presets only; no date picker.
- Inflation adjustment or real-return calculations.
- "What if I switch now" projections or future-value estimates.
- Partial investment comparisons or dollar-cost averaging models.

---

## Key Decisions

- **Max as default, not 1Y or 3Y:** The tool's purpose is to make the compound cost of Regular plans legible. Defaulting to the shortest period would show a small difference and undersell the effect. Max makes the strongest honest case.
- **Max as the explicit fallback for all overruns, not a shorter available preset:** Falling back to the next-shorter available preset (e.g., 5Y when 10Y overruns) would silently change the period without telling the user. Max is unconditional — any overrun goes to Max — and the notice makes the substitution visible. There is no ambiguity about which fallback applies.
- **Visually selected button follows user click, not effective window:** If the button snapped to Max on overrun, the user would lose track of what they clicked and might not notice the notice. Keeping the button on the user's selection while showing the notice preserves intent and makes the mismatch legible.
- **Lump-sum over SIP:** SIP calculation requires N monthly NAV lookups and introduces assumptions about investment dates (business-day conventions, month-end alignment). Lump-sum needs two NAV values and produces a clean, independently verifiable result.
- **Direct − Regular, always non-negative in valid state:** Direct plans have lower expense ratios; their NAV compounds faster. A negative difference signals a data or pairing error, not a real outcome. Surfacing it as an error avoids presenting a misleading negative rupee figure.
- **No additional fetch:** The calculator consumes the aligned dataset already held in memory by the chart feature. This avoids a second NAV fetch, eliminates a second cache concern, and keeps the component's data dependency surface minimal.

---

## Dependencies / Assumptions

- The aligned NAV dataset from nav-history-chart-requirements is available in memory before the calculator renders. The calculator does not trigger NAV fetches.
- NAV values in the aligned dataset are already parsed floats (parsing handled by nav-history-chart-requirements R7).
- The last date in the aligned dataset is used as the "today" reference for computing preset windows. mfapi NAV data typically lags by one business day; this is acceptable and not surfaced to the user.
- Direct plans consistently outperform Regular plans over any aligned window. A negative difference is treated as a data or pairing error.

---

## Outstanding Questions

None — all open questions resolved before planning.
