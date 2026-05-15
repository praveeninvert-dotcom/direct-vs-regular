import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { renderHook, waitFor, act } from '@testing-library/react'
import { useNavData } from './use-nav-data'
import type { SchemePair } from '@/types'
import { mockDirectNavHistory, mockRegularNavHistory } from '@/test/fixtures/mock-nav-history'

// Integration note: cache.ts and client.ts are mocked at the boundary.
// align-nav.ts runs real to give integration-level confidence.

vi.mock('@/lib/mfapi/cache', () => ({
  getCachedNav: vi.fn(() => null),
  setCachedNav: vi.fn(),
}))

vi.mock('@/lib/mfapi/client', () => ({
  fetchNavHistory: vi.fn(),
}))

import { getCachedNav, setCachedNav } from '@/lib/mfapi/cache'
import { fetchNavHistory } from '@/lib/mfapi/client'

const mockPair: SchemePair = {
  fundName: 'Test Fund',
  directCode: 118989,
  regularCode: 118988,
  directSchemeName: 'Test Fund - Direct Plan - Growth',
  regularSchemeName: 'Test Fund - Growth Plan',
}

beforeEach(() => {
  vi.mocked(getCachedNav).mockReturnValue(null)
  vi.mocked(fetchNavHistory).mockImplementation(async (code: number) => {
    if (code === 118989) return mockDirectNavHistory
    return mockRegularNavHistory
  })
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('useNavData', () => {
  it('returns idle state when selectedPair is null', () => {
    const { result } = renderHook(() => useNavData(null))
    expect(result.current.isLoading).toBe(false)
    expect(result.current.navPoints).toBeNull()
    expect(result.current.error).toBeNull()
    expect(result.current.constraintDate).toBeNull()
  })

  it('fetches both codes when neither is cached; writes results to cache', async () => {
    const { result } = renderHook(() => useNavData(mockPair))
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(fetchNavHistory).toHaveBeenCalledTimes(2)
    expect(setCachedNav).toHaveBeenCalledTimes(2)
    expect(result.current.navPoints).not.toBeNull()
    expect(result.current.error).toBeNull()
  })

  it('uses cache and skips fetch when both codes are fresh', async () => {
    vi.mocked(getCachedNav).mockReturnValue(mockDirectNavHistory)
    const { result } = renderHook(() => useNavData(mockPair))
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(fetchNavHistory).not.toHaveBeenCalled()
    expect(result.current.navPoints).not.toBeNull()
  })

  it('fetches only the stale code when one is cached and one is not (partial cache hit)', async () => {
    vi.mocked(getCachedNav).mockImplementation((code: number) =>
      code === 118989 ? mockDirectNavHistory : null
    )
    const { result } = renderHook(() => useNavData(mockPair))
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(fetchNavHistory).toHaveBeenCalledTimes(1)
    expect(fetchNavHistory).toHaveBeenCalledWith(118988)
  })

  it('sets error and null navPoints on fetch failure (covers AE1)', async () => {
    vi.mocked(fetchNavHistory).mockRejectedValue(new Error('network error'))
    const { result } = renderHook(() => useNavData(mockPair))
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.error).toBeTruthy()
    expect(result.current.navPoints).toBeNull()
  })

  it('sets error when alignment throws (covers AE7)', async () => {
    // Return broken data that has zero valid rows after parsing
    const brokenDetail = { ...mockDirectNavHistory, data: [{ date: 'bad', nav: 'bad' }] }
    vi.mocked(fetchNavHistory).mockResolvedValue(brokenDetail)
    const { result } = renderHook(() => useNavData(mockPair))
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.error).toBeTruthy()
    expect(result.current.navPoints).toBeNull()
  })

  it('re-fetches and clears error when retry() is called after failure', async () => {
    vi.mocked(fetchNavHistory).mockRejectedValueOnce(new Error('transient'))
    const { result } = renderHook(() => useNavData(mockPair))
    await waitFor(() => expect(result.current.error).toBeTruthy())

    vi.mocked(fetchNavHistory).mockImplementation(async (code: number) =>
      code === 118989 ? mockDirectNavHistory : mockRegularNavHistory
    )
    await act(async () => { result.current.retry() })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.error).toBeNull()
    expect(result.current.navPoints).not.toBeNull()
  })

  it('isLoading is true during fetch and false after settlement', async () => {
    let resolveDirectFetch!: (v: typeof mockDirectNavHistory) => void
    vi.mocked(fetchNavHistory).mockImplementationOnce(
      () => new Promise((res) => { resolveDirectFetch = res })
    )
    const { result } = renderHook(() => useNavData(mockPair))
    expect(result.current.isLoading).toBe(true)
    resolveDirectFetch(mockDirectNavHistory)
    await waitFor(() => expect(result.current.isLoading).toBe(false))
  })

  it('propagates constraintDate from alignment when Regular predates aligned start (covers AE4)', async () => {
    const { result } = renderHook(() => useNavData(mockPair))
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    // mockRegularNavHistory has pre-2013 dates → constraintDate is the aligned start
    expect(result.current.constraintDate).not.toBeNull()
  })

  it('returns null constraintDate when alignment finds no constraint (covers AE5)', async () => {
    // Same dates as Direct → no constraint
    const noConstraintRegular = { ...mockRegularNavHistory, data: mockDirectNavHistory.data }
    vi.mocked(fetchNavHistory).mockImplementation(async (code: number) => {
      if (code === 118989) return mockDirectNavHistory
      return noConstraintRegular
    })
    const { result } = renderHook(() => useNavData(mockPair))
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.constraintDate).toBeNull()
  })

  it('clears state and re-fetches when selectedPair changes', async () => {
    const { result, rerender } = renderHook(
      ({ pair }: { pair: SchemePair | null }) => useNavData(pair),
      { initialProps: { pair: mockPair } }
    )
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(result.current.navPoints).not.toBeNull()

    const newPair: SchemePair = { ...mockPair, directCode: 999, regularCode: 998 }
    vi.mocked(fetchNavHistory).mockImplementation(async (code: number) => {
      if (code === 999) return mockDirectNavHistory
      return mockRegularNavHistory
    })
    rerender({ pair: newPair })
    await waitFor(() => expect(result.current.isLoading).toBe(false))
    expect(fetchNavHistory).toHaveBeenCalledWith(999)
  })
})
