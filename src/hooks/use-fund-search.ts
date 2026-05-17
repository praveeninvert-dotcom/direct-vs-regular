import { useState, useEffect, useCallback, useRef } from 'react'
import type { SchemePair } from '@/types'
import { searchFunds, fetchSchemeDetail } from '@/lib/mfapi/client'
import { findSchemePairs } from '@/lib/mfapi/pair-schemes'

const DEBOUNCE_MS = 300

// R12: Direct meta.scheme_type must be non-empty and contain "Direct" (case-insensitive);
// Regular meta.scheme_type must be non-empty and must NOT contain "Direct".
function verifySchemeTypes(directType: string, regularType: string): boolean {
  if (!directType || !regularType) return false
  const dl = directType.toLowerCase()
  const rl = regularType.toLowerCase()
  return dl.includes('direct') && !rl.includes('direct')
}

export interface FundSearchState {
  query: string
  setQuery: (q: string) => void
  results: SchemePair[]
  isSearching: boolean
  searchError: string | null
  selectPair: (pair: SchemePair) => Promise<void>
  selectedPair: SchemePair | null
  isVerifying: boolean
  verifyError: string | null
  verifiedCategory: string | null
  verifyingPair: SchemePair | null
  clearSelection: () => void
}

export function useFundSearch(): FundSearchState {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SchemePair[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)
  const [selectedPair, setSelectedPair] = useState<SchemePair | null>(null)
  const [isVerifying, setIsVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [verifiedCategory, setVerifiedCategory] = useState<string | null>(null)
  const [verifyingPair, setVerifyingPair] = useState<SchemePair | null>(null)

  // R4+R5: ref-based cancellation for concurrent selectPair calls and clearSelection
  const verifyingPairRef = useRef<SchemePair | null>(null)

  // R3: per-effect `cancelled` flag prevents stale search responses from overwriting newer ones
  useEffect(() => {
    const trimmed = query.trim()
    setResults([])
    setSearchError(null)
    if (!trimmed) return

    setVerifyError(null)

    let cancelled = false
    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const raw = await searchFunds(trimmed)
        if (cancelled) return
        setResults(findSchemePairs(raw))
        setSearchError(null)
      } catch (err) {
        if (cancelled) return
        setSearchError(err instanceof Error ? err.message : 'Search failed')
        setResults([])
      } finally {
        if (!cancelled) setIsSearching(false)
      }
    }, DEBOUNCE_MS)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [query])

  const selectPair = useCallback(async (pair: SchemePair) => {
    verifyingPairRef.current = pair
    setVerifyingPair(pair)
    setIsVerifying(true)
    setVerifyError(null)
    try {
      const [directDetail, regularDetail] = await Promise.all([
        fetchSchemeDetail(pair.directCode),
        fetchSchemeDetail(pair.regularCode),
      ])

      if (verifyingPairRef.current !== pair) return

      if (!verifySchemeTypes(directDetail.meta.scheme_type, regularDetail.meta.scheme_type)) {
        setVerifyError('Scheme type verification failed — please try another fund')
        setSelectedPair(null)
        return
      }

      setVerifiedCategory(directDetail.meta.scheme_category)
      setSelectedPair(pair)
    } catch (err) {
      if (verifyingPairRef.current !== pair) return
      setVerifyError(err instanceof Error ? err.message : 'Verification failed')
      setSelectedPair(null)
    } finally {
      if (verifyingPairRef.current === pair) {
        setIsVerifying(false)
        setVerifyingPair(null)
      }
    }
  }, [])

  const clearSelection = useCallback(() => {
    verifyingPairRef.current = null
    setVerifyingPair(null)
    setSelectedPair(null)
    setVerifyError(null)
    setVerifiedCategory(null)
    setIsVerifying(false)
    setSearchError(null)
    setQuery('')
    setResults([])
  }, [])

  return {
    query,
    setQuery,
    results,
    isSearching,
    searchError,
    selectPair,
    selectedPair,
    isVerifying,
    verifyError,
    verifiedCategory,
    verifyingPair,
    clearSelection,
  }
}
