// HUD Homes Scraper - hud.com (aggregates HUD properties)
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

// State abbreviation to lowercase name mapping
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
  'WI': 'wisconsin', 'WY': 'wyoming', 'DC': 'dc',
}

export async function scrapeHudHomes(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []

  try {
    const stateAbbrev = params.state.toUpperCase()
    const stateName = STATE_NAMES[stateAbbrev] || stateAbbrev.toLowerCase()

    // Build URL - hud.com uses city-based or state-based URLs
    let searchUrl: string
    if (params.city) {
      const citySlug = params.city.toLowerCase().replace(/\s+/g, '-')
      searchUrl = `https://www.hud.com/${stateName}/${citySlug}`
    } else {
      searchUrl = `https://www.hud.com/state/${stateAbbrev.toLowerCase()}`
    }

    console.log(`[HUD Scraper] Fetching: ${searchUrl}`)

    const response = await fetch(searchUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`)
    }

    const html = await response.text()
    const $ = cheerio.load(html)

    // Parse city links to get listing counts and available cities
    const cityLinks: { city: string; count: number; url: string }[] = []

    $('a[href*="/"]').each((_, element) => {
      const $el = $(element)
      const href = $el.attr('href') || ''
      const text = $el.text().trim()

      // Match city links with counts like "Indianapolis (3,622)"
      const cityMatch = text.match(/^([A-Za-z\s]+)\s*\((\d+[,\d]*)\)$/)
      if (cityMatch && href.includes(stateName)) {
        const city = cityMatch[1].trim()
        const count = parseInt(cityMatch[2].replace(/,/g, ''))

        // Filter by city if specified
        if (params.city && !city.toLowerCase().includes(params.city.toLowerCase())) {
          return
        }

        cityLinks.push({
          city,
          count,
          url: href.startsWith('http') ? href : `https://www.hud.com${href}`,
        })
      }
    })

    // If we have city links and a city filter, fetch that city's listings
    if (params.city && cityLinks.length > 0) {
      const targetCity = cityLinks.find(c =>
        c.city.toLowerCase() === params.city!.toLowerCase() ||
        c.city.toLowerCase().includes(params.city!.toLowerCase())
      )

      if (targetCity) {
        try {
          const cityResponse = await fetch(targetCity.url, {
            headers: {
              'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            },
          })

          if (cityResponse.ok) {
            const cityHtml = await cityResponse.text()
            const $city = cheerio.load(cityHtml)

            // Parse property listings
            parseListings($city, properties, params, targetCity.city)
          }
        } catch (err) {
          console.error(`[HUD Scraper] Error fetching city ${targetCity.city}:`, err)
        }
      }
    }

    // Also try to parse any listings directly visible on the state page
    parseListings($, properties, params, params.city || '')

    // If no listings found but we have city data, create summary entries
    if (properties.length === 0 && cityLinks.length > 0) {
      // Take top cities with most listings
      const topCities = cityLinks
        .sort((a, b) => b.count - a.count)
        .slice(0, 20)

      for (const cityInfo of topCities) {
        // Create a placeholder entry pointing to the listing page
        properties.push({
          externalId: `hud-${cityInfo.city.toLowerCase().replace(/\s+/g, '-')}-summary`,
          source: 'hud-homes',
          address: `${cityInfo.count} HUD properties available`,
          city: cityInfo.city,
          state: params.state,
          zipCode: '',
          price: null,
          bedrooms: null,
          bathrooms: null,
          squareFootage: null,
          propertyType: null,
          listingUrl: cityInfo.url,
          imageUrl: null,
          description: `${cityInfo.count} foreclosure/HUD listings in ${cityInfo.city}`,
          auctionDate: null,
          listingDate: new Date(),
        })
      }
    }

    console.log(`[HUD Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'hud-homes',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[HUD Scraper] Error:', error)
    return {
      source: 'hud-homes',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}

function parseListings(
  $: cheerio.CheerioAPI,
  properties: ScrapedProperty[],
  params: SearchParams,
  defaultCity: string
): void {
  // Look for property cards/listings
  $('.property-card, .listing-card, .property-item, [class*="PropertyCard"], [class*="listing"]').each((_, element) => {
    try {
      const $el = $(element)

      // Extract price
      const priceText = $el.find('[class*="price"], [class*="Price"], .amount').first().text()
      const priceMatch = priceText.match(/\$?([\d,]+)/)
      const price = priceMatch ? parseFloat(priceMatch[1].replace(/,/g, '')) : null

      // Apply price filters
      if (params.minPrice && price && price < params.minPrice) return
      if (params.maxPrice && price && price > params.maxPrice) return

      // Extract address
      const addressEl = $el.find('[class*="address"], [class*="Address"], .street').first()
      const address = addressEl.text().trim()
      if (!address || address.includes('properties available')) return

      // Extract city/location
      const locationText = $el.find('[class*="city"], [class*="location"]').text().trim()
      let city = defaultCity
      let zipCode = ''

      const locMatch = locationText.match(/([^,]+),?\s*[A-Z]{2}?\s*(\d{5})?/)
      if (locMatch) {
        city = locMatch[1].trim() || defaultCity
        zipCode = locMatch[2] || ''
      }

      // Extract beds/baths/sqft
      const detailsText = $el.text()
      const bedsMatch = detailsText.match(/(\d+)\s*(?:bed|br|bedroom)/i)
      const bathsMatch = detailsText.match(/([\d.]+)\s*(?:bath|ba)/i)
      const sqftMatch = detailsText.match(/([\d,]+)\s*(?:sq|sqft)/i)

      // Get listing URL
      const linkEl = $el.find('a').first()
      let listingUrl = linkEl.attr('href') || ''
      if (listingUrl && !listingUrl.startsWith('http')) {
        listingUrl = `https://www.hud.com${listingUrl}`
      }

      // Get image
      const imgEl = $el.find('img').first()
      const imageUrl = imgEl.attr('src') || imgEl.attr('data-src') || null

      const externalId = `hud-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

      properties.push({
        externalId,
        source: 'hud-homes',
        address,
        city,
        state: params.state,
        zipCode,
        price,
        bedrooms: bedsMatch ? parseInt(bedsMatch[1]) : null,
        bathrooms: bathsMatch ? parseFloat(bathsMatch[1]) : null,
        squareFootage: sqftMatch ? parseInt(sqftMatch[1].replace(/,/g, '')) : null,
        propertyType: 'Single Family',
        listingUrl,
        imageUrl,
        description: 'HUD/Foreclosure Property',
        auctionDate: null,
        listingDate: new Date(),
      })
    } catch (err) {
      // Skip malformed entries
    }
  })
}
