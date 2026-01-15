'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import {
  ArrowLeft,
  PieChart,
  Download,
  FileText,
  Building,
  TrendingUp,
  TrendingDown,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { formatCurrency, formatDate } from '@/lib/utils'

interface Property {
  id: string
  address: string
  city: string
}

interface ReportData {
  income: {
    rental: number
    lateFees: number
    other: number
    total: number
  }
  expenses: {
    byCategory: { name: string; amount: number; color: string }[]
    total: number
  }
  netProfit: number
  byProperty: {
    propertyId: string
    address: string
    income: number
    expenses: number
    netProfit: number
  }[]
}

export default function ReportsPage() {
  const [properties, setProperties] = useState<Property[]>([])
  const [reportData, setReportData] = useState<ReportData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [dateRange, setDateRange] = useState({
    startDate: new Date(new Date().getFullYear(), 0, 1).toISOString().split('T')[0],
    endDate: new Date().toISOString().split('T')[0],
  })
  const [selectedProperty, setSelectedProperty] = useState('')

  useEffect(() => {
    fetchProperties()
    fetchReportData()
  }, [])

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

  const fetchReportData = async () => {
    setIsLoading(true)
    try {
      const params = new URLSearchParams({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
      })
      if (selectedProperty) params.set('propertyId', selectedProperty)

      const res = await fetch(`/api/accounting/reports?${params}`)
      if (res.ok) {
        const data = await res.json()
        setReportData(data)
      }
    } catch (err) {
      console.error('Error fetching report data:', err)
    } finally {
      setIsLoading(false)
    }
  }

  const exportCSV = async (type: 'invoices' | 'payments' | 'expenses') => {
    try {
      const params = new URLSearchParams({
        type,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        format: 'csv',
      })
      if (selectedProperty) params.set('propertyId', selectedProperty)

      const res = await fetch(`/api/accounting/export?${params}`)
      if (res.ok) {
        const blob = await res.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `${type}-${dateRange.startDate}-to-${dateRange.endDate}.csv`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      }
    } catch (err) {
      console.error('Error exporting CSV:', err)
    }
  }

  const exportQuickBooks = async () => {
    try {
      const params = new URLSearchParams({
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        format: 'iif',
      })
      if (selectedProperty) params.set('propertyId', selectedProperty)

      const res = await fetch(`/api/accounting/export?${params}`)
      if (res.ok) {
        const blob = await res.blob()
        const url = window.URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `quickbooks-${dateRange.startDate}-to-${dateRange.endDate}.iif`
        document.body.appendChild(a)
        a.click()
        window.URL.revokeObjectURL(url)
        document.body.removeChild(a)
      }
    } catch (err) {
      console.error('Error exporting QuickBooks file:', err)
    }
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
          <h1 className="text-2xl font-bold text-gray-900">Financial Reports</h1>
          <p className="mt-1 text-sm text-gray-500">
            Generate P&L reports and export data for accounting software
          </p>
        </div>
      </div>

      {/* Date Range & Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-4">
            <Input
              id="startDate"
              label="From Date"
              type="date"
              value={dateRange.startDate}
              onChange={(e) => setDateRange({ ...dateRange, startDate: e.target.value })}
              className="w-40"
            />
            <Input
              id="endDate"
              label="To Date"
              type="date"
              value={dateRange.endDate}
              onChange={(e) => setDateRange({ ...dateRange, endDate: e.target.value })}
              className="w-40"
            />
            <Select
              id="property"
              label="Property"
              options={[
                { value: '', label: 'All Properties' },
                ...properties.map((p) => ({
                  value: p.id,
                  label: `${p.address}, ${p.city}`,
                })),
              ]}
              value={selectedProperty}
              onChange={(e) => setSelectedProperty(e.target.value)}
              className="w-56"
            />
            <Button onClick={fetchReportData}>Generate Report</Button>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="flex items-center justify-center min-h-[200px]">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
        </div>
      ) : reportData ? (
        <>
          {/* P&L Summary */}
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Total Income</p>
                    <p className="text-2xl font-bold text-green-600">
                      {formatCurrency(reportData.income.total)}
                    </p>
                  </div>
                  <div className="rounded-full bg-green-100 p-2">
                    <TrendingUp className="h-5 w-5 text-green-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Total Expenses</p>
                    <p className="text-2xl font-bold text-red-600">
                      {formatCurrency(reportData.expenses.total)}
                    </p>
                  </div>
                  <div className="rounded-full bg-red-100 p-2">
                    <TrendingDown className="h-5 w-5 text-red-600" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-500">Net Profit</p>
                    <p className={`text-2xl font-bold ${reportData.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {formatCurrency(reportData.netProfit)}
                    </p>
                  </div>
                  <div className={`rounded-full p-2 ${reportData.netProfit >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
                    <PieChart className={`h-5 w-5 ${reportData.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Income Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
                Income Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Rental Income</span>
                  <span className="font-medium text-green-600">
                    {formatCurrency(reportData.income.rental)}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Late Fees</span>
                  <span className="font-medium text-green-600">
                    {formatCurrency(reportData.income.lateFees)}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b">
                  <span className="text-gray-600">Other Income</span>
                  <span className="font-medium text-green-600">
                    {formatCurrency(reportData.income.other)}
                  </span>
                </div>
                <div className="flex justify-between py-2 font-bold">
                  <span>Total Income</span>
                  <span className="text-green-600">
                    {formatCurrency(reportData.income.total)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Expense Breakdown */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <TrendingDown className="h-5 w-5 text-red-600" />
                Expense Breakdown
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {reportData.expenses.byCategory.map((cat) => (
                  <div key={cat.name} className="flex justify-between py-2 border-b">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: cat.color || '#6b7280' }}
                      />
                      <span className="text-gray-600">{cat.name}</span>
                    </div>
                    <span className="font-medium text-red-600">
                      {formatCurrency(cat.amount)}
                    </span>
                  </div>
                ))}
                <div className="flex justify-between py-2 font-bold">
                  <span>Total Expenses</span>
                  <span className="text-red-600">
                    {formatCurrency(reportData.expenses.total)}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* By Property */}
          {reportData.byProperty.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Building className="h-5 w-5" />
                  Profit by Property
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {reportData.byProperty.map((prop) => (
                    <div key={prop.propertyId} className="flex items-center justify-between py-3 border-b last:border-0">
                      <div>
                        <p className="font-medium text-gray-900">{prop.address}</p>
                        <div className="flex gap-4 text-sm text-gray-500">
                          <span>Income: {formatCurrency(prop.income)}</span>
                          <span>Expenses: {formatCurrency(prop.expenses)}</span>
                        </div>
                      </div>
                      <span className={`text-lg font-bold ${prop.netProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {formatCurrency(prop.netProfit)}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-gray-500">No data available for the selected period</p>
          </CardContent>
        </Card>
      )}

      {/* Export Options */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Download className="h-5 w-5" />
            Export Data
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500 mb-4">
            Export your financial data for the selected date range.
          </p>
          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-3">
              <h4 className="font-medium text-gray-900">CSV Exports</h4>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => exportCSV('invoices')}>
                  <FileText className="mr-2 h-4 w-4" />
                  Invoices CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportCSV('payments')}>
                  <FileText className="mr-2 h-4 w-4" />
                  Payments CSV
                </Button>
                <Button variant="outline" size="sm" onClick={() => exportCSV('expenses')}>
                  <FileText className="mr-2 h-4 w-4" />
                  Expenses CSV
                </Button>
              </div>
            </div>
            <div className="space-y-3">
              <h4 className="font-medium text-gray-900">Accounting Software</h4>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={exportQuickBooks}>
                  <Download className="mr-2 h-4 w-4" />
                  QuickBooks IIF
                </Button>
              </div>
              <p className="text-xs text-gray-500">
                Import the IIF file into QuickBooks Desktop via File → Utilities → Import
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
