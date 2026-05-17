import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { FundSearch } from './fund-search'

vi.mock('@/hooks/use-fund-search')
import { useFundSearch } from '@/hooks/use-fund-search'

const mockUseFundSearch = vi.mocked(useFundSearch)

const fakePair = {
  fundName: 'Mirae Asset Large Cap Fund',
  directCode: 118989,
  regularCode: 118988,
  directSchemeName: 'Mirae Asset Large Cap Fund - Direct Plan - Growth',
  regularSchemeName: 'Mirae Asset Large Cap Fund - Growth Plan',
}

const fakePair2 = {
  fundName: 'HDFC Top 100 Fund',
  directCode: 119598,
  regularCode: 119597,
  directSchemeName: 'HDFC Top 100 Fund - Direct Plan - Growth',
  regularSchemeName: 'HDFC Top 100 Fund - Growth Plan',
}

const fakePair3 = {
  fundName: 'Axis Bluechip Fund',
  directCode: 120503,
  regularCode: 120502,
  directSchemeName: 'Axis Bluechip Fund - Direct Plan - Growth',
  regularSchemeName: 'Axis Bluechip Fund - Growth Plan',
}

function defaultHookState(overrides = {}) {
  return {
    query: '',
    setQuery: vi.fn(),
    results: [],
    isSearching: false,
    searchError: null,
    selectPair: vi.fn(),
    selectedPair: null,
    isVerifying: false,
    verifyError: null,
    verifiedCategory: null,
    verifyingPair: null,
    clearSelection: vi.fn(),
    ...overrides,
  }
}

beforeEach(() => {
  vi.clearAllMocks()
})

// ── U4: search input + dropdown ───────────────────────────────────────────────

describe('FundSearch — search input + dropdown', () => {
  it('loading state: shows loading indicator; no result items (Covers R4)', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'mirae', isSearching: true })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    // Focus the input to open dropdown
    fireEvent.focus(screen.getByRole('combobox'))

    expect(screen.getByText('Searching…')).toBeInTheDocument()
    expect(screen.queryByRole('option')).toBeNull()
  })

  it('results state: each fund name appears as option (Covers R5)', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({
        query: 'mirae',
        isSearching: false,
        results: [fakePair, fakePair2],
      })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)
    fireEvent.focus(screen.getByRole('combobox'))

    const options = screen.getAllByRole('option')
    expect(options).toHaveLength(2)
    expect(options[0]).toHaveTextContent('Mirae Asset Large Cap Fund')
    expect(options[1]).toHaveTextContent('HDFC Top 100 Fund')
  })

  it('empty state: shows "No funds found" when query non-empty and no results (Covers R6, AE5)', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'xyz', isSearching: false, results: [] })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)
    fireEvent.focus(screen.getByRole('combobox'))

    expect(screen.getByText('No funds found')).toBeInTheDocument()
    expect(screen.queryByRole('option')).toBeNull()
  })

  it('search error state: Alert shown; dropdown absent (Covers R7, AE6)', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'mirae', searchError: 'Network error' })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)
    fireEvent.focus(screen.getByRole('combobox'))

    expect(screen.getByRole('alert')).toBeInTheDocument()
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('click outside closes dropdown', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'mirae', results: [fakePair] })
    )
    render(
      <div>
        <FundSearch onPairSelect={vi.fn()} />
        <button data-testid="outside">outside</button>
      </div>
    )
    fireEvent.focus(screen.getByRole('combobox'))
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    fireEvent.mouseDown(screen.getByTestId('outside'))
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('no listbox rendered when query is empty, even when input is focused', () => {
    mockUseFundSearch.mockReturnValue(defaultHookState())
    render(<FundSearch onPairSelect={vi.fn()} />)
    fireEvent.focus(screen.getByRole('combobox'))
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('onBlur on input closes the dropdown', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'mirae', results: [fakePair] })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)
    const input = screen.getByRole('combobox')
    fireEvent.focus(input)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
    fireEvent.blur(input)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('clicking a result calls selectPair with the correct SchemePair (Covers R8)', () => {
    const selectPair = vi.fn()
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'mirae', results: [fakePair, fakePair2], selectPair })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)
    fireEvent.focus(screen.getByRole('combobox'))

    fireEvent.pointerDown(screen.getAllByRole('option')[0])

    expect(selectPair).toHaveBeenCalledOnce()
    expect(selectPair).toHaveBeenCalledWith(fakePair)
  })
})

// ── U5: chip state machine ────────────────────────────────────────────────────

