// Property Scrapers - Unified Export
export * from './types'

// Individual scrapers
export { scrapeHudHomes } from './hud-homes'
export { scrapeForeclosureCom } from './foreclosure-com'
export { scrapeBid4Assets } from './bid4assets'
export { scrapeUsdaHomes } from './usda-homes'
export { scrapeHomePath } from './homepath'
export { scrapeHomeSteps } from './homesteps'
export { scrapeTreasuryAuctions } from './treasury-auctions'
export { scrapeAuctionCom } from './auction-com'
export { scrapeCraigslistFsbo } from './craigslist-fsbo'
export { scrapeRealtorCom } from './realtor-com'
export { scrapeCountyTaxSales } from './county-tax-sales'

// Browser utilities
export { getBrowser, getPage, closePage, closeBrowser, retryOperation } from './browser'

import { ScrapedProperty, SearchParams, ScraperResult, DataSourceStatus } from './types'
import { scrapeHudHomes } from './hud-homes'
import { scrapeForeclosureCom } from './foreclosure-com'
import { scrapeBid4Assets } from './bid4assets'
import { scrapeUsdaHomes } from './usda-homes'
import { scrapeHomePath } from './homepath'
import { scrapeHomeSteps } from './homesteps'
import { scrapeTreasuryAuctions } from './treasury-auctions'
import { scrapeAuctionCom } from './auction-com'
import { scrapeCraigslistFsbo } from './craigslist-fsbo'
import { scrapeRealtorCom } from './realtor-com'
import { scrapeCountyTaxSales } from './county-tax-sales'
import { closeBrowser } from './browser'

// Data source definitions - updated with actual working status
export const DATA_SOURCES: DataSourceStatus[] = [
  { name: 'Foreclosure.com', code: 'foreclosure-com', status: 'active' },
  { name: 'HUD.com', code: 'hud-homes', status: 'active' },
  { name: 'Bid4Assets', code: 'bid4assets', status: 'active' },
  { name: 'USDA Rural', code: 'usda-rural', status: 'active' },
  { name: 'Fannie Mae', code: 'homepath', status: 'active' },
  { name: 'Freddie Mac', code: 'homesteps', status: 'active' },
  { name: 'GSA Auctions', code: 'treasury-auctions', status: 'active' },
  { name: 'Auction.com', code: 'auction-com', status: 'planned' }, // Requires browser
  { name: 'Craigslist FSBO', code: 'craigslist-fsbo', status: 'active' },
  { name: 'County Tax Sales', code: 'county-tax-sales', status: 'active' },
]

// Scraper function map - prioritize working scrapers
const SCRAPERS: Record<string, (params: SearchParams) => Promise<ScraperResult>> = {
  'foreclosure-com': scrapeForeclosureCom,
  'hud-homes': scrapeHudHomes,
  'bid4assets': scrapeBid4Assets,
  'usda-rural': scrapeUsdaHomes,
  'homepath': scrapeHomePath,
  'homesteps': scrapeHomeSteps,
  'treasury-auctions': scrapeTreasuryAuctions,
  'craigslist-fsbo': scrapeCraigslistFsbo,
  'county-tax-sales': scrapeCountyTaxSales,
  // Disabled for now - requires Chrome in Docker
  // 'auction-com': scrapeAuctionCom,
  // 'realtor-com': scrapeRealtorCom,
}

export interface UnifiedSearchResult {
  success: boolean
  totalProperties: number
  properties: ScrapedProperty[]
  sources: {
    source: string
    success: boolean
    count: number
    error?: string
  }[]
  searchParams: SearchParams
  scrapedAt: Date
  duration: number
}

/**
 * Run all scrapers in parallel and return unified results
 */
export async function runAllScrapers(params: SearchParams): Promise<UnifiedSearchResult> {
  const startTime = Date.now()
  const allProperties: ScrapedProperty[] = []
  const sourceResults: UnifiedSearchResult['sources'] = []

  console.log(`[Scraper] Starting unified search for ${params.city || ''} ${params.state}`)

  // Run all scrapers in parallel with timeout
  const SCRAPER_TIMEOUT = 30000 // 30 seconds per scraper

  const scraperPromises = Object.entries(SCRAPERS).map(async ([code, scraper]) => {
    try {
      // Add timeout wrapper
      const timeoutPromise = new Promise<ScraperResult>((_, reject) => {
        setTimeout(() => reject(new Error('Scraper timeout')), SCRAPER_TIMEOUT)
      })

      const result = await Promise.race([scraper(params), timeoutPromise])
      return { code, result }
    } catch (error) {
      return {
        code,
        result: {
          source: code,
          success: false,
          properties: [],
          error: error instanceof Error ? error.message : 'Unknown error',
          scrapedAt: new Date(),
        } as ScraperResult,
      }
    }
  })

  const results = await Promise.all(scraperPromises)

  // Process results
  for (const { code, result } of results) {
    sourceResults.push({
      source: code,
      success: result.success,
      count: result.properties.length,
      error: result.error,
    })

    if (result.success && result.properties.length > 0) {
      allProperties.push(...result.properties)
    }
  }

  // Clean up browser
  try {
    await closeBrowser()
  } catch {
    // Ignore browser cleanup errors
  }

  const duration = Date.now() - startTime

  console.log(`[Scraper] Unified search completed in ${duration}ms - Found ${allProperties.length} properties from ${sourceResults.filter(s => s.success).length}/${sourceResults.length} sources`)

  return {
    success: sourceResults.some(s => s.success),
    totalProperties: allProperties.length,
    properties: allProperties,
    sources: sourceResults,
    searchParams: params,
    scrapedAt: new Date(),
    duration,
  }
}

/**
 * Run specific scrapers only
 */
export async function runScrapers(
  params: SearchParams,
  sourceCodes: string[]
): Promise<UnifiedSearchResult> {
  const startTime = Date.now()
  const allProperties: ScrapedProperty[] = []
  const sourceResults: UnifiedSearchResult['sources'] = []

  console.log(`[Scraper] Starting search for ${params.city || ''} ${params.state} with sources: ${sourceCodes.join(', ')}`)

  const SCRAPER_TIMEOUT = 30000

  // Run selected scrapers in parallel
  const scraperPromises = sourceCodes
    .filter(code => SCRAPERS[code])
    .map(async (code) => {
      try {
        const timeoutPromise = new Promise<ScraperResult>((_, reject) => {
          setTimeout(() => reject(new Error('Scraper timeout')), SCRAPER_TIMEOUT)
        })

        const result = await Promise.race([SCRAPERS[code](params), timeoutPromise])
        return { code, result }
      } catch (error) {
        return {
          code,
          result: {
            source: code,
            success: false,
            properties: [],
            error: error instanceof Error ? error.message : 'Unknown error',
            scrapedAt: new Date(),
          } as ScraperResult,
        }
      }
    })

  const results = await Promise.all(scraperPromises)

  // Process results
  for (const { code, result } of results) {
    sourceResults.push({
      source: code,
      success: result.success,
      count: result.properties.length,
      error: result.error,
    })

    if (result.success && result.properties.length > 0) {
      allProperties.push(...result.properties)
    }
  }

  // Clean up browser
  try {
    await closeBrowser()
  } catch {
    // Ignore browser cleanup errors
  }

  const duration = Date.now() - startTime

  console.log(`[Scraper] Search completed in ${duration}ms - Found ${allProperties.length} properties`)

  return {
    success: sourceResults.some(s => s.success),
    totalProperties: allProperties.length,
    properties: allProperties,
    sources: sourceResults,
    searchParams: params,
    scrapedAt: new Date(),
    duration,
  }
}
