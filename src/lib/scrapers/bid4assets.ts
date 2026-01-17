// Bid4Assets Scraper - bid4assets.com
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

const BID4ASSETS_BASE_URL = 'https://www.bid4assets.com'

export async function scrapeBid4Assets(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []

  try {
    // Build search URL for real estate auctions
    const searchParams = new URLSearchParams()
    searchParams.set('category', '1') // Real Estate category
    searchParams.set('state', params.state.toUpperCase())

    if (params.city) {
      searchParams.set('city', params.city)
    }
    if (params.zipCode) {
      searchParams.set('zip', params.zipCode)
    }
    if (params.minPrice) {
      searchParams.set('minPrice', params.minPrice.toString())
    }
    if (params.maxPrice) {
      searchParams.set('maxPrice', params.maxPrice.toString())
    }

    const searchUrl = `${BID4ASSETS_BASE_URL}/realestatesearch?${searchParams.toString()}`
    console.log(`[Bid4Assets Scraper] Fetching: ${searchUrl}`)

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

    // Parse auction listings
    $('.auction-item, .listing-card, .property-listing, .search-result-item').each((_, element) => {
      try {
        const $el = $(element)

        const titleEl = $el.find('.title, .auction-title, h3, h4, .property-title')
        const addressEl = $el.find('.address, .location, .property-address')
        const priceEl = $el.find('.current-bid, .price, .bid-price, .starting-bid')
        const endDateEl = $el.find('.end-date, .auction-end, .countdown')
        const linkEl = $el.find('a[href*="auction"], a[href*="property"]')
        const imageEl = $el.find('img.property-image, img.thumbnail, img[src*="property"]')

        // Get address from title or address element
        const title = titleEl.text().trim()
        const addressText = addressEl.text().trim() || title

        if (!addressText) return

        // Parse price (current bid or starting bid)
        const priceText = priceEl.text().replace(/[^0-9.]/g, '')
        const price = priceText ? parseFloat(priceText) : null

        // Parse auction end date
        const endDateText = endDateEl.text().trim()
        let auctionDate: Date | null = null
        if (endDateText) {
          const dateMatch = endDateText.match(/(\d{1,2}\/\d{1,2}\/\d{2,4})/)
          if (dateMatch) {
            auctionDate = new Date(dateMatch[1])
          }
        }

        // Get listing URL
        let listingUrl = linkEl.attr('href') || ''
        if (listingUrl && !listingUrl.startsWith('http')) {
          listingUrl = `${BID4ASSETS_BASE_URL}${listingUrl.startsWith('/') ? '' : '/'}${listingUrl}`
        }

        // Parse address components
        const addressParts = parseBid4AssetsAddress(addressText, params.state)

        // Extract auction ID from URL
        const auctionIdMatch = listingUrl.match(/auction\/(\d+)/) || listingUrl.match(/id=(\d+)/)
        const externalId = auctionIdMatch ? `b4a-${auctionIdMatch[1]}` : `b4a-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

        // Try to extract property details from description
        const descriptionEl = $el.find('.description, .details, .property-info')
        const descText = descriptionEl.text()

        const bedsMatch = descText.match(/(\d+)\s*(bed|br)/i)
        const bathsMatch = descText.match(/(\d+\.?\d*)\s*(bath|ba)/i)
        const sqftMatch = descText.match(/([\d,]+)\s*(sq\.?\s*ft|sqft)/i)
        const typeMatch = descText.match(/(single family|condo|townhouse|multi-family|land|commercial)/i)

        const property: ScrapedProperty = {
          externalId,
          source: 'bid4assets',
          address: addressParts.street,
          city: addressParts.city || params.city || '',
          state: addressParts.state || params.state,
          zipCode: addressParts.zipCode || params.zipCode || '',
          price,
          bedrooms: bedsMatch ? parseInt(bedsMatch[1]) : null,
          bathrooms: bathsMatch ? parseFloat(bathsMatch[1]) : null,
          squareFootage: sqftMatch ? parseInt(sqftMatch[1].replace(/,/g, '')) : null,
          propertyType: typeMatch ? normalizePropertyType(typeMatch[1]) : null,
          listingUrl: listingUrl || searchUrl,
          imageUrl: imageEl.attr('src') || imageEl.attr('data-src') || null,
          description: `Tax sale auction - ${title}`,
          auctionDate,
          listingDate: new Date(),
        }

        properties.push(property)
      } catch (err) {
        console.error('[Bid4Assets Scraper] Error parsing property:', err)
      }
    })

    // Try alternative selector patterns
    if (properties.length === 0) {
      $('table.results tr, .grid-item, [data-auction-id]').each((_, element) => {
        try {
          const $el = $(element)
          if ($el.find('th').length > 0) return // Skip header rows

          const cells = $el.find('td')
          if (cells.length < 3) return

          const address = $(cells[0]).text().trim() || $(cells[1]).text().trim()
          if (!address) return

          const priceText = $el.text().match(/\$[\d,]+/)
          const price = priceText ? parseFloat(priceText[0].replace(/[$,]/g, '')) : null

          const linkEl = $el.find('a[href]').first()
          let listingUrl = linkEl.attr('href') || ''
          if (listingUrl && !listingUrl.startsWith('http')) {
            listingUrl = `${BID4ASSETS_BASE_URL}${listingUrl}`
          }

          const addressParts = parseBid4AssetsAddress(address, params.state)

          properties.push({
            externalId: `b4a-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            source: 'bid4assets',
            address: addressParts.street,
            city: addressParts.city || params.city || '',
            state: addressParts.state || params.state,
            zipCode: addressParts.zipCode || params.zipCode || '',
            price,
            bedrooms: null,
            bathrooms: null,
            squareFootage: null,
            propertyType: null,
            listingUrl: listingUrl || searchUrl,
            imageUrl: null,
            description: 'Tax sale auction property',
            auctionDate: null,
            listingDate: new Date(),
          })
        } catch (err) {
          console.error('[Bid4Assets Scraper] Error parsing table row:', err)
        }
      })
    }

    console.log(`[Bid4Assets Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'bid4assets',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[Bid4Assets Scraper] Error:', error)
    return {
      source: 'bid4assets',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}

function parseBid4AssetsAddress(address: string, defaultState: string): { street: string; city: string; state: string; zipCode: string } {
  // Try to parse "123 Main St, City, ST 12345" format
  const fullMatch = address.match(/^(.+?),\s*([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
  if (fullMatch) {
    return {
      street: fullMatch[1].trim(),
      city: fullMatch[2].trim(),
      state: fullMatch[3],
      zipCode: fullMatch[4] || '',
    }
  }

  // Try "City, ST" format (no street)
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

function normalizePropertyType(type: string): string {
  const normalized = type.toLowerCase()
  if (normalized.includes('single')) return 'single_family'
  if (normalized.includes('condo')) return 'condo'
  if (normalized.includes('town')) return 'townhouse'
  if (normalized.includes('multi')) return 'multi_family'
  if (normalized.includes('land')) return 'land'
  if (normalized.includes('commercial')) return 'commercial'
  return 'other'
}
