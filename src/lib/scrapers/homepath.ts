// Fannie Mae HomePath Scraper - homepath.fanniemae.com
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

const HOMEPATH_BASE_URL = 'https://www.homepath.com'

export async function scrapeHomePath(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []

  try {
    // HomePath uses a search API - build the request
    // The site uses location-based search with state/city
    const location = params.city
      ? `${params.city}, ${params.state}`
      : params.state

    // Try the search page first
    const searchUrl = `${HOMEPATH_BASE_URL}/homes?location=${encodeURIComponent(location)}`

    console.log(`[HomePath Scraper] Fetching: ${searchUrl}`)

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

    // Parse property cards - HomePath uses a card-based layout
    $('.property-card, .listing-card, [data-property-id], .home-card').each((_, element) => {
      try {
        const $el = $(element)

        const addressEl = $el.find('.address, .property-address, .street-address')
        const cityStateEl = $el.find('.city-state, .location, .property-location')
        const priceEl = $el.find('.price, .list-price, .property-price')
        const bedsEl = $el.find('.beds, .bedrooms, [data-beds]')
        const bathsEl = $el.find('.baths, .bathrooms, [data-baths]')
        const sqftEl = $el.find('.sqft, .square-feet, [data-sqft]')
        const linkEl = $el.find('a[href*="property"], a[href*="listing"]')
        const imageEl = $el.find('img.property-image, img[src*="property"]')

        const address = addressEl.text().trim()
        const cityState = cityStateEl.text().trim()

        if (!address && !cityState) return

        // Parse price
        const priceText = priceEl.text().replace(/[^0-9.]/g, '')
        const price = priceText ? parseFloat(priceText) : null

        // Apply price filters
        if (params.minPrice && price && price < params.minPrice) return
        if (params.maxPrice && price && price > params.maxPrice) return

        // Parse beds/baths/sqft
        const beds = parseInt(bedsEl.text()) || parseInt(bedsEl.attr('data-beds') || '')
        const baths = parseFloat(bathsEl.text()) || parseFloat(bathsEl.attr('data-baths') || '')
        const sqft = parseInt(sqftEl.text().replace(/[^0-9]/g, '')) || parseInt(sqftEl.attr('data-sqft') || '')

        // Get listing URL
        let listingUrl = linkEl.attr('href') || ''
        if (listingUrl && !listingUrl.startsWith('http')) {
          listingUrl = `${HOMEPATH_BASE_URL}${listingUrl.startsWith('/') ? '' : '/'}${listingUrl}`
        }

        // Parse city/state from text
        const cityStateParts = parseCityState(cityState, params.state)

        // Extract property ID
        const propId = $el.attr('data-property-id') ||
                       listingUrl.match(/property\/(\d+)/) ||
                       listingUrl.match(/([A-Z0-9]{10,})/)
        const externalId = propId
          ? `hp-${typeof propId === 'string' ? propId : propId[1]}`
          : `hp-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

        const property: ScrapedProperty = {
          externalId,
          source: 'homepath',
          address: address || cityState,
          city: cityStateParts.city || params.city || '',
          state: cityStateParts.state || params.state,
          zipCode: cityStateParts.zipCode || params.zipCode || '',
          price,
          bedrooms: beds || null,
          bathrooms: baths || null,
          squareFootage: sqft || null,
          propertyType: 'single_family',
          listingUrl: listingUrl || searchUrl,
          imageUrl: imageEl.attr('src') || imageEl.attr('data-src') || null,
          description: 'Fannie Mae HomePath Property - Bank-owned foreclosure',
          auctionDate: null,
          listingDate: new Date(),
        }

        properties.push(property)
      } catch (err) {
        console.error('[HomePath Scraper] Error parsing property:', err)
      }
    })

    // Try to extract data from embedded JSON/JavaScript
    if (properties.length === 0) {
      const scripts = $('script').toArray()
      for (const script of scripts) {
        const content = $(script).html() || ''

        // Look for property data in various formats
        const dataPatterns = [
          /window\.__INITIAL_STATE__\s*=\s*({[\s\S]*?});/,
          /properties\s*:\s*(\[[\s\S]*?\])/,
          /"listings"\s*:\s*(\[[\s\S]*?\])/,
          /var\s+propertyData\s*=\s*(\[[\s\S]*?\]);/,
        ]

        for (const pattern of dataPatterns) {
          const match = content.match(pattern)
          if (match) {
            try {
              const data = JSON.parse(match[1])
              const propArray = Array.isArray(data) ? data : (data.properties || data.listings || [])

              for (const item of propArray) {
                // Apply price filters
                const itemPrice = parseFloat(item.price || item.listPrice) || null
                if (params.minPrice && itemPrice && itemPrice < params.minPrice) continue
                if (params.maxPrice && itemPrice && itemPrice > params.maxPrice) continue

                properties.push({
                  externalId: `hp-${item.id || item.propertyId || Date.now()}`,
                  source: 'homepath',
                  address: item.address || item.streetAddress || '',
                  city: item.city || params.city || '',
                  state: item.state || params.state,
                  zipCode: item.zip || item.zipCode || params.zipCode || '',
                  price: itemPrice,
                  bedrooms: parseInt(item.beds || item.bedrooms) || null,
                  bathrooms: parseFloat(item.baths || item.bathrooms) || null,
                  squareFootage: parseInt(item.sqft || item.squareFeet) || null,
                  propertyType: item.propertyType || 'single_family',
                  listingUrl: item.url || item.detailUrl || `${HOMEPATH_BASE_URL}/property/${item.id}`,
                  imageUrl: item.image || item.thumbnail || item.photo || null,
                  description: item.description || 'Fannie Mae HomePath Property',
                  auctionDate: null,
                  listingDate: item.listDate ? new Date(item.listDate) : new Date(),
                })
              }
              break
            } catch (err) {
              // Continue to next pattern
            }
          }
        }
      }
    }

    console.log(`[HomePath Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'homepath',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[HomePath Scraper] Error:', error)
    return {
      source: 'homepath',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}

function parseCityState(text: string, defaultState: string): { city: string; state: string; zipCode: string } {
  // Try "City, ST 12345" format
  const fullMatch = text.match(/^([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
  if (fullMatch) {
    return {
      city: fullMatch[1].trim(),
      state: fullMatch[2],
      zipCode: fullMatch[3] || '',
    }
  }

  // Try "City ST" format (no comma)
  const simpleMatch = text.match(/^([A-Za-z\s]+)\s+([A-Z]{2})/)
  if (simpleMatch) {
    return {
      city: simpleMatch[1].trim(),
      state: simpleMatch[2],
      zipCode: '',
    }
  }

  return {
    city: text,
    state: defaultState,
    zipCode: '',
  }
}
