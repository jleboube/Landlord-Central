import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import {
  Plus,
  TrendingUp,
  MapPin,
  Bed,
  Bath,
  Square,
  Heart,
  ExternalLink,
  Search,
  Filter,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, calculateRentalYield } from '@/lib/utils'

async function getInvestmentData(userId: string) {
  const [savedSearches, user] = await Promise.all([
    prisma.savedSearch.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        savedProperties: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { primaryAddress: true, primaryLat: true, primaryLng: true },
    }),
  ])

  return { savedSearches, user }
}

export default async function InvestmentsPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const { savedSearches, user } = await getInvestmentData(session.user.id)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Investment Feed</h1>
          <p className="mt-1 text-sm text-gray-500">
            Find potential rental investment properties
          </p>
        </div>
        <Link href="/investments/search/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Search
          </Button>
        </Link>
      </div>

      {/* Quick Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2">
                <Search className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Saved Searches</p>
                <p className="text-2xl font-bold">{savedSearches.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Properties Found</p>
                <p className="text-2xl font-bold">
                  {savedSearches.reduce(
                    (sum, s) => sum + s.savedProperties.length,
                    0
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-red-100 p-2">
                <Heart className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Favorites</p>
                <p className="text-2xl font-bold">
                  {savedSearches.reduce(
                    (sum, s) =>
                      sum + s.savedProperties.filter((p) => p.isFavorite).length,
                    0
                  )}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Location Notice */}
      {!user?.primaryLat && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <MapPin className="h-5 w-5 text-yellow-600 mt-0.5" />
              <div>
                <p className="font-medium text-yellow-800">
                  Set your primary location
                </p>
                <p className="text-sm text-yellow-700 mt-1">
                  To get investment property recommendations near you, please set
                  your primary address in{' '}
                  <Link
                    href="/settings"
                    className="underline hover:text-yellow-900"
                  >
                    Settings
                  </Link>
                  .
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Saved Searches */}
      {savedSearches.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="rounded-full bg-blue-100 p-4 mb-4">
              <TrendingUp className="h-8 w-8 text-blue-600" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">
              No saved searches yet
            </h3>
            <p className="text-sm text-gray-500 mb-4 text-center max-w-md">
              Create a search to find investment properties near universities,
              hospitals, and high-demand rental areas within a 50-mile radius.
            </p>
            <Link href="/investments/search/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Create Search
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {savedSearches.map((search) => (
            <Card key={search.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle>{search.name}</CardTitle>
                    <p className="text-sm text-gray-500 mt-1">
                      {search.radiusMiles} mile radius
                      {search.minPrice &&
                        ` | Min: ${formatCurrency(search.minPrice)}`}
                      {search.maxPrice &&
                        ` | Max: ${formatCurrency(search.maxPrice)}`}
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
                  <Link href={`/investments/search/${search.id}/edit`}>
                    <Button variant="outline" size="sm">
                      <Filter className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                  </Link>
                </div>
              </CardHeader>
              <CardContent>
                {search.savedProperties.length === 0 ? (
                  <div className="text-center py-6 space-y-3">
                    <p className="text-sm text-gray-600">
                      Your search criteria has been saved. Property data sources are being configured.
                    </p>
                    <p className="text-xs text-gray-500">
                      In the meantime, check these external resources for {search.name}:
                    </p>
                    <div className="flex flex-wrap justify-center gap-2 mt-2">
                      <a
                        href="https://www.bid4assets.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline"
                      >
                        Bid4Assets
                      </a>
                      <span className="text-gray-300">|</span>
                      <a
                        href="https://www.govease.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline"
                      >
                        GovEase
                      </a>
                      <span className="text-gray-300">|</span>
                      <a
                        href="https://www.hudhomestore.gov"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline"
                      >
                        HUD Homes
                      </a>
                      <span className="text-gray-300">|</span>
                      <a
                        href="https://www.forsalebyowner.com"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-blue-600 hover:underline"
                      >
                        FSBO.com
                      </a>
                    </div>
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
                                Est. Rent:{' '}
                                {formatCurrency(property.estimatedRent)}/mo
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
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Data Sources Info */}
      <Card className="bg-blue-50 border-blue-200">
        <CardContent className="pt-6">
          <h3 className="font-semibold text-blue-900 mb-2">
            About Investment Feed
          </h3>
          <p className="text-sm text-blue-800">
            Save your search criteria and use the external resource links to manually find properties.
            Automated data collection from these sources is planned for future development.
          </p>
          <div className="mt-4 space-y-2">
            <h4 className="font-medium text-blue-900">Planned Data Sources:</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li className="flex items-center gap-2">
                <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
                County Tax Sales & Foreclosure Auctions
              </li>
              <li className="flex items-center gap-2">
                <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
                For Sale By Owner (FSBO) Listings
              </li>
              <li className="flex items-center gap-2">
                <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
                Local Auction Sites & Estate Sales
              </li>
              <li className="flex items-center gap-2">
                <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
                Public Property Records & Assessor Data
              </li>
            </ul>
            <p className="text-xs text-blue-700 mt-2">
              Yellow = Planned for implementation (requires web scraping setup)
            </p>
          </div>
          <p className="text-sm text-blue-700 mt-3">
            No paid API subscription required. The system searches publicly
            available data sources to find investment opportunities.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
