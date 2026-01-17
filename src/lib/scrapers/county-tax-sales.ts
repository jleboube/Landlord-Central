// County Tax Sale Aggregator
// Aggregates tax sale data from multiple county-level sources
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

// Common tax sale aggregator sites
const TAX_SALE_SOURCES = [
  {
    name: 'TaxSaleLists',
    baseUrl: 'https://www.taxsalelists.com',
    searchPath: '/search',
  },
  {
    name: 'GovernmentAuction',
    baseUrl: 'https://www.governmentauction.com',
    searchPath: '/tax-sales',
  },
]

// State-specific tax sale resources
const STATE_TAX_RESOURCES: Record<string, { name: string; url: string }[]> = {
  'TX': [
    { name: 'Texas Tax Sales', url: 'https://www.txcountydata.com/tax-sales' },
    { name: 'County Data', url: 'https://www.texastaxsales.com' },
  ],
  'FL': [
    { name: 'Florida Tax Deeds', url: 'https://www.floridataxsales.com' },
  ],
  'CA': [
    { name: 'California Tax Sales', url: 'https://www.bid4assets.com/auctions/california' },
  ],
  'IN': [
    { name: 'Indiana Tax Sales', url: 'https://www.indianataxsale.com' },
    { name: 'SRI Tax Sales', url: 'https://www.sritaxsale.com/sritaxsale' },
  ],
  // Add more states as needed
}

