// Craigslist For Sale By Owner (FSBO) Scraper
import * as cheerio from 'cheerio'
import { ScrapedProperty, SearchParams, ScraperResult } from './types'

// Major city subdomains for each state
const STATE_CITIES: Record<string, string[]> = {
  'AL': ['birmingham', 'huntsville', 'mobile', 'montgomery'],
  'AK': ['anchorage', 'fairbanks', 'juneau'],
  'AZ': ['phoenix', 'tucson', 'flagstaff', 'yuma'],
  'AR': ['littlerock', 'fayetteville', 'fortsmith'],
  'CA': ['sfbay', 'losangeles', 'sandiego', 'sacramento', 'fresno', 'bakersfield'],
  'CO': ['denver', 'cosprings', 'boulder', 'fortcollins'],
  'CT': ['newhaven', 'hartford', 'newlondon'],
  'DE': ['delaware'],
  'FL': ['miami', 'tampa', 'orlando', 'jacksonville', 'fortlauderdale'],
  'GA': ['atlanta', 'savannah', 'augusta', 'macon'],
  'HI': ['honolulu'],
  'ID': ['boise', 'eastidaho', 'lewiston'],
  'IL': ['chicago', 'springfieldil', 'peoria', 'rockford'],
  'IN': ['indianapolis', 'fortwayne', 'evansville', 'southbend'],
  'IA': ['desmoines', 'cedarrapids', 'quadcities'],
  'KS': ['kansascity', 'wichita', 'topeka'],
  'KY': ['louisville', 'lexington', 'bgky'],
  'LA': ['neworleans', 'batonrouge', 'shreveport', 'lafayette'],
  'ME': ['maine'],
  'MD': ['baltimore', 'frederick', 'easternshore'],
  'MA': ['boston', 'worcester', 'capecod', 'westernmass'],
  'MI': ['detroit', 'grandrapids', 'lansing', 'annarbor', 'flint'],
  'MN': ['minneapolis', 'duluth', 'stcloud', 'rochester'],
  'MS': ['jackson', 'gulfport', 'hattiesburg'],
  'MO': ['stlouis', 'kansascity', 'springfield', 'columbiamo'],
  'MT': ['billings', 'missoula', 'greatfalls', 'bozeman'],
  'NE': ['omaha', 'lincoln', 'grandisland'],
  'NV': ['lasvegas', 'reno', 'elko'],
  'NH': ['nh'],
  'NJ': ['newjersey', 'jerseyshore', 'southjersey'],
  'NM': ['albuquerque', 'santafe', 'lascruces'],
  'NY': ['newyork', 'buffalo', 'albany', 'rochester', 'syracuse', 'longisland'],
  'NC': ['charlotte', 'raleigh', 'greensboro', 'wilmington', 'asheville'],
  'ND': ['fargo', 'bismarck', 'grandforks'],
  'OH': ['cleveland', 'columbus', 'cincinnati', 'toledo', 'akron', 'dayton'],
  'OK': ['oklahomacity', 'tulsa', 'lawton'],
  'OR': ['portland', 'eugene', 'medford', 'bend', 'salem'],
  'PA': ['philadelphia', 'pittsburgh', 'harrisburg', 'allentown', 'erie'],
  'RI': ['providence'],
  'SC': ['charleston', 'columbia', 'greenville', 'myrtlebeach'],
  'SD': ['siouxfalls', 'rapidcity'],
  'TN': ['nashville', 'memphis', 'knoxville', 'chattanooga'],
  'TX': ['dallas', 'houston', 'sanantonio', 'austin', 'fortworth', 'elpaso'],
  'UT': ['saltlakecity', 'provo', 'ogden', 'stgeorge'],
  'VT': ['vermont'],
  'VA': ['norfolk', 'richmond', 'roanoke', 'charlottesville', 'fredericksburg'],
  'WA': ['seattle', 'spokane', 'tacoma', 'yakima', 'bellingham'],
  'WV': ['charlestonwv', 'morgantown', 'huntington'],
  'WI': ['milwaukee', 'madison', 'greenbay', 'appleton'],
  'WY': ['wyoming'],
  'DC': ['washingtondc'],
}

