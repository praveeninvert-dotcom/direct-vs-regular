import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { NavChart } from './nav-chart'
import type { NavPoint, SchemePair } from '@/types'

// Recharts internals (SVG paths, axis ticks, Tooltip DOM) are not tested
// per TESTING-STANDARDS.md — "test the data going in, not Recharts' output."

const mockPair: SchemePair = {
  fundName: 'Test Fund',
  directCode: 118989,
  regularCode: 118988,
  directSchemeName: 'Test Fund - Direct Plan - Growth',
  regularSchemeName: 'Test Fund - Growth Plan',
}

const mockNavPoints: NavPoint[] = [
  {
    date: new Date(Date.UTC(2013, 2, 1)),
    directNav: 10.0,
    regularNav: 9.5,
    directIndexed: 100.0,
    regularIndexed: 100.0,
  },
  {
    date: new Date(Date.UTC(2013, 11, 1)),
    directNav: 20.0,
    regularNav: 12.4,
    directIndexed: 200.0,
    regularIndexed: 130.53,
  },
]

const baseProps = {
  navPoints: mockNavPoints,
  isLoading: false,
  error: null,
  onRetry: vi.fn(),
  constraintDate: null,
  pair: mockPair,
}

describe('NavChart', () => {
  it('loading state: renders Skeleton; chart container absent', () => {
    render(<NavChart {...baseProps} navPoints={null} isLoading={true} />)
    expect(screen.getByTestId('skeleton')).toBeInTheDocument()
    expect(screen.queryByTestId('nav-chart')).not.toBeInTheDocument()
  })

  it('error state: renders error message and retry button; chart absent', () => {
    render(<NavChart {...baseProps} navPoints={null} error="fetch failed" />)
    expect(screen.getByText(/fetch failed/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument()
    expect(screen.queryByTestId('nav-chart')).not.toBeInTheDocument()
  })

  it('retry button calls onRetry once (covers AE1 component surface)', async () => {
    const onRetry = vi.fn()
    render(<NavChart {...baseProps} navPoints={null} error="oops" onRetry={onRetry} />)
    await userEvent.click(screen.getByRole('button', { name: /retry/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('chart present: data-testid="nav-chart" in DOM when navPoints has data', () => {
    render(<NavChart {...baseProps} />)
    expect(screen.getByTestId('nav-chart')).toBeInTheDocument()
  })

  // R12 — Legend line labels are Recharts SVG internals; ResponsiveContainer renders
  // with 0px width in jsdom. Verified by code review only (Legend component is present).

  it('constraint Alert shown with date string when constraintDate is set (covers AE4)', () => {
    const constraintDate = new Date(Date.UTC(2013, 2, 1))
    render(<NavChart {...baseProps} constraintDate={constraintDate} />)
    const alert = screen.getByRole('alert')
    expect(alert).toBeInTheDocument()
    expect(alert.textContent).toMatch(/2013/)
  })

  it('no constraint Alert when constraintDate is null (covers AE5)', () => {
    render(<NavChart {...baseProps} constraintDate={null} />)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
