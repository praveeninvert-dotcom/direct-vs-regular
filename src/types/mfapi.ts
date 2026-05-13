export interface MfapiSearchResult {
  schemeCode: number
  schemeName: string
}

export interface MfapiNavPoint {
  date: string // "DD-MM-YYYY" format from mfapi
  nav: string  // string — must be parsed to float
}

export interface MfapiSchemeDetail {
  meta: {
    fund_house: string
    scheme_type: string
    scheme_category: string
    scheme_code: number
    scheme_name: string
  }
  data: MfapiNavPoint[]
  status: string
}
