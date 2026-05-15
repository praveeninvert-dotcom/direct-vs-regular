---
title: "mfapi DD-MM-YYYY dates shift by one day in IST when parsed with new Date()"
date: "2026-05-15"
category: docs/solutions/logic-errors
module: "lib/mfapi/align-nav"
problem_type: logic_error
track: bug
component: tooling
severity: high
symptoms:
  - A NAV date labeled 01-05-2024 in the mfapi response renders as 30 Apr 2024 in the UI
  - Chart alignment produces gaps or mismatches on dates that appear in both fund histories
  - Bug only affects users in timezones east of UTC+0 (IST is UTC+5:30)
root_cause: logic_error
resolution_type: code_fix
tags:
  - mfapi
  - date-parsing
  - timezone
  - UTC
  - IST
  - align-nav
---

# mfapi DD-MM-YYYY dates shift by one day in IST when parsed with new Date()

## Problem

NAV dates parsed from mfapi `DD-MM-YYYY` strings display as the previous calendar day for users in IST (+5:30). The same off-by-one error causes chart alignment to produce gaps: dates present in both Direct and Regular fund histories appear as mismatches when converted to ISO strings for comparison.

## Symptoms

- A NAV row with date `01-05-2024` in the mfapi payload renders as `30 Apr 2024` in the UI.
- The aligned dataset is missing dates that visually appear in both series when you inspect the raw API response.
- The bug only reproduces for users whose local timezone is east of UTC+0. IST (+5:30) is the primary user base for this tool, so the bug affects the majority of users.
- The bug does not surface in CI (which typically runs in UTC), making it easy to miss without an explicit test.

## What Didn't Work

Using the `Date` constructor with individual date components:

```ts
function parseMfapiDate(s: string): Date | null {
  const parts = s.split('-')
  const day = Number(parts[0])
  const month = Number(parts[1])
  const year = Number(parts[2])
  return new Date(year, month - 1, day)  // ← local midnight, not UTC midnight
}
```

For an IST user, `new Date(2024, 4, 1)` creates midnight IST, which is `2024-04-30T18:30:00Z`. When this date is serialized to an ISO string for comparison or formatted for display, it becomes April 30.

The alignment function uses `date.toISOString()` as the inner-join key. A Direct fund entry parsed as `2024-05-01T00:00:00.000+05:30` (= `2024-04-30T18:30:00.000Z`) and a Regular fund entry parsed the same way will share a key — but if either was parsed in a different timezone context (e.g., the test runner in UTC), they diverge.

## Solution

Use `Date.UTC()` to construct dates at UTC midnight, making the parsed value timezone-neutral:

```ts
function parseMfapiDate(s: string): Date | null {
  const parts = s.split('-')
  if (parts.length !== 3) return null
  const day = Number(parts[0])
  const month = Number(parts[1])
  const year = Number(parts[2])
  if (!Number.isFinite(day) || !Number.isFinite(month) || !Number.isFinite(year)) return null
  if (day < 1 || day > 31 || month < 1 || month > 12) return null
  return new Date(Date.UTC(year, month - 1, day))  // ← UTC midnight, not local midnight
}
```

`Date.UTC(2024, 4, 1)` is `2024-05-01T00:00:00.000Z` regardless of the runtime's local timezone. ISO string comparisons, chart X-axis alignment, and display formatting all stay consistent across user locales.

## Why This Works

mfapi dates are **calendar dates** — they represent a trading day, not a moment in time. Calendar dates must be stored and compared at a fixed timezone offset; UTC midnight is the conventional choice. Using `new Date(y, m-1, d)` ties the date value to the runtime's local timezone, which varies by user. `Date.UTC()` decouples the date from local timezone at the point of construction.

The inner-join key `date.toISOString()` is always UTC-based. When dates are constructed with `Date.UTC`, `toISOString()` returns `2024-05-01T00:00:00.000Z` for all users — the key is stable. When dates are constructed with local time, `toISOString()` returns different strings depending on the user's offset.

## Prevention

- All mfapi date strings must be parsed through `parseMfapiDate` in `src/lib/mfapi/align-nav.ts`. Never parse mfapi date strings inline elsewhere — centralizing the parser means this is a single fix point.
- Write a test that explicitly validates the UTC output of `parseMfapiDate`:
  ```ts
  it('parses DD-MM-YYYY to UTC midnight (no timezone drift)', () => {
    const d = parseMfapiDate('01-05-2024')
    expect(d!.getUTCFullYear()).toBe(2024)
    expect(d!.getUTCMonth()).toBe(4)   // May = 4
    expect(d!.getUTCDate()).toBe(1)
  })
  ```
  Testing `getUTCFullYear/Month/Date` (not `getFullYear/Month/Date`) catches timezone drift even when tests run in UTC.
- Never use `new Date(year, month, day)` for mfapi data. That constructor is correct for local-time scheduling (e.g., "set alarm at 9am user time"), not for timezone-neutral calendar dates.

## Related Issues

- `docs/solutions/best-practices/recharts-jsdom-mobile-constraints-2026-05-15.md` — other gotchas from the same NAV history chart implementation
- `src/lib/mfapi/align-nav.ts` — canonical `parseMfapiDate` implementation
