import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import {
  Plus,
  TrendingUp,
  MapPin,
  Heart,
  Search,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { SearchCard } from '@/components/investments/SearchCard'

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
            <SearchCard key={search.id} search={search} />
          ))}
        </div>
      )}

      {/* Data Sources Info */}
      <Card className="bg-green-50 border-green-200">
        <CardContent className="pt-6">
          <h3 className="font-semibold text-green-900 mb-2">
            Active Data Sources
          </h3>
          <p className="text-sm text-green-800">
            The system searches multiple free data sources to find investment properties.
            No paid API subscriptions required.
          </p>
          <div className="mt-4 grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Foreclosure.com
            </div>
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              HUD.com
            </div>
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Bid4Assets
            </div>
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              USDA Rural
            </div>
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Fannie Mae
            </div>
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Freddie Mac
            </div>
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              GSA Auctions
            </div>
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              Craigslist FSBO
            </div>
            <div className="flex items-center gap-2 text-sm text-green-800">
              <span className="w-2 h-2 bg-green-500 rounded-full"></span>
              County Tax Sales
            </div>
          </div>
          <p className="text-xs text-green-700 mt-4">
            Green = Active and ready. Searches run in parallel for faster results.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
