'use client'

import { useState } from 'react'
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
import { propertySchema, type PropertyInput } from '@/lib/validations'

const propertyTypes = [
  { value: 'SINGLE_FAMILY', label: 'Single Family' },
  { value: 'MULTI_FAMILY', label: 'Multi Family' },
  { value: 'APARTMENT', label: 'Apartment' },
  { value: 'CONDO', label: 'Condo' },
  { value: 'TOWNHOUSE', label: 'Townhouse' },
  { value: 'DUPLEX', label: 'Duplex' },
  { value: 'TRIPLEX', label: 'Triplex' },
  { value: 'FOURPLEX', label: 'Fourplex' },
  { value: 'COMMERCIAL', label: 'Commercial' },
  { value: 'OTHER', label: 'Other' },
]

const statusOptions = [
  { value: 'VACANT', label: 'Vacant' },
  { value: 'OCCUPIED', label: 'Occupied' },
  { value: 'MAINTENANCE', label: 'Under Maintenance' },
  { value: 'LISTED', label: 'Listed' },
]

export default function NewPropertyPage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PropertyInput>({
    resolver: zodResolver(propertySchema),
    defaultValues: {
      status: 'VACANT',
    },
  })

  const onSubmit = async (data: PropertyInput) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const result = await response.json()
        setError(result.error || 'Failed to create property')
        return
      }

      const property = await response.json()
      router.push(`/properties/${property.id}`)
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
        <Link href="/properties">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Add Property</h1>
          <p className="mt-1 text-sm text-gray-500">
            Add a new rental property to your portfolio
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
            <CardTitle>Basic Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              id="name"
              label="Property Name (Optional)"
              placeholder="e.g., Maple Street Duplex"
              {...register('name')}
            />

            <Input
              id="address"
              label="Street Address"
              placeholder="123 Main St"
              error={errors.address?.message}
              {...register('address')}
            />

            <div className="grid grid-cols-2 gap-4">
              <Input
                id="city"
                label="City"
                placeholder="Evansville"
                error={errors.city?.message}
                {...register('city')}
              />
              <Input
                id="state"
                label="State"
                placeholder="IN"
                error={errors.state?.message}
                {...register('state')}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                id="zipCode"
                label="ZIP Code"
                placeholder="47708"
                error={errors.zipCode?.message}
                {...register('zipCode')}
              />
              <Select
                id="unitType"
                label="Property Type"
                options={propertyTypes}
                error={errors.unitType?.message}
                {...register('unitType')}
              />
            </div>

            <Select
              id="status"
              label="Status"
              options={statusOptions}
              {...register('status')}
            />
          </CardContent>
        </Card>

        {/* Property Details */}
        <Card>
          <CardHeader>
            <CardTitle>Property Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-3 gap-4">
              <Input
                id="bedrooms"
                label="Bedrooms"
                type="number"
                placeholder="3"
                {...register('bedrooms', { valueAsNumber: true })}
              />
              <Input
                id="bathrooms"
                label="Bathrooms"
                type="number"
                step="0.5"
                placeholder="2"
                {...register('bathrooms', { valueAsNumber: true })}
              />
              <Input
                id="squareFootage"
                label="Square Footage"
                type="number"
                placeholder="1500"
                {...register('squareFootage', { valueAsNumber: true })}
              />
            </div>

            <Input
              id="yearBuilt"
              label="Year Built"
              type="number"
              placeholder="1990"
              {...register('yearBuilt', { valueAsNumber: true })}
            />

            <Textarea
              id="description"
              label="Description"
              placeholder="Describe the property..."
              {...register('description')}
            />
          </CardContent>
        </Card>

        {/* Financial Information */}
        <Card>
          <CardHeader>
            <CardTitle>Financial Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                id="purchasePrice"
                label="Purchase Price"
                type="number"
                placeholder="250000"
                {...register('purchasePrice', { valueAsNumber: true })}
              />
              <Input
                id="monthlyRent"
                label="Monthly Rent"
                type="number"
                placeholder="1500"
                {...register('monthlyRent', { valueAsNumber: true })}
              />
            </div>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Link href="/properties">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" isLoading={isLoading}>
            Create Property
          </Button>
        </div>
      </form>
    </div>
  )
}
