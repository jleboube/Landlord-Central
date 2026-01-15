'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Plus,
  ArrowLeft,
  Wallet,
  Filter,
  Download,
  Receipt,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatCurrency, formatDate } from '@/lib/utils'

interface ExpenseCategory {
  id: string
  name: string
  color: string | null
  icon: string | null
  _count?: { expenses: number }
}

interface Property {
  id: string
  address: string
  city: string
}

interface Expense {
  id: string
  description: string
  amount: number
  date: string
  vendorName: string | null
  taxDeductible: boolean
  property: { address: string } | null
  category: { name: string; color: string | null }
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [categories, setCategories] = useState<ExpenseCategory[]>([])
  const [properties, setProperties] = useState<Property[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [filters, setFilters] = useState({
    propertyId: '',
    categoryId: '',
    startDate: '',
    endDate: '',
  })

  // Form state
  const [formData, setFormData] = useState({
    propertyId: '',
    categoryId: '',
    description: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    vendorName: '',
    taxDeductible: false,
    notes: '',
  })

  useEffect(() => {
    Promise.all([
      fetchExpenses(),
      fetchCategories(),
      fetchProperties(),
    ])
  }, [])

  const fetchExpenses = async () => {
    try {
      const params = new URLSearchParams()
      if (filters.propertyId) params.set('propertyId', filters.propertyId)
      if (filters.categoryId) params.set('categoryId', filters.categoryId)
      if (filters.startDate) params.set('startDate', filters.startDate)
      if (filters.endDate) params.set('endDate', filters.endDate)

      const res = await fetch(`/api/accounting/expenses?${params}`)
      if (res.ok) {
        const data = await res.json()
        setExpenses(data)
      }
    } catch (err) {
      console.error('Error fetching expenses:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const fetchCategories = async () => {
    try {
      const res = await fetch('/api/accounting/categories')
      if (res.ok) {
        const data = await res.json()
        setCategories(data)
      }
    } catch (err) {
      console.error('Error fetching categories:', err)
    }
  }

  const fetchProperties = async () => {
    try {
      const res = await fetch('/api/properties')
      if (res.ok) {
        const data = await res.json()
        setProperties(data)
      }
    } catch (err) {
      console.error('Error fetching properties:', err)
    }
  }

  const initializeCategories = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/accounting/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initializeDefaults: true }),
      })
      if (res.ok) {
        await fetchCategories()
      } else {
        const data = await res.json()
        setError(data.error)
      }
    } catch (err) {
      setError('Failed to initialize categories')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!formData.categoryId) {
      setError('Please select a category')
      return
    }

    try {
      const res = await fetch('/api/accounting/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          amount: parseFloat(formData.amount),
          propertyId: formData.propertyId || undefined,
        }),
      })

      if (res.ok) {
        await fetchExpenses()
        setShowAddForm(false)
        setFormData({
          propertyId: '',
          categoryId: '',
          description: '',
          amount: '',
          date: new Date().toISOString().split('T')[0],
          vendorName: '',
          taxDeductible: false,
          notes: '',
        })
      } else {
        const data = await res.json()
        setError(data.error)
      }
    } catch (err) {
      setError('Failed to create expense')
    }
  }

  const applyFilters = () => {
    setIsLoading(true)
    fetchExpenses()
  }

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0)
  const taxDeductibleTotal = expenses
    .filter((e) => e.taxDeductible)
    .reduce((sum, e) => sum + e.amount, 0)

  if (isLoading && expenses.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/accounting">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Expenses</h1>
          <p className="mt-1 text-sm text-gray-500">
            Track and categorize your property expenses
          </p>
        </div>
        <Button onClick={() => setShowAddForm(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Expense
        </Button>
      </div>

      {error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-red-100 p-2">
                <Wallet className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Expenses</p>
                <p className="text-2xl font-bold">{formatCurrency(totalExpenses)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2">
                <Receipt className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Tax Deductible</p>
                <p className="text-2xl font-bold">{formatCurrency(taxDeductibleTotal)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2">
                <Filter className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Transactions</p>
                <p className="text-2xl font-bold">{expenses.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Categories Setup */}
      {categories.length === 0 && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="py-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-yellow-800">Setup Expense Categories</h3>
                <p className="text-sm text-yellow-700">
                  Initialize default categories to start tracking expenses.
                </p>
              </div>
              <Button onClick={initializeCategories}>
                Initialize Categories
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Expense Form */}
      {showAddForm && categories.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Add New Expense</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Select
                  id="categoryId"
                  label="Category"
                  options={categories.map((c) => ({ value: c.id, label: c.name }))}
                  value={formData.categoryId}
                  onChange={(e) => setFormData({ ...formData, categoryId: e.target.value })}
                  required
                />
                <Select
                  id="propertyId"
                  label="Property (Optional)"
                  options={[
                    { value: '', label: 'General/No Property' },
                    ...properties.map((p) => ({
                      value: p.id,
                      label: `${p.address}, ${p.city}`,
                    })),
                  ]}
                  value={formData.propertyId}
                  onChange={(e) => setFormData({ ...formData, propertyId: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <Input
                  id="amount"
                  label="Amount"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                />
                <Input
                  id="date"
                  label="Date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  required
                />
              </div>
              <Input
                id="description"
                label="Description"
                placeholder="What was this expense for?"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
              />
              <div className="grid grid-cols-2 gap-4">
                <Input
                  id="vendorName"
                  label="Vendor/Payee (Optional)"
                  placeholder="e.g., Home Depot"
                  value={formData.vendorName}
                  onChange={(e) => setFormData({ ...formData, vendorName: e.target.value })}
                />
                <div className="flex items-center gap-2 pt-6">
                  <input
                    type="checkbox"
                    id="taxDeductible"
                    checked={formData.taxDeductible}
                    onChange={(e) => setFormData({ ...formData, taxDeductible: e.target.checked })}
                    className="h-4 w-4 rounded border-gray-300"
                  />
                  <label htmlFor="taxDeductible" className="text-sm text-gray-700">
                    Tax Deductible
                  </label>
                </div>
              </div>
              <Textarea
                id="notes"
                label="Notes (Optional)"
                placeholder="Additional notes..."
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              />
              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowAddForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Add Expense</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-4">
            <Select
              id="filterProperty"
              label="Property"
              options={[
                { value: '', label: 'All Properties' },
                ...properties.map((p) => ({
                  value: p.id,
                  label: `${p.address}, ${p.city}`,
                })),
              ]}
              value={filters.propertyId}
              onChange={(e) => setFilters({ ...filters, propertyId: e.target.value })}
              className="w-48"
            />
            <Select
              id="filterCategory"
              label="Category"
              options={[
                { value: '', label: 'All Categories' },
                ...categories.map((c) => ({ value: c.id, label: c.name })),
              ]}
              value={filters.categoryId}
              onChange={(e) => setFilters({ ...filters, categoryId: e.target.value })}
              className="w-48"
            />
            <Input
              id="startDate"
              label="From Date"
              type="date"
              value={filters.startDate}
              onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
              className="w-40"
            />
            <Input
              id="endDate"
              label="To Date"
              type="date"
              value={filters.endDate}
              onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
              className="w-40"
            />
            <Button onClick={applyFilters}>Apply</Button>
          </div>
        </CardContent>
      </Card>

      {/* Expenses Table */}
      <Card>
        <CardHeader>
          <CardTitle>Expense History</CardTitle>
        </CardHeader>
        <CardContent>
          {expenses.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="rounded-full bg-gray-100 p-4 mb-4">
                <Wallet className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                No expenses recorded
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                Start tracking your property expenses
              </p>
              {categories.length > 0 && (
                <Button onClick={() => setShowAddForm(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  Add First Expense
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.map((expense) => (
                  <TableRow key={expense.id}>
                    <TableCell className="text-sm">
                      {formatDate(expense.date)}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-medium">
                          {expense.description}
                        </span>
                        {expense.taxDeductible && (
                          <Badge variant="secondary" className="text-xs">
                            Tax
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div
                          className="w-2 h-2 rounded-full"
                          style={{ backgroundColor: expense.category.color || '#6b7280' }}
                        />
                        <span className="text-sm">{expense.category.name}</span>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {expense.property?.address || '-'}
                    </TableCell>
                    <TableCell className="text-sm">
                      {expense.vendorName || '-'}
                    </TableCell>
                    <TableCell className="text-right font-medium text-red-600">
                      {formatCurrency(expense.amount)}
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
