import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import Link from 'next/link'
import {
  BookOpen,
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  PieChart,
  FileText,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate } from '@/lib/utils'

async function getAccountingOverview(userId: string) {
  const now = new Date()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
  const startOfYear = new Date(now.getFullYear(), 0, 1)

  const [
    chartOfAccounts,
    expenseCategories,
    monthlyExpenses,
    yearlyExpenses,
    monthlyIncome,
    yearlyIncome,
    recentTransactions,
    recentExpenses,
  ] = await Promise.all([
    prisma.chartOfAccount.count({ where: { userId } }),
    prisma.expenseCategory.count({ where: { userId } }),
    prisma.expense.aggregate({
      where: { userId, date: { gte: startOfMonth } },
      _sum: { amount: true },
    }),
    prisma.expense.aggregate({
      where: { userId, date: { gte: startOfYear } },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: {
        invoice: { userId },
        status: 'COMPLETED',
        paidAt: { gte: startOfMonth },
      },
      _sum: { amount: true },
    }),
    prisma.payment.aggregate({
      where: {
        invoice: { userId },
        status: 'COMPLETED',
        paidAt: { gte: startOfYear },
      },
      _sum: { amount: true },
    }),
    prisma.accountingTransaction.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 5,
      include: { property: { select: { address: true } } },
    }),
    prisma.expense.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 5,
      include: {
        property: { select: { address: true } },
        category: { select: { name: true, color: true } },
      },
    }),
  ])

  return {
    hasAccounts: chartOfAccounts > 0,
    hasCategories: expenseCategories > 0,
    monthlyExpenses: monthlyExpenses._sum.amount || 0,
    yearlyExpenses: yearlyExpenses._sum.amount || 0,
    monthlyIncome: monthlyIncome._sum.amount || 0,
    yearlyIncome: yearlyIncome._sum.amount || 0,
    recentTransactions,
    recentExpenses,
  }
}

