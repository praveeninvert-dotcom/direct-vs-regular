import type { MfapiSearchResult, MfapiSchemeDetail } from '@/types'

const MFAPI_BASE = 'https://api.mfapi.in'

export async function searchFunds(query: string): Promise<MfapiSearchResult[]> {
  if (!query.trim()) return []
  const res = await fetch(`${MFAPI_BASE}/mf/search?q=${encodeURIComponent(query)}`)
  if (!res.ok) throw new Error(`mfapi search failed: ${res.status}`)
  const data: unknown = await res.json()
  if (!Array.isArray(data)) throw new Error('Unexpected mfapi search response shape')
  return data as MfapiSearchResult[]
}

async function fetchSchemeById(schemeCode: number): Promise<MfapiSchemeDetail> {
  const res = await fetch(`${MFAPI_BASE}/mf/${schemeCode}`)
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
  const data = await fetchSchemeById(schemeCode)
  if (
    typeof data.meta?.scheme_type !== 'string'
  ) {
    throw new Error(`meta.scheme_type missing for scheme ${schemeCode}`)
  }
  return data
}
