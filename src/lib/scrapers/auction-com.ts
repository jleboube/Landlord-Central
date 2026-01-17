// Auction.com Scraper - Browser automation for dynamic content
import { getPage, closePage, retryOperation } from './browser'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

const AUCTION_BASE_URL = 'https://www.auction.com'

export async function scrapeAuctionCom(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []
  let page = null

  try {
    // Build search URL
    const stateSlug = params.state.toLowerCase()
    let searchUrl = `${AUCTION_BASE_URL}/residential/${stateSlug}/`

    if (params.city) {
      searchUrl += `${params.city.toLowerCase().replace(/\s+/g, '-')}/`
    }

    // Add query parameters
    const queryParams = new URLSearchParams()
    if (params.minPrice) {
      queryParams.set('minPrice', params.minPrice.toString())
    }
    if (params.maxPrice) {
      queryParams.set('maxPrice', params.maxPrice.toString())
    }

    const queryString = queryParams.toString()
    if (queryString) {
      searchUrl += `?${queryString}`
    }

    console.log(`[Auction.com Scraper] Fetching: ${searchUrl}`)

    // Use Puppeteer for dynamic content
    page = await retryOperation(async () => {
      const p = await getPage()
      await p.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 })
      return p
    })

    // Wait for listings to load
    try {
      await page.waitForSelector('.property-card, .auction-card, .listing-item, [data-auction-id]', {
        timeout: 10000,
      })
    } catch {
      // Listings may not exist for this search
      console.log('[Auction.com Scraper] No listings found or timeout waiting for elements')
    }

    // Extract property data
    const propertyData = await page.evaluate((state: string, city: string | undefined, zipCode: string | undefined) => {
      const results: Array<{
        externalId: string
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
        auctionDate: string | null
        status: string
      }> = []

      // Try multiple selector patterns
      const cards = document.querySelectorAll('.property-card, .auction-card, .listing-item, [data-auction-id], .MuiCard-root')

      cards.forEach((card) => {
        try {
          // Address
          const addressEl = card.querySelector('.address, .property-address, [data-address], .MuiTypography-subtitle1')
          const address = addressEl?.textContent?.trim() || ''

          // Location
          const locationEl = card.querySelector('.location, .city-state, [data-location], .MuiTypography-body2')
          const locationText = locationEl?.textContent?.trim() || ''

          // Price
          const priceEl = card.querySelector('.price, .current-bid, [data-price], .MuiTypography-h6')
          const priceText = priceEl?.textContent?.replace(/[^0-9.]/g, '') || ''
          const price = priceText ? parseFloat(priceText) : null

          // Beds
          const bedsEl = card.querySelector('.beds, [data-beds], .bed-count')
          const bedsText = bedsEl?.textContent?.match(/\d+/)
          const beds = bedsText ? parseInt(bedsText[0]) : null

          // Baths
          const bathsEl = card.querySelector('.baths, [data-baths], .bath-count')
          const bathsText = bathsEl?.textContent?.match(/\d+\.?\d*/)
          const baths = bathsText ? parseFloat(bathsText[0]) : null

          // Sqft
          const sqftEl = card.querySelector('.sqft, [data-sqft], .square-feet')
          const sqftText = sqftEl?.textContent?.replace(/[^0-9]/g, '') || ''
          const sqft = sqftText ? parseInt(sqftText) : null

          // Link
          const linkEl = card.querySelector('a[href*="property"], a[href*="auction"], a')
          let listingUrl = (linkEl as HTMLAnchorElement)?.href || ''

          // Image
          const imageEl = card.querySelector('img')
          const imageUrl = imageEl?.src || imageEl?.getAttribute('data-src') || null

          // Auction date
          const dateEl = card.querySelector('.auction-date, .end-date, [data-auction-date]')
          const auctionDate = dateEl?.textContent?.trim() || null

          // Status
          const statusEl = card.querySelector('.status, .auction-status, [data-status]')
          const status = statusEl?.textContent?.trim() || 'active'

          // Parse location
          let parsedCity = city || ''
          let parsedState = state
          let parsedZip = zipCode || ''

          const locMatch = locationText.match(/([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
          if (locMatch) {
            parsedCity = locMatch[1].trim()
            parsedState = locMatch[2]
            parsedZip = locMatch[3] || ''
          }

          // Generate ID
          const auctionId = card.getAttribute('data-auction-id') ||
                           card.getAttribute('data-property-id') ||
                           listingUrl.match(/property\/(\d+)/) ||
                           `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

          const externalId = `auc-${typeof auctionId === 'string' ? auctionId : auctionId?.[1] || Date.now()}`

          if (address || locationText) {
            results.push({
              externalId,
              address: address || locationText,
              city: parsedCity,
              state: parsedState,
              zipCode: parsedZip,
              price,
              bedrooms: beds,
              bathrooms: baths,
              squareFootage: sqft,
              propertyType: null,
              listingUrl,
              imageUrl,
              auctionDate,
              status,
            })
          }
        } catch (err) {
          console.error('Error parsing card:', err)
        }
      })

      return results
    }, params.state, params.city, params.zipCode)

    // Convert to ScrapedProperty format
    for (const data of propertyData) {
      // Apply price filters
      if (params.minPrice && data.price && data.price < params.minPrice) continue
      if (params.maxPrice && data.price && data.price > params.maxPrice) continue

      properties.push({
        externalId: data.externalId,
        source: 'auction-com',
        address: data.address,
        city: data.city || params.city || '',
        state: data.state || params.state,
        zipCode: data.zipCode || params.zipCode || '',
        price: data.price,
        bedrooms: data.bedrooms,
        bathrooms: data.bathrooms,
        squareFootage: data.squareFootage,
        propertyType: data.propertyType || 'residential',
        listingUrl: data.listingUrl || searchUrl,
        imageUrl: data.imageUrl,
        description: `Auction.com Property - ${data.status || 'active'}`,
        auctionDate: data.auctionDate ? new Date(data.auctionDate) : null,
        listingDate: new Date(),
      })
    }

    console.log(`[Auction.com Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'auction-com',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[Auction.com Scraper] Error:', error)
    return {
      source: 'auction-com',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  } finally {
    if (page) {
      await closePage(page)
    }
  }
}
