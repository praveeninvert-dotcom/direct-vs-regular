import { useState, useEffect, useCallback, useRef } from 'react'
import type { SchemePair, NavPoint } from '@/types'
import { getCachedNav, setCachedNav } from '@/lib/mfapi/cache'
import { fetchNavHistory } from '@/lib/mfapi/client'
import { alignNavHistories } from '@/lib/mfapi/align-nav'

export interface NavDataState {
  navPoints: NavPoint[] | null
  isLoading: boolean
  error: string | null
  retry: () => void
  constraintDate: Date | null
}

export function useNavData(selectedPair: SchemePair | null): NavDataState {
  const [navPoints, setNavPoints] = useState<NavPoint[] | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [constraintDate, setConstraintDate] = useState<Date | null>(null)
  const [retryCount, setRetryCount] = useState(0)

  const activeRef = useRef(true)

  // Liveness guard: reset on mount, disable on unmount.
  useEffect(() => {
    activeRef.current = true
    return () => {
      activeRef.current = false
    }
  }, [])

  useEffect(() => {
    if (!selectedPair) return

    let cancelled = false

    setIsLoading(true)
    setError(null)
    setNavPoints(null)
    setConstraintDate(null)

    async function load() {
      try {
        const { directCode, regularCode } = selectedPair!

        // Parallel cache check.
        let directData = getCachedNav(directCode)
        let regularData = getCachedNav(regularCode)

        // Fetch any missing codes in parallel.
        const fetches: Promise<void>[] = []
        if (!directData) {
          fetches.push(
            fetchNavHistory(directCode).then((d) => {
              setCachedNav(directCode, d)
              directData = d
            })
          )
        }
        if (!regularData) {
          fetches.push(
            fetchNavHistory(regularCode).then((d) => {
              setCachedNav(regularCode, d)
              regularData = d
            })
          )
        }
        await Promise.all(fetches)

        if (!activeRef.current || cancelled) return

        const result = alignNavHistories(directData!, regularData!)

        if (!activeRef.current || cancelled) return
        setNavPoints(result.navPoints)
        setConstraintDate(result.constraintDate)
        setError(null)
      } catch (err) {
        if (!activeRef.current || cancelled) return
        setError(err instanceof Error ? err.message : 'Failed to load NAV data')
        setNavPoints(null)
        setConstraintDate(null)
      } finally {
        if (activeRef.current && !cancelled) setIsLoading(false)
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [selectedPair, retryCount])

  const retry = useCallback(() => {
    setRetryCount((c) => c + 1)
  }, [])

  return { navPoints, isLoading, error, retry, constraintDate }
}
