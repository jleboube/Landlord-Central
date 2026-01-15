'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  Plus,
  ArrowLeft,
  Receipt,
  Filter,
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

interface ChartOfAccount {
  id: string
  code: string
  name: string
  type: string
}

interface Property {
  id: string
  address: string
  city: string
}

interface JournalEntry {
  id: string
  amount: number
  description: string | null
  debitAccount: { code: string; name: string }
  creditAccount: { code: string; name: string }
}

interface Transaction {
  id: string
  referenceNumber: string | null
  type: string
  description: string
  date: string
  totalAmount: number
  status: string
  property: { address: string } | null
  entries: JournalEntry[]
}

const transactionTypes = [
  { value: 'INCOME', label: 'Income' },
  { value: 'EXPENSE', label: 'Expense' },
  { value: 'TRANSFER', label: 'Transfer' },
  { value: 'JOURNAL', label: 'Journal Entry' },
  { value: 'RENT_PAYMENT', label: 'Rent Payment' },
  { value: 'SECURITY_DEPOSIT', label: 'Security Deposit' },
  { value: 'MAINTENANCE', label: 'Maintenance' },
  { value: 'REFUND', label: 'Refund' },
  { value: 'OTHER', label: 'Other' },
]

const typeColors: Record<string, string> = {
  INCOME: 'bg-green-100 text-green-800',
  EXPENSE: 'bg-red-100 text-red-800',
  TRANSFER: 'bg-blue-100 text-blue-800',
  JOURNAL: 'bg-purple-100 text-purple-800',
  RENT_PAYMENT: 'bg-green-100 text-green-800',
  SECURITY_DEPOSIT: 'bg-yellow-100 text-yellow-800',
  MAINTENANCE: 'bg-orange-100 text-orange-800',
  REFUND: 'bg-pink-100 text-pink-800',
  OTHER: 'bg-gray-100 text-gray-800',
}

