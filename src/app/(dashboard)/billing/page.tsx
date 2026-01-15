import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import {
  Plus,
  Receipt,
  DollarSign,
  Clock,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate, formatCurrency, getStatusColor, isOverdue } from '@/lib/utils'

async function getBillingData(userId: string) {
  const [invoices, stats] = await Promise.all([
    prisma.invoice.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        property: { select: { address: true } },
        tenant: { select: { firstName: true, lastName: true, email: true } },
        payments: true,
      },
    }),
    prisma.invoice.groupBy({
      by: ['status'],
      where: { userId },
      _sum: { amount: true, paidAmount: true },
      _count: true,
    }),
  ])

  let totalOutstanding = 0
  let totalCollected = 0
  let overdueCount = 0

  invoices.forEach((inv) => {
    if (inv.status !== 'PAID' && inv.status !== 'CANCELLED') {
      totalOutstanding += inv.amount - inv.paidAmount
      if (isOverdue(inv.dueDate)) {
        overdueCount++
      }
    }
    totalCollected += inv.paidAmount
  })

  return {
    invoices,
    totalOutstanding,
    totalCollected,
    overdueCount,
    totalInvoices: invoices.length,
  }
}

export default async function BillingPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const {
    invoices,
    totalOutstanding,
    totalCollected,
    overdueCount,
    totalInvoices,
  } = await getBillingData(session.user.id)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Billing</h1>
          <p className="mt-1 text-sm text-gray-500">
            Manage invoices and track payments
          </p>
        </div>
        <Link href="/billing/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            Create Invoice
          </Button>
        </Link>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2">
                <Receipt className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Invoices</p>
                <p className="text-2xl font-bold">{totalInvoices}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2">
                <DollarSign className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Collected</p>
                <p className="text-2xl font-bold">
                  {formatCurrency(totalCollected)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-yellow-100 p-2">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Outstanding</p>
                <p className="text-2xl font-bold">
                  {formatCurrency(totalOutstanding)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-red-100 p-2">
                <AlertTriangle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Overdue</p>
                <p className="text-2xl font-bold">{overdueCount}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Invoices table */}
      <Card>
        <CardHeader>
          <CardTitle>All Invoices</CardTitle>
        </CardHeader>
        <CardContent>
          {invoices.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12">
              <div className="rounded-full bg-green-100 p-4 mb-4">
                <Receipt className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-lg font-medium text-gray-900 mb-1">
                No invoices yet
              </h3>
              <p className="text-sm text-gray-500 mb-4">
                Create your first invoice to start billing tenants
              </p>
              <Link href="/billing/new">
                <Button>
                  <Plus className="mr-2 h-4 w-4" />
                  Create Invoice
                </Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice #</TableHead>
                  <TableHead>Tenant</TableHead>
                  <TableHead>Property</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Due Date</TableHead>
                  <TableHead>Paid</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.id}>
                    <TableCell>
                      <Link
                        href={`/billing/${invoice.id}`}
                        className="font-medium hover:text-blue-600"
                      >
                        {invoice.invoiceNumber}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <div>
                        <p className="text-sm font-medium">
                          {invoice.tenant.firstName} {invoice.tenant.lastName}
                        </p>
                        <p className="text-xs text-gray-500">
                          {invoice.tenant.email}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {invoice.property.address}
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatCurrency(invoice.amount)}
                    </TableCell>
                    <TableCell
                      className={`text-sm ${
                        isOverdue(invoice.dueDate) &&
                        invoice.status !== 'PAID' &&
                        invoice.status !== 'CANCELLED'
                          ? 'text-red-600'
                          : ''
                      }`}
                    >
                      {formatDate(invoice.dueDate)}
                    </TableCell>
                    <TableCell className="text-sm">
                      {formatCurrency(invoice.paidAmount)}
                    </TableCell>
                    <TableCell>
                      <Badge className={getStatusColor(invoice.status)}>
                        {invoice.status}
                      </Badge>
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
