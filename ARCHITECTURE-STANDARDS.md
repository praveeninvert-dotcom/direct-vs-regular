# Architecture Standards — Direct vs Regular Plan Calculator
# Pure frontend. No server. No auth. Everything runs in the browser.

---

## Project Structure (Next.js App Router, static)

```
direct-vs-regular/
├── .claude/                        ← Claude Code settings
│   └── commands/                   ← Compound Engineering commands
├── .compound-engineering/          ← CE learnings and compound notes
│
├── src/
│   ├── app/
│   │   ├── page.tsx                ← Main page (the entire product)
│   │   ├── layout.tsx              ← Root layout, metadata, fonts
│   │   ├── globals.css             ← Tailwind + CSS variables
│   │   ├── error.tsx               ← Root error boundary
│   │   └── not-found.tsx           ← 404
│   │
│   ├── components/
│   │   ├── ui/                     ← shadcn/ui base components
│   │   ├── fund-search/            ← Autocomplete search input
│   │   │   ├── fund-search.tsx
│   │   │   ├── fund-search.test.tsx
│   │   │   └── index.ts
│   │   ├── nav-chart/              ← Dual-line NAV divergence chart
│   │   │   ├── nav-chart.tsx
│   │   │   ├── nav-chart.test.tsx
│   │   │   └── index.ts
│   │   ├── rupee-calculator/       ← Investment amount + start date inputs + gap output
│   │   │   ├── rupee-calculator.tsx
│   │   │   ├── rupee-calculator.test.tsx
│   │   │   └── index.ts
│   │   ├── projection-panel/       ← 5y and 10y forward projection display
│   │   │   ├── projection-panel.tsx
│   │   │   ├── projection-panel.test.tsx
│   │   │   └── index.ts
│   │   └── common/
│   │       ├── empty-state/
│   │       ├── error-state/
│   │       └── loading-skeleton/
│   │
│   ├── lib/
│   │   ├── mfapi/                  ← All mfapi.in integration
│   │   │   ├── client.ts           ← fetch wrappers for mfapi endpoints
│   │   │   ├── types.ts            ← Typed response shapes
│   │   │   ├── pair-schemes.ts     ← Logic to match direct + regular codes
│   │   │   └── cache.ts            ← localStorage caching layer
│   │   ├── calculator/             ← Pure arithmetic — no side effects
│   │   │   ├── rupee-gap.ts        ← units × (direct NAV − regular NAV)
│   │   │   ├── projection.ts       ← Forward estimate at 5y and 10y
│   │   │   └── index.ts
│   │   └── utils/
│   │       ├── cn.ts               ← clsx + tailwind-merge
│   │       ├── format-currency.ts  ← ₹ formatting helpers
│   │       └── format-date.ts      ← Date display helpers
│   │
│   ├── hooks/
│   │   ├── use-fund-search.ts      ← Debounced search state + mfapi call
│   │   ├── use-nav-data.ts         ← Fetch + cache NAV histories for a pair
│   │   └── use-calculator.ts       ← Derived rupee gap from NAV data + user inputs
│   │
│   ├── types/
│   │   ├── mfapi.ts                ← mfapi response types
│   │   ├── fund.ts                 ← SchemePair, NavPoint, FundMetadata
│   │   └── index.ts
│   │
│   └── test/
│       ├── setup.ts
│       └── fixtures/
│           ├── mock-search-results.ts
│           └── mock-nav-history.ts
│
├── playwright/
│   ├── tests/
│   │   ├── fund-search.spec.ts
│   │   ├── chart-render.spec.ts
│   │   └── a11y.spec.ts
│   └── fixtures/
│
├── public/
│   └── fonts/
│
├── .env.example                    ← Template (no secrets in this project)
├── CLAUDE.md                       ← Project context for Claude
└── package.json
```

---

## Core Type Definitions

Every piece of data from mfapi gets typed before use. Never work with raw API responses.

```typescript
// src/types/mfapi.ts

export interface MfapiSearchResult {
  schemeCode: number
  schemeName: string
}

export interface MfapiNavPoint {
  date: string   // "DD-MM-YYYY" format from mfapi
  nav: string    // string — must be parsed to float
}

export interface MfapiSchemeDetail {
  meta: {
    fund_house: string
    scheme_type: string
    scheme_category: string
    scheme_code: number
    scheme_name: string
  }
  data: MfapiNavPoint[]
  status: string
}
```