export async function scrapeCraigslistFsbo(params: SearchParams): Promise<ScraperResult> {
  const startTime = Date.now()
  const properties: ScrapedProperty[] = []

  try {
    // Get city subdomains for the state
    const cities = STATE_CITIES[params.state.toUpperCase()] || []

    if (cities.length === 0) {
      console.log(`[Craigslist Scraper] No cities configured for state: ${params.state}`)
      return {
        source: 'craigslist-fsbo',
        success: true,
        properties: [],
        scrapedAt: new Date(),
      }
    }

    // Limit to first 2-3 cities to avoid rate limiting
    const citiesToSearch = cities.slice(0, 3)

    for (const citySubdomain of citiesToSearch) {
      try {
        // Build search URL - FSBO is in "rea" (real estate for sale) section
        // Filter for "by owner" listings
        const searchParams = new URLSearchParams()
        searchParams.set('sale_date', 'all+dates')
        searchParams.set('nh', '0') // No dealer/broker
        searchParams.set('purveyor-input', 'owner') // By owner

        if (params.minPrice) {
          searchParams.set('min_price', params.minPrice.toString())
        }
        if (params.maxPrice) {
          searchParams.set('max_price', params.maxPrice.toString())
        }
        if (params.zipCode) {
          searchParams.set('postal', params.zipCode)
          searchParams.set('search_distance', '25') // 25 mile radius
        }

        const searchUrl = `https://${citySubdomain}.craigslist.org/search/rea?${searchParams.toString()}#search=1~list~0~0`

        console.log(`[Craigslist Scraper] Fetching: ${searchUrl}`)

        const response = await fetch(searchUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.5',
          },
        })

        if (!response.ok) {
          console.log(`[Craigslist Scraper] ${citySubdomain}: HTTP ${response.status}`)
          continue
        }

        const html = await response.text()
        const $ = cheerio.load(html)

        // Parse listings - Craigslist uses li.cl-search-result or similar
        $('.cl-search-result, li.result-row, .result-info').each((_, element) => {
          try {
            const $el = $(element)

            // Get the link and title
            const linkEl = $el.find('a.cl-app-anchor, a.result-title, a.posting-title, a[href*="/rea/"]')
            const titleEl = $el.find('.title, .result-title, .posting-title, .titlestring')
            const priceEl = $el.find('.priceinfo, .result-price, .price')
            const metaEl = $el.find('.meta, .result-meta, .housing')
            const locationEl = $el.find('.supertitle, .result-hood, .nearby')
            const imageEl = $el.find('img')

            const title = titleEl.text().trim() || linkEl.text().trim()
            const href = linkEl.attr('href') || ''

            if (!title || !href) return

            // Skip if not actually for sale by owner
            const fullText = $el.text().toLowerCase()
            if (fullText.includes('agent') || fullText.includes('broker') || fullText.includes('realty')) {
              return
            }

            // Parse price
            const priceText = priceEl.text().replace(/[^0-9.]/g, '')
            const price = priceText ? parseFloat(priceText) : null

            // Apply price filters (already done in URL but double-check)
            if (params.minPrice && price && price < params.minPrice) return
            if (params.maxPrice && price && price > params.maxPrice) return

            // Parse beds/baths from meta
            const metaText = metaEl.text()
            const bedsMatch = metaText.match(/(\d+)\s*br/i)
            const bathsMatch = metaText.match(/(\d+\.?\d*)\s*ba/i)
            const sqftMatch = metaText.match(/([\d,]+)\s*ft/i)

            // Parse location
            const locationText = locationEl.text().trim().replace(/[()]/g, '')

            // Build listing URL
            let listingUrl = href
            if (!listingUrl.startsWith('http')) {
              listingUrl = `https://${citySubdomain}.craigslist.org${listingUrl}`
            }

            // Extract post ID
            const postIdMatch = href.match(/\/(\d+)\.html/)
            const externalId = postIdMatch
              ? `cl-${citySubdomain}-${postIdMatch[1]}`
              : `cl-${citySubdomain}-${Date.now()}`

            // Parse address from title (Craigslist often has address in title)
            const addressParts = parseClAddress(title, locationText, params.state, citySubdomain)

            // Filter by city if specified
            if (params.city) {
              const searchCity = params.city.toLowerCase()
              const locationLower = (locationText + ' ' + addressParts.city).toLowerCase()
              if (!locationLower.includes(searchCity)) return
            }

            const property: ScrapedProperty = {
              externalId,
              source: 'craigslist-fsbo',
              address: addressParts.address || title,
              city: addressParts.city || params.city || citySubdomain,
              state: params.state,
              zipCode: addressParts.zipCode || params.zipCode || '',
              price,
              bedrooms: bedsMatch ? parseInt(bedsMatch[1]) : null,
              bathrooms: bathsMatch ? parseFloat(bathsMatch[1]) : null,
              squareFootage: sqftMatch ? parseInt(sqftMatch[1].replace(/,/g, '')) : null,
              propertyType: determinePropertyType(title, metaText),
              listingUrl,
              imageUrl: imageEl.attr('src') || imageEl.attr('data-src') || null,
              description: 'For Sale By Owner - Craigslist listing',
              auctionDate: null,
              listingDate: new Date(),
            }

            properties.push(property)
          } catch (err) {
            console.error('[Craigslist Scraper] Error parsing listing:', err)
          }
        })

        // Add small delay between cities to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 500))
      } catch (err) {
        console.error(`[Craigslist Scraper] Error scraping ${citySubdomain}:`, err)
      }
    }

    console.log(`[Craigslist Scraper] Found ${properties.length} properties in ${Date.now() - startTime}ms`)

    return {
      source: 'craigslist-fsbo',
      success: true,
      properties,
      scrapedAt: new Date(),
    }
  } catch (error) {
    console.error('[Craigslist Scraper] Error:', error)
    return {
      source: 'craigslist-fsbo',
      success: false,
      properties: [],
      error: error instanceof Error ? error.message : 'Unknown error',
      scrapedAt: new Date(),
    }
  }
}

