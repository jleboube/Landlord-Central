'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { maintenanceTaskSchema, type MaintenanceTaskInput } from '@/lib/validations'

const maintenanceTypes = [
  { value: 'ROUTINE', label: 'Routine' },
  { value: 'PREVENTIVE', label: 'Preventive' },
  { value: 'EMERGENCY', label: 'Emergency' },
  { value: 'REPAIR', label: 'Repair' },
  { value: 'UPGRADE', label: 'Upgrade' },
  { value: 'INSPECTION', label: 'Inspection' },
]

const priorities = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent' },
]

interface Property {
  id: string
  address: string
  city: string
}

export default function NewMaintenanceTaskPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [properties, setProperties] = useState<Property[]>([])

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MaintenanceTaskInput>({
    resolver: zodResolver(maintenanceTaskSchema),
    defaultValues: {
      priority: 'MEDIUM',
    },
  })

  useEffect(() => {
    fetch('/api/properties')
      .then((res) => res.json())
      .then(setProperties)
      .catch(console.error)
  }, [])

  const onSubmit = async (data: MaintenanceTaskInput) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const result = await response.json()
        setError(result.error || 'Failed to create task')
        return
      }

      router.push('/maintenance')
    } catch {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/maintenance">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">New Maintenance Task</h1>
          <p className="mt-1 text-sm text-gray-500">
            Create a new maintenance task for your property
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Basic Information */}
        <Card>
          <CardHeader>
            <CardTitle>Task Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Select
              id="propertyId"
              label="Property"
              options={properties.map((p) => ({
                value: p.id,
                label: `${p.address}, ${p.city}`,
              }))}
              error={errors.propertyId?.message}
              {...register('propertyId')}
            />

            <Input
              id="title"
              label="Task Title"
              placeholder="e.g., Replace HVAC filter"
              error={errors.title?.message}
              {...register('title')}
            />

            <Textarea
              id="description"
              label="Description"
              placeholder="Describe the maintenance task..."
              {...register('description')}
            />

            <div className="grid grid-cols-2 gap-4">
              <Select
                id="type"
                label="Type"
                options={maintenanceTypes}
                error={errors.type?.message}
                {...register('type')}
              />
              <Select
                id="priority"
                label="Priority"
                options={priorities}
                {...register('priority')}
              />
            </div>
          </CardContent>
        </Card>

        {/* Scheduling */}
        <Card>
          <CardHeader>
            <CardTitle>Scheduling</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              id="scheduledDate"
              label="Scheduled Date"
              type="date"
              {...register('scheduledDate')}
            />

            <Input
              id="estimatedCost"
              label="Estimated Cost"
              type="number"
              placeholder="0.00"
              {...register('estimatedCost', { valueAsNumber: true })}
            />
          </CardContent>
        </Card>

        {/* Vendor Information */}
        <Card>
          <CardHeader>
            <CardTitle>Vendor Information (Optional)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                id="vendor"
                label="Vendor Name"
                placeholder="ABC Plumbing"
                {...register('vendor')}
              />
              <Input
                id="vendorPhone"
                label="Vendor Phone"
                placeholder="(555) 123-4567"
                {...register('vendorPhone')}
              />
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Link href="/maintenance">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" isLoading={isLoading}>
            Create Task
          </Button>
        </div>
      </form>
    </div>
  )
}
