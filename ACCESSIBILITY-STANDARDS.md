# Accessibility Standards — Direct vs Regular Plan Calculator
# WCAG 2.1 AA minimum. This tool will be used by people across a wide range of devices and abilities.

---

## Non-Negotiables

```
1. Every input has an associated label
2. Every interactive element is keyboard navigable
3. Focus ring always visible
4. Color is never the only way to convey information
5. Text contrast ≥ 4.5:1 (normal text), ≥ 3:1 (large text)
6. Page has a single h1 and logical heading hierarchy
7. Dynamic content updates are announced to screen readers
8. Skip-to-main-content link at top of page
9. Chart data is accessible without vision (data table or aria-label)
10. All images have alt text (or alt="" if decorative)
```

---

## Chart Accessibility

The NAV chart is the core output. A user who cannot see it must still get the answer.

```tsx
// The chart itself is visual. Add a complementary data summary.
// This also serves users on low-end devices where Recharts may not render well.

<section aria-label="NAV comparison results">
  {/* Recharts chart */}
  <div aria-hidden="true">
    <NavChart data={chartData} />
  </div>

  {/* Screen-reader accessible summary */}
  <div className="sr-only" aria-live="polite">
    {`Comparing ${fundName}: Direct plan NAV today is ₹${directNAVToday.toFixed(4)},
      Regular plan NAV is ₹${regularNAVToday.toFixed(4)}.
      The gap per unit is ₹${gapPerUnit.toFixed(4)}.
      Data covers ${startDateLabel} to ${endDateLabel}.`}
  </div>

  {/* Visible data table — shown on request or below chart */}
  <details>
    <summary className="text-sm text-muted-foreground cursor-pointer">
      View data table
    </summary>
    <table>
      <caption className="sr-only">Historical NAV comparison for {fundName}</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Direct NAV (₹)</th>
          <th scope="col">Regular NAV (₹)</th>
          <th scope="col">Gap (₹)</th>
        </tr>
      </thead>
      <tbody>
        {/* Sampled rows — not every daily point */}
      </tbody>
    </table>
  </details>
</section>
```

Never mark the chart container with `role="img"` and a one-line alt. The data behind it is complex — give access to the actual data.

---

## Form Accessibility

```tsx
// Fund search
<div>
  <Label htmlFor="fund-search">Fund name</Label>
  <Input
    id="fund-search"
    type="search"
    autoComplete="off"
    aria-label="Search for a mutual fund"
    aria-describedby="fund-search-hint"
    aria-expanded={isOpen}
    aria-haspopup="listbox"
    aria-autocomplete="list"
    aria-controls="fund-search-results"
  />
  <p id="fund-search-hint" className="text-xs text-muted-foreground mt-1">
    Type a fund name like "Mirae Asset Large Cap" or "Axis Bluechip"
  </p>
</div>

// Search results dropdown
<ul
  id="fund-search-results"
  role="listbox"
  aria-label="Fund search results"
>
  {results.map((result, i) => (
    <li
      key={result.schemeCode}
      role="option"
      aria-selected={selectedIndex === i}
      id={`fund-option-${result.schemeCode}`}
    >
      {result.displayName}
    </li>
  ))}
</ul>
```

```tsx
// Investment amount input
<div>
  <Label htmlFor="investment-amount">Investment amount (optional)</Label>
  <div className="relative">
    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden="true">₹</span>
    <Input
      id="investment-amount"
      type="number"
      min="0"
      inputMode="numeric"
      className="pl-7"
      aria-describedby="investment-amount-hint"
      placeholder="e.g. 100000"
    />
  </div>
  <p id="investment-amount-hint" className="text-xs text-muted-foreground mt-1">
    Enter the amount you invested in the Regular plan. Leave blank to see only the NAV chart.
  </p>
</div>
```

---

## Dynamic Content

When the chart loads or the rupee gap is calculated, screen readers must be notified.

```tsx
// Loading state announcement
<div role="status" aria-live="polite" aria-atomic="true">
  {isLoadingNav && <span className="sr-only">Loading NAV data for {fundName}</span>}
  {navError && <span className="sr-only">Error loading NAV data. {navError}</span>}
  {navLoaded && <span className="sr-only">NAV data loaded. Chart is ready.</span>}
</div>

// Rupee gap announcement
<div aria-live="polite" aria-atomic="true">
  {rupeeGap !== null && (
    <p className="sr-only">
      {`Result: if you had invested ₹${investmentAmount} in the Direct plan on ${startDateLabel},
        you would have ₹${formatRupees(rupeeGap)} more today.`}
    </p>
  )}
</div>
```

---

## Keyboard Navigation

Every interactive element must be reachable and operable by keyboard.

```
Tab / Shift+Tab    → Move between focusable elements
Enter              → Select a fund from autocomplete results
Arrow keys         → Move up/down in the autocomplete results list
Escape             → Close the autocomplete dropdown
```

```tsx
// Keyboard handling in the autocomplete list
const handleKeyDown = (e: React.KeyboardEvent) => {
  switch (e.key) {
    case 'ArrowDown':
      e.preventDefault()
      setSelectedIndex(i => Math.min(i + 1, results.length - 1))
      break
    case 'ArrowUp':
      e.preventDefault()
      setSelectedIndex(i => Math.max(i - 1, 0))
      break
    case 'Enter':
      e.preventDefault()
      if (results[selectedIndex]) handleSelect(results[selectedIndex])
      break
    case 'Escape':
      setIsOpen(false)
      break
  }
}
```

Never use `tabindex > 0`. Tab order must follow the visual flow top to bottom.

---

## Color and Contrast

The two chart lines must be distinguishable by more than color alone.

```
Direct plan:   Primary color + solid line
Regular plan:  Muted color + dashed line (strokeDasharray="4 2")
```

This ensures color-blind users can distinguish them.

For error and warning states: always pair color with an icon and text. Never color alone.

Verify contrast for:
- Body text on background
- Muted text on background (this often fails — check specifically)
- Chart labels on chart background
- Input placeholder text

---

## Screen Reader Testing

Before shipping, test with VoiceOver (macOS) or NVDA (Windows):

- Page title is meaningful ("Direct vs Regular Plan Calculator — Compare your mutual fund")
- Fund search results are announced as the user types
- Chart summary is announced when data loads
- Rupee gap is announced when calculated
- Error messages are announced immediately

---

## Skip to Content

```tsx
// In layout.tsx — first focusable element
<a
  href="#main-content"
  className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-background focus:text-foreground focus:rounded-md focus:ring-2 focus:ring-ring"
>
  Skip to main content
</a>
<main id="main-content" tabIndex={-1}>
  {children}
</main>
```

---

## Heading Structure

```
h1  — "Direct vs Regular Plan Calculator" (one per page, always)
h2  — "NAV Comparison Chart", "Cost Calculator", "Forward Projection"
h3  — Sub-sections within those (if any)
```

The h1 should not be the tagline or description. It's the name of the tool.

---

## Phase Sign-off A11y Requirements

```
□ axe-core Playwright scan passes (zero violations)
□ Keyboard-only navigation works for full flow: search → select → enter amount → see result
□ Chart has accessible data summary or table
□ All inputs have associated labels
□ Dynamic content updates tested with VoiceOver
□ Color contrast checked for chart lines, labels, and all text
□ Skip-to-main link present and functional
```
