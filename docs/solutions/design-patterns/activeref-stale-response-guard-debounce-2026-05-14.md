---
title: "activeRef liveness flag for stale async responses in debounced hooks"
date: 2026-05-14
category: docs/solutions/design-patterns
module: hooks/use-fund-search
problem_type: design_pattern
component: frontend_stimulus
severity: high
applies_when:
  - Building debounced search hooks with async data fetching
  - Any useEffect that fires async calls and can be superseded by a later call
  - Choosing between AbortController and ref-based liveness guards
tags:
  - react-hook
  - stale-response
  - debounce
  - async-race
  - useref
  - liveness-flag
  - fund-search
---

# activeRef liveness flag for stale async responses in debounced hooks

## Context

The search hook in `src/hooks/use-fund-search.ts` debounces user input by 300ms before calling `searchFunds()`. The `useEffect` cleanup (`return () => clearTimeout(timer)`) reliably cancels timers that have not yet fired. But if the debounce fires and a fetch is already in flight when the component unmounts, `clearTimeout` cannot reach that in-flight request. When it resolves, any `setState` call inside it causes a React warning (state update on unmounted component) or, in the `finally` block, clears `isSearching` while the component no longer exists.

A `useRef(true)` liveness flag guards this window. All async callbacks check `activeRef.current` before touching state; the unmount effect sets it to `false`.

**Coverage boundary.** This pattern guards two specific time windows — within-debounce query changes (via `clearTimeout`) and post-unmount resolution (via `activeRef`). It does **not** guard the mid-mount stale case where a slow earlier fetch resolves after a faster later fetch. For that, use a per-effect counter ref (see Examples).

## Guidance

```typescript
const activeRef = useRef(true)

// Query effect — debounce + unmount guard
useEffect(() => {
  const trimmed = query.trim()
  if (!trimmed) { setResults([]); return }

  const timer = setTimeout(async () => {
    setIsSearching(true)
    try {
      const raw = await searchFunds(trimmed)
      if (!activeRef.current) return        // discard after unmount
      setResults(findSchemePairs(raw))
      setSearchError(null)
    } catch (err) {
      if (!activeRef.current) return
      setSearchError(err instanceof Error ? err.message : 'Search failed')
      setResults([])
    } finally {
      if (activeRef.current) setIsSearching(false)
    }
  }, DEBOUNCE_MS)

  return () => { clearTimeout(timer) }      // cancel un-fired timer
}, [query])

// Unmount effect — marks the instance dead once, never re-armed
useEffect(() => {
  activeRef.current = true
  return () => { activeRef.current = false }
}, [])
```

**Critical: do not reset `activeRef.current = true` inside the query effect.** If you reset it on each effect run, every new query re-arms the flag, and a stale response from the previous fetch will pass the check because `activeRef.current` is already `true` again by the time the stale callback reads it. The ref must remain `true` for the entire mount lifetime and flip to `false` only once, on unmount.

The `finally` block also requires the guard. Without it, `setIsSearching(false)` from a stale callback clears the loading indicator while the newer fetch is still in flight.

## Why This Matters

Without the guard, an in-flight fetch that resolves after the component unmounts causes `setState` calls on an unmounted component — a React warning in development and a potential no-op or corruption in production depending on React version. The `finally` block is the highest-risk site: without `if (activeRef.current)`, `setIsSearching(false)` fires unconditionally, collapsing the loading state while the component is gone or a newer query is still in flight.

The `clearTimeout` cleanup and `activeRef` guard cover disjoint windows:

| Time window | Guard |
|---|---|
| Timer not yet fired when query changes | `clearTimeout` in effect cleanup |
| Timer fired, component unmounted before fetch resolves | `activeRef.current` check |
| Timer fired, component mounted, slow earlier fetch races newer fetch | ⚠ not covered — use counter ref |

## When to Apply

- Any `useEffect` that dispatches an async call and can be superseded by unmount before the call resolves
- The async operation is read-only (no side effects that must be cancelled) — otherwise prefer `AbortController` to actually cancel the request at the network level
- You do not need to cancel mid-flight requests to save bandwidth

**Why not AbortController:** `AbortController` is right when you need to cancel the network request itself or prevent side-effecting callbacks from running. For a read-only search-results hook where a stale response arriving late is harmless as long as it is discarded, the ref pattern avoids wiring `signal` through `searchFunds()` and any caching layer. If `searchFunds()` is ever extended to write to a shared cache or trigger side effects, revisit this choice.

## Examples

**Scenario guarded (unmount):**
```
t=0ms   user types "hdfc" → timer fires → fetch dispatched
t=100ms user navigates away → component unmounts → activeRef.current = false
t=950ms fetch resolves → if (!activeRef.current) return → no state update ✓
```

**Scenario NOT guarded (mid-mount stale race — use counter ref instead):**
```
t=0ms   user types "hdfc" → fetch A dispatched
t=350ms user types "axis" → fetch B dispatched
t=700ms fetch B resolves → activeRef.current=true → setResults(axisResults) ✓
t=950ms fetch A resolves → activeRef.current=true → setResults(hdfcResults) ✗ overwrites
```

For the mid-mount case, use an incrementing counter ref:

```typescript
const requestIdRef = useRef(0)

const timer = setTimeout(async () => {
  const requestId = ++requestIdRef.current     // capture ID at dispatch time
  const raw = await searchFunds(trimmed)
  if (requestId !== requestIdRef.current) return   // stale if newer request ran
  setResults(findSchemePairs(raw))
}, DEBOUNCE_MS)
```

In `use-fund-search.ts`, the mid-mount stale race is low-probability in practice because the 300ms debounce means most rapid typing is captured before any fetch fires. The `activeRef` guard covers the unmount case, which is the higher-risk scenario for this hook.

## Related

- `src/hooks/use-fund-search.ts` — implementation
- `src/hooks/use-fund-search.test.ts` — `isVerifying` timing test exercises the liveness guard in the verification flow
