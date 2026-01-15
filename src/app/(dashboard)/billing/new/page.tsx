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
import { invoiceSchema, type InvoiceInput } from '@/lib/validations'

const invoiceTypes = [
  { value: 'RENT', label: 'Rent' },
  { value: 'SECURITY_DEPOSIT', label: 'Security Deposit' },
  { value: 'LATE_FEE', label: 'Late Fee' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'UTILITY', label: 'Utility' },
  { value: 'OTHER', label: 'Other' },
]

interface Property {
  id: string
  address: string
  city: string
  monthlyRent: number | null
}

interface Tenant {
  id: string
  firstName: string
  lastName: string
  propertyId: string
  monthlyRent: number
}

export default function NewInvoicePage() {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [properties, setProperties] = useState<Property[]>([])
  const [tenants, setTenants] = useState<Tenant[]>([])
  const [filteredTenants, setFilteredTenants] = useState<Tenant[]>([])

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<InvoiceInput>({
    resolver: zodResolver(invoiceSchema),
    defaultValues: {
      type: 'RENT',
    },
  })

  const selectedPropertyId = watch('propertyId')

  useEffect(() => {
    Promise.all([
      fetch('/api/properties').then((res) => res.json()),
      fetch('/api/tenants').then((res) => res.json()),
    ])
      .then(([props, tens]) => {
        setProperties(props)
        setTenants(tens)
      })
      .catch(console.error)
  }, [])

  useEffect(() => {
    if (selectedPropertyId) {
      const propertyTenants = tenants.filter(
        (t) => t.propertyId === selectedPropertyId
      )
      setFilteredTenants(propertyTenants)

      // Auto-fill rent amount from tenant
      if (propertyTenants.length > 0) {
        setValue('amount', propertyTenants[0].monthlyRent)
      }
    } else {
      setFilteredTenants([])
    }
  }, [selectedPropertyId, tenants, setValue])

  const onSubmit = async (data: InvoiceInput) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      if (!response.ok) {
        const result = await response.json()
        setError(result.error || 'Failed to create invoice')
        return
      }

      router.push('/billing')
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
        <Link href="/billing">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Create Invoice</h1>
          <p className="mt-1 text-sm text-gray-500">
            Create a new invoice for a tenant
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {error && (
          <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {/* Property and Tenant */}
        <Card>
          <CardHeader>
            <CardTitle>Property & Tenant</CardTitle>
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

            <Select
              id="tenantId"
              label="Tenant"
              options={filteredTenants.map((t) => ({
                value: t.id,
                label: `${t.firstName} ${t.lastName}`,
              }))}
              error={errors.tenantId?.message}
              disabled={!selectedPropertyId}
              {...register('tenantId')}
            />
          </CardContent>
        </Card>

        {/* Invoice Details */}
        <Card>
          <CardHeader>
            <CardTitle>Invoice Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Select
                id="type"
                label="Invoice Type"
                options={invoiceTypes}
                {...register('type')}
              />
              <Input
                id="amount"
                label="Amount"
                type="number"
                step="0.01"
                placeholder="0.00"
                error={errors.amount?.message}
                {...register('amount', { valueAsNumber: true })}
              />
            </div>

            <Input
              id="dueDate"
              label="Due Date"
              type="date"
              error={errors.dueDate?.message}
              {...register('dueDate', {
                setValueAs: (v) => (v ? new Date(v) : undefined),
              })}
            />

            <Input
              id="lateFee"
              label="Late Fee (Optional)"
              type="number"
              step="0.01"
              placeholder="0.00"
              {...register('lateFee', { valueAsNumber: true })}
            />

            <Textarea
              id="description"
              label="Description (Optional)"
              placeholder="Additional notes about this invoice..."
              {...register('description')}
            />
          </CardContent>
        </Card>

        {/* Actions */}
        <div className="flex justify-end gap-3">
          <Link href="/billing">
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </Link>
          <Button type="submit" isLoading={isLoading}>
            Create Invoice
          </Button>
        </div>
      </form>
    </div>
  )
}
