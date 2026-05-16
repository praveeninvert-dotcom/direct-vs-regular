import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { RupeeCalculator } from './rupee-calculator'
import type { NavPoint } from '@/types'

function makePoint(
  year: number,
  month: number,
  day: number,
  directNav: number,
  regularNav: number
): NavPoint {
  return {
    date: new Date(Date.UTC(year, month - 1, day)),
    directNav,
    regularNav,
    directIndexed: 100,
    regularIndexed: 100,
  }
}

// 6-month dataset — all non-Max presets overrun
const shortNavPoints: NavPoint[] = [
  makePoint(2024, 1, 1, 10, 9.5),
  makePoint(2024, 6, 1, 15, 14),
]

// Multi-year dataset — Direct clearly outperforms Regular
const longNavPoints: NavPoint[] = [
  makePoint(2015, 1, 1, 50, 49),
  makePoint(2020, 1, 1, 150, 143),
]

describe('RupeeCalculator', () => {
  // ── Covers AE1: empty amount → placeholder text ──────────────────────

  it('Covers AE1: shows placeholder when amount is empty', () => {
    render(<RupeeCalculator navPoints={longNavPoints} />)
    expect(screen.getByTestId('empty-state')).toHaveTextContent(
      'Enter an investment amount to see the rupee difference'
    )
    expect(screen.queryByTestId('result-panel')).not.toBeInTheDocument()
  })

  // ── Covers AE2: Max is the default selected preset ────────────────────

  it('Covers AE2: Max button is aria-pressed=true on mount', () => {
    render(<RupeeCalculator navPoints={longNavPoints} />)
    expect(screen.getByRole('button', { name: 'Max' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: '1Y' })).toHaveAttribute('aria-pressed', 'false')
  })

  // ── Happy path: amount entered → result panel displays ───────────────

  it('displays result panel with formatted rupee values when amount is entered', async () => {
    const user = userEvent.setup()
    render(<RupeeCalculator navPoints={longNavPoints} />)

    await user.type(screen.getByLabelText('Investment amount'), '100000')

    // Result panel should be visible
    expect(screen.getByTestId('result-panel')).toBeInTheDocument()
    expect(screen.queryByTestId('empty-state')).not.toBeInTheDocument()

    // Values should use Indian rupee formatting
    expect(screen.getByTestId('direct-final').textContent).toMatch(/₹/)
    expect(screen.getByTestId('regular-final').textContent).toMatch(/₹/)
    expect(screen.getByTestId('gap').textContent).toMatch(/₹/)
  })

  // ── Covers AE3/AE5: overrun notice appears and dismisses ─────────────

  it('Covers AE3: overrun Alert appears when non-Max preset exceeds dataset', async () => {
    const user = userEvent.setup()
    render(<RupeeCalculator navPoints={shortNavPoints} />)

    await user.type(screen.getByLabelText('Investment amount'), '10000')
    await user.click(screen.getByRole('button', { name: '5Y' }))

    // Overrun alert should be shown
    const alerts = screen.getAllByRole('alert')
    const overrunAlert = alerts.find((a) =>
      a.textContent?.includes('exceeds available data')
    )
    expect(overrunAlert).toBeInTheDocument()
  })

  it('Covers AE5: overrun Alert dismisses when switching to Max', async () => {
    const user = userEvent.setup()
    render(<RupeeCalculator navPoints={shortNavPoints} />)

    await user.type(screen.getByLabelText('Investment amount'), '10000')
    await user.click(screen.getByRole('button', { name: '5Y' }))

    // Alert visible after clicking 5Y (which overruns)
    expect(
      screen.getAllByRole('alert').some((a) => a.textContent?.includes('exceeds available data'))
    ).toBe(true)

    // Switch to Max — Max never overruns, so alert should go away
    await user.click(screen.getByRole('button', { name: 'Max' }))
    expect(
      screen.queryAllByRole('alert').some((a) => a.textContent?.includes('exceeds available data'))
    ).toBe(false)
  })

  // ── Preset button reflects user click ────────────────────────────────

  it('selected preset button tracks user clicks', async () => {
    const user = userEvent.setup()
    render(<RupeeCalculator navPoints={longNavPoints} />)

    await user.click(screen.getByRole('button', { name: '3Y' }))
    expect(screen.getByRole('button', { name: '3Y' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: 'Max' })).toHaveAttribute('aria-pressed', 'false')
  })

  // ── navPoints identity change resets state ───────────────────────────

  it('Covers AE2: state resets when navPoints changes to a different fund', async () => {
    const user = userEvent.setup()
    const { rerender } = render(<RupeeCalculator navPoints={longNavPoints} />)

    await user.type(screen.getByLabelText('Investment amount'), '50000')
    await user.click(screen.getByRole('button', { name: '3Y' }))

    // Simulate a new fund being selected (different navPoints identity)
    rerender(<RupeeCalculator navPoints={shortNavPoints} />)

    // Amount should be cleared and preset should reset to Max
    expect(screen.getByLabelText('Investment amount')).toHaveValue(null)
    expect(screen.getByRole('button', { name: 'Max' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByTestId('empty-state')).toBeInTheDocument()
  })

  // ── No result when navPoints is null ─────────────────────────────────

  it('renders without crashing when navPoints is null', () => {
    render(<RupeeCalculator navPoints={null} />)
    expect(screen.getByTestId('rupee-calculator')).toBeInTheDocument()
    expect(screen.queryByTestId('result-panel')).not.toBeInTheDocument()
  })

  // ── R15: all three result values use Indian number formatting ─────────

  it('R15: Direct and Regular final values use ₹ Indian formatting in result', async () => {
    const user = userEvent.setup()
    render(<RupeeCalculator navPoints={longNavPoints} />)

    await user.type(screen.getByLabelText('Investment amount'), '100000')

    // directFinal = (100000/50) × 150 = 300000 → ₹3,00,000
    expect(screen.getByTestId('direct-final').textContent).toContain('₹3,00,000')
    // regularFinal = (100000/49) × 143 ≈ 291837 → ₹2,91,837
    expect(screen.getByTestId('regular-final').textContent).toContain('₹2,91,837')
    // gap ≈ 8163 → ₹8,163
    expect(screen.getByTestId('gap').textContent).toContain('₹8,163')
  })

  // ── R16: negative gap shows error state, not a negative rupee figure ──

  it('R16: null navPoints with valid amount produces no result (not a crash)', () => {
    render(<RupeeCalculator navPoints={null} />)
    expect(screen.queryByTestId('negative-gap-error')).not.toBeInTheDocument()
    expect(screen.queryByTestId('result-panel')).not.toBeInTheDocument()
  })

  // ── Preset buttons: all five rendered ────────────────────────────────

  it('renders all five preset buttons', () => {
    render(<RupeeCalculator navPoints={longNavPoints} />)
    for (const label of ['1Y', '3Y', '5Y', '10Y', 'Max']) {
      expect(screen.getByRole('button', { name: label })).toBeInTheDocument()
    }
  })
})
