'use client'

import { useState } from 'react'
import { FundSearch } from '@/components/fund-search'
import { NavChart } from '@/components/nav-chart'
import { RupeeCalculator } from '@/components/rupee-calculator'
import { useNavData } from '@/hooks/use-nav-data'
import type { SchemePair } from '@/types'

export default function Home() {
  const [selectedPair, setSelectedPair] = useState<SchemePair | null>(null)

  const { navPoints, isLoading, error, retry, constraintDate } =
    useNavData(selectedPair)

  return (
    <main className="min-h-screen bg-background">
      <div className="container mx-auto px-4 sm:px-6 max-w-2xl py-8 flex flex-col gap-6">
        <header>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Direct vs Regular
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            See how much you&apos;d have saved in a Direct plan over time.
          </p>
        </header>

        <FundSearch onPairSelect={setSelectedPair} />

        <div aria-live="polite">
          {selectedPair !== null ? (
            <div className="flex flex-col gap-6">
              <NavChart
                navPoints={navPoints}
                isLoading={isLoading}
                error={error}
                onRetry={retry}
                constraintDate={constraintDate}
                pair={selectedPair}
              />
              <RupeeCalculator navPoints={navPoints} />
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Search for a fund above to see the Direct vs Regular comparison.
            </p>
          )}
        </div>
      </div>

      <footer className="border-t border-border py-4 mt-8">
        <div className="container mx-auto px-4 sm:px-6 max-w-2xl">
          <p className="text-xs text-muted-foreground">
            Data from mfapi.in · Not financial advice.
          </p>
        </div>
      </footer>
    </main>
  )
}
