import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import {
  Bell,
  Wrench,
  DollarSign,
  AlertTriangle,
  FileText,
  TrendingUp,
  Check,
  Trash2,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatDate } from '@/lib/utils'
import { MarkReadButton, MarkAllReadButton } from './notification-actions'

const notificationIcons: Record<string, React.ElementType> = {
  MAINTENANCE_DUE: Wrench,
  MAINTENANCE_OVERDUE: AlertTriangle,
  RENT_DUE: DollarSign,
  RENT_OVERDUE: AlertTriangle,
  PAYMENT_RECEIVED: DollarSign,
  LEASE_EXPIRING: FileText,
  NEW_INQUIRY: Bell,
  INVESTMENT_ALERT: TrendingUp,
  SYSTEM: Bell,
}

const notificationColors: Record<string, string> = {
  MAINTENANCE_DUE: 'bg-yellow-100 text-yellow-600',
  MAINTENANCE_OVERDUE: 'bg-red-100 text-red-600',
  RENT_DUE: 'bg-blue-100 text-blue-600',
  RENT_OVERDUE: 'bg-red-100 text-red-600',
  PAYMENT_RECEIVED: 'bg-green-100 text-green-600',
  LEASE_EXPIRING: 'bg-orange-100 text-orange-600',
  NEW_INQUIRY: 'bg-purple-100 text-purple-600',
  INVESTMENT_ALERT: 'bg-blue-100 text-blue-600',
  SYSTEM: 'bg-gray-100 text-gray-600',
}

async function getNotifications(userId: string) {
  const notifications = await prisma.notification.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    take: 50,
  })

  const unreadCount = notifications.filter((n) => !n.read).length

  return { notifications, unreadCount }
}

export default async function NotificationsPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const { notifications, unreadCount } = await getNotifications(session.user.id)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="mt-1 text-sm text-gray-500">
            {unreadCount > 0
              ? `You have ${unreadCount} unread notification${unreadCount !== 1 ? 's' : ''}`
              : 'All caught up!'}
          </p>
        </div>
        {unreadCount > 0 && <MarkAllReadButton />}
      </div>

      {/* Notifications List */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="h-5 w-5" />
            Recent Notifications
          </CardTitle>
        </CardHeader>
        <CardContent>
          {notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="rounded-full bg-gray-100 p-4 mb-4">
                <Bell className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                No notifications
              </h3>
              <p className="text-sm text-gray-500">
                You&apos;ll see notifications about your properties here
              </p>
            </div>
          ) : (
            <div className="divide-y">
              {notifications.map((notification) => {
                const Icon = notificationIcons[notification.type] || Bell
                const colorClass = notificationColors[notification.type] || 'bg-gray-100 text-gray-600'

                return (
                  <div
                    key={notification.id}
                    className={`py-4 flex items-start gap-4 ${
                      !notification.read ? 'bg-blue-50/50 -mx-6 px-6' : ''
                    }`}
                  >
                    <div className={`rounded-full p-2 ${colorClass}`}>
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-medium text-gray-900">
                            {notification.title}
                          </p>
                          <p className="text-sm text-gray-600 mt-0.5">
                            {notification.message}
                          </p>
                        </div>
                        {!notification.read && (
                          <Badge className="bg-blue-500 text-white shrink-0">
                            New
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="text-xs text-gray-500">
                          {formatDate(notification.createdAt)}
                        </span>
                        {notification.actionUrl && (
                          <Link
                            href={notification.actionUrl}
                            className="text-xs text-blue-600 hover:text-blue-700"
                          >
                            View Details
                          </Link>
                        )}
                        {!notification.read && (
                          <MarkReadButton notificationId={notification.id} />
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notification Settings Info */}
      <Card className="bg-gray-50 border-gray-200">
        <CardContent className="pt-6">
          <h3 className="font-medium text-gray-900 mb-2">
            Notification Settings
          </h3>
          <p className="text-sm text-gray-600 mb-3">
            Configure which notifications you receive and how often.
          </p>
          <Link href="/settings">
            <Button variant="outline" size="sm">
              Manage Settings
            </Button>
          </Link>
        </CardContent>
      </Card>
    </div>
  )
}
