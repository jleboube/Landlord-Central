'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { MoreHorizontal, Edit, Trash2, CheckCircle, Play, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

interface MaintenanceTaskActionsProps {
  task: {
    id: string
    status: string
    recurring: boolean
  }
}

export function MaintenanceTaskActions({ task }: MaintenanceTaskActionsProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)

  const updateStatus = async (status: string) => {
    setIsLoading(true)
    try {
      const response = await fetch(`/api/maintenance/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })

      if (response.ok) {
        router.refresh()
      }
    } catch (error) {
      console.error('Error updating task status:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const deleteTask = async () => {
    if (!confirm('Are you sure you want to delete this task?')) return

    setIsLoading(true)
    try {
      const response = await fetch(`/api/maintenance/${task.id}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        router.push('/maintenance')
      }
    } catch (error) {
      console.error('Error deleting task:', error)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex items-center gap-2">
      {/* Quick Status Actions */}
      {task.status !== 'COMPLETED' && task.status !== 'CANCELLED' && (
        <>
          {task.status === 'PENDING' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateStatus('IN_PROGRESS')}
              disabled={isLoading}
            >
              <Play className="h-4 w-4 mr-1" />
              Start
            </Button>
          )}
          {task.status === 'IN_PROGRESS' && (
            <Button
              variant="default"
              size="sm"
              onClick={() => updateStatus('COMPLETED')}
              disabled={isLoading}
            >
              <CheckCircle className="h-4 w-4 mr-1" />
              Complete
            </Button>
          )}
          {task.status === 'SCHEDULED' && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => updateStatus('IN_PROGRESS')}
              disabled={isLoading}
            >
              <Play className="h-4 w-4 mr-1" />
              Start
            </Button>
          )}
        </>
      )}

      {/* More Actions Dropdown */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" disabled={isLoading}>
            <MoreHorizontal className="h-5 w-5" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => router.push(`/maintenance/${task.id}/edit`)}>
            <Edit className="h-4 w-4 mr-2" />
            Edit Task
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          {task.status !== 'PENDING' && (
            <DropdownMenuItem onClick={() => updateStatus('PENDING')}>
              <XCircle className="h-4 w-4 mr-2" />
              Mark as Pending
            </DropdownMenuItem>
          )}
          {task.status !== 'SCHEDULED' && (
            <DropdownMenuItem onClick={() => updateStatus('SCHEDULED')}>
              <Edit className="h-4 w-4 mr-2" />
              Mark as Scheduled
            </DropdownMenuItem>
          )}
          {task.status !== 'IN_PROGRESS' && (
            <DropdownMenuItem onClick={() => updateStatus('IN_PROGRESS')}>
              <Play className="h-4 w-4 mr-2" />
              Mark as In Progress
            </DropdownMenuItem>
          )}
          {task.status !== 'COMPLETED' && (
            <DropdownMenuItem onClick={() => updateStatus('COMPLETED')}>
              <CheckCircle className="h-4 w-4 mr-2" />
              Mark as Completed
            </DropdownMenuItem>
          )}
          {task.status !== 'CANCELLED' && (
            <DropdownMenuItem onClick={() => updateStatus('CANCELLED')}>
              <XCircle className="h-4 w-4 mr-2" />
              Cancel Task
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            onClick={deleteTask}
            className="text-red-600 focus:text-red-600"
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Task
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}
