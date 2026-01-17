'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, RefreshCw, DollarSign, Info } from 'lucide-react'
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

const recurrenceUnits = [
  { value: 'DAYS', label: 'Day(s)' },
  { value: 'WEEKS', label: 'Week(s)' },
  { value: 'MONTHS', label: 'Month(s)' },
  { value: 'YEARS', label: 'Year(s)' },
]

const costTypes = [
  { value: 'PER_OCCURRENCE', label: 'Per Occurrence' },
  { value: 'TOTAL', label: 'Total Budget' },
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
    control,
    formState: { errors },
    setValue,
  } = useForm<MaintenanceTaskInput>({
    resolver: zodResolver(maintenanceTaskSchema),
    defaultValues: {
      priority: 'MEDIUM',
      recurring: false,
      costType: 'PER_OCCURRENCE',
    },
  })

  // Watch recurring and costType to show/hide fields
  const recurring = useWatch({ control, name: 'recurring' })
  const costType = useWatch({ control, name: 'costType' })
  const estimatedCost = useWatch({ control, name: 'estimatedCost' })
  const recurrenceInterval = useWatch({ control, name: 'recurrenceInterval' })
  const recurrenceUnit = useWatch({ control, name: 'recurrenceUnit' })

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

  // Calculate cost per occurrence or total based on selection
  const calculateCostDisplay = () => {
    if (!recurring || !estimatedCost || !recurrenceInterval) return null

    if (costType === 'PER_OCCURRENCE') {
      // Show annual cost estimate
      let occurrencesPerYear = 1
      switch (recurrenceUnit) {
        case 'DAYS':
          occurrencesPerYear = 365 / recurrenceInterval
          break
        case 'WEEKS':
          occurrencesPerYear = 52 / recurrenceInterval
          break
        case 'MONTHS':
          occurrencesPerYear = 12 / recurrenceInterval
          break
        case 'YEARS':
          occurrencesPerYear = 1 / recurrenceInterval
          break
      }
      const annualCost = estimatedCost * occurrencesPerYear
      return {
        label: 'Estimated Annual Cost',
        value: annualCost.toFixed(2),
        detail: `${occurrencesPerYear.toFixed(1)} occurrences per year × $${estimatedCost.toFixed(2)} each`,
      }
    } else {
      // Total budget - show cost per occurrence
      let occurrencesPerYear = 1
      switch (recurrenceUnit) {
        case 'DAYS':
          occurrencesPerYear = 365 / recurrenceInterval
          break
        case 'WEEKS':
          occurrencesPerYear = 52 / recurrenceInterval
          break
        case 'MONTHS':
          occurrencesPerYear = 12 / recurrenceInterval
          break
        case 'YEARS':
          occurrencesPerYear = 1 / recurrenceInterval
          break
      }
      const costPerOccurrence = estimatedCost / occurrencesPerYear
      return {
        label: 'Cost Per Occurrence',
        value: costPerOccurrence.toFixed(2),
        detail: `$${estimatedCost.toFixed(2)} total budget ÷ ${occurrencesPerYear.toFixed(1)} occurrences per year`,
      }
    }
  }

  const costDisplay = calculateCostDisplay()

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
              step="0.01"
              placeholder="0.00"
              {...register('estimatedCost', { valueAsNumber: true })}
            />
          </CardContent>
        </Card>

        {/* Recurring Task Section */}
        <Card className={recurring ? 'ring-2 ring-blue-500' : ''}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RefreshCw className={`h-5 w-5 ${recurring ? 'text-blue-600' : 'text-gray-400'}`} />
                <CardTitle>Recurring Task</CardTitle>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  className="sr-only peer"
                  {...register('recurring')}
                  onChange={(e) => {
                    setValue('recurring', e.target.checked)
                    if (!e.target.checked) {
                      setValue('recurrenceInterval', undefined)
                      setValue('recurrenceUnit', undefined)
                      setValue('costType', 'PER_OCCURRENCE')
                      setValue('totalBudget', undefined)
                    }
                  }}
                />
                <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
              </label>
            </div>
          </CardHeader>

          {recurring && (
            <CardContent className="space-y-4">
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-800">
                <div className="flex gap-2">
                  <Info className="h-5 w-5 flex-shrink-0" />
                  <p>
                    Recurring tasks will automatically create new instances based on your schedule.
                    Perfect for regular maintenance like filter changes, inspections, or seasonal tasks.
                  </p>
                </div>
              </div>

              {/* Recurrence Pattern */}
              <div className="grid grid-cols-2 gap-4">
                <Input
                  id="recurrenceInterval"
                  label="Repeat Every"
                  type="number"
                  min="1"
                  placeholder="3"
                  error={errors.recurrenceInterval?.message}
                  {...register('recurrenceInterval', { valueAsNumber: true })}
                />
                <Select
                  id="recurrenceUnit"
                  label="Unit"
                  options={recurrenceUnits}
                  error={errors.recurrenceUnit?.message}
                  {...register('recurrenceUnit')}
                />
              </div>

              {recurrenceInterval && recurrenceUnit && (
                <p className="text-sm text-gray-600">
                  This task will repeat every {recurrenceInterval}{' '}
                  {recurrenceUnit.toLowerCase().replace('s', '')}
                  {recurrenceInterval > 1 ? 's' : ''}.
                </p>
              )}

              {/* Cost Type Selection */}
              <div className="border-t pt-4 mt-4">
                <div className="flex items-center gap-2 mb-3">
                  <DollarSign className="h-5 w-5 text-green-600" />
                  <h4 className="font-medium text-gray-900">Cost Tracking</h4>
                </div>

                <Select
                  id="costType"
                  label="Cost Type"
                  options={costTypes}
                  {...register('costType')}
                />

                <div className="mt-2 text-sm text-gray-500">
                  {costType === 'PER_OCCURRENCE' ? (
                    <p>
                      <strong>Per Occurrence:</strong> The estimated cost above applies to each
                      time this task is completed. The system will calculate the total annual cost.
                    </p>
                  ) : (
                    <p>
                      <strong>Total Budget:</strong> Set a total annual budget for this recurring
                      task. The system will calculate the cost per occurrence.
                    </p>
                  )}
                </div>

                {costType === 'TOTAL' && (
                  <div className="mt-4">
                    <Input
                      id="totalBudget"
                      label="Total Annual Budget"
                      type="number"
                      step="0.01"
                      placeholder="0.00"
                      error={errors.totalBudget?.message}
                      {...register('totalBudget', { valueAsNumber: true })}
                    />
                  </div>
                )}

                {/* Cost Calculation Display */}
                {costDisplay && (
                  <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium text-green-800">
                        {costDisplay.label}
                      </span>
                      <span className="text-lg font-bold text-green-900">
                        ${costDisplay.value}
                      </span>
                    </div>
                    <p className="text-xs text-green-700 mt-1">{costDisplay.detail}</p>
                  </div>
                )}
              </div>
            </CardContent>
          )}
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
