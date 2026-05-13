import type { MfapiSchemeDetail } from '@/types'

function makeDetail(schemeType: string, schemeCode = 118989): MfapiSchemeDetail {
  return {
    meta: {
      fund_house: 'Test AMC',
      scheme_type: schemeType,
      scheme_category: 'Large Cap Fund',
      scheme_code: schemeCode,
      scheme_name: 'Test Fund',
    },
    data: [{ date: '13-05-2024', nav: '100.0000' }],
    status: 'SUCCESS',
  }
}

// Passes R12 verification on the Direct side — scheme_type contains "Direct"
export const directSchemeDetail: MfapiSchemeDetail = makeDetail(
  'Open Ended Schemes - Direct Plan',
  118989,
)

// Passes R12 verification on the Regular side — scheme_type does not contain "Direct"
export const regularSchemeDetail: MfapiSchemeDetail = makeDetail(
  'Open Ended Schemes - Regular Plan',
  118988,
)

// Triggers R12 non-empty guard — scheme_type is empty string
export const emptySchemeTypeDetail: MfapiSchemeDetail = makeDetail('', 118987)

// AE7 failure case — Regular side scheme_type contains "Direct" (should fail R12)
export const regularWithDirectInType: MfapiSchemeDetail = makeDetail(
  'Direct Plan (misclassified)',
  118986,
)

// AE5 failure case — Direct side scheme_type does NOT contain "Direct" (should fail R12)
export const directWithoutDirectInType: MfapiSchemeDetail = makeDetail(
  'Regular Plan (misclassified)',
  118985,
)
