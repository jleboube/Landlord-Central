// Common types for property scrapers

export interface ScrapedProperty {
  externalId: string
  source: string
  address: string
  city: string
  state: string
  zipCode: string
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  squareFootage: number | null
  propertyType: string | null
  listingUrl: string
  imageUrl: string | null
  description: string | null
  auctionDate: Date | null
  listingDate: Date | null
}

export interface SearchParams {
  state: string
  city?: string
  zipCode?: string
  minPrice?: number
  maxPrice?: number
  propertyTypes?: string[]
  radius?: number
  lat?: number
  lng?: number
}

export interface ScraperResult {
  source: string
  success: boolean
  properties: ScrapedProperty[]
  error?: string
  scrapedAt: Date
}

export interface DataSourceStatus {
  name: string
  code: string
  status: 'active' | 'planned' | 'error'
  lastChecked?: Date
  propertyCount?: number
  error?: string
}
