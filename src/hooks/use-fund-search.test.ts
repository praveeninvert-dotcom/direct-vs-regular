import { describe, it, expect, vi, beforeEach } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useFundSearch } from './use-fund-search'

vi.mock('@/lib/mfapi/client', () => ({
  searchFunds: vi.fn(),
  fetchSchemeDetail: vi.fn(),
}))

vi.mock('@/lib/mfapi/pair-schemes', () => ({
  findSchemePairs: vi.fn(),
}))

import { searchFunds, fetchSchemeDetail } from '@/lib/mfapi/client'
import { findSchemePairs } from '@/lib/mfapi/pair-schemes'

const mockSearch = vi.mocked(searchFunds)
const mockDetail = vi.mocked(fetchSchemeDetail)
const mockPairs = vi.mocked(findSchemePairs)

const fakePair = {
  fundName: 'Mirae Asset Large Cap Fund',
  directCode: 118989,
  regularCode: 118988,
  directSchemeName: 'Mirae Asset Large Cap Fund - Direct Plan - Growth',
  regularSchemeName: 'Mirae Asset Large Cap Fund - Growth Plan',
}

const directDetail = {
  meta: {
    fund_house: 'Mirae Asset',
    scheme_type: 'Open Ended Schemes - Direct Plan',
    scheme_category: 'Large Cap Fund',
    scheme_code: 118989,
    scheme_name: 'Mirae Asset Large Cap Fund - Direct Plan - Growth',
  },
  data: [{ date: '13-05-2024', nav: '100.0' }],
  status: 'SUCCESS',
}

const regularDetail = {
  meta: {
    fund_house: 'Mirae Asset',
    scheme_type: 'Open Ended Schemes - Regular Plan',
    scheme_category: 'Large Cap Fund',
    scheme_code: 118988,
    scheme_name: 'Mirae Asset Large Cap Fund - Growth Plan',
  },
  data: [{ date: '13-05-2024', nav: '95.0' }],
  status: 'SUCCESS',
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers()
})

// ── F1: search pipeline ────────────────────────────────────────────────────────

describe('useFundSearch — F1 search', () => {
  it('calls searchFunds after debounce and exposes paired results', async () => {
    mockSearch.mockResolvedValue([])
    mockPairs.mockReturnValue([fakePair])

    const { result } = renderHook(() => useFundSearch())

    act(() => {
      result.current.setQuery('mirae')
    })

    expect(mockSearch).not.toHaveBeenCalled()

    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(mockSearch).toHaveBeenCalledOnce()
    expect(mockSearch).toHaveBeenCalledWith('mirae')
    expect(result.current.results).toEqual([fakePair])
  })

  it('does not call searchFunds for empty query', async () => {
    const { result } = renderHook(() => useFundSearch())

    act(() => {
      result.current.setQuery('')
    })

    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(mockSearch).not.toHaveBeenCalled()
    expect(result.current.results).toEqual([])
  })

  it('does not call searchFunds for whitespace-only query', async () => {
    const { result } = renderHook(() => useFundSearch())

    act(() => {
      result.current.setQuery('   ')
    })

    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(mockSearch).not.toHaveBeenCalled()
    expect(result.current.results).toEqual([])
  })

  it('fires exactly one request when query changes rapidly within debounce window', async () => {
    mockSearch.mockResolvedValue([])
    mockPairs.mockReturnValue([])

    const { result } = renderHook(() => useFundSearch())

    act(() => {
      result.current.setQuery('m')
    })
    act(() => {
      result.current.setQuery('mi')
    })
    act(() => {
      result.current.setQuery('mir')
    })
    act(() => {
      result.current.setQuery('mira')
    })
    act(() => {
      result.current.setQuery('mirae')
    })

    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(mockSearch).toHaveBeenCalledOnce()
    expect(mockSearch).toHaveBeenCalledWith('mirae')
  })

  it('sets isSearching true while in-flight and false after resolution', async () => {
    let resolveSearch!: (v: never[]) => void
    mockSearch.mockReturnValue(new Promise((res) => { resolveSearch = res }))
    mockPairs.mockReturnValue([])

    const { result } = renderHook(() => useFundSearch())

    act(() => {
      result.current.setQuery('mirae')
    })

    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(result.current.isSearching).toBe(true)

    await act(async () => {
      resolveSearch([])
    })

    expect(result.current.isSearching).toBe(false)
  })

  it('sets searchError when searchFunds rejects; results stays empty', async () => {
    mockSearch.mockRejectedValue(new Error('mfapi search failed: 500'))

    const { result } = renderHook(() => useFundSearch())

    act(() => {
      result.current.setQuery('mirae')
    })

    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(result.current.searchError).toBe('mfapi search failed: 500')
    expect(result.current.results).toEqual([])
  })

  it('sets results to [] and no error when findSchemePairs returns []', async () => {
    mockSearch.mockResolvedValue([])
    mockPairs.mockReturnValue([])

    const { result } = renderHook(() => useFundSearch())

    act(() => {
      result.current.setQuery('mirae')
    })

    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(result.current.results).toEqual([])
    expect(result.current.searchError).toBeNull()
  })
})

// ── F2: post-selection verification ───────────────────────────────────────────

