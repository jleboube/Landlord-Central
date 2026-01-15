import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  MapPin,
  Bed,
  Bath,
  Square,
  Calendar,
  DollarSign,
  Users,
  Wrench,
  Plus,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import { PropertyActions } from './property-actions'

async function getProperty(id: string, userId: string) {
  return prisma.property.findFirst({
    where: { id, userId },
    include: {
      tenants: {
        orderBy: { createdAt: 'desc' },
      },
      maintenanceTasks: {
        orderBy: { createdAt: 'desc' },
        take: 5,
      },
      invoices: {
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: {
          tenant: { select: { firstName: true, lastName: true } },
        },
      },
      components: true,
    },
  })
}

export default async function PropertyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const property = await getProperty(id, session.user.id)

  if (!property) {
    notFound()
  }

  const activeTenant = property.tenants.find((t) => t.status === 'ACTIVE')

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-4">
          <Link href="/properties">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">
                {property.name || property.address}
              </h1>
              <Badge className={getStatusColor(property.status)}>
                {property.status}
              </Badge>
            </div>
            <div className="flex items-center gap-1 mt-1 text-gray-500">
              <MapPin className="h-4 w-4" />
              <span>
                {property.address}, {property.city}, {property.state}{' '}
                {property.zipCode}
              </span>
            </div>
          </div>
        </div>
        <PropertyActions
          propertyId={property.id}
          propertyName={property.name || property.address}
        />
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2">
                <DollarSign className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Monthly Rent</p>
                <p className="text-lg font-semibold">
                  {property.monthlyRent
                    ? formatCurrency(property.monthlyRent)
                    : 'Not set'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Current Tenant</p>
                <p className="text-lg font-semibold">
                  {activeTenant
                    ? `${activeTenant.firstName} ${activeTenant.lastName}`
                    : 'Vacant'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-purple-100 p-2">
                <Calendar className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Year Built</p>
                <p className="text-lg font-semibold">
                  {property.yearBuilt || 'Unknown'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-orange-100 p-2">
                <Wrench className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Pending Tasks</p>
                <p className="text-lg font-semibold">
                  {property.maintenanceTasks.filter(
                    (t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED'
                  ).length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Property Details */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Property Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-500">Property Type</p>
                  <p className="font-medium">
                    {property.unitType.replace('_', ' ')}
                  </p>
                </div>
                <div className="flex items-center gap-6">
                  {property.bedrooms && (
                    <div className="flex items-center gap-2">
                      <Bed className="h-5 w-5 text-gray-400" />
                      <span>{property.bedrooms} Bedrooms</span>
                    </div>
                  )}
                  {property.bathrooms && (
                    <div className="flex items-center gap-2">
                      <Bath className="h-5 w-5 text-gray-400" />
                      <span>{property.bathrooms} Bathrooms</span>
                    </div>
                  )}
                </div>
                {property.squareFootage && (
                  <div className="flex items-center gap-2">
                    <Square className="h-5 w-5 text-gray-400" />
                    <span>{property.squareFootage.toLocaleString()} sq ft</span>
                  </div>
                )}
              </div>
              <div className="space-y-4">
                {property.purchasePrice && (
                  <div>
                    <p className="text-sm text-gray-500">Purchase Price</p>
                    <p className="font-medium">
                      {formatCurrency(property.purchasePrice)}
                    </p>
                  </div>
                )}
                {property.purchaseDate && (
                  <div>
                    <p className="text-sm text-gray-500">Purchase Date</p>
                    <p className="font-medium">
                      {formatDate(property.purchaseDate)}
                    </p>
                  </div>
                )}
              </div>
            </div>
            {property.description && (
              <div className="mt-4 pt-4 border-t">
                <p className="text-sm text-gray-500 mb-2">Description</p>
                <p className="text-gray-700">{property.description}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Current Tenant */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Current Tenant</CardTitle>
              {!activeTenant && (
                <Link href={`/properties/${property.id}/tenants/new`}>
                  <Button size="sm">
                    <Plus className="mr-1 h-4 w-4" />
                    Add
                  </Button>
                </Link>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {activeTenant ? (
              <div className="space-y-3">
                <div>
                  <p className="font-medium">
                    {activeTenant.firstName} {activeTenant.lastName}
                  </p>
                  <p className="text-sm text-gray-500">{activeTenant.email}</p>
                </div>
                {activeTenant.phone && (
                  <p className="text-sm text-gray-600">{activeTenant.phone}</p>
                )}
                <div className="pt-3 border-t space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Lease Start</span>
                    <span>{formatDate(activeTenant.leaseStart)}</span>
                  </div>
                  {activeTenant.leaseEnd && (
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Lease End</span>
                      <span>{formatDate(activeTenant.leaseEnd)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Monthly Rent</span>
                    <span className="font-medium">
                      {formatCurrency(activeTenant.monthlyRent)}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-gray-500 text-center py-4">
                No active tenant
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Maintenance Tasks */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Recent Maintenance</CardTitle>
            <Link href={`/maintenance?property=${property.id}`}>
              <Button variant="outline" size="sm">
                View All
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {property.maintenanceTasks.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              No maintenance tasks
            </p>
          ) : (
            <div className="space-y-3">
              {property.maintenanceTasks.map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between py-2 border-b last:border-0"
                >
                  <div>
                    <p className="font-medium">{task.title}</p>
                    <p className="text-sm text-gray-500">
                      {task.type.replace('_', ' ')} -{' '}
                      {task.scheduledDate
                        ? formatDate(task.scheduledDate)
                        : 'Not scheduled'}
                    </p>
                  </div>
                  <Badge className={getStatusColor(task.status)}>
                    {task.status.replace('_', ' ')}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Invoices */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Recent Invoices</CardTitle>
            <Link href={`/billing?property=${property.id}`}>
              <Button variant="outline" size="sm">
                View All
              </Button>
            </Link>
          </div>
        </CardHeader>
        <CardContent>
          {property.invoices.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              No invoices
            </p>
          ) : (
            <div className="space-y-3">
              {property.invoices.map((invoice) => (
                <div
                  key={invoice.id}
                  className="flex items-center justify-between py-2 border-b last:border-0"
                >
                  <div>
                    <p className="font-medium">{invoice.invoiceNumber}</p>
                    <p className="text-sm text-gray-500">
                      {invoice.tenant.firstName} {invoice.tenant.lastName} - Due{' '}
                      {formatDate(invoice.dueDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium">
                      {formatCurrency(invoice.amount)}
                    </p>
                    <Badge className={getStatusColor(invoice.status)}>
                      {invoice.status}
                    </Badge>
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
