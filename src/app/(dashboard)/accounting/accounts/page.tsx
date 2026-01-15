'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  Plus,
  ArrowLeft,
  BookOpen,
  ChevronRight,
  Pencil,
  Trash2,
  Check,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { formatCurrency } from '@/lib/utils'

type AccountTypeValue = 'ASSET' | 'LIABILITY' | 'EQUITY' | 'INCOME' | 'EXPENSE'

interface ChartOfAccount {
  id: string
  code: string
  name: string
  type: AccountTypeValue
  subType: string | null
  description: string | null
  parentId: string | null
  isActive: boolean
  isSystemAccount: boolean
  balance: number
  parent?: { code: string; name: string } | null
  children?: { id: string; code: string; name: string }[]
}

const accountTypes = [
  { value: 'ASSET', label: 'Asset' },
  { value: 'LIABILITY', label: 'Liability' },
  { value: 'EQUITY', label: 'Equity' },
  { value: 'INCOME', label: 'Income' },
  { value: 'EXPENSE', label: 'Expense' },
]

const typeColors: Record<string, string> = {
  ASSET: 'bg-blue-100 text-blue-800',
  LIABILITY: 'bg-red-100 text-red-800',
  EQUITY: 'bg-purple-100 text-purple-800',
  INCOME: 'bg-green-100 text-green-800',
  EXPENSE: 'bg-orange-100 text-orange-800',
}

export default function ChartOfAccountsPage() {
  const router = useRouter()
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [filterType, setFilterType] = useState<string>('')

  // Form state
  const [formData, setFormData] = useState<{
    code: string
    name: string
    type: AccountTypeValue
    subType: string
    description: string
  }>({
    code: '',
    name: '',
    type: 'EXPENSE',
    subType: '',
    description: '',
  })

  useEffect(() => {
    fetchAccounts()
  }, [])

  const fetchAccounts = async () => {
    try {
      const res = await fetch('/api/accounting/accounts')
      if (res.ok) {
        const data = await res.json()
        setAccounts(data)
      }
    } catch (err) {
      console.error('Error fetching accounts:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const initializeDefaults = async () => {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/accounting/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ initializeDefaults: true }),
      })
      if (res.ok) {
        await fetchAccounts()
      } else {
        const data = await res.json()
        setError(data.error)
      }
    } catch (err) {
      setError('Failed to initialize accounts')
    } finally {
      setIsLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    try {
      const res = await fetch('/api/accounting/accounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      })

      if (res.ok) {
        await fetchAccounts()
        setShowAddForm(false)
        setFormData({ code: '', name: '', type: 'EXPENSE', subType: '', description: '' })
      } else {
        const data = await res.json()
        setError(data.error)
      }
    } catch (err) {
      setError('Failed to create account')
    }
  }

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this account?')) return

    try {
      const res = await fetch(`/api/accounting/accounts/${id}`, {
        method: 'DELETE',
      })

      if (res.ok) {
        await fetchAccounts()
      } else {
        const data = await res.json()
        setError(data.error)
      }
    } catch (err) {
      setError('Failed to delete account')
    }
  }

  const filteredAccounts = filterType
    ? accounts.filter((a) => a.type === filterType)
    : accounts

  const groupedAccounts = filteredAccounts.reduce((acc, account) => {
    if (!acc[account.type]) acc[account.type] = []
    acc[account.type].push(account)
    return acc
  }, {} as Record<string, ChartOfAccount[]>)

  if (isLoading) {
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
          <h1 className="text-2xl font-bold text-gray-900">Chart of Accounts</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage your financial accounts for tracking income and expenses
          </p>
        </div>
        <Button onClick={() => setShowAddForm(true)}>
          <Plus className="mr-2 h-4 w-4" />
          Add Account
        </Button>
      </div>

      {error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Empty state */}
      {accounts.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <div className="rounded-full bg-blue-100 p-4 mb-4">
              <BookOpen className="h-8 w-8 text-blue-600" />
            </div>
            <h3 className="text-lg font-medium text-gray-900 mb-1">
              No accounts set up
            </h3>
            <p className="text-sm text-gray-500 mb-4 text-center max-w-md">
              Initialize the default chart of accounts for rental property management,
              or create your own custom accounts.
            </p>
            <div className="flex gap-3">
              <Button onClick={initializeDefaults}>
                Initialize Default Accounts
              </Button>
              <Button variant="outline" onClick={() => setShowAddForm(true)}>
                Create Custom Account
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Filter */}
          <div className="flex items-center gap-4">
            <Select
              id="filter"
              options={[{ value: '', label: 'All Types' }, ...accountTypes]}
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="w-48"
            />
            <span className="text-sm text-gray-500">
              {filteredAccounts.length} account{filteredAccounts.length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Add Account Form */}
          {showAddForm && (
            <Card>
              <CardHeader>
                <CardTitle>Add New Account</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <Input
                      id="code"
                      label="Account Code"
                      placeholder="e.g., 6000"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      required
                    />
                    <Input
                      id="name"
                      label="Account Name"
                      placeholder="e.g., Pet Deposits"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <Select
                      id="type"
                      label="Account Type"
                      options={accountTypes}
                      value={formData.type}
                      onChange={(e) => setFormData({ ...formData, type: e.target.value as ChartOfAccount['type'] })}
                      required
                    />
                    <Input
                      id="subType"
                      label="Sub-Type (Optional)"
                      placeholder="e.g., Operating Expense"
                      value={formData.subType}
                      onChange={(e) => setFormData({ ...formData, subType: e.target.value })}
                    />
                  </div>
                  <Input
                    id="description"
                    label="Description (Optional)"
                    placeholder="Brief description of this account"
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  />
                  <div className="flex justify-end gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => {
                        setShowAddForm(false)
                        setFormData({ code: '', name: '', type: 'EXPENSE', subType: '', description: '' })
                      }}
                    >
                      Cancel
                    </Button>
                    <Button type="submit">Create Account</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Accounts by Type */}
          {['ASSET', 'LIABILITY', 'EQUITY', 'INCOME', 'EXPENSE'].map((type) => {
            const typeAccounts = groupedAccounts[type]
            if (!typeAccounts || typeAccounts.length === 0) return null

            return (
              <Card key={type}>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Badge className={typeColors[type]}>{type}</Badge>
                    <span className="text-sm font-normal text-gray-500">
                      ({typeAccounts.length} account{typeAccounts.length !== 1 ? 's' : ''})
                    </span>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="divide-y">
                    {typeAccounts.map((account) => (
                      <div
                        key={account.id}
                        className="flex items-center justify-between py-3"
                      >
                        <div className="flex items-center gap-4">
                          <span className="text-sm font-mono text-gray-500 w-16">
                            {account.code}
                          </span>
                          <div>
                            <p className="text-sm font-medium text-gray-900">
                              {account.name}
                            </p>
                            {account.subType && (
                              <p className="text-xs text-gray-500">{account.subType}</p>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <span className={`text-sm font-medium ${
                            account.balance >= 0 ? 'text-gray-900' : 'text-red-600'
                          }`}>
                            {formatCurrency(account.balance)}
                          </span>
                          {account.isSystemAccount ? (
                            <Badge variant="secondary" className="text-xs">
                              System
                            </Badge>
                          ) : (
                            <div className="flex gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-8 w-8"
                                onClick={() => handleDelete(account.id)}
                              >
                                <Trash2 className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </>
      )}
    </div>
  )
}
