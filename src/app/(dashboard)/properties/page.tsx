import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import { Plus, Building2, MapPin, Bed, Bath, Square, MoreVertical } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, getStatusColor } from '@/lib/utils'

async function getProperties(userId: string) {
  return prisma.property.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    include: {
      tenants: {
        where: { status: 'ACTIVE' },
        select: { id: true, firstName: true, lastName: true },
      },
      _count: {
        select: {
          maintenanceTasks: { where: { status: { in: ['PENDING', 'SCHEDULED'] } } },
        },
      },
    },
  })
}

export default async function PropertiesPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const properties = await getProperties(session.user.id)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Properties</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your rental properties
          </p>
        </div>
        <Link href="/properties/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Add Property
          </Button>
        </Link>
      </div>

      {/* Properties grid */}
      {properties.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="rounded-full bg-blue-100 p-4 mb-4">
              <Building2 className="h-8 w-8 text-blue-600" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">
              No properties yet
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              Add your first rental property to get started
            </p>
            <Link href="/properties/new">
              <Button>
                <Plus className="mr-2 h-4 w-4" />
                Add Property
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {properties.map((property) => (
            <Link key={property.id} href={`/properties/${property.id}`}>
              <Card className="hover:shadow-md transition-shadow cursor-pointer h-full">
                <CardContent className="p-0">
                  {/* Property image placeholder */}
                  <div className="relative h-48 bg-gray-200 rounded-t-lg">
                    {property.images?.[0] ? (
                      <img
                        src={property.images[0]}
                        alt={property.name || property.address}
                        className="w-full h-full object-cover rounded-t-lg"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <Building2 className="h-12 w-12 text-gray-400" />
                      </div>
                    )}
                    <Badge
                      className={`absolute top-3 right-3 ${getStatusColor(property.status)}`}
                    >
                      {property.status}
                    </Badge>
                  </div>

                  {/* Property details */}
                  <div className="p-4">
                    <h3 className="font-semibold text-gray-900 truncate">
                      {property.name || property.address}
                    </h3>
                    <div className="flex items-center gap-1 mt-1 text-sm text-gray-500">
                      <MapPin className="h-4 w-4" />
                      <span className="truncate">
                        {property.city}, {property.state} {property.zipCode}
                      </span>
                    </div>

                    {/* Property specs */}
                    <div className="flex items-center gap-4 mt-3 text-sm text-gray-600">
                      {property.bedrooms && (
                        <div className="flex items-center gap-1">
                          <Bed className="h-4 w-4" />
                          <span>{property.bedrooms} bed</span>
                        </div>
                      )}
                      {property.bathrooms && (
                        <div className="flex items-center gap-1">
                          <Bath className="h-4 w-4" />
                          <span>{property.bathrooms} bath</span>
                        </div>
                      )}
                      {property.squareFootage && (
                        <div className="flex items-center gap-1">
                          <Square className="h-4 w-4" />
                          <span>{property.squareFootage.toLocaleString()} sqft</span>
                        </div>
                      )}
                    </div>

                    {/* Rent and tenant */}
                    <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-100">
                      <div>
                        {property.monthlyRent ? (
                          <span className="text-lg font-semibold text-gray-900">
                            {formatCurrency(property.monthlyRent)}
                            <span className="text-sm font-normal text-gray-500">
                              /mo
                            </span>
                          </span>
                        ) : (
                          <span className="text-sm text-gray-500">
                            No rent set
                          </span>
                        )}
                      </div>
                      <div className="text-right text-sm">
                        {property.tenants.length > 0 ? (
                          <span className="text-gray-600">
                            {property.tenants[0].firstName}{' '}
                            {property.tenants[0].lastName}
                          </span>
                        ) : (
                          <span className="text-gray-400">No tenant</span>
                        )}
                      </div>
                    </div>

                    {/* Pending maintenance indicator */}
                    {property._count.maintenanceTasks > 0 && (
                      <div className="mt-3 text-sm text-orange-600">
                        {property._count.maintenanceTasks} pending maintenance
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  )
}
