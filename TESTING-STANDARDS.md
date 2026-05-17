# Testing Standards — Direct vs Regular Plan Calculator
# What to test, when, and what done looks like.

---

## Testing Philosophy

Tests exist to catch regressions and give confidence to the logic that matters most.
The calculator math and scheme pairing logic are the heart of this product.
A wrong rupee number destroys trust instantly. Test those paths ruthlessly.
The chart rendering and UI states matter less — test them proportionally.

Write tests when:
- Calculator logic (rupee gap, projection, TER derivation)
- Scheme pairing logic (name matching, edge cases)
- mfapi response parsing (type coercion, malformed data)
- User-visible form behavior (optional inputs, boundary values)
- A bug was found (write the test that would have caught it)

Skip tests when:
- A component only passes props through to shadcn/ui primitives
- The test would mock everything and verify nothing real
- Chart rendering internals (test the data going in, not Recharts' output)

---

## Test Stack

```
Unit tests          → Vitest
Component tests     → Vitest + React Testing Library
E2E tests           → Playwright
Accessibility       → axe-core + Playwright
```

Setup:
```bash
npm install -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom
npm install -D playwright @axe-core/playwright

# vitest.config.ts
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    globals: true,
  },
})
```

---

## What to Test at Each Level

### Unit Tests — Calculator and Pairing Logic

These are the most important tests in the project.

```typescript
// src/lib/calculator/rupee-gap.test.ts

describe('calculateRupeeGap', () => {
  it('calculates units correctly from investment amount and entry NAV', () => {
    // ₹100,000 invested at NAV of 100 = 1000 units
  })

  it('returns correct rupee gap when direct NAV is higher than regular', () => {
    // The common case — direct > regular after years of lower expense drag
  })

  it('returns zero gap when NAVs are equal (fund just launched)', () => {
    // Edge case: new fund, no divergence yet
  })

  it('handles start date before direct plan existed (pre-2013)', () => {
    // Should use the earliest available direct plan date, not crash
  })

  it('returns null/zero when start date is not in NAV history', () => {
    // User types a date with no matching NAV — graceful handling
  })
})

describe('projectFutureGap', () => {
  it('compounds correctly at 0.5% annual TER gap over 5 years', () => {
    // Verify the arithmetic — this is the number users will act on
  })

  it('returns 0 projection when TER gap is 0', () => {})

  it('labels projection as estimate, not exact', () => {
    // This is a documentation / type check — ensure the return shape signals estimate
  })
})
```

```typescript
// src/lib/mfapi/pair-schemes.test.ts

describe('findSchemePairs', () => {
  it('correctly pairs direct and regular plans with standard naming', () => {
    // "Mirae Asset Large Cap Fund - Direct Plan - Growth"
    // "Mirae Asset Large Cap Fund - Regular Plan - Growth"
    // → one pair returned
  })

  it('does not cross-pair Growth with IDCW variants', () => {
    // Direct Growth should pair with Regular Growth only
  })

  it('returns empty when only direct exists (no regular equivalent)', () => {})

  it('returns empty when only regular exists (no direct equivalent)', () => {})

  it('handles non-standard naming like "Direct-Growth" without "Plan"', () => {})

  it('matches correctly when fund name contains hyphens', () => {
    // e.g. "Axis Mid-Cap Fund - Direct Plan - Growth"
  })
})

describe('cleanFundName', () => {
  it('strips Direct Plan suffix', () => {})
  it('strips Regular Plan suffix', () => {})
  it('preserves the base fund name accurately', () => {})
})
```

```typescript
// src/lib/mfapi/client.test.ts

describe('searchFunds', () => {
  it('returns empty array for empty query without hitting API', () => {})
  it('throws on non-ok HTTP response', () => {})
  it('throws when response is not an array', () => {})
})

describe('fetchNavHistory', () => {
  it('throws when data.data is missing or not an array', () => {})
  it('throws on non-ok HTTP response', () => {})
})
```

### Component Tests — User Behavior

Test behavior, not implementation.

```typescript
// src/components/fund-search/fund-search.test.tsx

describe('FundSearch', () => {
  it('shows loading state while searching', async () => {})
  it('shows results after successful search', async () => {})
  it('shows "no results" when mfapi returns empty array', async () => {})
  it('shows error state when search fails', async () => {})
  it('debounces input — does not call search on every keystroke', async () => {})
  it('calls onPairSelect when a fund pair is chosen', async () => {})
})
```

```typescript
// src/components/rupee-calculator/rupee-calculator.test.tsx

describe('RupeeCalculator', () => {
  it('shows NAV chart without rupee calculation when inputs are empty', () => {
    // Inputs are optional — chart should still render
  })
  it('shows rupee gap when both investment amount and start date are provided', async () => {})
  it('accepts partial input without crashing (amount only, no date)', () => {})
  it('formats rupee output with ₹ symbol and locale formatting', () => {})
})
```

### E2E Tests — Critical Paths

```typescript
// playwright/tests/fund-search.spec.ts

test('user can search for a fund and see the NAV chart', async ({ page }) => {
  await page.goto('/')
  await page.fill('[data-testid="fund-search-input"]', 'Mirae Asset Large Cap')
  // Wait for results
  await page.click('[data-testid="fund-result-0"]')
  // Chart should appear
  await expect(page.locator('[data-testid="nav-chart"]')).toBeVisible()
})

test('chart renders both lines when a valid pair is selected', async ({ page }) => {
  // Verify the visual output — both Direct and Regular lines present in legend
})

test('rupee gap appears when investment details are entered', async ({ page }) => {
  // Full flow: search → select fund → enter amount → enter date → see gap
})
```

```typescript
// playwright/tests/a11y.spec.ts
import AxeBuilder from '@axe-core/playwright'

test('home page has no critical a11y violations', async ({ page }) => {
  await page.goto('/')
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa'])
    .analyze()
  expect(results.violations).toEqual([])
})

test('page with chart loaded has no a11y violations', async ({ page }) => {
  // Load a fund, then scan
})
```

---

## Test Fixtures

Mock data lives in `src/test/fixtures/`. Never hit mfapi.in in unit or component tests.

```typescript
// src/test/fixtures/mock-search-results.ts
export const mockSearchResults = [
  { schemeCode: 118989, schemeName: 'Mirae Asset Large Cap Fund - Direct Plan - Growth' },
  { schemeCode: 118988, schemeName: 'Mirae Asset Large Cap Fund - Regular Plan - Growth' },
  { schemeCode: 118990, schemeName: 'Mirae Asset Large Cap Fund - Direct Plan - IDCW' },
  { schemeCode: 118987, schemeName: 'Mirae Asset Large Cap Fund - Regular Plan - IDCW' },
]

// src/test/fixtures/mock-nav-history.ts
// Include ~30 data points across 5 years of diverging NAVs
// Make direct NAV measurably higher than regular to test gap calculation
```

---

## Mocking Rules

```typescript
// Mock mfapi client — never hit real API in unit/component tests
vi.mock('@/lib/mfapi/client', () => ({
  searchFunds: vi.fn().mockResolvedValue(mockSearchResults),
  fetchNavHistory: vi.fn().mockResolvedValue(mockNavHistory),
}))

// Mock localStorage in tests that touch the cache
const localStorageMock = (() => {
  let store: Record<string, string> = {}
  return {
    getItem: (key: string) => store[key] ?? null,
    setItem: (key: string, value: string) => { store[key] = value },
    removeItem: (key: string) => { delete store[key] },
    clear: () => { store = {} },
  }
})()
Object.defineProperty(window, 'localStorage', { value: localStorageMock })
```

---

## Coverage Targets

```
Calculator logic (rupee-gap.ts, projection.ts):  90%+
Pairing logic (pair-schemes.ts):                 90%+
mfapi client (client.ts, cache.ts):              80%+
Components:                                      60%+
```

Low coverage on a file is a question: "do we trust this number?" 
For this product, wrong numbers are the worst outcome. Prioritize accordingly.

---

## Before Shipping

```bash
npm run test           # All unit + component tests
npm run test:e2e       # Playwright E2E
npm run test:a11y      # Accessibility scan
npm run typecheck      # tsc --noEmit
npm run lint           # ESLint
```

All five must pass before any deploy.
