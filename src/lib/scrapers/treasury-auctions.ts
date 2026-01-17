// Treasury.gov Real Property Auctions Scraper
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

const TREASURY_BASE_URL = 'https://www.treasury.gov'
const GSA_AUCTIONS_URL = 'https://gsaauctions.gov'

export async function scrapeTreasuryAuctions(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []

  try {
    // GSA Auctions is the main site for federal real property auctions
    // Try GSA first as it's more active
    const gsaUrl = `${GSA_AUCTIONS_URL}/gsaauctions/aucindx?sortPg=closeDt&aession=realprop&state=${params.state.toUpperCase()}`

    console.log(`[Treasury Scraper] Fetching GSA: ${gsaUrl}`)

    const gsaResponse = await fetch(gsaUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
      },
    })

    if (gsaResponse.ok) {
      const html = await gsaResponse.text()
      const $ = cheerio.load(html)

      // Parse GSA auction listings
      $('table.auction-list tr, .auction-item, .property-listing').each((_, element) => {
        try {
          const $el = $(element)
          if ($el.find('th').length > 0) return // Skip header rows

          const titleEl = $el.find('.title, .auction-title, td:first-child a')
          const locationEl = $el.find('.location, .auction-location, td:nth-child(2)')
          const currentBidEl = $el.find('.current-bid, td:nth-child(3)')
          const endDateEl = $el.find('.end-date, .closing-date, td:nth-child(4)')
          const linkEl = $el.find('a[href*="auction"], a[href*="property"]')

          const title = titleEl.text().trim()
          const location = locationEl.text().trim()

          if (!title && !location) return

          // Filter by city if specified
          const locationLower = location.toLowerCase()
          if (params.city && !locationLower.includes(params.city.toLowerCase())) return

          // Parse current bid as price
          const bidText = currentBidEl.text().replace(/[^0-9.]/g, '')
          const price = bidText ? parseFloat(bidText) : null

          // Apply price filters
          if (params.minPrice && price && price < params.minPrice) return
          if (params.maxPrice && price && price > params.maxPrice) return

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
            listingUrl = `${GSA_AUCTIONS_URL}${listingUrl.startsWith('/') ? '' : '/'}${listingUrl}`
          }

          // Parse location
          const locationParts = parseAuctionLocation(location, params.state)

          // Extract auction ID
          const auctionIdMatch = listingUrl.match(/auction[^=]*=([A-Z0-9-]+)/i) ||
                                 listingUrl.match(/id=(\d+)/)
          const externalId = auctionIdMatch
            ? `gsa-${auctionIdMatch[1]}`
            : `gsa-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

          const property: ScrapedProperty = {
            externalId,
            source: 'gsa-auctions',
            address: title || location,
            city: locationParts.city || params.city || '',
            state: locationParts.state || params.state,
            zipCode: locationParts.zipCode || params.zipCode || '',
            price,
            bedrooms: null,
            bathrooms: null,
            squareFootage: null,
            propertyType: 'government',
            listingUrl: listingUrl || gsaUrl,
            imageUrl: null,
            description: 'GSA Federal Property Auction',
            auctionDate,
            listingDate: new Date(),
          }

          properties.push(property)
        } catch (err) {
          console.error('[Treasury Scraper] Error parsing GSA property:', err)
        }
      })
    }

    // Also try Treasury direct auctions
    const treasuryUrl = `${TREASURY_BASE_URL}/services/treasury-auctions`

    console.log(`[Treasury Scraper] Fetching Treasury: ${treasuryUrl}`)

    const treasuryResponse = await fetch(treasuryUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      },
    })

    if (treasuryResponse.ok) {
      const html = await treasuryResponse.text()
      const $ = cheerio.load(html)

      // Look for real property auction links
      $('a[href*="real-property"], a[href*="auction"]').each((_, element) => {
        try {
          const $el = $(element)
          const href = $el.attr('href') || ''
          const text = $el.text().trim()

          // Check if this is a real property link
          if (href.includes('real-property') || text.toLowerCase().includes('property')) {
            // Get the parent container for more details
            const $parent = $el.closest('tr, .item, .listing')
            const locationText = $parent.find('.location, td:nth-child(2)').text().trim()

            // Filter by state
            if (!locationText.toLowerCase().includes(params.state.toLowerCase())) return

            // Filter by city
            if (params.city && !locationText.toLowerCase().includes(params.city.toLowerCase())) return

            let listingUrl = href
            if (!listingUrl.startsWith('http')) {
              listingUrl = `${TREASURY_BASE_URL}${listingUrl.startsWith('/') ? '' : '/'}${listingUrl}`
            }

            const locationParts = parseAuctionLocation(locationText, params.state)

            properties.push({
              externalId: `treasury-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              source: 'treasury-auctions',
              address: text || locationText,
              city: locationParts.city || params.city || '',
              state: locationParts.state || params.state,
              zipCode: locationParts.zipCode || params.zipCode || '',
              price: null,
              bedrooms: null,
              bathrooms: null,
              squareFootage: null,
              propertyType: 'government',
              listingUrl,
              imageUrl: null,
              description: 'Treasury Department Property Auction',
              auctionDate: null,
              listingDate: new Date(),
            })
          }
        } catch (err) {
          console.error('[Treasury Scraper] Error parsing Treasury link:', err)
        }
      })
    }

    console.log(`[Treasury Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'treasury-auctions',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[Treasury Scraper] Error:', error)
    return {
      source: 'treasury-auctions',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}

function parseAuctionLocation(text: string, defaultState: string): { city: string; state: string; zipCode: string } {
  // Try "City, ST 12345" format
  const fullMatch = text.match(/([A-Za-z\s]+),\s*([A-Z]{2})\s*(\d{5})?/)
  if (fullMatch) {
    return {
      city: fullMatch[1].trim(),
      state: fullMatch[2],
      zipCode: fullMatch[3] || '',
    }
  }

  // Try just state abbreviation
  const stateMatch = text.match(/\b([A-Z]{2})\b/)
  if (stateMatch) {
    const cityPart = text.replace(stateMatch[0], '').trim().replace(/,\s*$/, '')
    return {
      city: cityPart,
      state: stateMatch[1],
      zipCode: '',
    }
  }

  return {
    city: text,
    state: defaultState,
    zipCode: '',
  }
}