function parseClAddress(title: string, location: string, state: string, citySubdomain: string): {
  address: string
  city: string
  zipCode: string
} {
  // Try to extract address from title
  // Common formats: "123 Main St - 3br/2ba house" or "Beautiful home at 123 Main St"
  const addressMatch = title.match(/(\d+\s+[A-Za-z0-9\s]+(?:St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Blvd|Boulevard|Ln|Lane|Way|Ct|Court|Pl|Place))/i)

  // Try to extract zip code
  const zipMatch = (title + ' ' + location).match(/\b(\d{5})\b/)

  // Try to get city from location
  let city = ''
  if (location) {
    // Location is often in format "City" or "City, State"
    const cityMatch = location.match(/^([A-Za-z\s]+)/)
    if (cityMatch) {
      city = cityMatch[1].trim()
    }
  }

  return {
    address: addressMatch ? addressMatch[1].trim() : title.substring(0, 100),
    city: city || formatCityFromSubdomain(citySubdomain),
    zipCode: zipMatch ? zipMatch[1] : '',
  }
}

function formatCityFromSubdomain(subdomain: string): string {
  // Convert subdomain to readable city name
  const cityMap: Record<string, string> = {
    'sfbay': 'San Francisco Bay Area',
    'losangeles': 'Los Angeles',
    'newyork': 'New York',
    'washingtondc': 'Washington DC',
    'kansascity': 'Kansas City',
    'saltlakecity': 'Salt Lake City',
    'fortworth': 'Fort Worth',
    'fortwayne': 'Fort Wayne',
    'fortcollins': 'Fort Collins',
    'littlerock': 'Little Rock',
    'cosprings': 'Colorado Springs',
    'grandrapids': 'Grand Rapids',
    'bgky': 'Bowling Green',
    'stlouis': 'St. Louis',
    'stcloud': 'St. Cloud',
    'stgeorge': 'St. George',
    // Add more as needed
  }

  return cityMap[subdomain] || subdomain.charAt(0).toUpperCase() + subdomain.slice(1)
}

function determinePropertyType(title: string, meta: string): string | null {
  const text = (title + ' ' + meta).toLowerCase()

  if (text.includes('condo')) return 'condo'
  if (text.includes('townhouse') || text.includes('townhome')) return 'townhouse'
  if (text.includes('duplex') || text.includes('multi')) return 'multi_family'
  if (text.includes('mobile') || text.includes('manufactured')) return 'mobile'
  if (text.includes('land') || text.includes('lot') || text.includes('acre')) return 'land'
  if (text.includes('commercial')) return 'commercial'
  if (text.includes('house') || text.includes('home') || text.includes('single')) return 'single_family'

  return null
}
