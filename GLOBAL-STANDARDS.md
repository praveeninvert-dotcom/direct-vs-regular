# Global Engineering Standards — Direct vs Regular Plan Calculator
# Version: 1.0 | Project: direct-vs-regular
# Pure frontend tool. No backend. No auth. No database. No login.

---

## 1. Tech Stack

This is a static single-page tool deployed to Vercel or similar. No server-side code.

### Frontend
- **Framework**: Next.js 14+ (App Router) — used for static export only
- **Language**: TypeScript (strict mode, no `any`)
- **Styling**: Tailwind CSS v3 + CSS variables for tokens
- **Components**: shadcn/ui base + custom components
- **State**: React `useState` and `useReducer` only — no Zustand, no React Query
- **Data fetching**: Native `fetch` directly in client components (mfapi.in, client-side only)
- **Charts**: Recharts (already in Claude artifact stack; consistent with project)
- **Forms**: Controlled React inputs — no React Hook Form (overkill for 2 fields)
- **Caching**: `localStorage` for NAV data — mfapi has no SLA, cache on first fetch

### No Backend
- No API routes. No database. No auth. No sessions.
- All user input stays in browser memory only.
- mfapi.in is called directly from the browser.
- Nothing is sent to any server we control.

### Infrastructure
- **Deployment**: Vercel (static export or standard Next.js deploy)
- **CI**: GitHub Actions (lint + type-check only — no server tests to run)
- **Monitoring**: None required for v1

---

## 2. Code Quality Non-Negotiables

```
- TypeScript strict mode. Zero `any` types.
- ESLint + Prettier configured before first commit.
- No console.log in production code.
- Every function has a single responsibility.
- Error states are not optional — implement loading, empty, and error for every data-dependent UI.
- No magic numbers. Name your constants (MAX_PROJECTION_YEARS, LOCALSTORAGE_NAV_PREFIX, etc.)
- mfapi responses must be validated before use — the API is community-maintained and can change shape.
```

---

## 3. File & Folder Conventions

See `ARCHITECTURE-STANDARDS.md` for full structure.

Quick rules:
- `kebab-case` for files and folders
- `PascalCase` for React component names
- `camelCase` for functions and variables
- `SCREAMING_SNAKE_CASE` for constants
- Co-locate component files: `component.tsx`, `component.test.tsx`

---

## 4. When to Read Each Standards File

| Situation | Read |
|-----------|------|
| Building any UI component | DESIGN-SYSTEM.md + ACCESSIBILITY-STANDARDS.md |
| Writing tests | TESTING-STANDARDS.md |
| Building chart or data logic | ARCHITECTURE-STANDARDS.md (data flow section) |
| Setting up mfapi integration | ARCHITECTURE-STANDARDS.md (API client section) |

---

## 5. Decision Rules

```
Boring > Clever          — Use established patterns
Explicit > Implicit      — Name things, don't rely on inference
Typed > Untyped          — Every mfapi response has a type
Accessible first         — Build a11y in from the start
Mobile first             — This tool will be shared on phones
No backend by default    — If something could be done in the browser, do it there
```

---

## 6. Commit Message Format

```
type(scope): description

Types: feat | fix | docs | style | refactor | test | chore
Scope: search, chart, calculator, nav-pairing, cache, ui

Examples:
feat(search): add debounced fund name autocomplete
feat(nav-pairing): auto-match direct and regular scheme codes
fix(chart): handle funds where direct plan history is shorter than regular
feat(calculator): add 5-year and 10-year rupee projection
```

---

## 7. Performance Budget

Before shipping:
- Lighthouse Performance: ≥ 90
- Lighthouse Accessibility: ≥ 95
- LCP < 2.5s, CLS < 0.1
- mfapi fetch + chart render: < 3s on a mid-range Android on 4G

---

## 8. What Claude Should Never Do Without Asking

```
- Add a backend, database, or login flow — this is intentionally serverless
- Add analytics or tracking that sends user data anywhere
- Add affiliate links or conversion CTAs — the tool is explicitly neutral
- Change the localStorage cache key format — breaks existing cached data
- Add a third-party service without explicit approval
- Make any financial recommendation in UI copy — data display only
```
