# Setup Instructions — Direct vs Regular Plan Calculator

---

## What This Project Uses

This project uses **Compound Engineering** (EveryInc/compound-engineering-plugin) for structured AI-assisted development. The standards files in this project override the generic global standards.

---

## One-Time: Install Compound Engineering Plugin

```bash
# In Claude Code
/plugin marketplace add EveryInc/compound-engineering-plugin
/plugin install compound-engineering
```

Then run `/ce-setup` inside the project to bootstrap config.

---

## Project Standards Files

These files live in the project root and are read by Claude Code on every session.

```
GLOBAL-STANDARDS.md         ← Tech stack, rules, what not to do
ARCHITECTURE-STANDARDS.md   ← Folder structure, types, data flow, mfapi integration
DESIGN-SYSTEM.md            ← UI patterns, chart design, copy guidelines
TESTING-STANDARDS.md        ← What to test, test fixtures, coverage targets
ACCESSIBILITY-STANDARDS.md  ← Chart accessibility, keyboard nav, aria patterns
SECURITY-STANDARDS.md       ← Privacy, mfapi validation, CSP, no backend rules
```

These are project-specific. They override anything in `~/.claude/standards/`.

---

## CLAUDE.md

Your project `CLAUDE.md` should reference these files. Minimal starter:

```markdown
# direct-vs-regular — CLAUDE.md

## What this is
A pure frontend calculator that shows the real rupee cost of being in a Regular
mutual fund plan vs a Direct plan. No backend. No auth. No database.

## Standards
Read these files before writing any code:
- GLOBAL-STANDARDS.md
- ARCHITECTURE-STANDARDS.md
- DESIGN-SYSTEM.md
- TESTING-STANDARDS.md
- ACCESSIBILITY-STANDARDS.md
- SECURITY-STANDARDS.md

## Core constraints
- All mfapi calls are client-side only
- User inputs (amount, date) never leave the browser
- The tool is neutral — no advice, no conversion funnel
- Direct plan data only exists from 2013 onwards — handle gracefully
- mfapi is community-maintained with no SLA — always cache in localStorage

## What NOT to build
- No backend API routes
- No authentication
- No "switch to direct via us" CTA
- No analytics that capture user input values
```

---

## Development Workflow with Compound Engineering

For this project, the recommended CE workflow is:

```bash
# Before any significant feature
/ce-brainstorm "describe what you want to build"

# Before writing code
/ce-plan docs/brainstorms/[feature]-requirements.md

# During implementation
/ce-work

# After implementation
/ce-code-review
/ce-compound   # Document what was learned — especially mfapi edge cases
```

For the mfapi pairing logic specifically, run `/ce-brainstorm` on the scheme name
matching problem before implementing. It's the trickiest part of the project and
benefits from thinking through edge cases before writing code.

---

## First-Time Project Setup

```bash
# Clone / init
git init direct-vs-regular && cd direct-vs-regular

# Install Next.js
npx create-next-app@latest . --typescript --tailwind --eslint --app --src-dir

# Install shadcn/ui
npx shadcn@latest init
npx shadcn@latest add input label skeleton badge separator alert

# Install Recharts
npm install recharts

# Install testing tools
npm install -D vitest @testing-library/react @testing-library/user-event @testing-library/jest-dom
npm install -D playwright @axe-core/playwright @vitejs/plugin-react

# Verify mfapi is reachable (no auth needed)
curl "https://api.mfapi.in/mf/search?q=mirae"
```

---

## Key API Endpoints to Understand Before Building

```bash
# Search
curl "https://api.mfapi.in/mf/search?q=mirae+asset+large+cap"
# Returns: [{ schemeCode: 118989, schemeName: "..." }, ...]

# NAV History
curl "https://api.mfapi.in/mf/118989"
# Returns: { meta: {...}, data: [{ date: "DD-MM-YYYY", nav: "123.4567" }, ...], status: "SUCCESS" }
```

Spend 15 minutes with these endpoints before writing any code. Understand the data shape,
the naming patterns in schemeName, and the date format. The pairing logic depends entirely
on correctly parsing those scheme names.

---

## Environment Variables

This project has no secrets. No `.env` file is needed.

If that changes, follow standard rules: `.env.example` committed, `.env` gitignored.
