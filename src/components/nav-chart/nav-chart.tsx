'use client'

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ReferenceArea,
} from 'recharts'
import { Skeleton } from '@/components/ui/skeleton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import type { NavPoint, SchemePair } from '@/types'

interface NavChartProps {
  navPoints: NavPoint[] | null
  isLoading: boolean
  error: string | null
  onRetry: () => void
  constraintDate: Date | null
  pair: SchemePair
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

interface ChartRow {
  date: string
  directIndexed: number
  regularIndexed: number
  directNav: number
  regularNav: number
}

interface TooltipPayloadItem {
  name: string
  value: number
  payload: ChartRow
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean
  payload?: TooltipPayloadItem[]
  label?: string
}) {
  if (!active || !payload || payload.length === 0) return null
  const direct = payload.find((p) => p.name === 'Direct Plan')
  const regular = payload.find((p) => p.name === 'Regular Plan')
  return (
    <div className="rounded border bg-white p-2 text-sm shadow">
      <p className="mb-1 font-medium">{label}</p>
      {direct && (
        <p className="text-blue-600">
          Direct: {direct.value.toFixed(1)} (NAV ₹{direct.payload.directNav.toFixed(2)})
        </p>
      )}
      {regular && (
        <p className="text-orange-500">
          Regular: {regular.value.toFixed(1)} (NAV ₹{regular.payload.regularNav.toFixed(2)})
        </p>
      )}
    </div>
  )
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
    directIndexed: p.directIndexed,
    regularIndexed: p.regularIndexed,
    directNav: p.directNav,
    regularNav: p.regularNav,
  }))

  // Gap shading: compute the y-range for the ReferenceArea fill between the two lines.
  // Recharts ReferenceArea can shade a fixed band; a custom SVG layer would be needed
  // for a dynamic gap. Use a per-point approach via the data itself with a thin band.
  const firstDate = chartData[0]?.date
  const lastDate = chartData[chartData.length - 1]?.date

  return (
    <div aria-label={`NAV comparison chart for ${pair.fundName}`}>
      <div data-testid="nav-chart">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={chartData}>
            <XAxis dataKey="date" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} />
            <Legend />
            {/* Gap shading between Direct and Regular (R17) */}
            {firstDate && lastDate && (
              <ReferenceArea
                x1={firstDate}
                x2={lastDate}
                y1={chartData.reduce((min, p) => Math.min(min, p.regularIndexed), Infinity)}
                y2={chartData.reduce((max, p) => Math.max(max, p.directIndexed), -Infinity)}
                fill="#3b82f6"
                fillOpacity={0.08}
              />
            )}
            <Tooltip
              trigger="click"
              content={<CustomTooltip />}
            />
            <Line
              type="monotone"
              dataKey="directIndexed"
              name="Direct Plan"
              stroke="#3b82f6"
              dot={false}
              strokeWidth={2}
            />
            <Line
              type="monotone"
              dataKey="regularIndexed"
              name="Regular Plan"
              stroke="#f97316"
              dot={false}
              strokeWidth={2}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {constraintDate && (
        <Alert className="mt-3">
          <AlertDescription>
            Direct plan data starts from {formatDate(constraintDate)}. Earlier Regular plan
            history is excluded from this comparison.
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
