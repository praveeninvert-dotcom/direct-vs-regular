'use client'

import { useState, useEffect, useRef } from 'react'
import { Loader2 } from 'lucide-react'
import type { SchemePair } from '@/types'
import { useFundSearch } from '@/hooks/use-fund-search'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'

interface FundSearchProps {
  onPairSelect: (pair: SchemePair | null) => void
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
    verifyingPair,
    clearSelection,
  } = useFundSearch()

  const [inputFocused, setInputFocused] = useState(false)
  const [focusedIndex, setFocusedIndex] = useState(-1)
  const [dismissed, setDismissed] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const optionRefs = useRef<(HTMLLIElement | null)[]>([])
  const mouseDownOnOptionRef = useRef(false)

  // R10: stable ref keeps onPairSelect fresh without adding it to effect deps
  const onPairSelectRef = useRef(onPairSelect)
  useEffect(() => { onPairSelectRef.current = onPairSelect }, [onPairSelect])

  // Reset dismissed and focusedIndex when query changes; trim stale option refs
  useEffect(() => {
    setDismissed(false)
    setFocusedIndex(-1)
    optionRefs.current = []
  }, [query])

  // Close dropdown on click outside
  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setInputFocused(false)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [])

  // R13: merged focus-management + parent-notification effect
  const prevPairRef = useRef<SchemePair | null>(null)
  useEffect(() => {
    const prev = prevPairRef.current

    if (verifyError) {
      inputRef.current?.focus()
    } else if (prev !== null && selectedPair === null) {
      onPairSelectRef.current(null)
      inputRef.current?.focus()
    } else if (prev === null && selectedPair !== null) {
      onPairSelectRef.current(selectedPair)
    }

    prevPairRef.current = selectedPair
  }, [selectedPair, verifyError])

  // Auto-scroll focused option into view
  useEffect(() => {
    if (focusedIndex >= 0) {
      optionRefs.current[focusedIndex]?.scrollIntoView({ block: 'nearest' })
    }
  }, [focusedIndex])

  const dropdownOpen = inputFocused && query.length > 0 && !dismissed && !searchError

  const showChip = isVerifying || (selectedPair !== null && verifyError === null)

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!dropdownOpen) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setFocusedIndex((i) => Math.min(i + 1, results.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      if (focusedIndex > 0) setFocusedIndex((i) => i - 1)
    } else if (e.key === 'Enter' && focusedIndex >= 0 && focusedIndex < results.length) {
      e.preventDefault()
      selectPair(results[focusedIndex])
    } else if (e.key === 'Escape') {
      setDismissed(true)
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
            aria-describedby="fund-search-hint"
            aria-expanded={dropdownOpen}
            aria-controls="fund-search-listbox"
            aria-activedescendant={activedescendant}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onFocus={() => setInputFocused(true)}
            onBlur={() => {
              // R12: skip close when the pointer is already down on a dropdown option
              if (mouseDownOnOptionRef.current) {
                mouseDownOnOptionRef.current = false
                return
              }
              setInputFocused(false)
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search mutual funds…"
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          />

          <p id="fund-search-hint" className="text-xs text-muted-foreground mt-1">
            Type a fund name like &ldquo;Mirae Asset Large Cap&rdquo; or &ldquo;Axis Bluechip&rdquo;
          </p>

          {/* Always in DOM — CSS opacity+transform transition handles both enter and exit */}
          <ul
            id="fund-search-listbox"
            role="listbox"
            aria-hidden={!dropdownOpen}
            className={[
              'absolute z-10 mt-1 w-full max-h-60 overflow-y-auto rounded-md border border-border bg-background shadow-md',
              'transition-[opacity,transform] duration-200 ease-out',
              dropdownOpen
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-2 pointer-events-none',
            ].join(' ')}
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
                  className={`cursor-pointer px-3 py-2 text-sm transition-colors duration-150 hover:bg-accent active:bg-accent${index === focusedIndex ? ' bg-accent' : ''}`}
                  onPointerDown={(e) => {
                    e.preventDefault()
                    mouseDownOnOptionRef.current = true
                    selectPair(pair)
                  }}
                >
                  {pair.fundName}
                </li>
              ))}
            {!isSearching && results.length === 0 && query.trim().length > 0 && (
              <li className="px-3 py-2 text-sm text-muted-foreground">
                No funds found
              </li>
            )}
          </ul>
        </>
      )}

      {showChip && (
        <div
          aria-live="polite"
          className="animate-chip-enter flex items-center gap-2 rounded-md border border-border bg-background px-3 py-2"
        >
          {isVerifying ? (
            <>
              <span title={verifyingPair?.fundName ?? ''} className="text-sm">
                {verifyingPair?.fundName ?? ''}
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
              {verifiedCategory && (
                <Badge data-testid="fund-category-badge">{verifiedCategory}</Badge>
              )}
              <span className="p-3">
                <button
                  data-testid="clear-button"
                  onClick={clearSelection}
                  aria-label="Clear selection"
                  className="rounded active:scale-[0.96] transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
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
