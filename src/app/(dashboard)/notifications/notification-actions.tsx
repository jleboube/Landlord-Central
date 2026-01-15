'use client'

import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Check } from 'lucide-react'

export function MarkReadButton({ notificationId }: { notificationId: string }) {
  const router = useRouter()

  const markAsRead = async () => {
    try {
      await fetch(`/api/notifications/${notificationId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ read: true }),
      })
      router.refresh()
    } catch (error) {
      console.error('Failed to mark notification as read:', error)
    }
  }

  return (
    <button
      onClick={markAsRead}
      className="text-xs text-gray-500 hover:text-gray-700"
    >
      Mark as read
    </button>
  )
}

export function MarkAllReadButton() {
  const router = useRouter()

  const markAllAsRead = async () => {
    try {
      await fetch('/api/notifications/mark-all-read', {
        method: 'POST',
      })
      router.refresh()
    } catch (error) {
      console.error('Failed to mark all notifications as read:', error)
    }
  }

  return (
    <Button variant="outline" size="sm" onClick={markAllAsRead}>
      <Check className="mr-2 h-4 w-4" />
      Mark All Read
    </Button>
  )
}