```typescript
// src/types/fund.ts

export interface SchemePair {
  fundName: string          // BaseFund tokens joined, original casing (e.g. "Mirae Asset Large Cap Fund")
  directCode: number
  regularCode: number
  directSchemeName: string
  regularSchemeName: string
}

export interface NavPoint {
  date: Date                // Parsed from mfapi's DD-MM-YYYY string
  directNav: number
  regularNav: number
}

export interface FundMetadata {
  fundHouse: string
  category: string
  schemeType: string
}
```

---

## mfapi Integration

### Endpoints used

```
GET https://api.mfapi.in/mf/search?q={query}     → MfapiSearchResult[]
GET https://api.mfapi.in/mf/{schemeCode}          → MfapiSchemeDetail
```

### Client

```typescript
// src/lib/mfapi/client.ts

const MFAPI_BASE = 'https://api.mfapi.in'

export async function searchFunds(query: string): Promise<MfapiSearchResult[]> {
  if (!query.trim()) return []
  const res = await fetch(`${MFAPI_BASE}/mf/search?q=${encodeURIComponent(query)}`)
  if (!res.ok) throw new Error(`mfapi search failed: ${res.status}`)
  const data = await res.json()
  // mfapi returns array directly for search
  if (!Array.isArray(data)) throw new Error('Unexpected mfapi search response shape')
  return data
}

export async function fetchNavHistory(schemeCode: number): Promise<MfapiSchemeDetail> {
  const res = await fetch(`${MFAPI_BASE}/mf/${schemeCode}`)
  if (!res.ok) throw new Error(`mfapi fetch failed for scheme ${schemeCode}: ${res.status}`)
  const data = await res.json()
  if (!data?.data || !Array.isArray(data.data)) {
    throw new Error(`Unexpected mfapi detail response for scheme ${schemeCode}`)
  }
  return data
}
```

### Scheme Pairing Logic

mfapi returns 6+ inconsistent naming conventions across fund houses. The pairing algorithm uses a **position-agnostic token classifier** — not suffix regex — to handle all observed patterns correctly.

**Pipeline** (`src/lib/mfapi/pair-schemes.ts`):

1. **Normalize separators (R1)** — replace any dash adjacent to a non-space character with ` - `, then collapse multi-spaces. Handles `"Fund- Direct Growth"` → `"Fund - Direct Growth"`.
2. **Tokenize (R2)** — split on ` - `.
3. **Classify each token (R3)** — case-insensitive keyword match in priority order:
   - Token contains `"fund"` → `BaseFund` (fund-name guard — wins over all other keywords)
   - Token contains `"direct"` → `DirectMarker`
   - Token contains `"idcw"` or `"income distribution"` → `IDCWMarker`
   - Token contains `"dividend"` → `DividendMarker`
   - Token contains `"growth"` → `GrowthMarker`
   - Token contains `"regular"` → `RegularMarker`
   - Otherwise → `BaseFund`
4. **Filter (R5)** — drop schemes with `IDCWMarker` or `DividendMarker` before grouping.
5. **Group (R4)** — join `BaseFund` tokens (lowercased) as the grouping key; original casing preserved for display.
6. **Pair (R7, R8)** — require exactly 1 `DirectMarker` scheme + ≥1 non-Direct scheme per group. Multiple Regulars → lowest `schemeCode` wins (oldest registration).
7. **Verify (R12, R13)** — after user selects a fund, `fetchSchemeDetail` for both codes; check `meta.scheme_type` contains `"direct"` for the Direct side and does not for the Regular side.

**Key invariant — "Regular by pairing" (R7):** a scheme is only classified as Regular when a confirmed Direct counterpart exists for the same base name. A lone no-marker scheme is silently dropped, not classified as Regular.

**Public API:**

```typescript
// src/lib/mfapi/pair-schemes.ts
export function findSchemePairs(results: MfapiSearchResult[]): SchemePair[]
```

