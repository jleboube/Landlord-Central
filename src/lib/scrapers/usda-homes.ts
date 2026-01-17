// USDA Rural Development Properties Scraper
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

const USDA_BASE_URL = 'https://properties.sc.egov.usda.gov'

export async function scrapeUsdaHomes(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []

  try {
    // USDA property search - they have a public search interface
    const searchParams = new URLSearchParams()
    searchParams.set('State', params.state.toUpperCase())

    if (params.city) {
      searchParams.set('City', params.city)
    }
    if (params.zipCode) {
      searchParams.set('Zip', params.zipCode)
    }

    const searchUrl = `${USDA_BASE_URL}/USDAProperties/propertyList?${searchParams.toString()}`
    console.log(`[USDA Scraper] Fetching: ${searchUrl}`)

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

    // Parse property listings from USDA format
    $('table.property-list tr, .property-row, .listing-item, .property-card').each((_, element) => {
      try {
        const $el = $(element)
        if ($el.find('th').length > 0) return // Skip header rows

        const addressEl = $el.find('.address, td:first-child, .property-address')
        const priceEl = $el.find('.price, .list-price, td:nth-child(2)')
        const typeEl = $el.find('.property-type, td:nth-child(3)')
        const linkEl = $el.find('a[href*="property"], a[href*="detail"]')
        const imageEl = $el.find('img')

        const address = addressEl.text().trim()
        if (!address) return

        // Parse price
        const priceText = priceEl.text().replace(/[^0-9.]/g, '')
        const price = priceText ? parseFloat(priceText) : null

        // Get listing URL
        let listingUrl = linkEl.attr('href') || ''
        if (listingUrl && !listingUrl.startsWith('http')) {
          listingUrl = `${USDA_BASE_URL}${listingUrl.startsWith('/') ? '' : '/'}${listingUrl}`
        }

        // Parse address components
        const addressParts = parseUsdaAddress(address, params.state)

        // Extract property ID
        const propIdMatch = listingUrl.match(/id=(\d+)/) || listingUrl.match(/property\/(\d+)/)
        const externalId = propIdMatch ? `usda-${propIdMatch[1]}` : `usda-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

        // Get property type
        const propType = typeEl.text().trim().toLowerCase()

        const property: ScrapedProperty = {
          externalId,
          source: 'usda-rural',
          address: addressParts.street,
          city: addressParts.city || params.city || '',
          state: addressParts.state || params.state,
          zipCode: addressParts.zipCode || params.zipCode || '',
          price,
          bedrooms: null,
          bathrooms: null,
          squareFootage: null,
          propertyType: propType.includes('sfh') ? 'single_family' : propType || null,
          listingUrl: listingUrl || searchUrl,
          imageUrl: imageEl.attr('src') || null,
          description: 'USDA Rural Development Property',
          auctionDate: null,
          listingDate: new Date(),
        }

        properties.push(property)
      } catch (err) {
        console.error('[USDA Scraper] Error parsing property:', err)
      }
    })

    // Try alternative format - divs with property data
    if (properties.length === 0) {
      $('[data-property], .prop-item, .result-item').each((_, element) => {
        try {
          const $el = $(element)
          const dataAttr = $el.attr('data-property')

          if (dataAttr) {
            // JSON data in attribute
            const data = JSON.parse(dataAttr)
            properties.push({
              externalId: `usda-${data.id || Date.now()}`,
              source: 'usda-rural',
              address: data.address || '',
              city: data.city || params.city || '',
              state: data.state || params.state,
              zipCode: data.zip || params.zipCode || '',
              price: parseFloat(data.price) || null,
              bedrooms: parseInt(data.beds) || null,
              bathrooms: parseFloat(data.baths) || null,
              squareFootage: parseInt(data.sqft) || null,
              propertyType: data.type || null,
              listingUrl: data.url || `${USDA_BASE_URL}/property/${data.id}`,
              imageUrl: data.image || null,
              description: 'USDA Rural Development Property',
              auctionDate: null,
              listingDate: new Date(),
            })
          } else {
            // Parse from text content
            const text = $el.text()
            const addressMatch = text.match(/(\d+[^,]+),\s*([^,]+),\s*([A-Z]{2})\s*(\d{5})/)
            if (addressMatch) {
              const priceMatch = text.match(/\$[\d,]+/)
              properties.push({
                externalId: `usda-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                source: 'usda-rural',
                address: addressMatch[1].trim(),
                city: addressMatch[2].trim(),
                state: addressMatch[3],
                zipCode: addressMatch[4] || '',
                price: priceMatch ? parseFloat(priceMatch[0].replace(/[$,]/g, '')) : null,
                bedrooms: null,
                bathrooms: null,
                squareFootage: null,
                propertyType: null,
                listingUrl: $el.find('a').attr('href') || USDA_BASE_URL,
                imageUrl: $el.find('img').attr('src') || null,
                description: 'USDA Rural Development Property',
                auctionDate: null,
                listingDate: new Date(),
              })
            }
          }
        } catch (err) {
          console.error('[USDA Scraper] Error parsing alternative format:', err)
        }
      })
    }

    console.log(`[USDA Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'usda-rural',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[USDA Scraper] Error:', error)
    return {
      source: 'usda-rural',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}

function parseUsdaAddress(address: string, defaultState: string): { street: string; city: string; state: string; zipCode: string } {
  // Try "123 Main St, City, ST 12345" format
  const fullMatch = address.match(/^(.+?),\s*([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
  if (fullMatch) {
    return {
      street: fullMatch[1].trim(),
      city: fullMatch[2].trim(),
      state: fullMatch[3],
      zipCode: fullMatch[4] || '',
    }
  }

  // Try "City, ST" format
  const cityStateMatch = address.match(/^([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
  if (cityStateMatch) {
    return {
      street: '',
      city: cityStateMatch[1].trim(),
      state: cityStateMatch[2],
      zipCode: cityStateMatch[3] || '',
    }
  }

  return {
    street: address,
    city: '',
    state: defaultState,
    zipCode: '',
  }
}
