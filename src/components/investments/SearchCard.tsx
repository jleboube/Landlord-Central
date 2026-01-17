'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  TrendingUp,
  Bed,
  Bath,
  Square,
  Heart,
  ExternalLink,
  Filter,
  Play,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, calculateRentalYield } from '@/lib/utils'

interface SavedProperty {
  id: string
  address: string
  city: string
  state: string
  price: number | null
  bedrooms: number | null
  bathrooms: number | null
  squareFootage: number | null
  imageUrl: string | null
  listingUrl: string | null
  isFavorite: boolean
  estimatedRent: number | null
}

interface SavedSearch {
  id: string
  name: string
  centerLat: number | null
  centerLng: number | null
  radiusMiles: number
  minPrice: number | null
  maxPrice: number | null
  nearUniversity: boolean
  nearHospital: boolean
  nearCommercial: boolean
  savedProperties: SavedProperty[]
}

interface SearchResult {
  externalId: string
  source: string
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
  description: string | null
  auctionDate: string | null
}

interface SearchResponse {
  success: boolean
  results: SearchResult[]
  count: number
  sources: {
    source: string
    success: boolean
    count: number
    error?: string
  }[]
  duration: number
}

// Map state names to abbreviations
const STATE_ABBREVS: Record<string, string> = {
  'alabama': 'AL', 'alaska': 'AK', 'arizona': 'AZ', 'arkansas': 'AR',
  'california': 'CA', 'colorado': 'CO', 'connecticut': 'CT', 'delaware': 'DE',
  'florida': 'FL', 'georgia': 'GA', 'hawaii': 'HI', 'idaho': 'ID',
  'illinois': 'IL', 'indiana': 'IN', 'iowa': 'IA', 'kansas': 'KS',
  'kentucky': 'KY', 'louisiana': 'LA', 'maine': 'ME', 'maryland': 'MD',
  'massachusetts': 'MA', 'michigan': 'MI', 'minnesota': 'MN', 'mississippi': 'MS',
  'missouri': 'MO', 'montana': 'MT', 'nebraska': 'NE', 'nevada': 'NV',
  'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY',
  'north carolina': 'NC', 'north dakota': 'ND', 'ohio': 'OH', 'oklahoma': 'OK',
  'oregon': 'OR', 'pennsylvania': 'PA', 'rhode island': 'RI', 'south carolina': 'SC',
  'south dakota': 'SD', 'tennessee': 'TN', 'texas': 'TX', 'utah': 'UT',
  'vermont': 'VT', 'virginia': 'VA', 'washington': 'WA', 'west virginia': 'WV',
  'wisconsin': 'WI', 'wyoming': 'WY', 'district of columbia': 'DC',
}

