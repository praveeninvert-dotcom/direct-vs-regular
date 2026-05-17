import type { MfapiSearchResult, MfapiSchemeDetail } from '@/types'

const CACHE_PREFIX = 'mfapi_nav_'
const CACHE_TTL_MS = 24 * 60 * 60 * 1000

const SEARCH_CACHE_PREFIX = 'mfapi_search_'
const SEARCH_CACHE_TTL_MS = 60 * 60 * 1000

interface CacheEntry {
  data: MfapiSchemeDetail
  timestamp: number
}

interface SearchCacheEntry {
  data: MfapiSearchResult[]
  timestamp: number
}

export function getCachedNav(schemeCode: number): MfapiSchemeDetail | null {
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${schemeCode}`)
    if (!raw) return null
    const entry: CacheEntry = JSON.parse(raw) as CacheEntry
    if (Date.now() - entry.timestamp > CACHE_TTL_MS) return null
    return entry.data
  } catch {
    return null
  }
}

export function setCachedNav(schemeCode: number, data: MfapiSchemeDetail): void {
  try {
    const entry: CacheEntry = { data, timestamp: Date.now() }
    localStorage.setItem(`${CACHE_PREFIX}${schemeCode}`, JSON.stringify(entry))
  } catch {
    // swallow localStorage quota errors and other write failures
  }
}

export function getCachedSearch(query: string): MfapiSearchResult[] | null {
  try {
    const raw = localStorage.getItem(`${SEARCH_CACHE_PREFIX}${query}`)
    if (!raw) return null
    const entry: SearchCacheEntry = JSON.parse(raw) as SearchCacheEntry
    if (Date.now() - entry.timestamp > SEARCH_CACHE_TTL_MS) return null
    return entry.data
  } catch {
    return null
  }
}

export function setCachedSearch(query: string, data: MfapiSearchResult[]): void {
  try {
    const entry: SearchCacheEntry = { data, timestamp: Date.now() }
    localStorage.setItem(`${SEARCH_CACHE_PREFIX}${query}`, JSON.stringify(entry))
  } catch {
    // swallow localStorage quota errors
  }
}
