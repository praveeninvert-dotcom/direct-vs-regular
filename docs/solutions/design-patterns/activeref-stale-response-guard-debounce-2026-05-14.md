---
title: "Async correctness patterns for debounced combobox hooks: cancelled closures, identity guards, caching, and iOS Safari"
date: 2026-05-14
last_updated: 2026-05-17
category: docs/solutions/design-patterns
module: hooks/use-fund-search
problem_type: design_pattern
component: frontend_stimulus
severity: high
applies_when:
  - Building debounced search hooks with async data fetching
  - Any useEffect that fires async calls and can be superseded by a later call
  - Handling concurrent async operations (selectPair/clearSelection) in a combobox
  - Wrapping no-SLA external APIs with timeout and localStorage caching
  - Building combobox dropdown items that work on iOS Safari
tags:
  - react-hook
  - stale-response
  - debounce
  - async-race
  - cancelled-closure
  - identity-guard
  - ios-safari
  - localstorage
  - caching
  - timeout
  - abort-controller
  - pointer-events
  - combobox
  - fund-search
---

# Async correctness patterns for debounced combobox hooks

## Context

`src/hooks/use-fund-search.ts` debounces user input before calling mfapi (a community-maintained API with no SLA) and verifies selected fund pairs by fetching two scheme details in parallel. The initial implementation had five independent async correctness bugs that only surfaced during code review — none produced obvious errors in the happy path, all produced incorrect or stuck UI state under realistic network conditions or touch input.

The same class of bugs occurs in any React hook that: (a) fires async calls from a `useEffect` with a cleanup, (b) has multiple concurrent async paths (search + verify), or (c) renders dropdown items that users interact with on mobile browsers.

## Guidance

### Pattern 1 — Per-effect `cancelled` closure (replaces shared `activeRef`)

**The original `activeRef` approach breaks for mid-mount races.** A single component-lifetime `useRef(true)` guards unmount but not the case where a slow earlier fetch resolves after a faster later one — because by the time the stale response arrives, `activeRef.current` is already `true` again.

**Use a per-invocation `let cancelled = false` closure variable instead.** Each effect run gets its own `cancelled` in its own closure scope. The cleanup sets only that run's flag.

```typescript
// Before (broken for mid-mount races):
const activeRef = useRef(true)
useEffect(() => {
  // ...
  const raw = await searchFunds(trimmed)
  if (!activeRef.current) return       // true again by the time stale fetch arrives
  setResults(findSchemePairs(raw))
}, [query])
useEffect(() => {
  return () => { activeRef.current = false }
}, [])

// After (correct — every effect invocation owns its own flag):
useEffect(() => {
  const trimmed = query.trim()
  setResults([])
  setSearchError(null)
  if (!trimmed) return

  let cancelled = false
  const timer = setTimeout(async () => {
    setIsSearching(true)
    try {
      const raw = await searchFunds(trimmed)
      if (cancelled) return
      setResults(findSchemePairs(raw))
      setSearchError(null)
    } catch (err) {
      if (cancelled) return
      setSearchError(err instanceof Error ? err.message : 'Search failed')
      setResults([])
    } finally {
      if (!cancelled) setIsSearching(false)
    }
  }, DEBOUNCE_MS)

  return () => {
    cancelled = true
    clearTimeout(timer)
  }
}, [query])
```

Note: always clear state (`setResults([])`, `setSearchError(null)`) at the top of the effect, before the early-return. This prevents stale results from lingering when the query is cleared.

### Pattern 2 — Ref identity check for concurrent async callbacks

When a hook exposes an async callback (`selectPair`) that can be called while a previous invocation is still in flight, use a ref stamped with the current "job identity" before any `await`. Check the ref on every state write after an `await` to discard stale callbacks.