export async function scrapeCountyTaxSales(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []

  try {
    // Get state-specific resources
    const stateResources = STATE_TAX_RESOURCES[params.state.toUpperCase()] || []

    // Scrape from aggregator sites
    for (const source of TAX_SALE_SOURCES) {
      try {
        const searchUrl = `${source.baseUrl}${source.searchPath}?state=${params.state.toUpperCase()}`
        console.log(`[County Tax Sales] Fetching: ${searchUrl}`)

        const response = await fetch(searchUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          },
        })

        if (!response.ok) {
          console.log(`[County Tax Sales] ${source.name}: HTTP ${response.status}`)
          continue
        }

        const html = await response.text()
        const $ = cheerio.load(html)

        // Parse tax sale listings
        $('.sale-listing, .property-row, .auction-item, tr.listing').each((_, element) => {
          try {
            const $el = $(element)
            if ($el.find('th').length > 0) return // Skip headers

            const addressEl = $el.find('.address, .property-address, td:first-child')
            const countyEl = $el.find('.county, .location, td:nth-child(2)')
            const amountEl = $el.find('.amount, .tax-amount, .price, td:nth-child(3)')
            const saleDateEl = $el.find('.sale-date, .auction-date, td:nth-child(4)')
            const linkEl = $el.find('a[href*="property"], a[href*="sale"], a[href*="auction"]')

            const address = addressEl.text().trim()
            if (!address) return

            const county = countyEl.text().trim()

            // Filter by city if specified (may be in county or address)
            if (params.city) {
              const searchCity = params.city.toLowerCase()
              const textLower = (address + ' ' + county).toLowerCase()
              if (!textLower.includes(searchCity)) return
            }

            // Parse amount owed
            const amountText = amountEl.text().replace(/[^0-9.]/g, '')
            const price = amountText ? parseFloat(amountText) : null

            // Apply price filters
            if (params.minPrice && price && price < params.minPrice) return
            if (params.maxPrice && price && price > params.maxPrice) return

            // Parse sale date
            const saleDateText = saleDateEl.text().trim()
            let auctionDate: Date | null = null
            if (saleDateText) {
              const dateMatch = saleDateText.match(/(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/)
              if (dateMatch) {
                auctionDate = new Date(dateMatch[1])
              }
            }

            // Get listing URL
            let listingUrl = linkEl.attr('href') || ''
            if (listingUrl && !listingUrl.startsWith('http')) {
              listingUrl = `${source.baseUrl}${listingUrl.startsWith('/') ? '' : '/'}${listingUrl}`
            }

            // Parse address components
            const addressParts = parseTaxSaleAddress(address, county, params.state)

            const externalId = `cts-${source.name.toLowerCase()}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`

            properties.push({
              externalId,
              source: 'county-tax-sales',
              address: addressParts.street,
              city: addressParts.city || county || params.city || '',
              state: params.state,
              zipCode: addressParts.zipCode || params.zipCode || '',
              price,
              bedrooms: null,
              bathrooms: null,
              squareFootage: null,
              propertyType: null,
              listingUrl: listingUrl || searchUrl,
              imageUrl: null,
              description: `County Tax Sale - ${county || params.state} County`,
              auctionDate,
              listingDate: new Date(),
            })
          } catch (err) {
            console.error(`[County Tax Sales] Error parsing ${source.name} listing:`, err)
          }
        })
      } catch (err) {
        console.error(`[County Tax Sales] Error scraping ${source.name}:`, err)
      }
    }

    // Scrape from state-specific resources
    for (const resource of stateResources) {
      try {
        console.log(`[County Tax Sales] Fetching state resource: ${resource.url}`)

        const response = await fetch(resource.url, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
          },
        })

        if (!response.ok) {
          console.log(`[County Tax Sales] ${resource.name}: HTTP ${response.status}`)
          continue
        }

        const html = await response.text()
        const $ = cheerio.load(html)

        // Generic selector patterns for tax sale sites
        $('table tr, .listing, .property-card, .sale-item').each((_, element) => {
          try {
            const $el = $(element)
            if ($el.find('th').length > 0) return

            const text = $el.text()
            const linkEl = $el.find('a').first()

            // Look for address patterns
            const addressMatch = text.match(/(\d+[^,]+(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Blvd|Ln|Way|Ct|Pl)[^,]*)/i)
            if (!addressMatch) return

            // Look for county
            const countyMatch = text.match(/([A-Za-z]+)\s*County/i)

            // Filter by city
            if (params.city && !text.toLowerCase().includes(params.city.toLowerCase())) return

            // Look for amount
            const amountMatch = text.match(/\$[\d,]+(?:\.\d{2})?/)
            const price = amountMatch ? parseFloat(amountMatch[0].replace(/[$,]/g, '')) : null

            // Apply filters
            if (params.minPrice && price && price < params.minPrice) return
            if (params.maxPrice && price && price > params.maxPrice) return

            // Look for date
            const dateMatch = text.match(/(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/)
            const auctionDate = dateMatch ? new Date(dateMatch[1]) : null

            let listingUrl = linkEl.attr('href') || ''
            if (listingUrl && !listingUrl.startsWith('http')) {
              listingUrl = new URL(listingUrl, resource.url).href
            }

            const address = addressMatch[1].trim()
            const county = countyMatch ? countyMatch[1] : ''

            // Parse city from address if possible
            const cityMatch = text.match(/,\s*([A-Za-z\s]+),\s*[A-Z]{2}/)

            properties.push({
              externalId: `cts-${resource.name.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              source: 'county-tax-sales',
              address,
              city: cityMatch ? cityMatch[1].trim() : county || params.city || '',
              state: params.state,
              zipCode: params.zipCode || '',
              price,
              bedrooms: null,
              bathrooms: null,
              squareFootage: null,
              propertyType: null,
              listingUrl: listingUrl || resource.url,
              imageUrl: null,
              description: `${resource.name} - ${county ? county + ' County' : ''} Tax Sale`,
              auctionDate,
              listingDate: new Date(),
            })
          } catch (err) {
            console.error(`[County Tax Sales] Error parsing ${resource.name} item:`, err)
          }
        })
      } catch (err) {
        console.error(`[County Tax Sales] Error scraping ${resource.name}:`, err)
      }
    }

    // Add a generic search for GovEase (popular tax sale platform)
    try {
      const govEaseUrl = `https://www.govease.com/foreclosures?state=${params.state}`
      console.log(`[County Tax Sales] Fetching GovEase: ${govEaseUrl}`)

      const response = await fetch(govEaseUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        },
      })

      if (response.ok) {
        const html = await response.text()
        const $ = cheerio.load(html)

        $('.property, .listing-card, .foreclosure-item').each((_, element) => {
          try {
            const $el = $(element)

            const addressEl = $el.find('.address, .property-address')
            const priceEl = $el.find('.price, .amount')
            const dateEl = $el.find('.date, .sale-date')
            const linkEl = $el.find('a')

            const address = addressEl.text().trim()
            if (!address) return

            if (params.city && !address.toLowerCase().includes(params.city.toLowerCase())) return

            const priceText = priceEl.text().replace(/[^0-9.]/g, '')
            const price = priceText ? parseFloat(priceText) : null

            if (params.minPrice && price && price < params.minPrice) return
            if (params.maxPrice && price && price > params.maxPrice) return

            const dateText = dateEl.text().trim()
            const dateMatch = dateText.match(/(\d{1,2}[-/]\d{1,2}[-/]\d{2,4})/)
            const auctionDate = dateMatch ? new Date(dateMatch[1]) : null

            let listingUrl = linkEl.attr('href') || ''
            if (listingUrl && !listingUrl.startsWith('http')) {
              listingUrl = `https://www.govease.com${listingUrl}`
            }

            const addressParts = parseTaxSaleAddress(address, '', params.state)

            properties.push({
              externalId: `cts-govease-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
              source: 'county-tax-sales',
              address: addressParts.street,
              city: addressParts.city || params.city || '',
              state: params.state,
              zipCode: addressParts.zipCode || params.zipCode || '',
              price,
              bedrooms: null,
              bathrooms: null,
              squareFootage: null,
              propertyType: null,
              listingUrl: listingUrl || govEaseUrl,
              imageUrl: null,
              description: 'GovEase Tax Sale/Foreclosure',
              auctionDate,
              listingDate: new Date(),
            })
          } catch (err) {
            console.error('[County Tax Sales] Error parsing GovEase item:', err)
          }
        })
      }
    } catch (err) {
      console.error('[County Tax Sales] Error scraping GovEase:', err)
    }

    console.log(`[County Tax Sales] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'county-tax-sales',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[County Tax Sales] Error:', error)
    return {
      source: 'county-tax-sales',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}

function parseTaxSaleAddress(address: string, county: string, defaultState: string): {
  street: string
  city: string
  zipCode: string
} {
  // Try "123 Main St, City, ST 12345" format
  const fullMatch = address.match(/^(.+?),\s*([^,]+),\s*([A-Z]{2})\s*(\d{5})?/)
  if (fullMatch) {
    return {
      street: fullMatch[1].trim(),
      city: fullMatch[2].trim(),
      zipCode: fullMatch[4] || '',
    }
  }

  // Try "123 Main St City ST" format (no commas)
  const noCommaMatch = address.match(/^(\d+[^,]+(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Blvd|Ln|Way|Ct|Pl)[^,]*)\s+([A-Za-z\s]+)\s+([A-Z]{2})/i)
  if (noCommaMatch) {
    return {
      street: noCommaMatch[1].trim(),
      city: noCommaMatch[2].trim(),
      zipCode: '',
    }
  }

  // If we have a county, use that as city fallback
  return {
    street: address,
    city: county,
    zipCode: '',
  }
}
