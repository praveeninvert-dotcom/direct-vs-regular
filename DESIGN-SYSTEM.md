# Design System Standards — Direct vs Regular Plan Calculator
# Minimal, data-first, trust-building UI. No marketing. No fluff.

---

## Design Principles for This Tool

This tool exists to show a number people haven't been able to get before.
The design must make that number feel trustworthy and clear — not make the product look exciting.

```
Data first         — The chart and the rupee number are the product
Trust over polish  — Neutral tone, no sales language, no color drama
Mobile priority    — This will be shared over WhatsApp. It must work at 375px.
Zero noise         — No tooltips explaining the obvious, no promotional copy
```

---

## Component Library

**shadcn/ui as the base.** Components copied into `/components/ui/`, owned and modifiable.

Install with:
```bash
npx shadcn@latest add [component-name]
```

Never import from shadcn directly. Always `@/components/ui/`.

### Components needed for this project

```
Input          — Fund search, investment amount
Select         — Date selection (optional)
Skeleton       — Loading states
Badge          — Fund category tag (Equity, Debt, etc.)
Separator      — Visual dividers between sections
Tooltip        — Chart data point values on hover
Alert          — Error and constraint messages (e.g. "Direct plan data starts from 2013")
```

Not needed: Dialog, Sheet, Drawer, Toast, Tabs, DropdownMenu, Avatar, Switch, Checkbox.
This is a single-screen tool. Don't add components that imply navigation or accounts.

---

## Design Tokens

Use CSS variables. Never hardcode hex values.

```css
/* globals.css — tokens Claude uses */
--background
--foreground
--card
--card-foreground
--primary           /* Used sparingly — direct plan line color */
--primary-foreground
--muted
--muted-foreground
--accent            /* Regular plan line color — visually subordinate to primary */
--accent-foreground
--destructive       /* Error states only */
--destructive-foreground
--border
--input
--ring
```

In Tailwind: `bg-background`, `text-foreground`, `text-muted-foreground`, etc.

### Chart Colors

```
Direct plan line:   hsl(var(--primary))       — the "better" outcome
Regular plan line:  hsl(var(--muted-foreground)) — the baseline
Gap shading:        hsl(var(--primary)) at 10% opacity — the cost area
```

Don't use red for the regular plan line. Red implies wrong. The goal is neutral comparison, not judgment.

---

## Typography Scale

```
text-xs     12px  — Labels, metadata (fund house, category)
text-sm     14px  — Input text, secondary information
text-base   16px  — Body, result descriptions
text-lg     18px  — Section headings
text-2xl    24px  — The rupee gap number (primary output)
text-3xl+         — Not needed for this tool
```

Font weights: `font-normal` (body), `font-medium` (labels), `font-semibold` (output numbers).

The rupee gap number is the most important thing on the page. Make it bigger than everything else.

---

## Layout

### Page Layout

Single-column, max-width constrained, centered.

```tsx
<main className="min-h-screen bg-background">
  <div className="container mx-auto px-4 sm:px-6 max-w-2xl py-8">
    {/* Tool content */}
  </div>
</main>
```

`max-w-2xl` is the right width. This tool doesn't need a wide layout.
No sidebar. No dashboard structure. One column, top to bottom.

### Vertical Flow

The tool reads top to bottom:
```
1. Header / title / one-line description
2. Fund search input (always visible, always first)
3. NAV chart (appears after fund is selected)
4. Investment inputs (appears after chart loads — optional)
5. Rupee gap result (appears when inputs are filled)
6. Projection panel (always below the gap result)
```

Don't reveal section 3 before section 2 is complete. Don't reveal 5 before 3 is loaded.
Progressive disclosure — the UI grows as the user provides input.

---

## Component States (No Exceptions)

Every data-dependent component implements all three:

```
Loading  → Skeleton matching the actual content shape
Error    → Clear message in Alert component + retry if applicable
Empty    → Instruction state ("Search for a fund to see the chart")
```

### Loading Skeletons

```tsx
// Chart loading skeleton — matches chart dimensions exactly
<Skeleton className="w-full h-64 rounded-md" />

// Result number loading
<Skeleton className="w-32 h-8 rounded" />
```