describe('FundSearch — chip state machine', () => {
  it('AE1: verifying chip shows fund name + spinner + "Verifying…"; no clear button; input hidden', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ isVerifying: true, verifyingPair: fakePair })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    expect(screen.getByText('Mirae Asset Large Cap Fund')).toBeInTheDocument()
    expect(screen.getByText('Verifying…')).toBeInTheDocument()
    expect(screen.queryByTestId('clear-button')).toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
  })

  it('AE2: confirmed chip shows fund name + Badge + clear button; no spinner', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({
        selectedPair: fakePair,
        isVerifying: false,
        verifyError: null,
        verifiedCategory: 'Large Cap Fund',
      })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    expect(screen.getByText('Mirae Asset Large Cap Fund')).toBeInTheDocument()
    expect(screen.getByTestId('fund-category-badge')).toHaveTextContent('Large Cap Fund')
    expect(screen.getByTestId('clear-button')).toBeInTheDocument()
    expect(screen.queryByText('Verifying…')).toBeNull()
  })

  it('AE3: when verifyError is set, chip is absent; input present; Alert shown', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ verifyError: 'Verification failed' })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    expect(screen.getByRole('combobox')).toBeInTheDocument()
    expect(screen.queryByTestId('clear-button')).toBeNull()
    expect(screen.getByRole('alert')).toHaveTextContent("Couldn't verify this fund")
  })

  it('AE4: clicking clear button calls clearSelection', () => {
    const clearSelection = vi.fn()
    mockUseFundSearch.mockReturnValue(
      defaultHookState({
        selectedPair: fakePair,
        isVerifying: false,
        verifyError: null,
        verifiedCategory: 'Large Cap Fund',
        clearSelection,
      })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    fireEvent.click(screen.getByTestId('clear-button'))

    expect(clearSelection).toHaveBeenCalledOnce()
  })

  it('AE7: clear button wrapper has p-3 padding class for 44px touch target', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({
        selectedPair: fakePair,
        isVerifying: false,
        verifyError: null,
      })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const clearBtn = screen.getByTestId('clear-button')
    const wrapper = clearBtn.parentElement!
    expect(wrapper.className).toContain('p-3')
  })

  it('AE8: long fund name span has truncate class and title attribute', () => {
    const longName = 'A'.repeat(50)
    mockUseFundSearch.mockReturnValue(
      defaultHookState({
        selectedPair: { ...fakePair, fundName: longName },
        isVerifying: false,
        verifyError: null,
      })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const nameSpan = screen.getByTitle(longName)
    expect(nameSpan.className).toContain('truncate')
    expect(nameSpan).toHaveAttribute('title', longName)
  })

  it('AE9: clear button has focus-visible ring classes', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({
        selectedPair: fakePair,
        isVerifying: false,
        verifyError: null,
      })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const clearBtn = screen.getByTestId('clear-button')
    expect(clearBtn.className).toContain('focus-visible:ring-2')
    expect(clearBtn.className).toContain('focus-visible:ring-ring')
  })

  it('verifying chip with null selectedPair shows spinner and empty name without crashing', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ isVerifying: true, selectedPair: null })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)
    expect(screen.queryByRole('combobox')).toBeNull()
    expect(screen.getByText('Verifying…')).toBeInTheDocument()
    expect(screen.queryByTestId('clear-button')).toBeNull()
  })

  it('onPairSelect is called exactly once when selectedPair transitions from null to a value', () => {
    const onPairSelect = vi.fn()
    // Start with no selectedPair
    mockUseFundSearch.mockReturnValue(defaultHookState())
    const { rerender } = render(<FundSearch onPairSelect={onPairSelect} />)

    expect(onPairSelect).not.toHaveBeenCalled()

    // Transition to confirmed
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ selectedPair: fakePair })
    )
    rerender(<FundSearch onPairSelect={onPairSelect} />)
    expect(onPairSelect).toHaveBeenCalledOnce()
    expect(onPairSelect).toHaveBeenCalledWith(fakePair)

    // Re-render again — should NOT call again
    rerender(<FundSearch onPairSelect={onPairSelect} />)
    expect(onPairSelect).toHaveBeenCalledOnce()
  })

  it('onPairSelect(null) is called exactly once when selectedPair transitions from a value to null (clear path)', () => {
    const onPairSelect = vi.fn()
    // Start confirmed
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ selectedPair: fakePair })
    )
    const { rerender } = render(<FundSearch onPairSelect={onPairSelect} />)

    // Transition to cleared — prev !== null && selectedPair === null branch
    mockUseFundSearch.mockReturnValue(defaultHookState({ selectedPair: null }))
    rerender(<FundSearch onPairSelect={onPairSelect} />)
    expect(onPairSelect).toHaveBeenCalledWith(null)

    // Re-render again — should NOT call again
    const callCount = onPairSelect.mock.calls.length
    rerender(<FundSearch onPairSelect={onPairSelect} />)
    expect(onPairSelect.mock.calls.length).toBe(callCount)
  })
})