`cleanFundName()` is no longer part of the public API — fund name reconstruction is internal to `findSchemePairs` via `BaseFund` token joining (R9).

### localStorage Cache

```typescript
// src/lib/mfapi/cache.ts

const CACHE_PREFIX = 'mfapi_nav_'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000  // 24 hours

export function getCachedNav(schemeCode: number): MfapiSchemeDetail | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${schemeCode}`)
    if (!raw) return null
    const { data, timestamp } = JSON.parse(raw)
    if (Date.now() - timestamp > CACHE_TTL_MS) {
      localStorage.removeItem(`${CACHE_PREFIX}${schemeCode}`)
      return null
    }
    return data
  } catch {
    return null
  }
}

export function setCachedNav(schemeCode: number, data: MfapiSchemeDetail): void {
  try {
    localStorage.setItem(
      `${CACHE_PREFIX}${schemeCode}`,
      JSON.stringify({ data, timestamp: Date.now() })
    )
  } catch {
    // localStorage quota exceeded — fail silently, data still available in memory
  }
}
```

---

## Calculator Logic

Pure functions. No side effects. Fully testable.

```typescript
// src/lib/calculator/rupee-gap.ts

// Given: investment amount (₹), start date, aligned NAV history
// Returns: rupee gap between direct and regular at today's NAV

export function calculateRupeeGap(
  investmentAmount: number,
  startDate: Date,
  navHistory: NavPoint[]
): {
  unitsIfRegular: number
  unitsIfDirect: number
  regularValueToday: number
  directValueToday: number
  rupeeGap: number
} {
  // Find NAV closest to start date
  // Calculate units = investmentAmount / entryNav
  // Calculate current value = units × latestNav
  // Gap = directValueToday − regularValueToday
}
```

```typescript
// src/lib/calculator/projection.ts

// Forward projection using current TER difference
// Labelled clearly as an estimate — not a guarantee

export function projectFutureGap(
  currentInvestmentValue: number,
  currentTerGap: number,   // annual % difference between direct and regular TER
  years: number
): number {
  // Compound the current value at the TER gap rate for N years
  // This is the ADDITIONAL rupee cost of staying in regular vs switching to direct
}
```

---

## State Architecture

No global state manager. Everything is local to the page.

```
Page-level state (page.tsx):
  selectedPair: SchemePair | null
  navHistory: NavPoint[] | null
  isLoadingNav: boolean
  navError: string | null

RupeeCalculator local state:
  investmentAmount: string   (controlled input, empty = optional)
  startDate: string          (controlled input, empty = optional)

Derived (computed from above, no separate state):
  rupeeGap
  projectedGap5y
  projectedGap10y
  currentTerGap
```

The chart and projection panel receive props only. They own no state.

---

## Component Rules

Every data-dependent component has three states, no exceptions:

```
Loading  → Skeleton matching the shape of the actual content
Error    → Clear message + retry button where applicable
Empty    → Instruction or prompt (e.g. "Search for a fund above")
```

The NAV chart specifically must handle:
- Direct plan history shorter than regular (direct plans only existed post-2013)
- Both histories available but starting on different dates — align to common start
- Fund found but no pair matched — explain why, don't crash

---

## Naming Conventions

```
kebab-case          → all files and folders
PascalCase          → React component function names
camelCase           → functions, variables, hooks
SCREAMING_SNAKE     → constants

Boolean variables   → isLoading, hasError, isPaired, isOptionalFilled
Event handlers      → handleFundSelect, handleAmountChange, handleRetry
Async functions     → fetchNavHistory, searchFunds, loadSchemePair
Constants           → CACHE_TTL_MS, MAX_PROJECTION_YEARS, MFAPI_BASE
```

---

## Error Handling

```
mfapi search fails     → Show "Search unavailable — try again" inline, don't block UI
mfapi NAV fetch fails  → Show error state in chart area + retry button
Pair not found         → Explain: "We couldn't find both plans for this fund" with examples
localStorage fails     → Fail silently, use in-memory only
Invalid user inputs    → Inline guidance text, calculation simply doesn't run
```

No toast notifications. This tool has no background processes — errors are always
attached to the action that caused them. Inline error states only.
