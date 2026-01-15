'use client'

import { useState, useEffect, Suspense } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { ArrowLeft } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { vacancyListingSchema, type VacancyListingInput } from '@/lib/validations'

const platforms = [
  { value: 'INTERNAL', label: 'Internal Only' },
  { value: 'ZILLOW', label: 'Zillow' },
  { value: 'CRAIGSLIST', label: 'Craigslist' },
  { value: 'APARTMENTS_COM', label: 'Apartments.com' },
  { value: 'TRULIA', label: 'Trulia' },
  { value: 'REALTOR_COM', label: 'Realtor.com' },
  { value: 'FACEBOOK', label: 'Facebook Marketplace' },
  { value: 'OTHER', label: 'Other' },
]

interface Property {
  id: string
  address: string
  city: string
  monthlyRent: number | null
  description: string | null
}

function NewVacancyListingContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const preselectedPropertyId = searchParams.get('property')

  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [properties, setProperties] = useState<Property[]>([])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<VacancyListingInput>({
    resolver: zodResolver(vacancyListingSchema),
    defaultValues: {
      platform: 'INTERNAL',
      propertyId: preselectedPropertyId || undefined,
    },
  })

  const selectedPropertyId = watch('propertyId')

  useEffect(() => {
    fetch('/api/properties')
      .then((res) => res.json())
      .then((data) => {
        // Filter to only vacant properties
        const vacantProperties = data.filter(
          (p: { status: string }) => p.status === 'VACANT' || p.status === 'LISTED'
        )
        setProperties(vacantProperties)
      })
      .catch(console.error)
  }, [])

  useEffect(() => {
    if (selectedPropertyId) {
      const property = properties.find((p) => p.id === selectedPropertyId)
      if (property) {
        if (property.monthlyRent) {
          setValue('rentAmount', property.monthlyRent)
        }
        if (property.description) {
          setValue('description', property.description)
        }
        setValue('title', `${property.address} - Available Now`)
      }
    }
  }, [selectedPropertyId, properties, setValue])

  const onSubmit = async (data: VacancyListingInput) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/vacancies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const result = await response.json()
        setError(result.error || 'Failed to create listing')
        return
      }

      router.push('/vacancies')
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
        <Link href="/vacancies">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Create Listing</h1>
          <p className="mt-1 text-sm text-gray-500">
            Create a listing to advertise your vacant property
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Property Selection */}
        <Card>
          <CardHeader>
            <CardTitle>Property</CardTitle>
          </CardHeader>
          <CardContent>
            <Select
              id="propertyId"
              label="Select Property"
              options={properties.map((p) => ({
                value: p.id,
                label: `${p.address}, ${p.city}`,
              }))}
              error={errors.propertyId?.message}
              {...register('propertyId')}
            />
          </CardContent>
        </Card>

        {/* Listing Details */}
        <Card>
          <CardHeader>
            <CardTitle>Listing Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              id="title"
              label="Listing Title"
              placeholder="e.g., Beautiful 2BR Apartment in Downtown"
              error={errors.title?.message}
              {...register('title')}
            />

            <Textarea
              id="description"
              label="Description"
              placeholder="Describe the property, amenities, and neighborhood..."
              rows={6}
              error={errors.description?.message}
              {...register('description')}
            />

            <div className="grid grid-cols-2 gap-4">
              <Input
                id="rentAmount"
                label="Monthly Rent"
                type="number"
                step="0.01"
                placeholder="0.00"
                error={errors.rentAmount?.message}
                {...register('rentAmount', { valueAsNumber: true })}
              />
              <Input
                id="depositAmount"
                label="Security Deposit"
                type="number"
                step="0.01"
                placeholder="0.00"
                {...register('depositAmount', { valueAsNumber: true })}
              />
            </div>

            <Input
              id="availableDate"
              label="Available Date"
              type="date"
              error={errors.availableDate?.message}
              {...register('availableDate', {
                setValueAs: (v) => (v ? new Date(v) : undefined),
              })}
            />
          </CardContent>
        </Card>

        {/* Additional Information */}
        <Card>
          <CardHeader>
            <CardTitle>Additional Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              id="petPolicy"
              label="Pet Policy"
              placeholder="e.g., No pets, Cats OK, Dogs under 25lbs OK"
              {...register('petPolicy')}
            />

            <Input
              id="leaseTerms"
              label="Lease Terms"
              placeholder="e.g., 12 month lease minimum"
              {...register('leaseTerms')}
            />
          </CardContent>
        </Card>

        {/* Publishing */}
        <Card>
          <CardHeader>
            <CardTitle>Publishing</CardTitle>
          </CardHeader>
          <CardContent>
            <Select
              id="platform"
              label="Platform"
              options={platforms}
              {...register('platform')}
            />
            <p className="mt-2 text-sm text-gray-500">
              Note: External platform integrations (Zillow, etc.) require API
              access and may need additional setup.
            </p>
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Link href="/vacancies">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" isLoading={isLoading}>
            Create Listing
          </Button>
        </div>
      </form>
    </div>
  )
}

export default function NewVacancyListingPage() {
  return (
    <Suspense fallback={<div className="flex justify-center py-12">Loading...</div>}>
      <NewVacancyListingContent />
    </Suspense>
  )
}