// ── U6: keyboard navigation + ARIA ───────────────────────────────────────────

describe('FundSearch — keyboard navigation + ARIA', () => {
  it('Enter key with focusedIndex === -1 (no item focused) is a no-op', () => {
    const selectPair = vi.fn()
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'fund', results: [fakePair], selectPair })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)
    const input = screen.getByRole('combobox')
    fireEvent.focus(input)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(selectPair).not.toHaveBeenCalled()
  })

  it('AE10: ArrowDown twice sets focusedIndex=1; aria-activedescendant matches; Enter selects', async () => {
    const selectPair = vi.fn()
    mockUseFundSearch.mockReturnValue(
      defaultHookState({
        query: 'fund',
        results: [fakePair, fakePair2, fakePair3],
        selectPair,
      })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })

    expect(input).toHaveAttribute(
      'aria-activedescendant',
      `fund-option-${fakePair2.directCode}`
    )

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(selectPair).toHaveBeenCalledWith(fakePair2)
  })

  it('ArrowDown at last item stays on last item (boundary clamp)', async () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'fund', results: [fakePair, fakePair2] })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)

    // Go past end
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowDown' })

    expect(input).toHaveAttribute(
      'aria-activedescendant',
      `fund-option-${fakePair2.directCode}`
    )
  })

  it('ArrowUp at index 0 stays at 0 (clamp)', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'fund', results: [fakePair, fakePair2] })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)

    fireEvent.keyDown(input, { key: 'ArrowDown' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })
    fireEvent.keyDown(input, { key: 'ArrowUp' })

    expect(input).toHaveAttribute(
      'aria-activedescendant',
      `fund-option-${fakePair.directCode}`
    )
  })

  it('ArrowUp when focusedIndex is -1 is a no-op', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'fund', results: [fakePair] })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)

    fireEvent.keyDown(input, { key: 'ArrowUp' })
    expect(input).not.toHaveAttribute('aria-activedescendant')
  })

  it('Escape closes dropdown; re-focus does not reopen; query change reopens', () => {
    const setQuery = vi.fn()
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'fund', results: [fakePair], setQuery })
    )
    const { rerender } = render(<FundSearch onPairSelect={vi.fn()} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)
    expect(screen.getByRole('listbox')).toBeInTheDocument()

    fireEvent.keyDown(input, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()

    // Re-focus: still closed (dismissed)
    fireEvent.focus(input)
    expect(screen.queryByRole('listbox')).toBeNull()

    // Query changes: dismissed resets, dropdown reopens on next focus
    fireEvent.blur(input)
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'fund2', results: [fakePair], setQuery })
    )
    rerender(<FundSearch onPairSelect={vi.fn()} />)
    // effect fires after rerender, resetting dismissed.current = false
    // blur+focus ensures a state change (inputFocused false→true) drives the re-render
    fireEvent.focus(input)
    expect(screen.getByRole('listbox')).toBeInTheDocument()
  })

  it('aria-expanded is true when dropdown open, false when closed', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'fund', results: [fakePair] })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const input = screen.getByRole('combobox')
    expect(input).toHaveAttribute('aria-expanded', 'false')

    fireEvent.focus(input)
    expect(input).toHaveAttribute('aria-expanded', 'true')
  })

  it('aria-activedescendant is absent when no item is keyboard-focused', () => {
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ query: 'fund', results: [fakePair] })
    )
    render(<FundSearch onPairSelect={vi.fn()} />)

    const input = screen.getByRole('combobox')
    fireEvent.focus(input)

    expect(input).not.toHaveAttribute('aria-activedescendant')
  })

  it('AE11: chip container has aria-live="polite"; verify error Alert has role="alert"', () => {
    // Chip view with aria-live
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ isVerifying: true, selectedPair: fakePair })
    )
    const { rerender } = render(<FundSearch onPairSelect={vi.fn()} />)

    const chipContainer = screen.getByText('Verifying…').closest('[aria-live]')
    expect(chipContainer).toHaveAttribute('aria-live', 'polite')

    // Verify error with role=alert
    mockUseFundSearch.mockReturnValue(
      defaultHookState({ verifyError: 'Failed' })
    )
    rerender(<FundSearch onPairSelect={vi.fn()} />)
    expect(screen.getByRole('alert')).toBeInTheDocument()
  })
})