export default async function AccountingPage() {
  const session = await getServerSession(authOptions)

  if (!session?.user?.id) {
    return null
  }

  const data = await getAccountingOverview(session.user.id)
  const monthlyProfit = data.monthlyIncome - data.monthlyExpenses
  const yearlyProfit = data.yearlyIncome - data.yearlyExpenses

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Accounting</h1>
          <p className="mt-1 text-sm text-gray-500">
            Financial tracking, reporting, and exports
          </p>
        </div>
      </div>

      {/* Quick Links */}
      <div className="grid gap-4 md:grid-cols-4">
        <Link href="/accounting/accounts">
          <Card className="hover:border-blue-300 transition-colors cursor-pointer">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-blue-100 p-2">
                  <BookOpen className="h-5 w-5 text-blue-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">Chart of Accounts</p>
                  <p className="text-xs text-gray-500">Manage accounts</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/accounting/transactions">
          <Card className="hover:border-blue-300 transition-colors cursor-pointer">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-purple-100 p-2">
                  <Receipt className="h-5 w-5 text-purple-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">Transactions</p>
                  <p className="text-xs text-gray-500">Journal entries</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/accounting/expenses">
          <Card className="hover:border-blue-300 transition-colors cursor-pointer">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-red-100 p-2">
                  <Wallet className="h-5 w-5 text-red-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">Expenses</p>
                  <p className="text-xs text-gray-500">Track spending</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/accounting/reports">
          <Card className="hover:border-blue-300 transition-colors cursor-pointer">
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <div className="rounded-full bg-green-100 p-2">
                  <PieChart className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900">Reports</p>
                  <p className="text-xs text-gray-500">P&L & exports</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>

      {/* Financial Overview */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Monthly Income</p>
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(data.monthlyIncome)}
                </p>
              </div>
              <div className="rounded-full bg-green-100 p-2">
                <TrendingUp className="h-5 w-5 text-green-600" />
              </div>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              YTD: {formatCurrency(data.yearlyIncome)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Monthly Expenses</p>
                <p className="text-2xl font-bold text-red-600">
                  {formatCurrency(data.monthlyExpenses)}
                </p>
              </div>
              <div className="rounded-full bg-red-100 p-2">
                <TrendingDown className="h-5 w-5 text-red-600" />
              </div>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              YTD: {formatCurrency(data.yearlyExpenses)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500">Net Profit</p>
                <p className={`text-2xl font-bold ${monthlyProfit >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                  {formatCurrency(monthlyProfit)}
                </p>
              </div>
              <div className={`rounded-full p-2 ${monthlyProfit >= 0 ? 'bg-green-100' : 'bg-red-100'}`}>
                {monthlyProfit >= 0 ? (
                  <ArrowUpRight className="h-5 w-5 text-green-600" />
                ) : (
                  <ArrowDownRight className="h-5 w-5 text-red-600" />
                )}
              </div>
            </div>
            <p className="mt-2 text-xs text-gray-500">
              YTD: {formatCurrency(yearlyProfit)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Setup Section (if not initialized) */}
      {(!data.hasAccounts || !data.hasCategories) && (
        <Card className="border-yellow-200 bg-yellow-50">
          <CardHeader>
            <CardTitle className="text-lg text-yellow-800">
              Complete Your Setup
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-yellow-700 mb-4">
              Initialize your accounting system with default accounts and categories to get started.
            </p>
            <div className="flex gap-3">
              {!data.hasAccounts && (
                <Link href="/accounting/accounts">
                  <Button variant="outline" size="sm">
                    Setup Chart of Accounts
                  </Button>
                </Link>
              )}
              {!data.hasCategories && (
                <Link href="/accounting/expenses">
                  <Button variant="outline" size="sm">
                    Setup Expense Categories
                  </Button>
                </Link>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Recent Activity */}
      <div className="grid gap-6 md:grid-cols-2">
        {/* Recent Expenses */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Expenses</CardTitle>
            <Link href="/accounting/expenses">
              <Button variant="ghost" size="sm">View All</Button>
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentExpenses.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">
                No expenses recorded yet
              </p>
            ) : (
              <div className="space-y-3">
                {data.recentExpenses.map((expense) => (
                  <div key={expense.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: expense.category.color || '#6b7280' }}
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900">{expense.description}</p>
                        <p className="text-xs text-gray-500">
                          {expense.category.name}
                          {expense.property && ` • ${expense.property.address}`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-red-600">
                        -{formatCurrency(expense.amount)}
                      </p>
                      <p className="text-xs text-gray-500">{formatDate(expense.date)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Recent Transactions */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Transactions</CardTitle>
            <Link href="/accounting/transactions">
              <Button variant="ghost" size="sm">View All</Button>
            </Link>
          </CardHeader>
          <CardContent>
            {data.recentTransactions.length === 0 ? (
              <p className="text-sm text-gray-500 py-4 text-center">
                No transactions recorded yet
              </p>
            ) : (
              <div className="space-y-3">
                {data.recentTransactions.map((txn) => (
                  <div key={txn.id} className="flex items-center justify-between py-2 border-b last:border-0">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{txn.description}</p>
                      <p className="text-xs text-gray-500">
                        {txn.referenceNumber}
                        {txn.property && ` • ${txn.property.address}`}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className={`text-sm font-medium ${
                        txn.type === 'INCOME' || txn.type === 'RENT_PAYMENT'
                          ? 'text-green-600'
                          : 'text-gray-900'
                      }`}>
                        {formatCurrency(txn.totalAmount)}
                      </p>
                      <p className="text-xs text-gray-500">{formatDate(txn.date)}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Export Options */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            Export Data
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-500 mb-4">
            Export your financial data for accounting software or record keeping.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/accounting/reports?export=csv">
              <Button variant="outline">
                Export to CSV
              </Button>
            </Link>
            <Link href="/accounting/reports?export=qbo">
              <Button variant="outline">
                QuickBooks IIF
              </Button>
            </Link>
            <Link href="/accounting/reports">
              <Button variant="outline">
                Generate Reports
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
