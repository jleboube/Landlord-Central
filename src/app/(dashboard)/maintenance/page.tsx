import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import { Plus, Wrench, Calendar, AlertTriangle, CheckCircle } from 'lucide-react'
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

async function getMaintenanceData(userId: string) {
  const [tasks, stats] = await Promise.all([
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
  ])

  const statusCounts = {
    pending: 0,
    scheduled: 0,
    inProgress: 0,
    completed: 0,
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
      <div className="grid gap-4 md:grid-cols-4">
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
      </div>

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
                  <TableHead>Scheduled</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Cost</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {tasks.map((task) => (
                  <TableRow key={task.id}>
                    <TableCell>
                      <Link
                        href={`/maintenance/${task.id}`}
                        className="font-medium hover:text-blue-600"
                      >
                        {task.title}
                      </Link>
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
                    <TableCell className="text-sm">
                      {task.scheduledDate
                        ? formatDate(task.scheduledDate)
                        : '-'}
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(task.status)}>
                        {task.status.replace('_', ' ')}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {task.estimatedCost
                        ? formatCurrency(task.estimatedCost)
                        : '-'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
