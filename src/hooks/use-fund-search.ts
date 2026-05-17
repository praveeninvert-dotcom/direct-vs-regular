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

  // Track whether this effect is still current — discards stale responses
  const activeRef = useRef(true)

  useEffect(() => {
    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      return
    }

    setVerifyError(null)

    const timer = setTimeout(async () => {
      setIsSearching(true)
      try {
        const raw = await searchFunds(trimmed)
        if (!activeRef.current) return
        setResults(findSchemePairs(raw))
        setSearchError(null)
      } catch (err) {
        if (!activeRef.current) return
        setSearchError(err instanceof Error ? err.message : 'Search failed')
        setResults([])
      } finally {
        if (activeRef.current) setIsSearching(false)
      }
    }, DEBOUNCE_MS)

    return () => {
      clearTimeout(timer)
    }
  }, [query])

  // Cleanup on unmount so in-flight responses are discarded
  useEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
    }
  }, [])

  // F2: fetch both scheme details in parallel, apply R12 checks (R11-R13)
  const selectPair = useCallback(async (pair: SchemePair) => {
    setIsVerifying(true)
    setVerifyError(null)
    try {
      const [directDetail, regularDetail] = await Promise.all([
        fetchSchemeDetail(pair.directCode),
        fetchSchemeDetail(pair.regularCode),
      ])

      if (!verifySchemeTypes(directDetail.meta.scheme_type, regularDetail.meta.scheme_type)) {
        setVerifyError('Scheme type verification failed — please try another fund')
        setSelectedPair(null)
        return
      }

      setVerifiedCategory(directDetail.meta.scheme_category)
      setSelectedPair(pair)
    } catch (err) {
      setVerifyError(err instanceof Error ? err.message : 'Verification failed')
      setSelectedPair(null)
    } finally {
      setIsVerifying(false)
    }
  }, [])

  const clearSelection = useCallback(() => {
    setSelectedPair(null)
    setVerifyError(null)
    setIsVerifying(false)
    setVerifiedCategory(null)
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
    clearSelection,
  }
}