export default function TransactionsPage() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([])
  const [properties, setProperties] = useState<Property[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [showAddForm, setShowAddForm] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [expandedTxn, setExpandedTxn] = useState<string | null>(null)
  const [filters, setFilters] = useState({
    propertyId: '',
    type: '',
    startDate: '',
    endDate: '',
  })

  // Form state
  const [formData, setFormData] = useState({
    propertyId: '',
    type: 'EXPENSE' as string,
    description: '',
    date: new Date().toISOString().split('T')[0],
    totalAmount: '',
    notes: '',
    debitAccountId: '',
    creditAccountId: '',
  })

  useEffect(() => {
    Promise.all([
      fetchTransactions(),
      fetchAccounts(),
      fetchProperties(),
    ])
  }, [])

  const fetchTransactions = async () => {
    try {
      const params = new URLSearchParams()
      if (filters.propertyId) params.set('propertyId', filters.propertyId)
      if (filters.type) params.set('type', filters.type)
      if (filters.startDate) params.set('startDate', filters.startDate)
      if (filters.endDate) params.set('endDate', filters.endDate)

      const res = await fetch(`/api/accounting/transactions?${params}`)
      if (res.ok) {
        const data = await res.json()
        setTransactions(data)
      }
    } catch (err) {
      console.error('Error fetching transactions:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const fetchAccounts = async () => {
    try {
      const res = await fetch('/api/accounting/accounts')
      if (res.ok) {
        const data = await res.json()
        setAccounts(data)
      }
    } catch (err) {
      console.error('Error fetching accounts:', err)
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!formData.debitAccountId || !formData.creditAccountId) {
      setError('Please select both debit and credit accounts')
      return
    }

    if (formData.debitAccountId === formData.creditAccountId) {
      setError('Debit and credit accounts must be different')
      return
    }

    try {
      const res = await fetch('/api/accounting/transactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          totalAmount: parseFloat(formData.totalAmount),
          propertyId: formData.propertyId || undefined,
          entries: [
            {
              debitAccountId: formData.debitAccountId,
              creditAccountId: formData.creditAccountId,
              amount: parseFloat(formData.totalAmount),
              description: formData.description,
            },
          ],
        }),
      })

      if (res.ok) {
        await fetchTransactions()
        setShowAddForm(false)
        setFormData({
          propertyId: '',
          type: 'EXPENSE',
          description: '',
          date: new Date().toISOString().split('T')[0],
          totalAmount: '',
          notes: '',
          debitAccountId: '',
          creditAccountId: '',
        })
      } else {
        const data = await res.json()
        setError(data.error)
      }
    } catch (err) {
      setError('Failed to create transaction')
    }
  }

  const applyFilters = () => {
    setIsLoading(true)
    fetchTransactions()
  }

  const groupedAccounts = accounts.reduce((acc, account) => {
    if (!acc[account.type]) acc[account.type] = []
    acc[account.type].push(account)
    return acc
  }, {} as Record<string, ChartOfAccount[]>)

  const accountOptions: { value: string; label: string }[] = Object.entries(groupedAccounts).flatMap(([type, accts]) => [
    ...accts.map((a) => ({ value: a.id, label: `${a.code} - ${a.name}` })),
  ])

  if (isLoading && transactions.length === 0) {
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
          <h1 className="text-2xl font-bold text-gray-900">Transactions</h1>
          <p className="mt-1 text-sm text-gray-500">
            Record and view journal entries and financial transactions
          </p>
        </div>
        {accounts.length > 0 && (
          <Button onClick={() => setShowAddForm(true)}>
            <Plus className="mr-2 h-4 w-4" />
            New Transaction
          </Button>
        )}
      </div>

      {error && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Setup Notice */}
      {accounts.length === 0 && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardContent className="py-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-yellow-800">Setup Required</h3>
                <p className="text-sm text-yellow-700">
                  You need to set up your Chart of Accounts before creating transactions.
                </p>
              </div>
              <Link href="/accounting/accounts">
                <Button>Setup Accounts</Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Add Transaction Form */}
      {showAddForm && accounts.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>New Transaction</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Select
                  id="type"
                  label="Transaction Type"
                  options={transactionTypes}
                  value={formData.type}
                  onChange={(e) => setFormData({ ...formData, type: e.target.value })}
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
                  id="totalAmount"
                  label="Amount"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={formData.totalAmount}
                  onChange={(e) => setFormData({ ...formData, totalAmount: e.target.value })}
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
                placeholder="Describe this transaction"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                required
              />
              <div className="grid grid-cols-2 gap-4">
                <Select
                  id="debitAccountId"
                  label="Debit Account (Increases)"
                  options={accountOptions}
                  value={formData.debitAccountId}
                  onChange={(e) => setFormData({ ...formData, debitAccountId: e.target.value })}
                  required
                />
                <Select
                  id="creditAccountId"
                  label="Credit Account (Decreases)"
                  options={accountOptions}
                  value={formData.creditAccountId}
                  onChange={(e) => setFormData({ ...formData, creditAccountId: e.target.value })}
                  required
                />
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
                <Button type="submit">Create Transaction</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Filters */}
      {accounts.length > 0 && (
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
                id="filterType"
                label="Type"
                options={[
                  { value: '', label: 'All Types' },
                  ...transactionTypes,
                ]}
                value={filters.type}
                onChange={(e) => setFilters({ ...filters, type: e.target.value })}
                className="w-40"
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
      )}

      {/* Transactions Table */}
      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="rounded-full bg-gray-100 p-4 mb-4">
                <Receipt className="h-8 w-8 text-gray-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                No transactions recorded
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                Create your first transaction to start tracking
              </p>
              {accounts.length > 0 && (
                <Button onClick={() => setShowAddForm(true)}>
                  <Plus className="mr-2 h-4 w-4" />
                  New Transaction
                </Button>
              )}
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Reference</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.map((txn) => (
                  <>
                    <TableRow
                      key={txn.id}
                      className="cursor-pointer hover:bg-gray-50"
                      onClick={() => setExpandedTxn(expandedTxn === txn.id ? null : txn.id)}
                    >
                      <TableCell className="text-sm">
                        {formatDate(txn.date)}
                      </TableCell>
                      <TableCell className="text-sm font-mono text-gray-500">
                        {txn.referenceNumber}
                      </TableCell>
                      <TableCell>
                        <span className="text-sm font-medium">{txn.description}</span>
                      </TableCell>
                      <TableCell>
                        <Badge className={typeColors[txn.type] || 'bg-gray-100'}>
                          {txn.type.replace('_', ' ')}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        {txn.property?.address || '-'}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatCurrency(txn.totalAmount)}
                      </TableCell>
                      <TableCell>
                        <Badge variant={txn.status === 'POSTED' ? 'default' : 'secondary'}>
                          {txn.status}
                        </Badge>
                      </TableCell>
                    </TableRow>
                    {expandedTxn === txn.id && txn.entries.length > 0 && (
                      <TableRow>
                        <TableCell colSpan={7} className="bg-gray-50 p-4">
                          <div className="text-sm">
                            <p className="font-medium mb-2">Journal Entries:</p>
                            <div className="space-y-1">
                              {txn.entries.map((entry) => (
                                <div key={entry.id} className="flex justify-between text-gray-600">
                                  <span>
                                    Dr. {entry.debitAccount.code} - {entry.debitAccount.name}
                                  </span>
                                  <span>{formatCurrency(entry.amount)}</span>
                                </div>
                              ))}
                              {txn.entries.map((entry) => (
                                <div key={`cr-${entry.id}`} className="flex justify-between text-gray-600 pl-8">
                                  <span>
                                    Cr. {entry.creditAccount.code} - {entry.creditAccount.name}
                                  </span>
                                  <span>{formatCurrency(entry.amount)}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
