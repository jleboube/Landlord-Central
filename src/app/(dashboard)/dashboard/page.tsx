import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils'
import {
  Building2,
  Users,
  Wrench,
  DollarSign,
  AlertTriangle,
  Calendar,
  TrendingUp,
  Home,
} from 'lucide-react'
import Link from 'next/link'

async function getDashboardData(userId: string) {
  const [
    properties,
    tenants,
    maintenanceTasks,
    invoices,
    recentMaintenanceTasks,
    upcomingInvoices,
  ] = await Promise.all([
    prisma.property.findMany({
      where: { userId },
      select: { id: true, status: true, monthlyRent: true },
    }),
    prisma.tenant.findMany({
      where: { userId, status: 'ACTIVE' },
    }),
    prisma.maintenanceTask.findMany({
      where: { userId, status: { in: ['PENDING', 'SCHEDULED', 'IN_PROGRESS'] } },
    }),
    prisma.invoice.findMany({
      where: { userId },
      select: { status: true, amount: true, paidAmount: true },
    }),
    prisma.maintenanceTask.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 5,
      include: { property: { select: { address: true } } },
    }),
    prisma.invoice.findMany({
      where: {
        userId,
        status: { in: ['PENDING', 'SENT'] },
        dueDate: { gte: new Date() },
      },
      orderBy: { dueDate: 'asc' },
      take: 5,
      include: {
        property: { select: { address: true } },
        tenant: { select: { firstName: true, lastName: true } },
      },
    }),
  ])

  const totalProperties = properties.length
  const occupiedProperties = properties.filter((p) => p.status === 'OCCUPIED').length
  const vacantProperties = properties.filter((p) => p.status === 'VACANT').length
  const totalTenants = tenants.length
  const pendingMaintenance = maintenanceTasks.length
  const urgentMaintenance = maintenanceTasks.filter((t) => t.priority === 'URGENT').length

  const monthlyIncome = properties
    .filter((p) => p.status === 'OCCUPIED')
    .reduce((sum, p) => sum + (p.monthlyRent || 0), 0)

  const totalOutstanding = invoices
    .filter((i) => i.status !== 'PAID' && i.status !== 'CANCELLED')
    .reduce((sum, i) => sum + (i.amount - i.paidAmount), 0)

  const occupancyRate = totalProperties > 0
    ? Math.round((occupiedProperties / totalProperties) * 100)
    : 0

  return {
    totalProperties,
    occupiedProperties,
    vacantProperties,
    totalTenants,
    pendingMaintenance,
    urgentMaintenance,
    monthlyIncome,
    totalOutstanding,
    occupancyRate,
    recentMaintenanceTasks,
    upcomingInvoices,
  }
}

export default async function DashboardPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const data = await getDashboardData(session.user.id)

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">
          Welcome back, {session.user.name || 'Property Owner'}
        </p>
      </div>

      {/* Stats cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Total Properties
            </CardTitle>
            <Building2 className="h-5 w-5 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.totalProperties}</div>
            <p className="text-xs text-gray-500 mt-1">
              {data.occupiedProperties} occupied, {data.vacantProperties} vacant
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Active Tenants
            </CardTitle>
            <Users className="h-5 w-5 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.totalTenants}</div>
            <p className="text-xs text-gray-500 mt-1">
              {data.occupancyRate}% occupancy rate
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Monthly Income
            </CardTitle>
            <DollarSign className="h-5 w-5 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatCurrency(data.monthlyIncome)}
            </div>
            <p className="text-xs text-gray-500 mt-1">
              {formatCurrency(data.totalOutstanding)} outstanding
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-500">
              Pending Maintenance
            </CardTitle>
            <Wrench className="h-5 w-5 text-orange-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{data.pendingMaintenance}</div>
            {data.urgentMaintenance > 0 && (
              <p className="text-xs text-red-600 mt-1 flex items-center gap-1">
                <AlertTriangle className="h-3 w-3" />
                {data.urgentMaintenance} urgent
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent Maintenance */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Recent Maintenance</CardTitle>
              <Link
                href="/maintenance"
                className="text-sm text-blue-600 hover:text-blue-700"
              >
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.recentMaintenanceTasks.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">
                No maintenance tasks yet
              </p>
            ) : (
              <div className="space-y-4">
                {data.recentMaintenanceTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <div className="rounded-full bg-orange-100 p-2">
                        <Wrench className="h-4 w-4 text-orange-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">{task.title}</p>
                        <p className="text-xs text-gray-500">
                          {task.property.address}
                        </p>
                      </div>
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

        {/* Upcoming Invoices */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Upcoming Invoices</CardTitle>
              <Link
                href="/billing"
                className="text-sm text-blue-600 hover:text-blue-700"
              >
                View all
              </Link>
            </div>
          </CardHeader>
          <CardContent>
            {data.upcomingInvoices.length === 0 ? (
              <p className="text-sm text-gray-500 text-center py-4">
                No upcoming invoices
              </p>
            ) : (
              <div className="space-y-4">
                {data.upcomingInvoices.map((invoice) => (
                  <div
                    key={invoice.id}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-start gap-3">
                      <div className="rounded-full bg-green-100 p-2">
                        <DollarSign className="h-4 w-4 text-green-600" />
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {invoice.tenant.firstName} {invoice.tenant.lastName}
                        </p>
                        <p className="text-xs text-gray-500">
                          Due {formatDate(invoice.dueDate)}
                        </p>
                      </div>
                    </div>
                    <span className="font-medium">
                      {formatCurrency(invoice.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick actions */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Quick Actions</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/properties/new"
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="rounded-full bg-blue-100 p-2">
                <Home className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="font-medium">Add Property</p>
                <p className="text-sm text-gray-500">Add a new rental</p>
              </div>
            </Link>

            <Link
              href="/maintenance/new"
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="rounded-full bg-orange-100 p-2">
                <Wrench className="h-5 w-5 text-orange-600" />
              </div>
              <div>
                <p className="font-medium">New Task</p>
                <p className="text-sm text-gray-500">Schedule maintenance</p>
              </div>
            </Link>

            <Link
              href="/billing/new"
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="rounded-full bg-green-100 p-2">
                <DollarSign className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="font-medium">Create Invoice</p>
                <p className="text-sm text-gray-500">Bill a tenant</p>
              </div>
            </Link>

            <Link
              href="/investments"
              className="flex items-center gap-3 rounded-lg border border-gray-200 p-4 hover:bg-gray-50 transition-colors"
            >
              <div className="rounded-full bg-purple-100 p-2">
                <TrendingUp className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="font-medium">Find Properties</p>
                <p className="text-sm text-gray-500">Investment feed</p>
              </div>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
