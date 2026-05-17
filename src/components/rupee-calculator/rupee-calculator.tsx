'use client'

import { useState, useMemo, useEffect } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
    const directFinal = Math.round(raw.directFinal)
    const regularFinal = Math.round(raw.regularFinal)
    return { ...raw, directFinal, regularFinal, gap: directFinal - regularFinal }
  }, [navPoints, investmentAmount, selectedPreset])

  return (
    <div data-testid="rupee-calculator" className="flex flex-col gap-4">
      {/* Amount input */}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="investment-amount">Investment amount</Label>
        <div className="relative flex items-center">
          <span
            aria-hidden="true"
            className="absolute left-3 text-sm text-muted-foreground select-none"
          >
            ₹
          </span>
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
            className="pl-7"
          />
        </div>
        <span id="investment-amount-hint" className="sr-only">
          Enter a whole number in rupees
        </span>
      </div>

      {/* Preset buttons */}
      <div role="group" aria-label="Time period" className="flex gap-2">
        {PRESETS.map((preset) => (
          <Button
            key={preset}
            type="button"
            variant={selectedPreset === preset ? 'default' : 'outline'}
            size="sm"
            onClick={() => setSelectedPreset(preset)}
            aria-pressed={selectedPreset === preset}
          >
            {preset}
          </Button>
        ))}
      </div>

      {/* Overrun notice */}
      {result?.overrun && (
        <Alert>
          <AlertDescription>
            The selected period exceeds available data. Showing the full available history instead.
          </AlertDescription>
        </Alert>
      )}

      {/* Empty state */}
      {!investmentAmount && (
        <p data-testid="empty-state" className="text-sm text-muted-foreground">
          Enter an investment amount to see the rupee difference
        </p>
      )}

      {/* Error state */}
      {result && result.gap < 0 && (
        <Alert variant="destructive" data-testid="negative-gap-error">
          <AlertDescription>
            Unable to compute result: unexpected data quality issue.
          </AlertDescription>
        </Alert>
      )}

      {/* Result panel */}
      {result && result.gap >= 0 && (
        <Card data-testid="result-panel">
          <CardContent className="pt-4 flex flex-col gap-3">
            <p className="text-xs text-muted-foreground">
              {formatDate(result.effectiveStart)} – {formatDate(result.effectiveEnd)}
            </p>
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full bg-blue-500" aria-hidden="true" />
                  Direct plan
                </span>
                <span data-testid="direct-final" className="text-sm font-medium">
                  {formatRupees(result.directFinal)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground flex items-center gap-1.5">
                  <span className="inline-block h-2 w-2 rounded-full bg-orange-400" aria-hidden="true" />
                  Regular plan
                </span>
                <span data-testid="regular-final" className="text-sm font-medium">
                  {formatRupees(result.regularFinal)}
                </span>
              </div>
            </div>
            <div className="border-t pt-3">
              <p data-testid="gap" className="text-sm font-semibold text-green-600">
                You would have {formatRupees(result.gap)} more with the Direct plan
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}