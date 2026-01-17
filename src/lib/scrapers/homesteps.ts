// Freddie Mac HomeSteps Scraper - homesteps.com
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

const HOMESTEPS_BASE_URL = 'https://www.homesteps.com'

export async function scrapeHomeSteps(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []

  try {
    // HomeSteps uses a property search with state filter
    const searchUrl = `${HOMESTEPS_BASE_URL}/listings?state=${params.state.toUpperCase()}`

    console.log(`[HomeSteps Scraper] Fetching: ${searchUrl}`)

    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    // Parse property listings
    $('.property-listing, .listing-card, .home-listing, [data-listing-id]').each((_, element) => {
      try {
        const $el = $(element)

        const addressEl = $el.find('.address, .property-address, .listing-address')
        const locationEl = $el.find('.location, .city-state, .property-location')
        const priceEl = $el.find('.price, .list-price, .asking-price')
        const bedsEl = $el.find('.beds, .bedrooms')
        const bathsEl = $el.find('.baths, .bathrooms')
        const sqftEl = $el.find('.sqft, .square-feet, .size')
        const linkEl = $el.find('a[href*="property"], a[href*="listing"]')
        const imageEl = $el.find('img.property-img, img.listing-image, img[src*="property"]')
        const statusEl = $el.find('.status, .listing-status')

        const address = addressEl.text().trim()
        const location = locationEl.text().trim()

        if (!address && !location) return

        // Parse price
        const priceText = priceEl.text().replace(/[^0-9.]/g, '')
        const price = priceText ? parseFloat(priceText) : null

        // Apply filters
        if (params.minPrice && price && price < params.minPrice) return
        if (params.maxPrice && price && price > params.maxPrice) return

        // Filter by city if specified
        const locationLower = location.toLowerCase()
        if (params.city && !locationLower.includes(params.city.toLowerCase())) return

        // Parse beds/baths/sqft
        const beds = parseInt(bedsEl.text()) || null
        const baths = parseFloat(bathsEl.text()) || null
        const sqft = parseInt(sqftEl.text().replace(/[^0-9]/g, '')) || null

        // Get listing URL
        let listingUrl = linkEl.attr('href') || ''
        if (listingUrl && !listingUrl.startsWith('http')) {
          listingUrl = `${HOMESTEPS_BASE_URL}${listingUrl.startsWith('/') ? '' : '/'}${listingUrl}`
        }

        // Parse location components
        const locationParts = parseLocation(location, params.state)

        // Extract listing ID
        const listingId = $el.attr('data-listing-id') ||
                          listingUrl.match(/property\/(\d+)/) ||
                          listingUrl.match(/listing\/([A-Z0-9]+)/i)
        const externalId = listingId
          ? `hs-${typeof listingId === 'string' ? listingId : listingId[1]}`
          : `hs-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

        // Get status
        const status = statusEl.text().trim().toLowerCase()

        const property: ScrapedProperty = {
          externalId,
          source: 'homesteps',
          address: address || location,
          city: locationParts.city || params.city || '',
          state: locationParts.state || params.state,
          zipCode: locationParts.zipCode || params.zipCode || '',
          price,
          bedrooms: beds,
          bathrooms: baths,
          squareFootage: sqft,
          propertyType: 'single_family',
          listingUrl: listingUrl || searchUrl,
          imageUrl: imageEl.attr('src') || imageEl.attr('data-src') || null,
          description: `Freddie Mac HomeSteps Property${status ? ` - ${status}` : ''}`,
          auctionDate: null,
          listingDate: new Date(),
        }

        properties.push(property)
      } catch (err) {
        console.error('[HomeSteps Scraper] Error parsing property:', err)
      }
    })

    // Try embedded JSON data
    if (properties.length === 0) {
      const scripts = $('script').toArray()
      for (const script of scripts) {
        const content = $(script).html() || ''

        const patterns = [
          /window\.listings\s*=\s*(\[[\s\S]*?\]);/,
          /var\s+properties\s*=\s*(\[[\s\S]*?\]);/,
          /"properties"\s*:\s*(\[[\s\S]*?\])/,
        ]

        for (const pattern of patterns) {
          const match = content.match(pattern)
          if (match) {
            try {
              const data = JSON.parse(match[1])
              for (const item of data) {
                const itemPrice = parseFloat(item.price || item.listPrice) || null

                // Apply filters
                if (params.minPrice && itemPrice && itemPrice < params.minPrice) continue
                if (params.maxPrice && itemPrice && itemPrice > params.maxPrice) continue
                if (params.city && item.city && !item.city.toLowerCase().includes(params.city.toLowerCase())) continue

                properties.push({
                  externalId: `hs-${item.id || item.listingId || Date.now()}`,
                  source: 'homesteps',
                  address: item.address || item.streetAddress || '',
                  city: item.city || params.city || '',
                  state: item.state || params.state,
                  zipCode: item.zip || item.zipCode || params.zipCode || '',
                  price: itemPrice,
                  bedrooms: parseInt(item.beds || item.bedrooms) || null,
                  bathrooms: parseFloat(item.baths || item.bathrooms) || null,
                  squareFootage: parseInt(item.sqft || item.squareFeet) || null,
                  propertyType: item.propertyType || 'single_family',
                  listingUrl: item.url || `${HOMESTEPS_BASE_URL}/listing/${item.id}`,
                  imageUrl: item.image || item.photo || null,
                  description: item.description || 'Freddie Mac HomeSteps Property',
                  auctionDate: null,
                  listingDate: item.listDate ? new Date(item.listDate) : new Date(),
                })
              }
              break
            } catch {
              // Continue to next pattern
            }
          }
        }
      }
    }

    console.log(`[HomeSteps Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'homesteps',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[HomeSteps Scraper] Error:', error)
    return {
      source: 'homesteps',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}

function parseLocation(text: string, defaultState: string): { city: string; state: string; zipCode: string } {
  // Try "City, ST 12345" format
  const fullMatch = text.match(/^([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
  if (fullMatch) {
    return {
      city: fullMatch[1].trim(),
      state: fullMatch[2],
      zipCode: fullMatch[3] || '',
    }
  }

  return {
    city: text,
    state: defaultState,
    zipCode: '',
  }
}
