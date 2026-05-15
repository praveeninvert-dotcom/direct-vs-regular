export interface SchemePair {
  fundName: string
  directCode: number
  regularCode: number
  directSchemeName: string
  regularSchemeName: string
}

export interface NavPoint {
  date: Date
  directNav: number
  regularNav: number
  directIndexed: number
  regularIndexed: number
}

export interface FundMetadata {
  fundHouse: string
  category: string
  schemeType: string
}