Never use a spinner for the main chart. Skeletons only.

### Error States

```tsx
// mfapi error
<Alert variant="destructive">
  <AlertDescription>
    Could not load NAV data. mfapi may be temporarily unavailable.
    <button onClick={retry} className="ml-2 underline">Try again</button>
  </AlertDescription>
</Alert>

// Pair not found
<Alert>
  <AlertDescription>
    We couldn't find both a Direct and Regular plan for this fund.
    Try searching for a different scheme option (e.g. Growth instead of IDCW).
  </AlertDescription>
</Alert>
```

---

## Chart Design

The NAV divergence chart is the product. It must be clear and honest.

```
Chart type:      Line chart (Recharts LineChart)
X-axis:          Date (year markers, not every date)
Y-axis:          NAV value in ₹ (right-aligned labels)
Two datasets:    Direct plan NAV, Regular plan NAV
Gap shading:     Fill between the two lines
Legend:          "Direct Plan" and "Regular Plan" — simple, no icons
Tooltip:         Date + both NAV values + gap on hover
Responsive:      Uses ResponsiveContainer, fills 100% of parent width
```

The gap shading is the single most important visual element. Make it obvious.

```tsx
// Chart data structure
const chartData = navHistory.map(point => ({
  date: point.date.toLocaleDateString('en-IN', { year: 'numeric', month: 'short' }),
  direct: point.directNav,
  regular: point.regularNav,
  gap: point.directNav - point.regularNav,
}))
```

### What not to do with the chart

- Don't start Y-axis at 0 if NAVs are all 100-500 — it compresses the divergence visually
- Don't use animation on initial load — it delays seeing the answer
- Don't add a legend that requires a click to show/hide
- Don't render more data points than necessary — sample to ~200 points max for performance

---

## Numbers and Currency

```typescript
// Always format rupee amounts with Indian locale
const formatRupees = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}
// ₹1,23,456 (Indian numbering system — lakhs, not millions)
```

NAV values: show 4 decimal places (mfapi provides 4).
Rupee gap: round to nearest rupee, no decimals.
TER difference: show as bps (basis points), not just %. "0.75% (75 bps)".
Projection: always labelled "Estimated" — never presented as certain.

---

## Copy Guidelines

Tone: factual, neutral, direct. No hype. No fear. No financial advice.

```
CORRECT: "Based on historical NAV data, you would have ₹12,400 more today in the Direct plan."
WRONG:   "You're losing ₹12,400 by staying in Regular plan! Switch now."
WRONG:   "Direct plans are always better. Here's why."

CORRECT: "Estimated additional cost if you stay in the Regular plan for 10 more years: ₹45,000"
WRONG:   "Your Regular plan will cost you ₹45,000 over the next 10 years."

CORRECT: "This calculation uses actual historical NAV data from mfapi.in. The projection is an estimate based on the current TER difference."
```

Disclosures go at the bottom, not inline. They're necessary but shouldn't interrupt the reading flow.

---

## Responsive Behavior

Test at 375px (iPhone SE), 768px (tablet), 1280px (desktop).

At 375px:
- Fund search input fills 100% width
- Chart height drops to 200px (from 256px on desktop)
- Rupee gap number stacks below the chart, full width
- Projection numbers stack vertically (not side by side)

At 768px+:
- 5y and 10y projection can sit side by side in a 2-column grid
- Chart height at 256px

---

## Dark Mode

Implement via shadcn/ui ThemeProvider. CSS variables handle both themes.

Chart colors must be readable in both light and dark. Test the gap shading in dark mode — it often disappears if opacity is too low.

```tsx
// layout.tsx
<ThemeProvider attribute="class" defaultTheme="system" enableSystem>
  {children}
</ThemeProvider>
```

---

## Icons

Lucide React only. Sizes:
```
h-4 w-4  — Inline labels, badges
h-5 w-5  — Input icons, action buttons
h-8 w-8  — Empty state illustrations
```

No icon-only interactive elements without aria-label.
No decorative icons that add noise next to numbers — keep the data area clean.
