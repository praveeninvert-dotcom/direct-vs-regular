'use client'

import { useState, useMemo, useEffect } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { formatRupees } from '@/lib/utils/format-currency'
import { formatDate } from '@/lib/utils/format-date'
import { calculateRupeeGap, type Preset } from '@/lib/calculator/rupee-gap'
import type { NavPoint } from '@/types'

const PRESETS: Preset[] = ['1Y', '3Y', '5Y', '10Y', 'Max']

const MAX_AMOUNT = 10_000_000

interface RupeeCalculatorProps {
  navPoints: NavPoint[] | null
}

export function RupeeCalculator({ navPoints }: RupeeCalculatorProps) {
  const [investmentAmount, setInvestmentAmount] = useState('')
  const [selectedPreset, setSelectedPreset] = useState<Preset>('Max')

  // Reset to defaults whenever the fund changes (identity signal: first date timestamp).
  const navPointsKey = navPoints?.[0]?.date.getTime() ?? null
  useEffect(() => {
    setInvestmentAmount('')
    setSelectedPreset('Max')
  }, [navPointsKey])

  const result = useMemo(() => {
    if (!navPoints || !investmentAmount) return null
    const amount = parseInt(investmentAmount, 10)
    if (!Number.isFinite(amount) || amount <= 0 || amount > MAX_AMOUNT) return null
    const raw = calculateRupeeGap(navPoints, amount, selectedPreset)
    if (!raw) return null
    // Round here so displayed values are arithmetically consistent:
    // gap = roundedDirect − roundedRegular, eliminating per-render rounding drift.
    const directFinal = Math.round(raw.directFinal)
    const regularFinal = Math.round(raw.regularFinal)
    return { ...raw, directFinal, regularFinal, gap: directFinal - regularFinal }
  }, [navPoints, investmentAmount, selectedPreset])

  return (
    <div data-testid="rupee-calculator">
      <div>
        <label htmlFor="investment-amount">Investment amount</label>
        <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
          <span aria-hidden="true">₹</span>
          <Input
            id="investment-amount"
            type="number"
            min="1"
            max={MAX_AMOUNT}
            step="1"
            inputMode="numeric"
            value={investmentAmount}
            onChange={(e) => setInvestmentAmount(e.target.value)}
            aria-describedby="investment-amount-hint"
            placeholder="e.g. 100000"
          />
        </div>
        <span id="investment-amount-hint" className="sr-only">
          Enter a whole number in rupees
        </span>
      </div>

      <div role="group" aria-label="Time period">
        {PRESETS.map((preset) => (
          <button
            key={preset}
            type="button"
            onClick={() => setSelectedPreset(preset)}
            aria-pressed={selectedPreset === preset}
          >
            {preset}
          </button>
        ))}
      </div>

      {/* Overrun notice — shown when selected preset exceeds available data */}
      {result?.overrun && (
        <Alert>
          <AlertDescription>
            The selected period exceeds available data. Showing the full available history instead.
          </AlertDescription>
        </Alert>
      )}

      {!investmentAmount && (
        <p data-testid="empty-state">
          Enter an investment amount to see the rupee difference
        </p>
      )}

      {result && result.gap < 0 && (
        <Alert variant="destructive" data-testid="negative-gap-error">
          <AlertDescription>
            Unable to compute result: unexpected data quality issue.
          </AlertDescription>
        </Alert>
      )}

      {result && result.gap >= 0 && (
        <div data-testid="result-panel">
          <p>
            {formatDate(result.effectiveStart)} – {formatDate(result.effectiveEnd)}
          </p>
          <p data-testid="direct-final">Direct plan: {formatRupees(result.directFinal)}</p>
          <p data-testid="regular-final">Regular plan: {formatRupees(result.regularFinal)}</p>
          <p data-testid="gap">
            You would have {formatRupees(result.gap)} more with the Direct plan
          </p>
        </div>
      )}
    </div>
  )
}
