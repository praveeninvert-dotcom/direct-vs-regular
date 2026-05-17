import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import Home from './page'

// Mock all three components to avoid Recharts/ResizeObserver jsdom crash
// and to keep page tests focused on state orchestration.
vi.mock('@/components/fund-search', () => ({
  FundSearch: ({ onPairSelect }: { onPairSelect: (pair: unknown) => void }) => (
    <div data-testid="fund-search">
      <button
        data-testid="select-fund"
        onClick={() =>
          onPairSelect({
            fundName: 'Mirae Asset Large Cap',
            directCode: 118989,
            regularCode: 118988,
            directSchemeName: 'Mirae Asset Large Cap - Direct',
            regularSchemeName: 'Mirae Asset Large Cap - Regular',
          })
        }
      >
        Select Fund
      </button>
      <button data-testid="clear-fund" onClick={() => onPairSelect(null)}>
        Clear
      </button>
    </div>
  ),
}))

vi.mock('@/components/nav-chart', () => ({
  NavChart: (props: Record<string, unknown>) => (
    <div
      data-testid="nav-chart"
      data-loading={String(props.isLoading)}
      data-error={String(props.error)}
    />
  ),
}))

vi.mock('@/components/rupee-calculator', () => ({
  RupeeCalculator: () => <div data-testid="rupee-calculator" />,
}))

vi.mock('@/hooks/use-nav-data', () => ({
  useNavData: vi.fn(() => ({
    navPoints: null,
    isLoading: false,
    error: null,
    retry: vi.fn(),
    constraintDate: null,
  })),
}))

import { useNavData } from '@/hooks/use-nav-data'
const mockUseNavData = vi.mocked(useNavData)

beforeEach(() => {
  vi.clearAllMocks()
  mockUseNavData.mockReturnValue({
    navPoints: null,
    isLoading: false,
    error: null,
    retry: vi.fn(),
    constraintDate: null,
  })
})

describe('Home page — empty state (AE1 / F1)', () => {
  it('FundSearch is in DOM on initial render', () => {
    render(<Home />)
    expect(screen.getByTestId('fund-search')).toBeInTheDocument()
  })

  it('welcome instruction is visible when no fund selected', () => {
    render(<Home />)
    expect(
      screen.getByText(/search for a fund above/i)
    ).toBeInTheDocument()
  })

  it('NavChart is NOT in DOM when no fund selected (R12)', () => {
    render(<Home />)
    expect(screen.queryByTestId('nav-chart')).toBeNull()
  })

  it('RupeeCalculator is NOT in DOM when no fund selected (R12)', () => {
    render(<Home />)
    expect(screen.queryByTestId('rupee-calculator')).toBeNull()
  })
})

describe('Home page — footer (AE4 / R2)', () => {
  it('footer disclaimer is visible before fund selection', () => {
    render(<Home />)
    expect(
      screen.getByText('Data from mfapi.in · Not financial advice.')
    ).toBeInTheDocument()
  })

  it('footer disclaimer is visible after fund selection', async () => {
    render(<Home />)
    await act(async () => {
      screen.getByTestId('select-fund').click()
    })
    expect(
      screen.getByText('Data from mfapi.in · Not financial advice.')
    ).toBeInTheDocument()
  })
})

describe('Home page — fund selected (AE2 / F2)', () => {
  it('welcome instruction disappears after selection (R8)', async () => {
    render(<Home />)
    await act(async () => {
      screen.getByTestId('select-fund').click()
    })
    expect(screen.queryByText(/search for a fund above/i)).toBeNull()
  })

  it('NavChart mounts after selection (R10)', async () => {
    render(<Home />)
    await act(async () => {
      screen.getByTestId('select-fund').click()
    })
    expect(screen.getByTestId('nav-chart')).toBeInTheDocument()
  })

  it('RupeeCalculator mounts after selection (R11)', async () => {
    render(<Home />)
    await act(async () => {
      screen.getByTestId('select-fund').click()
    })
    expect(screen.getByTestId('rupee-calculator')).toBeInTheDocument()
  })

  it('useNavData is called with the selected SchemePair (R9)', async () => {
    render(<Home />)
    await act(async () => {
      screen.getByTestId('select-fund').click()
    })
    expect(mockUseNavData).toHaveBeenLastCalledWith(
      expect.objectContaining({ directCode: 118989 })
    )
  })
})

describe('Home page — clear selection (AE3 / F3)', () => {
  it('NavChart unmounts after clear (R12)', async () => {
    render(<Home />)
    await act(async () => {
      screen.getByTestId('select-fund').click()
    })
    expect(screen.getByTestId('nav-chart')).toBeInTheDocument()

    await act(async () => {
      screen.getByTestId('clear-fund').click()
    })
    expect(screen.queryByTestId('nav-chart')).toBeNull()
  })

  it('RupeeCalculator unmounts after clear (R12)', async () => {
    render(<Home />)
    await act(async () => {
      screen.getByTestId('select-fund').click()
    })
    await act(async () => {
      screen.getByTestId('clear-fund').click()
    })
    expect(screen.queryByTestId('rupee-calculator')).toBeNull()
  })

  it('welcome instruction reappears after clear (R7)', async () => {
    render(<Home />)
    await act(async () => {
      screen.getByTestId('select-fund').click()
    })
    await act(async () => {
      screen.getByTestId('clear-fund').click()
    })
    expect(screen.getByText(/search for a fund above/i)).toBeInTheDocument()
  })
})

describe('Home page — useNavData called initially with null (R9)', () => {
  it('useNavData receives null on initial render', () => {
    render(<Home />)
    expect(mockUseNavData).toHaveBeenCalledWith(null)
  })
})