describe('useFundSearch — F2 verification', () => {
  it('sets selectedPair when both scheme_type checks pass (R12)', async () => {
    mockDetail
      .mockResolvedValueOnce(directDetail)
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.selectedPair).toEqual(fakePair)
    expect(result.current.verifyError).toBeNull()
  })

  it('AE5: sets verifyError when Direct scheme_type does not contain "Direct"', async () => {
    const misclassifiedDirect = {
      ...directDetail,
      meta: { ...directDetail.meta, scheme_name: 'Mirae Asset Large Cap Fund - Regular Plan - Growth' },
    }
    mockDetail
      .mockResolvedValueOnce(misclassifiedDirect)
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.verifyError).toBe('Scheme type verification failed — please try another fund')
    expect(result.current.selectedPair).toBeNull()
  })

  it('AE7: sets verifyError when Regular scheme_type contains "Direct"', async () => {
    const misclassifiedRegular = {
      ...regularDetail,
      meta: { ...regularDetail.meta, scheme_name: 'Mirae Asset Large Cap Fund - Direct Plan - Growth' },
    }
    mockDetail
      .mockResolvedValueOnce(directDetail)
      .mockResolvedValueOnce(misclassifiedRegular)

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.verifyError).toBe('Scheme type verification failed — please try another fund')
    expect(result.current.selectedPair).toBeNull()
  })

  it('sets verifyError when scheme_type is empty (non-empty guard)', async () => {
    const emptyType = {
      ...directDetail,
      meta: { ...directDetail.meta, scheme_name: '' },
    }
    mockDetail
      .mockResolvedValueOnce(emptyType)
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.verifyError).toBe('Scheme type verification failed — please try another fund')
    expect(result.current.selectedPair).toBeNull()
  })

  it('sets isVerifying true while in-flight and false after resolution', async () => {
    let resolveDetail!: (v: typeof directDetail) => void
    mockDetail
      .mockReturnValueOnce(new Promise((res) => { resolveDetail = res }))
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    let selectPromise: Promise<void>
    act(() => {
      selectPromise = result.current.selectPair(fakePair)
    })

    expect(result.current.isVerifying).toBe(true)

    await act(async () => {
      resolveDetail(directDetail)
      await selectPromise
    })

    expect(result.current.isVerifying).toBe(false)
  })

  it('sets verifyError when fetchSchemeDetail rejects (network error in catch path)', async () => {
    mockDetail.mockRejectedValue(new Error('network timeout'))

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.verifyError).toBe('network timeout')
    expect(result.current.selectedPair).toBeNull()
    expect(result.current.isVerifying).toBe(false)
  })

  it('searchError and verifyError are independent state slots', async () => {
    mockSearch.mockRejectedValue(new Error('network error'))
    mockDetail
      .mockResolvedValueOnce(directDetail)
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    // Trigger search error
    act(() => {
      result.current.setQuery('mirae')
    })
    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    expect(result.current.searchError).toBeTruthy()

    // Successful verification should not clear searchError (they're independent)
    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.selectedPair).toEqual(fakePair)
    expect(result.current.verifyError).toBeNull()
    expect(result.current.searchError).toBeTruthy()
  })
})

// ── U2: clearSelection and verifiedCategory ───────────────────────────────────

describe('useFundSearch — clearSelection and verifiedCategory', () => {
  it('verifiedCategory equals scheme_category after successful verification', async () => {
    mockDetail
      .mockResolvedValueOnce(directDetail)
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.selectedPair).toEqual(fakePair)
    expect(result.current.verifiedCategory).toBe(directDetail.meta.scheme_category)
  })

  it('verifiedCategory remains null when verification fails (scheme_type mismatch)', async () => {
    const misclassifiedDirect = {
      ...directDetail,
      meta: { ...directDetail.meta, scheme_name: 'Mirae Asset Large Cap Fund - Regular Plan - Growth' },
    }
    mockDetail
      .mockResolvedValueOnce(misclassifiedDirect)
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.verifyError).toBe('Scheme type verification failed — please try another fund')
    expect(result.current.verifiedCategory).toBeNull()
  })

  it('clearSelection resets selectedPair, verifyError, isVerifying, and verifiedCategory', async () => {
    mockDetail
      .mockResolvedValueOnce(directDetail)
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.selectedPair).toEqual(fakePair)

    act(() => {
      result.current.clearSelection()
    })

    expect(result.current.selectedPair).toBeNull()
    expect(result.current.verifyError).toBeNull()
    expect(result.current.isVerifying).toBe(false)
    expect(result.current.verifiedCategory).toBeNull()
  })

  it('clearSelection resets query and results to empty', async () => {
    mockSearch.mockResolvedValue([])
    mockPairs.mockReturnValue([fakePair])
    mockDetail
      .mockResolvedValueOnce(directDetail)
      .mockResolvedValueOnce(regularDetail)

    const { result } = renderHook(() => useFundSearch())

    act(() => {
      result.current.setQuery('mirae')
    })
    await act(async () => {
      vi.advanceTimersByTime(350)
    })

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    act(() => {
      result.current.clearSelection()
    })

    expect(result.current.query).toBe('')
    expect(result.current.results).toEqual([])
  })

  it('verifyError clears when user starts typing a new search', async () => {
    const misclassifiedDirect = {
      ...directDetail,
      meta: { ...directDetail.meta, scheme_name: 'Mirae Asset Large Cap Fund - Regular Plan - Growth' },
    }
    mockDetail
      .mockResolvedValueOnce(misclassifiedDirect)
      .mockResolvedValueOnce(regularDetail)
    mockSearch.mockResolvedValue([])
    mockPairs.mockReturnValue([])

    const { result } = renderHook(() => useFundSearch())

    await act(async () => {
      await result.current.selectPair(fakePair)
    })

    expect(result.current.verifyError).toBe('Scheme type verification failed — please try another fund')

    act(() => {
      result.current.setQuery('hdfc')
    })

    expect(result.current.verifyError).toBeNull()
  })
})
