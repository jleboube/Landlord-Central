import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import {
  Plus,
  Megaphone,
  Eye,
  MessageSquare,
  Building2,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDate, formatCurrency, getStatusColor } from '@/lib/utils'

async function getVacancyData(userId: string) {
  const [listings, vacantProperties] = await Promise.all([
    prisma.vacancyListing.findMany({
      where: { property: { userId } },
      orderBy: { createdAt: 'desc' },
      include: {
        property: {
          select: {
            address: true,
            city: true,
            state: true,
            bedrooms: true,
            bathrooms: true,
            images: true,
          },
        },
      },
    }),
    prisma.property.findMany({
      where: { userId, status: 'VACANT' },
      select: { id: true, address: true, city: true, monthlyRent: true },
    }),
  ])

  const activeListings = listings.filter((l) => l.status === 'ACTIVE').length
  const totalViews = listings.reduce((sum, l) => sum + l.views, 0)
  const totalInquiries = listings.reduce((sum, l) => sum + l.inquiries, 0)

  return {
    listings,
    vacantProperties,
    activeListings,
    totalViews,
    totalInquiries,
  }
}

export default async function VacanciesPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const {
    listings,
    vacantProperties,
    activeListings,
    totalViews,
    totalInquiries,
  } = await getVacancyData(session.user.id)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Vacancies</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage and publicize your vacant properties
          </p>
        </div>
        <Link href="/vacancies/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Create Listing
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2">
                <Building2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Vacant Properties</p>
                <p className="text-2xl font-bold">{vacantProperties.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2">
                <Megaphone className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Active Listings</p>
                <p className="text-2xl font-bold">{activeListings}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-purple-100 p-2">
                <Eye className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Views</p>
                <p className="text-2xl font-bold">{totalViews}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-orange-100 p-2">
                <MessageSquare className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Inquiries</p>
                <p className="text-2xl font-bold">{totalInquiries}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Vacant Properties without listings */}
      {vacantProperties.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Vacant Properties</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {vacantProperties.map((property) => (
                <div
                  key={property.id}
                  className="flex items-center justify-between rounded-lg border border-gray-200 p-4"
                >
                  <div>
                    <p className="font-medium">{property.address}</p>
                    <p className="text-sm text-gray-500">{property.city}</p>
                    {property.monthlyRent && (
                      <p className="text-sm font-medium text-green-600 mt-1">
                        {formatCurrency(property.monthlyRent)}/mo
                      </p>
                    )}
                  </div>
                  <Link href={`/vacancies/new?property=${property.id}`}>
                    <Button size="sm">List</Button>
                  </Link>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Listings */}
      <Card>
        <CardHeader>
          <CardTitle>All Listings</CardTitle>
        </CardHeader>
        <CardContent>
          {listings.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="rounded-full bg-blue-100 p-4 mb-4">
                <Megaphone className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                No listings yet
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                Create a listing to start advertising your vacant properties
              </p>
              <Link href="/vacancies/new">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Listing
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {listings.map((listing) => (
                <div
                  key={listing.id}
                  className="rounded-lg border border-gray-200 overflow-hidden"
                >
                  {/* Image */}
                  <div className="relative h-40 bg-gray-200">
                    {listing.property.images?.[0] ? (
                      <img
                        src={listing.property.images[0]}
                        alt={listing.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <Building2 className="h-10 w-10 text-gray-400" />
                      </div>
                    )}
                    <Badge
                      className={`absolute top-2 right-2 ${getStatusColor(
                        listing.status
                      )}`}
                    >
                      {listing.status}
                    </Badge>
                  </div>

                  {/* Content */}
                  <div className="p-4">
                    <h3 className="font-semibold truncate">{listing.title}</h3>
                    <p className="text-sm text-gray-500 truncate">
                      {listing.property.address}, {listing.property.city}
                    </p>

                    <div className="flex items-center gap-4 mt-2 text-sm text-gray-600">
                      {listing.property.bedrooms && (
                        <span>{listing.property.bedrooms} bed</span>
                      )}
                      {listing.property.bathrooms && (
                        <span>{listing.property.bathrooms} bath</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between mt-3 pt-3 border-t">
                      <span className="text-lg font-semibold text-green-600">
                        {formatCurrency(listing.rentAmount)}/mo
                      </span>
                      <div className="flex items-center gap-3 text-sm text-gray-500">
                        <span className="flex items-center gap-1">
                          <Eye className="h-4 w-4" />
                          {listing.views}
                        </span>
                        <span className="flex items-center gap-1">
                          <MessageSquare className="h-4 w-4" />
                          {listing.inquiries}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between mt-3">
                      <span className="text-xs text-gray-500">
                        {listing.platform.replace('_', ' ')}
                      </span>
                      {listing.externalUrl && (
                        <a
                          href={listing.externalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-blue-600 hover:text-blue-700"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
