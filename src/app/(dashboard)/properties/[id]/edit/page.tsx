'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft, Loader2, Trash2 } from 'lucide-react'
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

export default function EditPropertyPage() {
  const router = useRouter()
  const params = useParams()
  const propertyId = params.id as string

  const [isLoading, setIsLoading] = useState(false)
  const [isFetching, setIsFetching] = useState(true)
  const [isDeleting, setIsDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<PropertyInput>({
    resolver: zodResolver(propertySchema),
  })

  useEffect(() => {
    const fetchProperty = async () => {
      try {
        const response = await fetch(`/api/properties/${propertyId}`)
        if (!response.ok) {
          if (response.status === 404) {
            router.push('/properties')
            return
          }
          throw new Error('Failed to fetch property')
        }
        const property = await response.json()
        reset({
          name: property.name || '',
          address: property.address,
          city: property.city,
          state: property.state,
          zipCode: property.zipCode,
          unitType: property.unitType,
          status: property.status,
          bedrooms: property.bedrooms || undefined,
          bathrooms: property.bathrooms || undefined,
          squareFootage: property.squareFootage || undefined,
          yearBuilt: property.yearBuilt || undefined,
          description: property.description || '',
          purchasePrice: property.purchasePrice || undefined,
          monthlyRent: property.monthlyRent || undefined,
        })
      } catch (err) {
        console.error('Error fetching property:', err)
        setError('Failed to load property data')
      } finally {
        setIsFetching(false)
      }
    }

    fetchProperty()
  }, [propertyId, reset, router])

  const onSubmit = async (data: PropertyInput) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/properties/${propertyId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const result = await response.json()
        setError(result.error || 'Failed to update property')
        return
      }

      router.push(`/properties/${propertyId}`)
    } catch {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async () => {
    setIsDeleting(true)
    setError(null)

    try {
      const response = await fetch(`/api/properties/${propertyId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const result = await response.json()
        setError(result.error || 'Failed to delete property')
        setIsDeleting(false)
        return
      }

      router.push('/properties')
    } catch {
      setError('An error occurred while deleting.')
      setIsDeleting(false)
    }
  }

  if (isFetching) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/properties/${propertyId}`}>
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Edit Property</h1>
            <p className="mt-1 text-sm text-gray-500">
              Update property information
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="text-red-600 hover:bg-red-50 hover:text-red-700"
          onClick={() => setShowDeleteConfirm(true)}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Delete Property
        </Button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle className="text-red-600">Delete Property</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600">
                Are you sure you want to delete this property? This action cannot be
                undone. All associated tenants, maintenance tasks, and invoices will
                also be deleted.
              </p>
              {error && (
                <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </div>
              )}
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Delete Property'
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {error && !showDeleteConfirm && (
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
          <Link href={`/properties/${propertyId}`}>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" disabled={isLoading}>
            {isLoading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              'Save Changes'
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
