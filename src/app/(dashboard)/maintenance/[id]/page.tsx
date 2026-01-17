import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Calendar,
  DollarSign,
  MapPin,
  Phone,
  RefreshCw,
  User,
  Wrench,
  Clock,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatDate, formatCurrency, getStatusColor } from '@/lib/utils'
import {
  formatRecurrencePattern,
  getRecurringTaskCostSummary,
  getRecurringTaskStatus,
  getUpcomingOccurrences,
} from '@/lib/recurring-tasks'
import { MaintenanceTaskActions } from '@/components/maintenance/MaintenanceTaskActions'

async function getMaintenanceTask(id: string, userId: string) {
  const task = await prisma.maintenanceTask.findFirst({
    where: { id, userId },
    include: {
      property: {
        select: {
          id: true,
          address: true,
          city: true,
          state: true,
          zipCode: true,
        },
      },
      component: {
        select: {
          id: true,
          name: true,
          type: true,
          brand: true,
          model: true,
        },
      },
      childTasks: {
        orderBy: { completedDate: 'desc' },
        take: 10,
        select: {
          id: true,
          completedDate: true,
          actualCost: true,
          status: true,
        },
      },
    },
  })

  return task
}

export default async function MaintenanceTaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const task = await getMaintenanceTask(id, session.user.id)

  if (!task) {
    notFound()
  }

  const recurringStatus = task.recurring && task.nextDueDate
    ? getRecurringTaskStatus(task.nextDueDate)
    : null

  const costSummary = task.recurring && task.recurrenceInterval && task.recurrenceUnit
    ? getRecurringTaskCostSummary(
        task.estimatedCost,
        task.totalBudget,
        task.costType as 'PER_OCCURRENCE' | 'TOTAL',
        task.recurrenceInterval,
        task.recurrenceUnit as 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS'
      )
    : null

  const upcomingDates = task.recurring && task.recurrenceInterval && task.recurrenceUnit && task.nextDueDate
    ? getUpcomingOccurrences(
        task.nextDueDate,
        task.recurrenceInterval,
        task.recurrenceUnit as 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS',
        5
      )
    : []

  const statusIcon = {
    PENDING: <Clock className="h-5 w-5 text-gray-500" />,
    SCHEDULED: <Calendar className="h-5 w-5 text-blue-500" />,
    IN_PROGRESS: <AlertTriangle className="h-5 w-5 text-yellow-500" />,
    COMPLETED: <CheckCircle className="h-5 w-5 text-green-500" />,
    CANCELLED: <AlertTriangle className="h-5 w-5 text-red-500" />,
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <Link href="/maintenance">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-gray-900">{task.title}</h1>
              {task.recurring && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Recurring
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-gray-500">
              {task.property.address}, {task.property.city}
            </p>
          </div>
        </div>
        <MaintenanceTaskActions task={task} />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Status and Details */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                {statusIcon[task.status]}
                Task Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <Badge className={getStatusColor(task.status)}>
                  {task.status.replace('_', ' ')}
                </Badge>
                <Badge className={getStatusColor(task.priority)}>
                  {task.priority} Priority
                </Badge>
                <Badge variant="outline">{task.type.replace('_', ' ')}</Badge>
              </div>

              {task.description && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-1">Description</h4>
                  <p className="text-sm text-gray-600">{task.description}</p>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-1">Scheduled Date</h4>
                  <p className="text-sm text-gray-600">
                    {task.scheduledDate ? formatDate(task.scheduledDate) : 'Not scheduled'}
                  </p>
                </div>
                {task.completedDate && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-1">Completed Date</h4>
                    <p className="text-sm text-gray-600">{formatDate(task.completedDate)}</p>
                  </div>
                )}
              </div>

              {task.notes && (
                <div>
                  <h4 className="text-sm font-medium text-gray-700 mb-1">Notes</h4>
                  <p className="text-sm text-gray-600">{task.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recurring Task Details */}
          {task.recurring && task.recurrenceInterval && task.recurrenceUnit && (
            <Card className="border-purple-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-purple-800">
                  <RefreshCw className="h-5 w-5" />
                  Recurring Schedule
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-purple-50 rounded-lg">
                  <div>
                    <p className="text-lg font-semibold text-purple-900">
                      {formatRecurrencePattern(
                        task.recurrenceInterval,
                        task.recurrenceUnit as 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS'
                      )}
                    </p>
                    <p className="text-sm text-purple-700">
                      {costSummary && `${costSummary.occurrencesPerYear.toFixed(1)} times per year`}
                    </p>
                  </div>
                  {task.nextDueDate && (
                    <div className="text-right">
                      <p className={`text-sm font-medium ${
                        recurringStatus === 'overdue' ? 'text-red-600' :
                        recurringStatus === 'due-today' ? 'text-orange-600' :
                        recurringStatus === 'due-soon' ? 'text-yellow-600' :
                        'text-purple-700'
                      }`}>
                        {recurringStatus === 'overdue' && 'Overdue!'}
                        {recurringStatus === 'due-today' && 'Due Today!'}
                        {recurringStatus === 'due-soon' && 'Due Soon'}
                        {recurringStatus === 'upcoming' && 'Next Due'}
                      </p>
                      <p className="text-lg font-bold text-purple-900">
                        {formatDate(task.nextDueDate)}
                      </p>
                    </div>
                  )}
                </div>

                {/* Cost Summary */}
                {costSummary && (
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="p-3 bg-green-50 rounded-lg">
                      <p className="text-xs text-green-700">Per Occurrence</p>
                      <p className="text-lg font-bold text-green-900">
                        {formatCurrency(costSummary.costPerOccurrence)}
                      </p>
                    </div>
                    <div className="p-3 bg-blue-50 rounded-lg">
                      <p className="text-xs text-blue-700">Annual Cost</p>
                      <p className="text-lg font-bold text-blue-900">
                        {formatCurrency(costSummary.annualCost)}
                      </p>
                    </div>
                    <div className="p-3 bg-gray-50 rounded-lg">
                      <p className="text-xs text-gray-700">Monthly Average</p>
                      <p className="text-lg font-bold text-gray-900">
                        {formatCurrency(costSummary.monthlyAverage)}
                      </p>
                    </div>
                  </div>
                )}

                {/* Upcoming Dates */}
                {upcomingDates.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium text-gray-700 mb-2">Upcoming Occurrences</h4>
                    <div className="flex flex-wrap gap-2">
                      {upcomingDates.map((date, index) => (
                        <span
                          key={index}
                          className="px-3 py-1 bg-purple-100 text-purple-800 text-sm rounded-full"
                        >
                          {formatDate(date)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Completion History */}
                {task.completedCount > 0 && (
                  <div className="border-t pt-4">
                    <p className="text-sm text-gray-600">
                      Completed <strong>{task.completedCount}</strong> time{task.completedCount !== 1 ? 's' : ''}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Component Details */}
          {task.component && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Wrench className="h-5 w-5" />
                  Component
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">Name</h4>
                    <p className="text-sm text-gray-600">{task.component.name}</p>
                  </div>
                  <div>
                    <h4 className="text-sm font-medium text-gray-700">Type</h4>
                    <p className="text-sm text-gray-600">{task.component.type.replace('_', ' ')}</p>
                  </div>
                  {task.component.brand && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700">Brand</h4>
                      <p className="text-sm text-gray-600">{task.component.brand}</p>
                    </div>
                  )}
                  {task.component.model && (
                    <div>
                      <h4 className="text-sm font-medium text-gray-700">Model</h4>
                      <p className="text-sm text-gray-600">{task.component.model}</p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Cost Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <DollarSign className="h-5 w-5" />
                Cost
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {task.estimatedCost && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Estimated</span>
                  <span className="font-medium">{formatCurrency(task.estimatedCost)}</span>
                </div>
              )}
              {task.actualCost && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Actual</span>
                  <span className="font-medium">{formatCurrency(task.actualCost)}</span>
                </div>
              )}
              {task.totalBudget && (
                <div className="flex justify-between">
                  <span className="text-sm text-gray-600">Annual Budget</span>
                  <span className="font-medium">{formatCurrency(task.totalBudget)}</span>
                </div>
              )}
              {!task.estimatedCost && !task.actualCost && !task.totalBudget && (
                <p className="text-sm text-gray-500">No cost information</p>
              )}
            </CardContent>
          </Card>

          {/* Property Info */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Property
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Link
                href={`/properties/${task.property.id}`}
                className="block hover:bg-gray-50 -m-2 p-2 rounded-lg transition-colors"
              >
                <p className="font-medium text-gray-900">{task.property.address}</p>
                <p className="text-sm text-gray-600">
                  {task.property.city}, {task.property.state} {task.property.zipCode}
                </p>
              </Link>
            </CardContent>
          </Card>

          {/* Vendor Info */}
          {(task.vendor || task.vendorPhone) && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="h-5 w-5" />
                  Vendor
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {task.vendor && (
                  <p className="font-medium text-gray-900">{task.vendor}</p>
                )}
                {task.vendorPhone && (
                  <a
                    href={`tel:${task.vendorPhone}`}
                    className="flex items-center gap-2 text-sm text-blue-600 hover:text-blue-800"
                  >
                    <Phone className="h-4 w-4" />
                    {task.vendorPhone}
                  </a>
                )}
              </CardContent>
            </Card>
          )}

          {/* Timestamps */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Timeline
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Created</span>
                <span>{formatDate(task.createdAt)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Updated</span>
                <span>{formatDate(task.updatedAt)}</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
