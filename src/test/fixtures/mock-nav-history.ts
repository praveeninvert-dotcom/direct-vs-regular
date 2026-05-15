import type { MfapiSchemeDetail } from '@/types'

// Direct plan: 10 monthly dates, Mar 2013 – Dec 2013 (mfapi newest-first)
// NAV starts at 10.00 and doubles to 20.00 — gives clean indexed values in tests.
export const mockDirectNavHistory: MfapiSchemeDetail = {
  meta: {
    fund_house: 'Test AMC',
    scheme_type: 'Open Ended Schemes (Equity) : Direct Plan',
    scheme_category: 'Large Cap',
    scheme_code: 118989,
    scheme_name: 'Test Fund - Direct Plan - Growth',
  },
  data: [
    { date: '01-12-2013', nav: '20.00' },
    { date: '01-11-2013', nav: '18.00' },
    { date: '01-10-2013', nav: '17.00' },
    { date: '01-09-2013', nav: '16.00' },
    { date: '01-08-2013', nav: '15.00' },
    { date: '01-07-2013', nav: '14.00' },
    { date: '01-06-2013', nav: '13.00' },
    { date: '01-05-2013', nav: '12.00' },
    { date: '01-04-2013', nav: '11.00' },
    { date: '01-03-2013', nav: '10.00' },
  ],
  status: 'SUCCESS',
}

// Regular plan: same 10 overlapping dates + 5 pre-2013 dates (Oct 2012 – Feb 2013).
// Regular NAV starts at 9.50 (Mar 2013) — Direct always measurably higher.
// The 5 earlier dates simulate the constraint date scenario (AE4/R15).
export const mockRegularNavHistory: MfapiSchemeDetail = {
  meta: {
    fund_house: 'Test AMC',
    scheme_type: 'Open Ended Schemes (Equity)',
    scheme_category: 'Large Cap',
    scheme_code: 118988,
    scheme_name: 'Test Fund - Growth Plan',
  },
  data: [
    { date: '01-12-2013', nav: '12.40' },
    { date: '01-11-2013', nav: '12.10' },
    { date: '01-10-2013', nav: '11.80' },
    { date: '01-09-2013', nav: '11.50' },
    { date: '01-08-2013', nav: '11.20' },
    { date: '01-07-2013', nav: '10.90' },
    { date: '01-06-2013', nav: '10.60' },
    { date: '01-05-2013', nav: '10.30' },
    { date: '01-04-2013', nav: '10.00' },
    { date: '01-03-2013', nav: '9.50' },
    // pre-alignment Regular history (constraint date scenario)
    { date: '01-02-2013', nav: '9.00' },
    { date: '01-01-2013', nav: '8.50' },
    { date: '01-12-2012', nav: '8.00' },
    { date: '01-11-2012', nav: '7.50' },
    { date: '01-10-2012', nav: '7.00' },
  ],
  status: 'SUCCESS',
}

// Fixture with no parseable dates — used to trigger bulk parse failure (AE7/R16)
export const mockBrokenNavHistory: MfapiSchemeDetail = {
  meta: {
    fund_house: 'Test AMC',
    scheme_type: 'Open Ended Schemes (Equity) : Direct Plan',
    scheme_category: 'Large Cap',
    scheme_code: 999999,
    scheme_name: 'Broken Fund - Direct Plan - Growth',
  },
  data: [
    { date: 'bad-date', nav: 'not-a-number' },
    { date: 'also-bad', nav: 'NaN' },
  ],
  status: 'SUCCESS',
}
