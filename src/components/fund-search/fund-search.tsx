'use client'

import { useState, useEffect, useRef } from 'react'
import { Loader2, X } from 'lucide-react'
import type { SchemePair } from '@/types'
import { useFundSearch } from '@/hooks/use-fund-search'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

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

  const onPairSelectRef = useRef(onPairSelect)
  useEffect(() => { onPairSelectRef.current = onPairSelect }, [onPairSelect])

  useEffect(() => {
    setDismissed(false)
    setFocusedIndex(-1)
    optionRefs.current = []
  }, [query])

  useEffect(() => {
    function handleMouseDown(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setInputFocused(false)
      }
    }
    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [])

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
    <div ref={rootRef} data-testid="fund-search" className="relative flex flex-col gap-2">
      {!showChip && (
        <>
          <Input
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
              if (mouseDownOnOptionRef.current) {
                mouseDownOnOptionRef.current = false
                return
              }
              setInputFocused(false)
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search mutual funds…"
          />

          <p id="fund-search-hint" className="text-xs text-muted-foreground">
            Type a fund name like &ldquo;Mirae Asset Large Cap&rdquo; or &ldquo;Axis Bluechip&rdquo;
          </p>

          <ul
            id="fund-search-listbox"
            role="listbox"
            aria-hidden={!dropdownOpen}
            className={[
              'absolute top-[42px] z-50 w-full max-h-60 overflow-y-auto rounded-md border border-border bg-background shadow-md',
              'transition-[opacity,transform] duration-200 ease-out',
              dropdownOpen
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-2 pointer-events-none',
            ].join(' ')}
          >
            {isSearching && (
              <li className="px-3 py-2 text-sm text-muted-foreground">Searching…</li>
            )}
            {!isSearching && results.length > 0 &&
              results.map((pair, index) => (
                <li
                  key={pair.directCode}
                  ref={(el) => { optionRefs.current[index] = el }}
                  id={`fund-option-${pair.directCode}`}
                  role="option"
                  aria-selected={index === focusedIndex}
                  className={`cursor-pointer px-3 py-2.5 text-sm transition-colors duration-100 hover:bg-accent${index === focusedIndex ? ' bg-accent' : ''}`}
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
              <li className="px-3 py-2 text-sm text-muted-foreground">No funds found</li>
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
              <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" aria-hidden="true" />
              <span className="text-sm text-muted-foreground truncate">
                {verifyingPair?.fundName ?? 'Verifying…'}
              </span>
            </>
          ) : (
            <>
              <span
                className="flex-1 truncate text-sm font-medium"
                title={selectedPair?.fundName ?? ''}
              >
                {selectedPair?.fundName ?? ''}
              </span>
              {verifiedCategory && (
                <Badge variant="secondary" data-testid="fund-category-badge">
                  {verifiedCategory}
                </Badge>
              )}
              <Button
                data-testid="clear-button"
                variant="ghost"
                size="icon"
                onClick={clearSelection}
                aria-label="Clear selection"
                className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      )}

      {(searchError || verifyError) && (
        <Alert variant="destructive">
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