import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import { Plus, Wrench, Calendar, AlertTriangle, CheckCircle, RefreshCw, DollarSign } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate, formatCurrency, getStatusColor } from '@/lib/utils'
import {
  formatRecurrencePattern,
  getRecurringTaskCostSummary,
  getRecurringTaskStatus,
} from '@/lib/recurring-tasks'

async function getMaintenanceData(userId: string) {
  const [tasks, stats, recurringStats] = await Promise.all([
    prisma.maintenanceTask.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        property: { select: { address: true, city: true } },
        component: { select: { name: true, type: true } },
      },
    }),
    prisma.maintenanceTask.groupBy({
      by: ['status'],
      where: { userId },
      _count: true,
    }),
    prisma.maintenanceTask.aggregate({
      where: { userId, recurring: true },
      _count: true,
    }),
  ])

  const statusCounts = {
    pending: 0,
    scheduled: 0,
    inProgress: 0,
    completed: 0,
    recurring: recurringStats._count || 0,
  }

  stats.forEach((s) => {
    if (s.status === 'PENDING') statusCounts.pending = s._count
    if (s.status === 'SCHEDULED') statusCounts.scheduled = s._count
    if (s.status === 'IN_PROGRESS') statusCounts.inProgress = s._count
    if (s.status === 'COMPLETED') statusCounts.completed = s._count
  })

  return { tasks, statusCounts }
}

export default async function MaintenancePage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const { tasks, statusCounts } = await getMaintenanceData(session.user.id)

  // Calculate annual recurring costs
  const annualRecurringCost = tasks
    .filter((t) => t.recurring && t.recurrenceInterval && t.recurrenceUnit)
    .reduce((total, task) => {
      const costSummary = getRecurringTaskCostSummary(
        task.estimatedCost,
        task.totalBudget,
        task.costType as 'PER_OCCURRENCE' | 'TOTAL',
        task.recurrenceInterval!,
        task.recurrenceUnit as 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS'
      )
      return total + (costSummary?.annualCost || 0)
    }, 0)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Maintenance</h1>
          <p className="mt-1 text-sm text-gray-500">
            Track and manage maintenance tasks
          </p>
        </div>
        <Link href="/maintenance/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            New Task
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-gray-100 p-2">
                <Wrench className="h-5 w-5 text-gray-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Pending</p>
                <p className="text-2xl font-bold">{statusCounts.pending}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2">
                <Calendar className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Scheduled</p>
                <p className="text-2xl font-bold">{statusCounts.scheduled}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-yellow-100 p-2">
                <AlertTriangle className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">In Progress</p>
                <p className="text-2xl font-bold">{statusCounts.inProgress}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Completed</p>
                <p className="text-2xl font-bold">{statusCounts.completed}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-purple-100 p-2">
                <RefreshCw className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Recurring</p>
                <p className="text-2xl font-bold">{statusCounts.recurring}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recurring Cost Summary */}
      {annualRecurringCost > 0 && (
        <Card className="bg-purple-50 border-purple-200">
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-purple-100 p-2">
                  <DollarSign className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-purple-800">
                    Estimated Annual Recurring Maintenance Costs
                  </p>
                  <p className="text-xs text-purple-600">
                    Based on {statusCounts.recurring} recurring task{statusCounts.recurring !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-purple-900">
                  {formatCurrency(annualRecurringCost)}
                </p>
                <p className="text-xs text-purple-600">
                  ~{formatCurrency(annualRecurringCost / 12)}/month
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Tasks table */}
      <Card>
        <CardHeader>
          <CardTitle>All Tasks</CardTitle>
        </CardHeader>
        <CardContent>
          {tasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="rounded-full bg-orange-100 p-4 mb-4">
                <Wrench className="h-8 w-8 text-orange-600" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                No maintenance tasks
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                Create your first maintenance task
              </p>
              <Link href="/maintenance/new">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  New Task
                </Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Task</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Schedule</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => {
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

                  return (
                    <TableRow key={task.id}>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Link
                            href={`/maintenance/${task.id}`}
                            className="font-medium hover:text-blue-600"
                          >
                            {task.title}
                          </Link>
                          {task.recurring && (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-100 text-purple-800">
                              <RefreshCw className="h-3 w-3 mr-1" />
                              Recurring
                            </span>
                          )}
                        </div>
                        {task.component && (
                          <p className="text-xs text-gray-500">
                            {task.component.name}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div>
                          <p className="text-sm">{task.property.address}</p>
                          <p className="text-xs text-gray-500">
                            {task.property.city}
                          </p>
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {task.type.replace('_', ' ')}
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(task.priority)}>
                          {task.priority}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {task.recurring && task.recurrenceInterval && task.recurrenceUnit ? (
                            <div>
                              <p className="text-purple-700 font-medium">
                                {formatRecurrencePattern(
                                  task.recurrenceInterval,
                                  task.recurrenceUnit as 'DAYS' | 'WEEKS' | 'MONTHS' | 'YEARS'
                                )}
                              </p>
                              {task.nextDueDate && (
                                <p className={`text-xs ${
                                  recurringStatus === 'overdue'
                                    ? 'text-red-600 font-medium'
                                    : recurringStatus === 'due-today'
                                    ? 'text-orange-600 font-medium'
                                    : recurringStatus === 'due-soon'
                                    ? 'text-yellow-600'
                                    : 'text-gray-500'
                                }`}>
                                  {recurringStatus === 'overdue' && 'Overdue! '}
                                  {recurringStatus === 'due-today' && 'Due today! '}
                                  {recurringStatus === 'due-soon' && 'Due soon: '}
                                  {recurringStatus === 'upcoming' && 'Next: '}
                                  {formatDate(task.nextDueDate)}
                                </p>
                              )}
                            </div>
                          ) : task.scheduledDate ? (
                            formatDate(task.scheduledDate)
                          ) : (
                            '-'
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge className={getStatusColor(task.status)}>
                          {task.status.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="text-sm">
                          {costSummary ? (
                            <div>
                              <p className="font-medium">
                                {formatCurrency(costSummary.costPerOccurrence)}
                                <span className="text-gray-500 font-normal">/ea</span>
                              </p>
                              <p className="text-xs text-gray-500">
                                {formatCurrency(costSummary.annualCost)}/yr
                              </p>
                            </div>
                          ) : task.estimatedCost ? (
                            formatCurrency(task.estimatedCost)
                          ) : (
                            '-'
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
