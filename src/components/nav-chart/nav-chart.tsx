'use client'

import { AreaChart, Area, XAxis, YAxis } from 'recharts'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { formatDate } from '@/lib/utils/format-date'
import type { NavPoint, SchemePair } from '@/types'

interface NavChartProps {
  navPoints: NavPoint[] | null
  isLoading: boolean
  error: string | null
  onRetry: () => void
  constraintDate: Date | null
  pair: SchemePair
}

export function NavChart({
  navPoints,
  isLoading,
  error,
  onRetry,
  constraintDate,
  pair,
}: NavChartProps) {
  if (isLoading) {
    return <Skeleton className="h-64 w-full" />
  }

  if (error || !navPoints) {
    return (
      <Alert variant="destructive">
        <AlertDescription>
          {error ?? 'Could not load NAV data.'}
          <button onClick={onRetry} className="ml-2 underline">
            Retry
          </button>
        </AlertDescription>
      </Alert>
    )
  }

  const chartData = navPoints.map((p) => ({
    date: formatDate(p.date),
    direct: p.directIndexed,
    regular: p.regularIndexed,
  }))

  // Show ~6 evenly spaced x-axis labels
  const tickInterval = Math.max(1, Math.floor(chartData.length / 6))
  const xTicks = chartData
    .filter((_, i) => i % tickInterval === 0)
    .map((d) => d.date)

  return (
    <div
      aria-label={`NAV comparison chart for ${pair.fundName}`}
      className="flex flex-col gap-3"
    >
      <div data-testid="nav-chart" className="w-full overflow-hidden">
        <div style={{ width: '100%', height: 260 }}>
          <AreaChart
            width={600}
            height={260}
            data={chartData}
            style={{ width: '100%' }}
          >
            <defs>
              <linearGradient id="directGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.15} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="regularGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f97316" stopOpacity={0.1} />
                <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="date"
              ticks={xTicks}
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
              axisLine={false}
              tickLine={false}
              dy={6}
            />
            <YAxis
              tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
              axisLine={false}
              tickLine={false}
              width={36}
              tickFormatter={(v) => `${v}`}
            />
            <Area
              type="monotone"
              dataKey="direct"
              stroke="#3b82f6"
              strokeWidth={2}
              fill="url(#directGrad)"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
            <Area
              type="monotone"
              dataKey="regular"
              stroke="#f97316"
              strokeWidth={2}
              fill="url(#regularGrad)"
              dot={false}
              activeDot={false}
              isAnimationActive={false}
            />
          </AreaChart>
        </div>

        {/* Custom legend */}
        <div className="flex items-center gap-4 mt-2 px-1">
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-blue-500" aria-hidden="true" />
            <span className="text-xs text-muted-foreground">Direct Plan</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full bg-orange-400" aria-hidden="true" />
            <span className="text-xs text-muted-foreground">Regular Plan</span>
          </div>
        </div>
      </div>

      {constraintDate && (
        <Alert className="mt-1">
          <AlertDescription>
            Direct plan data starts from {formatDate(constraintDate)}. Earlier Regular plan
            history is excluded from this comparison.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}