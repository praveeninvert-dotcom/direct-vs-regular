# Security Standards — Direct vs Regular Plan Calculator
# No auth. No backend. No database. Security surface is minimal but real.

---

## What the Security Surface Actually Is

This tool has no login, no server, no database. The threat model is narrow:

```
1. User data privacy      — investment amount and dates must never leave the browser
2. mfapi dependency risk  — we call a community-maintained third-party API
3. XSS                    — user inputs are rendered to the DOM via React (safe by default)
4. Supply chain           — npm dependencies can introduce malicious code
5. Content integrity      — financial numbers must be what the calculation says, not manipulable
```

There is no auth to implement. There is no SQL injection surface. There are no session tokens.
The standards below are what actually applies.

---

## User Data Privacy

**The investment amount and start date the user enters must never leave the browser.**

```typescript
// CORRECT: Local state only
const [investmentAmount, setInvestmentAmount] = useState('')

// NEVER: Sending user inputs to any external service
fetch('/api/track', { body: JSON.stringify({ amount, fundCode }) })  // NEVER
```

No analytics events should include investment amounts, fund selections, or dates.
If analytics are added later, they must be aggregate-only (page views, not user inputs).

No localStorage keys should contain user-entered financial data — only NAV data from mfapi.

---

## mfapi Dependency

mfapi.in is a community-maintained free API. It has no SLA and could:
- Return malformed data
- Go offline
- Change response shape without notice

Mitigations:
```typescript
// 1. Always validate response shape before use
if (!Array.isArray(data)) throw new Error('Unexpected mfapi response')
if (typeof data[0]?.nav !== 'string') throw new Error('NAV field missing or wrong type')

// 2. Parse numbers explicitly — never trust string-to-number coercion silently
const nav = parseFloat(point.nav)
if (isNaN(nav)) throw new Error(`Invalid NAV value: ${point.nav}`)

// 3. Cache on first successful fetch so the tool still works if mfapi goes down
setCachedNav(schemeCode, data)
```

---

## XSS

React escapes DOM content by default. Maintain that.

```typescript
// SAFE — React escapes this
<div>{fundName}</div>

// NEVER — bypasses React's escaping
<div dangerouslySetInnerHTML={{ __html: fundName }} />
```

Fund names from mfapi should never be injected as raw HTML.

---

## Content Security Policy

Add to `next.config.js`:

```javascript
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Content-Security-Policy',
    value: [
      "default-src 'self'",
      "connect-src 'self' https://api.mfapi.in",   // Only mfapi external calls
      "script-src 'self' 'unsafe-inline'",          // Next.js requires this
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data:",
    ].join('; ')
  },
]

module.exports = {
  async headers() {
    return [{ source: '/(.*)', headers: securityHeaders }]
  },
}
```

---

## Environment Variables

This project has no secrets. There are no API keys — mfapi is unauthenticated.

If anything is added to `.env` in future, the standard rules apply:
- Never commit real values
- Never use `NEXT_PUBLIC_` prefix for anything sensitive
- `.env.example` committed, `.env` gitignored

---

## npm Dependencies

Keep dependencies minimal. This tool needs:
- Next.js, React, TypeScript
- Tailwind + shadcn/ui
- Recharts
- Testing tools (dev only)

Every additional dependency is a supply chain risk. If something can be done in ~10 lines of vanilla code, don't add a package for it.

Run `npm audit` before shipping. Address critical and high severity findings.

---

## Financial Display Integrity

The rupee gap number must exactly reflect the calculation. No rounding that misleads.

```typescript
// Display: round to nearest rupee for readability
const displayGap = Math.round(rupeeGap)

// But always calculate with full float precision
// Never round intermediate values — only round the final display value

// Always label projections as estimates
// "Estimated additional cost over 10 years: ₹X (based on current TER difference)"
// Never: "You will lose ₹X"
```

---

## Security Checklist (Before Shipping)

```
□ No user inputs are sent to any external endpoint
□ mfapi responses are validated before use (type + shape check)
□ NAV values are parsed as floats with NaN checks
□ No dangerouslySetInnerHTML anywhere
□ CSP header restricts external connections to mfapi only
□ npm audit passes (no critical/high findings)
□ No API keys or secrets in codebase or commit history
□ localStorage only contains mfapi NAV data, never user financial inputs
```
