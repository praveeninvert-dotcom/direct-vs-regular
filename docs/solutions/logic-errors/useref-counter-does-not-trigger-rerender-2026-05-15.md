---
title: "useRef counter in useEffect dep array silently does nothing in React 18"
date: "2026-05-15"
category: docs/solutions/logic-errors
module: "hooks/use-nav-data"
problem_type: logic_error
track: bug
component: tooling
severity: high
symptoms:
  - Retry button clicks have no visible effect — error state persists
  - No new network request fires after retry
  - No console errors or React warnings
  - Bug is silent and looks like a broken event handler
root_cause: logic_error
resolution_type: code_fix
tags:
  - react
  - hooks
  - useRef
  - useState
  - useEffect
  - retry
  - re-render
---

# useRef counter in useEffect dep array silently does nothing in React 18

## Problem

A retry button appears to do nothing when clicked. The fetch does not restart and the error/loading state does not reset. The hook uses a `useRef` counter in the `useEffect` dependency array to signal that a retry was requested.

## Symptoms

- Clicking "Retry" after a fetch failure has no visible effect — the error message stays; the loading spinner never appears.
- No new network request fires (confirmed via DevTools Network tab).
- No console errors or React warnings — the bug is completely silent.
- The root cause looks like a broken `onClick` handler but is actually a React reactivity issue.

## What Didn't Work

Using `useRef` as a retry counter and including `retryCountRef.current` in the dep array:

```tsx
const retryCountRef = useRef(0)

const retry = useCallback(() => {
  retryCountRef.current++   // mutates the ref; no re-render
}, [])

useEffect(() => {
  // ... fetch and setState calls
}, [selectedPair, retryCountRef.current])  // ← looks correct; doesn't work
```

This pattern looks correct at a glance — the counter is in the dep array. It does not work because:

1. `useRef.current` mutations do not schedule a re-render.
2. React evaluates the dep array **at render time**. If no re-render happens, the dep array is never re-evaluated.
3. Because step 1 skips the re-render, step 2 never fires — React never sees `retryCountRef.current` change.

The `useEffect` never re-runs. The retry button click is silently discarded.

## Solution

Replace `useRef` with `useState` for the retry counter:

```tsx
const [retryCount, setRetryCount] = useState(0)

const retry = useCallback(() => {
  setRetryCount(c => c + 1)   // schedules a re-render
}, [])

useEffect(() => {
  // ... fetch and setState calls
}, [selectedPair, retryCount])  // ← re-evaluated after re-render; detects change
```

`setRetryCount` schedules a re-render. On re-render, React re-evaluates the dep array, compares the new `retryCount` to the previous value, detects the increment, and re-runs the effect.

## Why This Works

`useRef` is designed to be a mutable container that does **not** cause re-renders — that is the whole point. It is correct for: DOM refs, stable callbacks, accumulator flags, and values you need to read inside effects without listing as deps. The liveness guard (`activeRef`) in `use-nav-data.ts` is a correct `useRef` usage — it is written but never read in a dep array.

A retry trigger counter needs the opposite behavior: the increment must cause a re-render so the effect re-runs. `useState` is the right tool.

**The rule:** if a value change should trigger an effect re-run, use `useState`. If it should not cause a re-render (stable, imperatively mutated), use `useRef`.

## Prevention

Before adding a value to a `useEffect` dep array, ask: *does anything call `setState` when this value changes?* If the answer is no, the value will never drive the effect — React won't re-run it.

Specific anti-patterns to avoid:

```tsx
// Anti-pattern 1: ref.current in dep array
const countRef = useRef(0)
useEffect(() => { ... }, [countRef.current])   // ← never re-runs

// Anti-pattern 2: ref.current mutation as a trigger
const retry = () => { retryRef.current++ }     // ← silently ineffective
```

## Related Issues

- `docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md` — correct `useRef` usage: liveness flag that is imperatively mutated and read inside effects without being in the dep array. Contrast with this doc.
