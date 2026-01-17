// Foreclosure.com Scraper
// Primary source - aggregates HUD, Fannie Mae, Freddie Mac, Sheriff Sales, Auctions
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

// State name to abbreviation mapping
const STATE_NAMES: Record<string, string> = {
  'AL': 'alabama', 'AK': 'alaska', 'AZ': 'arizona', 'AR': 'arkansas',
  'CA': 'california', 'CO': 'colorado', 'CT': 'connecticut', 'DE': 'delaware',
  'FL': 'florida', 'GA': 'georgia', 'HI': 'hawaii', 'ID': 'idaho',
  'IL': 'illinois', 'IN': 'indiana', 'IA': 'iowa', 'KS': 'kansas',
  'KY': 'kentucky', 'LA': 'louisiana', 'ME': 'maine', 'MD': 'maryland',
  'MA': 'massachusetts', 'MI': 'michigan', 'MN': 'minnesota', 'MS': 'mississippi',
  'MO': 'missouri', 'MT': 'montana', 'NE': 'nebraska', 'NV': 'nevada',
  'NH': 'new-hampshire', 'NJ': 'new-jersey', 'NM': 'new-mexico', 'NY': 'new-york',
  'NC': 'north-carolina', 'ND': 'north-dakota', 'OH': 'ohio', 'OK': 'oklahoma',
  'OR': 'oregon', 'PA': 'pennsylvania', 'RI': 'rhode-island', 'SC': 'south-carolina',
  'SD': 'south-dakota', 'TN': 'tennessee', 'TX': 'texas', 'UT': 'utah',
  'VT': 'vermont', 'VA': 'virginia', 'WA': 'washington', 'WV': 'west-virginia',
  'WI': 'wisconsin', 'WY': 'wyoming', 'DC': 'district-of-columbia',
}

