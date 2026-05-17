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

## Documented Solutions

`docs/solutions/` — documented solutions to past problems (bugs, best practices, workflow patterns), organized by category with YAML frontmatter (`module`, `tags`, `problem_type`). Relevant when implementing or debugging in documented areas.

## UI & Animation Standards

Two animation/interaction skills are installed and must be applied to all UI work:
- make-interfaces-feel-better (jakubkrehel)
- emilkowalski/skill

Apply these principles to every component, interaction state, and transition —
chip animations, dropdown enter/exit, loading states, hover/focus states. Do not
skip animation quality for "simple" components. The bar is: interactions should
feel native, not like a web form.

## What NOT to build
- No backend API routes
- No authentication
- No "switch to direct via us" CTA
- No analytics that capture user input values