```typescript
const verifyingPairRef = useRef<SchemePair | null>(null)

const selectPair = useCallback(async (pair: SchemePair) => {
  verifyingPairRef.current = pair   // stamp before first await
  setVerifyingPair(pair)
  setIsVerifying(true)
  setVerifyError(null)
  try {
    const [direct, regular] = await Promise.all([
      fetchSchemeDetail(pair.directCode),
      fetchSchemeDetail(pair.regularCode),
    ])
    if (verifyingPairRef.current !== pair) return   // stale — another call won
    // apply results ...
    setSelectedPair(pair)
  } catch (err) {
    if (verifyingPairRef.current !== pair) return
    setVerifyError(err instanceof Error ? err.message : 'Verification failed')
    setSelectedPair(null)
  } finally {
    if (verifyingPairRef.current === pair) {
      setIsVerifying(false)
      setVerifyingPair(null)
    }
  }
}, [])

// clearSelection must also null the ref to invalidate any in-flight selectPair:
const clearSelection = useCallback(() => {
  verifyingPairRef.current = null
  setVerifyingPair(null)
  setIsVerifying(false)   // force-reset; in-flight finally will skip because ref is null
  setSelectedPair(null)
  setVerifyError(null)
  setVerifiedCategory(null)
  setSearchError(null)
  setQuery('')
  setResults([])
}, [])
```

Object identity (`!== pair`) works because each `pair` argument is a distinct object reference from the results array. Use an incrementing counter (`++requestIdRef.current`) when the job identity is a primitive.

Expose a separate `verifyingPair` state (mirroring the ref) so the UI can render the fund name in the loading chip before `selectedPair` is set.

### Pattern 3 — Fetch timeout for no-SLA external APIs

Wrap all calls to external APIs without an SLA in an `AbortController` timeout. This prevents indefinite hangs and surfaces network issues as catchable errors.

```typescript
const FETCH_TIMEOUT_MS = 10_000

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { signal: controller.signal })
  } finally {
    clearTimeout(timer)   // always clear; prevents timer leak on success
  }
}
// Replace every fetch() call with fetchWithTimeout()
```

On timeout, `controller.abort()` causes `fetch` to reject with a `DOMException` (name `"AbortError"`) which propagates as a thrown error and is caught by the existing try/catch blocks.

### Pattern 4 — localStorage caching with separate TTLs

Cache both search results and scheme detail in localStorage. Use shorter TTLs for mutable list data and longer TTLs for mostly-static detail data. Always swallow write errors so private-browsing mode is unaffected.

```typescript
// cache.ts
const SEARCH_CACHE_PREFIX = 'mfapi_search_'
const SEARCH_CACHE_TTL_MS = 60 * 60 * 1000      // 1 h — search results change

const CACHE_PREFIX = 'mfapi_nav_'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000        // 24 h — NAV detail is stable

export function getCachedSearch(query: string): MfapiSearchResult[] | null {
  try {
    const raw = localStorage.getItem(`${SEARCH_CACHE_PREFIX}${query}`)
    if (!raw) return null
    const entry: SearchCacheEntry = JSON.parse(raw) as SearchCacheEntry
    if (Date.now() - entry.timestamp > SEARCH_CACHE_TTL_MS) return null
    return entry.data
  } catch { return null }
}

export function setCachedSearch(query: string, data: MfapiSearchResult[]): void {
  try {
    localStorage.setItem(`${SEARCH_CACHE_PREFIX}${query}`, JSON.stringify({ data, timestamp: Date.now() }))
  } catch { /* swallow quota errors */ }
}

// client.ts — check before fetch, write after success:
export async function searchFunds(query: string): Promise<MfapiSearchResult[]> {
  const cached = getCachedSearch(query)
  if (cached) return cached
  const res = await fetchWithTimeout(`${MFAPI_BASE}/mf/search?q=${encodeURIComponent(query)}`)
  // ... validate and filter ...
  setCachedSearch(query, results)
  return results
}
```

Cache writes happen after validation (not on raw API response) so corrupted data is never persisted.

### Pattern 5 — `onPointerDown` + ref flag to fix iOS Safari blur-before-click

On iOS Safari (and some touch/pointer sequences on desktop), the browser fires `onBlur` on a focused input *before* `onMouseDown` fires on the element that was tapped. This closes combobox dropdowns before the click can register.

**Solution:** replace `onMouseDown` on dropdown items with `onPointerDown`, and set a ref flag that the input's `onBlur` can check before deciding to close.

```tsx
// In the parent component:
const mouseDownOnOptionRef = useRef(false)

// On the input element:
onBlur={() => {
  if (mouseDownOnOptionRef.current) {
    mouseDownOnOptionRef.current = false
    return   // pointer is down on a dropdown option — don't close
  }
  setInputFocused(false)
}}

// On each dropdown list item:
onPointerDown={(e) => {
  e.preventDefault()                    // suppress default focus shift
  mouseDownOnOptionRef.current = true   // set before blur fires
  selectPair(pair)
}}
```