export async function scrapeForeclosureCom(params: SearchParams): Promise<ScraperResult> {
  const properties: ScrapedProperty[] = []

  try {
    const stateName = STATE_NAMES[params.state.toUpperCase()] || params.state.toLowerCase()

    // Build URL with price filters
    let url = `https://www.foreclosure.com/listings/${stateName}/`
    const urlParams: string[] = []

    if (params.minPrice) {
      urlParams.push(`mn=${Math.round(params.minPrice / 1000)}`) // Price in thousands
    }
    if (params.maxPrice) {
      urlParams.push(`mx=${Math.round(params.maxPrice / 1000)}`)
    }

    if (urlParams.length > 0) {
      url += '?' + urlParams.join('&')
    }

    console.log(`[Foreclosure.com Scraper] Fetching: ${url}`)

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Connection': 'keep-alive',
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    // Parse property listings - they use data attributes and specific classes
    $('[data-test="propertyCard"], .property-card, .listing-card, [class*="PropertyCard"]').each((_, element) => {
      try {
        const $el = $(element)

        // Get price - look for EMV (Estimated Market Value) or list price
        const priceText = $el.find('[class*="price"], [class*="Price"], .emv').first().text()
        const priceMatch = priceText.match(/\$?([\d,]+)/)
        const price = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, '')) : null

        // Apply price filters
        if (params.minPrice && price && price < params.minPrice) return
        if (params.maxPrice && price && price > params.maxPrice) return

        // Get address
        const addressEl = $el.find('[class*="address"], [class*="Address"], .street-address').first()
        const address = addressEl.text().trim()
        if (!address) return

        // Get city/state/zip
        const locationEl = $el.find('[class*="city"], [class*="location"], .city-state').first()
        const locationText = locationEl.text().trim()

        let city = ''
        let state = params.state
        let zipCode = ''

        // Parse "City, ST 12345" format
        const locMatch = locationText.match(/([^,]+),?\s*([A-Z]{2})?\s*(\d{5})?/)
        if (locMatch) {
          city = locMatch[1]?.trim() || ''
          state = locMatch[2] || params.state
          zipCode = locMatch[3] || ''
        }

        // Filter by city if specified
        if (params.city && city.toLowerCase() !== params.city.toLowerCase()) {
          // Check if city contains the search term
          if (!city.toLowerCase().includes(params.city.toLowerCase())) return
        }

        // Get beds/baths/sqft
        const detailsText = $el.text()
        const bedsMatch = detailsText.match(/(\d+)\s*(?:bed|br|bedroom)/i)
        const bathsMatch = detailsText.match(/([\d.]+)\s*(?:bath|ba|bathroom)/i)
        const sqftMatch = detailsText.match(/([\d,]+)\s*(?:sq\.?\s*ft|sqft|square feet)/i)

        const bedrooms = bedsMatch ? parseInt(bedsMatch[1]) : null
        const bathrooms = bathsMatch ? parseFloat(bathsMatch[1]) : null
        const squareFootage = sqftMatch ? parseInt(sqftMatch[1].replace(/,/g, '')) : null

        // Get property type
        const typeText = $el.find('[class*="type"], [class*="Type"]').text().toLowerCase()
        let propertyType = 'Single Family'
        if (typeText.includes('condo')) propertyType = 'Condo'
        else if (typeText.includes('multi')) propertyType = 'Multi-Family'
        else if (typeText.includes('mobile')) propertyType = 'Mobile Home'
        else if (typeText.includes('land')) propertyType = 'Land'

        // Get listing URL
        const linkEl = $el.find('a[href*="/listing/"], a[href*="/property/"]').first()
        let listingUrl = linkEl.attr('href') || ''
        if (listingUrl && !listingUrl.startsWith('http')) {
          listingUrl = `https://www.foreclosure.com${listingUrl}`
        }

        // Get image
        const imgEl = $el.find('img').first()
        const imageUrl = imgEl.attr('src') || imgEl.attr('data-src') || null

        // Get auction date if present
        const auctionText = $el.text()
        const auctionMatch = auctionText.match(/AUCTION:\s*(\d{2}-\d{2}-\d{4})/i)
        const auctionDate = auctionMatch ? new Date(auctionMatch[1]) : null

        // Determine listing type for description
        const listingType = $el.find('[class*="badge"], [class*="tag"], [class*="label"]').first().text().trim() || 'Foreclosure'

        const externalId = `fc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

        properties.push({
          externalId,
          source: 'foreclosure-com',
          address,
          city,
          state,
          zipCode,
          price,
          bedrooms,
          bathrooms,
          squareFootage,
          propertyType,
          listingUrl: listingUrl || url,
          imageUrl,
          description: `${listingType} - Foreclosure.com`,
          auctionDate,
          listingDate: new Date(),
        })
      } catch (err) {
        console.error('[Foreclosure.com Scraper] Error parsing listing:', err)
      }
    })

    // Alternative parsing - look for structured data in text
    if (properties.length === 0) {
      // Try parsing the visible listing format from the HTML
      const listingBlocks = html.match(/\$[\d,]+\s*EMV[^<]*<[^>]*>[^<]*(?:St|Ave|Rd|Dr|Blvd|Ln|Way|Ct)[^<]*/gi) || []

      for (const block of listingBlocks.slice(0, 50)) {
        try {
          const priceMatch = block.match(/\$([\d,]+)/)
          const price = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, '')) : null

          if (params.minPrice && price && price < params.minPrice) continue
          if (params.maxPrice && price && price > params.maxPrice) continue

          // Extract address
          const addressMatch = block.match(/([A-Z]?[a-z]*\s*\d+[^,]+(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Blvd|Boulevard|Ln|Lane|Way|Ct|Court|Pl|Place)[^,]*)/i)
          if (!addressMatch) continue

          const address = addressMatch[1].trim()

          // Extract city, state, zip
          const locationMatch = block.match(/([A-Za-z\s]+),\s*([A-Z]{2})\s*(\d{5})?/)
          const city = locationMatch ? locationMatch[1].trim() : ''
          const state = locationMatch ? locationMatch[2] : params.state
          const zipCode = locationMatch ? (locationMatch[3] || '') : ''

          if (params.city && !city.toLowerCase().includes(params.city.toLowerCase())) continue

          properties.push({
            externalId: `fc-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            source: 'foreclosure-com',
            address,
            city,
            state,
            zipCode,
            price,
            bedrooms: null,
            bathrooms: null,
            squareFootage: null,
            propertyType: 'Single Family',
            listingUrl: url,
            imageUrl: null,
            description: 'Foreclosure - Foreclosure.com',
            auctionDate: null,
            listingDate: new Date(),
          })
        } catch (err) {
          // Skip malformed entries
        }
      }
    }

    console.log(`[Foreclosure.com Scraper] Found ${properties.length} properties`)

    return {
      source: 'foreclosure-com',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[Foreclosure.com Scraper] Error:', error)
    return {
      source: 'foreclosure-com',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}
