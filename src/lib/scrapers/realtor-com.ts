// Realtor.com Scraper - Uses browser automation for dynamic content
import { getPage, closePage, retryOperation } from './browser'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

const REALTOR_BASE_URL = 'https://www.realtor.com'

export async function scrapeRealtorCom(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []
  let page = null

  try {
    // Build search URL - Realtor.com uses a specific URL structure
    // Format: /realestateandhomes-search/City_State/type-single-family-home
    const stateSlug = params.state.toUpperCase()
    let locationSlug = stateSlug

    if (params.city) {
      // Format city name: "New York" -> "New-York"
      const citySlug = params.city.replace(/\s+/g, '-')
      locationSlug = `${citySlug}_${stateSlug}`
    }

    // Build URL with filters
    let searchUrl = `${REALTOR_BASE_URL}/realestateandhomes-search/${locationSlug}`

    // Add property type and price filters
    const filters: string[] = []
    if (params.minPrice || params.maxPrice) {
      const min = params.minPrice || 0
      const max = params.maxPrice || 10000000
      filters.push(`price-${min}-${max}`)
    }

    if (filters.length > 0) {
      searchUrl += '/' + filters.join('/')
    }

    console.log(`[Realtor.com Scraper] Fetching: ${searchUrl}`)

    // Use Puppeteer for dynamic content
    page = await retryOperation(async () => {
      const p = await getPage()
      await p.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 30000 })
      return p
    })

    // Wait for listings to load
    try {
      await page.waitForSelector('[data-testid="property-list"] li, .property-wrap, .srp-list-item, [data-testid="card-content"]', {
        timeout: 10000,
      })
    } catch {
      console.log('[Realtor.com Scraper] No listings found or timeout waiting for elements')
    }

    // Extract property data from the page
    const propertyData = await page.evaluate((defaultState: string, defaultCity: string | undefined, defaultZip: string | undefined) => {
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
        status: string
      }> = []

      // Multiple selector patterns for Realtor.com
      const selectors = [
        '[data-testid="property-list"] li',
        '[data-testid="card-content"]',
        '.property-wrap',
        '.srp-list-item',
        '.component_property-card',
        '[data-testid="srp-card"]',
      ]

      let cards: Element[] = []
      for (const selector of selectors) {
        const found = document.querySelectorAll(selector)
        if (found.length > 0) {
          cards = Array.from(found)
          break
        }
      }

      cards.forEach((card) => {
        try {
          // Price - multiple potential selectors
          const priceSelectors = [
            '[data-testid="card-price"]',
            '.price',
            '.srp-list-item-price',
            '.prop-price',
            '.listing-price',
          ]
          let price: number | null = null
          for (const sel of priceSelectors) {
            const priceEl = card.querySelector(sel)
            if (priceEl) {
              const priceText = priceEl.textContent?.replace(/[^0-9.]/g, '') || ''
              if (priceText) {
                price = parseFloat(priceText)
                break
              }
            }
          }

          // Address - multiple potential selectors
          const addressSelectors = [
            '[data-testid="card-address"]',
            '.address',
            '.srp-list-item-address',
            '.prop-address',
            '.listing-address',
          ]
          let address = ''
          let locationText = ''
          for (const sel of addressSelectors) {
            const addressEl = card.querySelector(sel)
            if (addressEl) {
              address = addressEl.textContent?.trim() || ''
              if (address) break
            }
          }

          // Location (city, state, zip) - often separate from street address
          const locationSelectors = [
            '[data-testid="card-address-2"]',
            '.address-locality',
            '.city-state',
          ]
          for (const sel of locationSelectors) {
            const locEl = card.querySelector(sel)
            if (locEl) {
              locationText = locEl.textContent?.trim() || ''
              if (locationText) break
            }
          }

          // Beds/Baths/Sqft - usually in a meta section
          const metaSelectors = [
            '[data-testid="card-meta"]',
            '.property-meta',
            '.srp-list-item-meta',
          ]
          let beds: number | null = null
          let baths: number | null = null
          let sqft: number | null = null

          for (const sel of metaSelectors) {
            const metaEl = card.querySelector(sel)
            if (metaEl) {
              const metaText = metaEl.textContent || ''
              const bedsMatch = metaText.match(/(\d+)\s*(?:bed|bd|br)/i)
              const bathsMatch = metaText.match(/(\d+\.?\d*)\s*(?:bath|ba)/i)
              const sqftMatch = metaText.match(/([\d,]+)\s*(?:sqft|sq\.?\s*ft)/i)

              if (bedsMatch) beds = parseInt(bedsMatch[1])
              if (bathsMatch) baths = parseFloat(bathsMatch[1])
              if (sqftMatch) sqft = parseInt(sqftMatch[1].replace(/,/g, ''))

              if (beds || baths || sqft) break
            }
          }

          // Also try individual bed/bath elements
          const bedEl = card.querySelector('[data-testid="property-meta-beds"], .beds')
          const bathEl = card.querySelector('[data-testid="property-meta-baths"], .baths')
          const sqftEl = card.querySelector('[data-testid="property-meta-sqft"], .sqft')

          if (bedEl && !beds) {
            const match = bedEl.textContent?.match(/\d+/)
            if (match) beds = parseInt(match[0])
          }
          if (bathEl && !baths) {
            const match = bathEl.textContent?.match(/\d+\.?\d*/)
            if (match) baths = parseFloat(match[0])
          }
          if (sqftEl && !sqft) {
            const match = sqftEl.textContent?.replace(/,/g, '').match(/\d+/)
            if (match) sqft = parseInt(match[0])
          }

          // Link
          const linkEl = card.querySelector('a[href*="/realestateandhomes-detail/"]') ||
                         card.querySelector('a')
          let listingUrl = (linkEl as HTMLAnchorElement)?.href || ''

          // Image
          const imageEl = card.querySelector('img')
          let imageUrl = imageEl?.src || imageEl?.getAttribute('data-src') || null
          // Skip placeholder images
          if (imageUrl?.includes('placeholder') || imageUrl?.includes('no-photo')) {
            imageUrl = null
          }

          // Status
          const statusEl = card.querySelector('.status, [data-testid="card-status"]')
          const status = statusEl?.textContent?.trim()?.toLowerCase() || 'for sale'

          // Parse location
          let city = defaultCity || ''
          let state = defaultState
          let zipCode = defaultZip || ''

          // Try to parse from location text "City, ST 12345"
          const locMatch = locationText.match(/([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
          if (locMatch) {
            city = locMatch[1].trim()
            state = locMatch[2]
            zipCode = locMatch[3] || ''
          } else if (address) {
            // Try to parse from combined address
            const addrMatch = address.match(/([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
            if (addrMatch) {
              city = addrMatch[1].trim()
              state = addrMatch[2]
              zipCode = addrMatch[3] || ''
            }
          }

          // Extract property ID from URL
          const propIdMatch = listingUrl.match(/\/realestateandhomes-detail\/([^/]+)/) ||
                              listingUrl.match(/\/M(\d+)/)
          const externalId = propIdMatch
            ? `rc-${propIdMatch[1]}`
            : `rc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

          // Determine property type
          let propertyType: string | null = null
          const typeText = card.textContent?.toLowerCase() || ''
          if (typeText.includes('condo')) propertyType = 'condo'
          else if (typeText.includes('townhouse') || typeText.includes('townhome')) propertyType = 'townhouse'
          else if (typeText.includes('multi') || typeText.includes('duplex')) propertyType = 'multi_family'
          else if (typeText.includes('land') || typeText.includes('lot')) propertyType = 'land'
          else propertyType = 'single_family'

          if (address || price) {
            results.push({
              externalId,
              address: address || locationText,
              city,
              state,
              zipCode,
              price,
              bedrooms: beds,
              bathrooms: baths,
              squareFootage: sqft,
              propertyType,
              listingUrl,
              imageUrl,
              status,
            })
          }
        } catch (err) {
          console.error('Error parsing card:', err)
        }
      })

      return results
    }, params.state, params.city, params.zipCode)

    // Convert to ScrapedProperty format and apply filters
    for (const data of propertyData) {
      // Apply price filters
      if (params.minPrice && data.price && data.price < params.minPrice) continue
      if (params.maxPrice && data.price && data.price > params.maxPrice) continue

      properties.push({
        externalId: data.externalId,
        source: 'realtor-com',
        address: data.address,
        city: data.city || params.city || '',
        state: data.state || params.state,
        zipCode: data.zipCode || params.zipCode || '',
        price: data.price,
        bedrooms: data.bedrooms,
        bathrooms: data.bathrooms,
        squareFootage: data.squareFootage,
        propertyType: data.propertyType,
        listingUrl: data.listingUrl || searchUrl,
        imageUrl: data.imageUrl,
        description: `Realtor.com listing - ${data.status || 'For Sale'}`,
        auctionDate: null,
        listingDate: new Date(),
      })
    }

    console.log(`[Realtor.com Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'realtor-com',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[Realtor.com Scraper] Error:', error)
    return {
      source: 'realtor-com',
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