`onPointerDown` fires before any synthetic mouse/click events in all browsers. Setting the ref in `onPointerDown` guarantees it is `true` before the input's `onBlur` fires, regardless of platform pointer model.

### Pattern 6 — Stable ref for unstable prop callbacks

When a prop callback (e.g., `onPairSelect`) is used inside a `useEffect`, adding it to the dependency array causes spurious re-runs whenever the parent re-renders with a new function reference. Use a stable ref instead:

```tsx
const onPairSelectRef = useRef(onPairSelect)
useEffect(() => { onPairSelectRef.current = onPairSelect }, [onPairSelect])

// In the effect, call onPairSelectRef.current(...) instead of onPairSelect(...)
// No need to include onPairSelect in the effect's deps array
```

### Pattern 7 — Merge related effects that track the same state transition

Two separate effects tracking `selectedPair` transitions with separate `prevRef` instances will eventually diverge in edge cases (e.g., verify error + clear in the same render cycle). Merge them into one effect with one `prevRef`:

```tsx
const prevPairRef = useRef<SchemePair | null>(null)
useEffect(() => {
  const prev = prevPairRef.current
  if (verifyError) {
    inputRef.current?.focus()
  } else if (prev !== null && selectedPair === null) {
    inputRef.current?.focus()          // clear path: non-null → null
  } else if (prev === null && selectedPair !== null) {
    onPairSelectRef.current(selectedPair)   // notify parent: null → non-null
  }
  prevPairRef.current = selectedPair
}, [selectedPair, verifyError])
```

## Why This Matters

All five original bugs had the same failure mode: the happy path worked, but realistic user behavior (fast typing, slow network, concurrent selections, mobile touch) hit the edge case. Specifically:

| Scenario | Original behavior | Fixed behavior |
|---|---|---|
| Type "axis" fast, then "hdfc" | hdfc results replaced by axis results | `cancelled` closure discards stale response |
| Select fund A, immediately select fund B | `isVerifying` stuck true, wrong fund in chip | ref identity check discards A's callbacks |
| mfapi takes >30s or drops connection | spinner forever | `AbortController` kills fetch at 10s |
| Retype same query | N network requests | N-1 cache hits after first |
| Tap dropdown option on iOS Safari | dropdown closes, no selection | `onPointerDown` + ref flag selects correctly |

## When to Apply

- Any `useEffect` with an async call that can be superseded — always use a `cancelled` closure, never a shared ref
- Any async callback (not an effect) that controls UI state and can be called concurrently — use a ref identity check
- Any call to an external API without an SLA — wrap in `fetchWithTimeout`
- Any React component that caches API responses — use localStorage with TTLs, swallow write errors
- Any combobox or autocomplete with a dropdown — use `onPointerDown` on items, ref flag in input `onBlur`

## Examples

**All three async windows are now covered:**

```
t=0ms    user types "hdfc" → debounce timer starts
t=300ms  debounce fires → fetch A dispatched → cancelled_A = false
t=350ms  user types "axis" → effect cleanup: cancelled_A = true, clearTimeout
t=650ms  fetch B dispatched → cancelled_B = false
t=900ms  fetch A resolves → cancelled_A = true → return (discarded) ✓
t=1100ms fetch B resolves → cancelled_B = false → setResults(axisResults) ✓
t=???    component unmounts → cancelled_B = true → any in-flight response discarded ✓
```

**Concurrent selectPair + clearSelection:**
```
t=0ms   user selects "Axis Bluechip" → verifyingPairRef = pairA, setIsVerifying(true)
t=150ms user taps clear → verifyingPairRef = null, setIsVerifying(false)
t=800ms pairA fetch resolves → verifyingPairRef !== pairA → return (finally skips) ✓
        isVerifying stays false ✓
```

## Related

- `src/hooks/use-fund-search.ts` — implementation
- `src/lib/mfapi/client.ts` — `fetchWithTimeout`, `searchFunds`, `fetchSchemeDetail`
- `src/lib/mfapi/cache.ts` — `getCachedSearch`, `setCachedSearch`, `getCachedNav`, `setCachedNav`
- `src/components/fund-search/fund-search.tsx` — `onPointerDown` fix, `mouseDownOnOptionRef`
- `docs/solutions/logic-errors/useref-counter-does-not-trigger-rerender-2026-05-15.md` — adjacent pattern: `useRef` vs `useState` for values read in JSX
