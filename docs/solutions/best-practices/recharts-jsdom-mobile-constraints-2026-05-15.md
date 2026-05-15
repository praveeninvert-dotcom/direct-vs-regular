---
title: "Recharts in jsdom and mobile: ResizeObserver mock, Legend untestable, and click-trigger Tooltip"
date: "2026-05-15"
category: docs/solutions/best-practices
module: nav-chart
problem_type: best_practice
track: knowledge
component: testing_framework
severity: high
applies_when:
  - Adding any Recharts component (ResponsiveContainer, LineChart, Tooltip, Legend) to a Next.js project that uses jsdom for unit tests
  - Targeting mobile or touch devices as a primary use case for charts
tags:
  - recharts
  - jsdom
  - vitest
  - ResizeObserver
  - responsive-container
  - tooltip
  - mobile
  - testing
---

# Recharts in jsdom and mobile: ResizeObserver mock, Legend untestable, and click-trigger Tooltip

## Context

Three distinct Recharts constraints arise together when you add chart components to a Next.js project that uses Vitest + jsdom for unit tests and targets mobile as a primary share vector:

1. **jsdom crashes** on any test file that imports a component using `ResponsiveContainer` — Recharts requires `ResizeObserver`, which jsdom does not implement.
2. **Recharts internals are invisible** in jsdom — `ResponsiveContainer` renders at 0px width because jsdom has no layout engine. `Legend` labels, SVG paths, and axis ticks do not appear in the DOM.
3. **Hover tooltip is broken on touch devices** — Recharts' default `trigger="hover"` requires pointer events; touch devices fire `touchstart`/`touchend`, not `mouseenter`.

All three should be addressed the moment any Recharts component is added to the project.

## Guidance

### 1. Add a global `ResizeObserver` mock to `src/test/setup.ts`

```ts
// src/test/setup.ts
import '@testing-library/jest-dom'

// Recharts' ResponsiveContainer uses ResizeObserver, which jsdom doesn't implement.
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
```

Add this to the global setup file, not per-test. The crash happens at import time, so a per-test mock arrives too late.

### 2. Do not test Recharts rendering internals

Only assert on things your code controls. Use `data-testid` on wrapper elements. Verify the data and props your component passes to Recharts — not what Recharts renders from them.

```tsx
// Wrong — tests Recharts' rendering, not your code
expect(screen.getByText('Direct Plan')).toBeInTheDocument()
expect(screen.getByTestId('recharts-legend')).toBeInTheDocument()

// Correct — tests your wrapper's output and data contract
expect(screen.getByTestId('nav-chart')).toBeInTheDocument()
```

If you need to assert the chart received correct data, pass it through props and assert on a `data-testid` or accessible label set by your code — not on Recharts' SVG output.

### 3. Use `trigger="click"` on every Recharts `<Tooltip>`

```tsx
// Wrong — hover doesn't fire on touch devices
<Tooltip formatter={formatValue} />

// Correct — fires on both tap (touch) and click (pointer)
<Tooltip trigger="click" formatter={formatValue} />
```

This is a project-wide default. If a new chart is added and `trigger` is omitted, add it.

## Why This Matters

**ResizeObserver crash:** Without the mock, the entire test file crashes — not just the test that touches the chart. No tests in the file run. The error (`ReferenceError: ResizeObserver is not defined`) appears to come from the import, making it confusing to debug without prior knowledge.

**Recharts internals invisible:** If you write a test asserting `screen.getByText('Direct Plan')` (from a `<Legend>`), it fails in jsdom even though the component looks correct in the browser. The wrong conclusion is that the component is broken; the correct conclusion is that jsdom can't run Recharts' layout. Removing the test and documenting why prevents the next developer from re-adding it.

**Hover tooltip on mobile:** This tool's primary share vector is WhatsApp on mobile. A tooltip that only fires on `mouseenter` is silently broken for the majority of users — no error, no fallback, just a tap that does nothing. `trigger="click"` works on both touch and pointer devices.

## When to Apply

- Any time a Recharts component is added to `src/components/`
- When the first chart test is written — add the ResizeObserver mock before writing test assertions
- When reviewing a Recharts PR — check that `<Tooltip>` has `trigger="click"` and that tests don't assert on `Legend` text or SVG content

## Examples

### Test setup (setup.ts — do once, applies to all chart tests)

```ts
// src/test/setup.ts
import '@testing-library/jest-dom'

global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
```

### Chart component (nav-chart.tsx — canonical pattern)

```tsx
'use client'
import { ResponsiveContainer, LineChart, Tooltip, Legend } from 'recharts'

export function NavChart({ data, ...props }) {
  return (
    <div data-testid="nav-chart">
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data}>
          <Legend />
          <Tooltip trigger="click" content={<CustomTooltip />} />
          {/* ... */}
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}
```

### Chart test (nav-chart.test.tsx — what to assert and what not to)

```tsx
// ✓ Assert on your wrapper state — this is your code
it('renders the chart when navPoints has data', () => {
  render(<NavChart navPoints={mockNavPoints} ... />)
  expect(screen.getByTestId('nav-chart')).toBeInTheDocument()
})

// ✓ Assert on state transitions — these are your logic
it('shows Skeleton during loading', () => {
  render(<NavChart isLoading={true} navPoints={null} ... />)
  expect(screen.getByTestId('skeleton')).toBeInTheDocument()
  expect(screen.queryByTestId('nav-chart')).not.toBeInTheDocument()
})

// ✗ Do not assert on Recharts Legend labels — they never render in jsdom
// it('shows Direct Plan and Regular Plan labels', () => {
//   expect(screen.getByText('Direct Plan')).toBeInTheDocument() // FAILS
// })
```

## Related

- `docs/solutions/design-patterns/activeref-stale-response-guard-debounce-2026-05-14.md` — liveness guard pattern used in `use-nav-data.ts`
- TESTING-STANDARDS.md: "Chart rendering internals — skip. Test the data going in, not Recharts' output."
