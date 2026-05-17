'use client'

import { useState, useEffect, useRef } from 'react'
import { Loader2 } from 'lucide-react'
import type { SchemePair } from '@/types'
import { useFundSearch } from '@/hooks/use-fund-search'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'

interface FundSearchProps {
  onPairSelect: (pair: SchemePair) => void
}

export function FundSearch({ onPairSelect }: FundSearchProps) {
  const {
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
  } = useFundSearch()

  const [inputFocused, setInputFocused] = useState(false)
  const [focusedIndex, setFocusedIndex] = useState(-1)
  const dismissed = useRef(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<(HTMLLIElement | null)[]>([])

  // Reset dismissed and focusedIndex when query changes
  useEffect(() => {
    dismissed.current = false
    setFocusedIndex(-1)
  }, [query])

  // Reset focusedIndex when results change
  useEffect(() => {
    setFocusedIndex(-1)
  }, [results])

  // Close dropdown on click outside
  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setInputFocused(false)
        dismissed.current = false
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [])

  // Focus input when verifyError appears
  useEffect(() => {
    if (verifyError) {
      inputRef.current?.focus()
    }
  }, [verifyError])

  // Focus input when selectedPair transitions from non-null to null (clear path)
  const prevSelectedPairRef = useRef<SchemePair | null>(null)
  useEffect(() => {
    if (prevSelectedPairRef.current !== null && selectedPair === null && !verifyError) {
      inputRef.current?.focus()
    }
    prevSelectedPairRef.current = selectedPair
  }, [selectedPair, verifyError])

  // Notify parent exactly once when selectedPair transitions from null → non-null
  const prevPairForCallback = useRef<SchemePair | null>(null)
  useEffect(() => {
    if (prevPairForCallback.current === null && selectedPair !== null) {
      onPairSelect(selectedPair)
    }
    prevPairForCallback.current = selectedPair
  }, [selectedPair, onPairSelect])

  // Auto-scroll focused option into view
  useEffect(() => {
    if (focusedIndex >= 0) {
      optionRefs.current[focusedIndex]?.scrollIntoView({ block: 'nearest' })
    }
  }, [focusedIndex])

  // Dropdown is open when focused, query non-empty, not dismissed, and no search error
  const dropdownOpen =
    inputFocused &&
    query.length > 0 &&
    !dismissed.current &&
    !searchError

  const showChip = isVerifying || (selectedPair !== null && verifyError === null)

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!dropdownOpen) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setFocusedIndex((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (focusedIndex > 0) setFocusedIndex((i) => i - 1)
    } else if (e.key === 'Enter' && focusedIndex >= 0) {
      e.preventDefault()
      selectPair(results[focusedIndex])
    } else if (e.key === 'Escape') {
      dismissed.current = true
      setInputFocused(false)
    }
  }

  const activedescendant =
    focusedIndex >= 0 && results[focusedIndex]
      ? `fund-option-${results[focusedIndex].directCode}`
      : undefined

  return (
    <div ref={rootRef} data-testid="fund-search" className="relative">
      {!showChip && (
        <>
          <input
            ref={inputRef}
            role="combobox"
            aria-label="Search mutual funds"
            aria-expanded={dropdownOpen}
            aria-controls="fund-search-listbox"
            aria-activedescendant={activedescendant}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setInputFocused(true)}
            onBlur={() => setInputFocused(false)}
            onKeyDown={handleKeyDown}
            placeholder="Search mutual funds…"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />

          {dropdownOpen && (
            <ul
              id="fund-search-listbox"
              role="listbox"
              className="absolute z-10 mt-1 w-full max-h-60 overflow-y-auto rounded-md border border-border bg-background shadow-md"
            >
              {isSearching && (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                  Searching…
                </li>
              )}
              {!isSearching && results.length > 0 &&
                results.map((pair, index) => (
                  <li
                    key={pair.directCode}
                    ref={(el) => { optionRefs.current[index] = el }}
                    id={`fund-option-${pair.directCode}`}
                    role="option"
                    aria-selected={index === focusedIndex}
                    className={`cursor-pointer px-3 py-2 text-sm hover:bg-accent active:bg-accent${index === focusedIndex ? ' bg-accent' : ''}`}
                    onMouseDown={(e) => {
                      e.preventDefault()
                      selectPair(pair)
                    }}
                  >
                    {pair.fundName}
                  </li>
                ))}
              {!isSearching && results.length === 0 && (
                <li className="px-3 py-2 text-sm text-muted-foreground">
                  No funds found
                </li>
              )}
            </ul>
          )}
        </>
      )}

      {showChip && (
        <div
          aria-live="polite"
          className="flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2"
        >
          {isVerifying ? (
            <>
              <span title={selectedPair?.fundName ?? ''} className="text-sm">
                {selectedPair?.fundName ?? ''}
              </span>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span className="text-sm text-muted-foreground">Verifying…</span>
            </>
          ) : (
            <>
              <span
                className="max-w-[60vw] truncate text-sm sm:max-w-[240px]"
                title={selectedPair?.fundName ?? ''}
              >
                {selectedPair?.fundName ?? ''}
              </span>
              {verifiedCategory && <Badge>{verifiedCategory}</Badge>}
              <span className="p-3">
                <button
                  data-testid="clear-button"
                  onClick={clearSelection}
                  aria-label="Clear selection"
                  className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  ✕
                </button>
              </span>
            </>
          )}
        </div>
      )}

      {(searchError || verifyError) && (
        <Alert variant="destructive" className="mt-2">
          <AlertDescription>
            {verifyError
              ? "Couldn't verify this fund — try searching again."
              : searchError}
          </AlertDescription>
        </Alert>
      )}
    </div>
  )
}