export function SearchCard({ search }: { search: SavedSearch }) {
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<SearchResult[] | null>(null)
  const [sourceStats, setSourceStats] = useState<SearchResponse['sources'] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [duration, setDuration] = useState<number | null>(null)

  const runSearch = async () => {
    setSearching(true)
    setError(null)
    setResults(null)
    setSourceStats(null)

    try {
      // We need to determine the state from the search name or use a default
      // For now, try to extract state from the search name
      const searchName = search.name.toLowerCase()
      let state = 'TX' // Default state

      // Try to find state in search name
      for (const [stateName, abbrev] of Object.entries(STATE_ABBREVS)) {
        if (searchName.includes(stateName) || searchName.includes(abbrev.toLowerCase())) {
          state = abbrev
          break
        }
      }

      // Also check for common city names to infer state
      if (searchName.includes('dallas') || searchName.includes('houston') || searchName.includes('austin') || searchName.includes('san antonio')) {
        state = 'TX'
      } else if (searchName.includes('evansville')) {
        state = 'IN'
      } else if (searchName.includes('los angeles') || searchName.includes('san francisco') || searchName.includes('san diego')) {
        state = 'CA'
      } else if (searchName.includes('new york') || searchName.includes('brooklyn') || searchName.includes('manhattan')) {
        state = 'NY'
      } else if (searchName.includes('chicago')) {
        state = 'IL'
      } else if (searchName.includes('miami') || searchName.includes('orlando') || searchName.includes('tampa')) {
        state = 'FL'
      }

      // Extract city from search name (before state abbreviation or common keywords)
      let city = ''
      const cityMatch = search.name.match(/^([A-Za-z\s]+?)(?:\s+(?:Properties|Search|Area|Region|Metro|TX|CA|FL|NY|IL|IN|OH|PA|GA|NC|MI|NJ|VA|WA|AZ|MA|TN|MO|MD|WI|CO|MN|SC|AL|LA|KY|OR|OK|CT|UT|IA|NV|AR|MS|KS|NM|NE|ID|WV|HI|NH|ME|MT|RI|DE|SD|ND|AK|VT|WY|DC))/i)
      if (cityMatch) {
        city = cityMatch[1].trim()
      }

      const response = await fetch('/api/investments/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          state,
          city: city || undefined,
          centerLat: search.centerLat,
          centerLng: search.centerLng,
          radiusMiles: search.radiusMiles,
          minPrice: search.minPrice,
          maxPrice: search.maxPrice,
        }),
      })

      if (!response.ok) {
        const errData = await response.json()
        throw new Error(errData.error || 'Search failed')
      }

      const data: SearchResponse = await response.json()
      setResults(data.results)
      setSourceStats(data.sources)
      setDuration(data.duration)
    } catch (err) {
      console.error('Search error:', err)
      setError(err instanceof Error ? err.message : 'Search failed')
    } finally {
      setSearching(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{search.name}</CardTitle>
            <p className="text-sm text-gray-500 mt-1">
              {search.radiusMiles} mile radius
              {search.minPrice && ` | Min: ${formatCurrency(search.minPrice)}`}
              {search.maxPrice && ` | Max: ${formatCurrency(search.maxPrice)}`}
            </p>
            <div className="flex gap-2 mt-2">
              {search.nearUniversity && (
                <Badge variant="secondary">Near University</Badge>
              )}
              {search.nearHospital && (
                <Badge variant="secondary">Near Hospital</Badge>
              )}
              {search.nearCommercial && (
                <Badge variant="secondary">Near Commercial</Badge>
              )}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              variant="default"
              size="sm"
              onClick={runSearch}
              disabled={searching}
            >
              {searching ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Searching...
                </>
              ) : (
                <>
                  <Play className="mr-2 h-4 w-4" />
                  Search Now
                </>
              )}
            </Button>
            <Link href={`/investments/search/${search.id}/edit`}>
              <Button variant="outline" size="sm">
                <Filter className="mr-2 h-4 w-4" />
                Edit
              </Button>
            </Link>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {/* Error display */}
        {error && (
          <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 rounded-lg mb-4">
            <AlertCircle className="h-5 w-5" />
            <span>{error}</span>
          </div>
        )}

        {/* Source stats */}
        {sourceStats && (
          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">
                Search Results
              </span>
              {duration && (
                <span className="text-xs text-gray-500 flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {(duration / 1000).toFixed(1)}s
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {sourceStats.map((source) => (
                <div
                  key={source.source}
                  className={`flex items-center gap-1 text-xs px-2 py-1 rounded-full ${
                    source.success
                      ? source.count > 0
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-600'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {source.success ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <AlertCircle className="h-3 w-3" />
                  )}
                  <span>{source.source.replace(/-/g, ' ')}</span>
                  <span className="font-medium">({source.count})</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Results display */}
        {results !== null ? (
          results.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-sm text-gray-600">
                No properties found matching your criteria. Try expanding your search area or adjusting filters.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {results.slice(0, 12).map((property, index) => (
                <div
                  key={`${property.externalId}-${index}`}
                  className="rounded-lg border border-gray-200 overflow-hidden"
                >
                  {/* Image */}
                  <div className="relative h-32 bg-gray-200">
                    {property.imageUrl ? (
                      <img
                        src={property.imageUrl}
                        alt={property.address}
                        className="w-full h-full object-cover"
                        onError={(e) => {
                          (e.target as HTMLImageElement).style.display = 'none'
                        }}
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <TrendingUp className="h-8 w-8 text-gray-400" />
                      </div>
                    )}
                    <div className="absolute top-2 left-2">
                      <Badge variant="secondary" className="text-xs">
                        {property.source.replace(/-/g, ' ')}
                      </Badge>
                    </div>
                  </div>

                  {/* Content */}
                  <div className="p-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold text-lg">
                          {property.price
                            ? formatCurrency(property.price)
                            : 'Price N/A'}
                        </p>
                        <p className="text-xs text-gray-500 truncate max-w-[200px]">
                          {property.address}
                        </p>
                        <p className="text-xs text-gray-500">
                          {property.city}, {property.state} {property.zipCode}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 mt-2 text-xs text-gray-600">
                      {property.bedrooms && (
                        <span className="flex items-center gap-1">
                          <Bed className="h-3 w-3" />
                          {property.bedrooms}
                        </span>
                      )}
                      {property.bathrooms && (
                        <span className="flex items-center gap-1">
                          <Bath className="h-3 w-3" />
                          {property.bathrooms}
                        </span>
                      )}
                      {property.squareFootage && (
                        <span className="flex items-center gap-1">
                          <Square className="h-3 w-3" />
                          {property.squareFootage.toLocaleString()}
                        </span>
                      )}
                    </div>

                    {property.auctionDate && (
                      <p className="text-xs text-orange-600 mt-2">
                        Auction: {new Date(property.auctionDate).toLocaleDateString()}
                      </p>
                    )}

                    {property.listingUrl && (
                      <a
                        href={property.listingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 flex items-center justify-center gap-1 text-xs text-blue-600 hover:text-blue-700"
                      >
                        View Listing
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : search.savedProperties.length === 0 ? (
          <div className="text-center py-6 space-y-3">
            <p className="text-sm text-gray-600">
              Click &quot;Search Now&quot; to find properties matching your criteria.
            </p>
            <p className="text-xs text-gray-500">
              The search will query 10 data sources including HUD Homes, Auction.com, Craigslist FSBO, and more.
            </p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {search.savedProperties.map((property) => (
              <div
                key={property.id}
                className="rounded-lg border border-gray-200 overflow-hidden"
              >
                {/* Image */}
                <div className="relative h-32 bg-gray-200">
                  {property.imageUrl ? (
                    <img
                      src={property.imageUrl}
                      alt={property.address}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex items-center justify-center h-full">
                      <TrendingUp className="h-8 w-8 text-gray-400" />
                    </div>
                  )}
                  <button
                    className={`absolute top-2 right-2 p-1.5 rounded-full ${
                      property.isFavorite
                        ? 'bg-red-100 text-red-600'
                        : 'bg-white/80 text-gray-600 hover:text-red-600'
                    }`}
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        property.isFavorite ? 'fill-current' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* Content */}
                <div className="p-3">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-semibold text-lg">
                        {property.price
                          ? formatCurrency(property.price)
                          : 'Price N/A'}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {property.address}
                      </p>
                      <p className="text-xs text-gray-500">
                        {property.city}, {property.state}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 mt-2 text-xs text-gray-600">
                    {property.bedrooms && (
                      <span className="flex items-center gap-1">
                        <Bed className="h-3 w-3" />
                        {property.bedrooms}
                      </span>
                    )}
                    {property.bathrooms && (
                      <span className="flex items-center gap-1">
                        <Bath className="h-3 w-3" />
                        {property.bathrooms}
                      </span>
                    )}
                    {property.squareFootage && (
                      <span className="flex items-center gap-1">
                        <Square className="h-3 w-3" />
                        {property.squareFootage.toLocaleString()}
                      </span>
                    )}
                  </div>

                  {property.estimatedRent && property.price && (
                    <div className="mt-2 p-2 bg-green-50 rounded text-xs">
                      <p className="text-green-700">
                        Est. Rent: {formatCurrency(property.estimatedRent)}/mo
                      </p>
                      <p className="text-green-600 font-medium">
                        Yield:{' '}
                        {calculateRentalYield(
                          property.price,
                          property.estimatedRent
                        ).toFixed(2)}
                        %
                      </p>
                    </div>
                  )}

                  {property.listingUrl && (
                    <a
                      href={property.listingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 flex items-center justify-center gap-1 text-xs text-blue-600 hover:text-blue-700"
                    >
                      View Listing
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Show more results link */}
        {results && results.length > 12 && (
          <div className="text-center mt-4">
            <p className="text-sm text-gray-500">
              Showing 12 of {results.length} results
            </p>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
