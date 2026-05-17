import type { MfapiSearchResult, MfapiSchemeDetail } from '@/types'
import { getCachedNav, setCachedNav, getCachedSearch, setCachedSearch } from './cache'

const MFAPI_BASE = 'https://api.mfapi.in'
const FETCH_TIMEOUT_MS = 10000

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    return await fetch(url, { signal: controller.signal })
  } finally {
    clearTimeout(timer)
  }
}

export async function searchFunds(query: string): Promise<MfapiSearchResult[]> {
  if (!query.trim()) return []
  const cached = getCachedSearch(query)
  if (cached) return cached
  const res = await fetchWithTimeout(`${MFAPI_BASE}/mf/search?q=${encodeURIComponent(query)}`)
  if (!res.ok) throw new Error(`mfapi search failed: ${res.status}`)
  const data: unknown = await res.json()
  if (!Array.isArray(data)) throw new Error('Unexpected mfapi search response shape')
  const results = (data as unknown[]).filter(
    (el): el is MfapiSearchResult =>
      typeof (el as MfapiSearchResult)?.schemeCode === 'number' &&
      typeof (el as MfapiSearchResult)?.schemeName === 'string',
  )
  setCachedSearch(query, results)
  return results
}

async function fetchSchemeById(schemeCode: number): Promise<MfapiSchemeDetail> {
  const res = await fetchWithTimeout(`${MFAPI_BASE}/mf/${schemeCode}`)
  if (!res.ok) throw new Error(`mfapi fetch failed for scheme ${schemeCode}: ${res.status}`)
  const data: unknown = await res.json()
  if (
    typeof data !== 'object' ||
    data === null ||
    !('data' in data) ||
    !Array.isArray((data as { data: unknown }).data)
  ) {
    throw new Error(`Unexpected mfapi detail response for scheme ${schemeCode}`)
  }
  return data as MfapiSchemeDetail
}

export async function fetchNavHistory(schemeCode: number): Promise<MfapiSchemeDetail> {
  return fetchSchemeById(schemeCode)
}

export async function fetchSchemeDetail(schemeCode: number): Promise<MfapiSchemeDetail> {
  const cached = getCachedNav(schemeCode)
  if (cached) return cached
  const data = await fetchSchemeById(schemeCode)
  if (
    typeof data.meta?.scheme_type !== 'string' ||
    typeof data.meta?.scheme_category !== 'string' ||
    typeof data.meta?.fund_house !== 'string' ||
    typeof data.meta?.scheme_name !== 'string' ||
    typeof data.meta?.scheme_code !== 'number'
  ) {
    throw new Error(`meta fields missing for scheme ${schemeCode}`)
  }
  setCachedNav(schemeCode, data)
  return data
}
