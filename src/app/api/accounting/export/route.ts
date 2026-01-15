import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'

function escapeCSV(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

function formatDateForExport(date: Date): string {
  return date.toISOString().split('T')[0]
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const format = searchParams.get('format') || 'csv'
    const type = searchParams.get('type') || 'expenses'
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const propertyId = searchParams.get('propertyId')

    const dateFilter = startDate && endDate ? {
      gte: new Date(startDate),
      lte: new Date(endDate),
    } : undefined

    if (format === 'iif') {
      // QuickBooks IIF format
      return await exportQuickBooksIIF(session.user.id, dateFilter, propertyId)
    }

    // CSV format
    let csvContent = ''
    let filename = ''

    switch (type) {
      case 'invoices':
        const invoices = await prisma.invoice.findMany({
          where: {
            userId: session.user.id,
            ...(dateFilter ? { createdAt: dateFilter } : {}),
            ...(propertyId ? { propertyId } : {}),
          },
          include: {
            property: { select: { address: true } },
            tenant: { select: { firstName: true, lastName: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
        })

        csvContent = [
          'Invoice Number,Tenant Name,Tenant Email,Property,Amount,Due Date,Status,Type,Paid Amount,Created Date',
          ...invoices.map((inv) =>
            [
              escapeCSV(inv.invoiceNumber),
              escapeCSV(`${inv.tenant.firstName} ${inv.tenant.lastName}`),
              escapeCSV(inv.tenant.email),
              escapeCSV(inv.property.address),
              inv.amount,
              formatDateForExport(inv.dueDate),
              inv.status,
              inv.type,
              inv.paidAmount,
              formatDateForExport(inv.createdAt),
            ].join(',')
          ),
        ].join('\n')
        filename = 'invoices.csv'
        break

      case 'payments':
        const payments = await prisma.payment.findMany({
          where: {
            invoice: {
              userId: session.user.id,
              ...(propertyId ? { propertyId } : {}),
            },
            ...(dateFilter ? { paidAt: dateFilter } : {}),
          },
          include: {
            invoice: {
              select: {
                invoiceNumber: true,
                property: { select: { address: true } },
              },
            },
            tenant: { select: { firstName: true, lastName: true } },
          },
          orderBy: { createdAt: 'desc' },
        })

        csvContent = [
          'Date,Invoice Number,Tenant Name,Property,Amount,Payment Method,Status,Transaction ID',
          ...payments.map((pmt) =>
            [
              pmt.paidAt ? formatDateForExport(pmt.paidAt) : '',
              escapeCSV(pmt.invoice.invoiceNumber),
              escapeCSV(`${pmt.tenant.firstName} ${pmt.tenant.lastName}`),
              escapeCSV(pmt.invoice.property.address),
              pmt.amount,
              pmt.paymentMethod,
              pmt.status,
              escapeCSV(pmt.transactionId),
            ].join(',')
          ),
        ].join('\n')
        filename = 'payments.csv'
        break

      case 'expenses':
      default:
        const expenses = await prisma.expense.findMany({
          where: {
            userId: session.user.id,
            ...(dateFilter ? { date: dateFilter } : {}),
            ...(propertyId ? { propertyId } : {}),
          },
          include: {
            property: { select: { address: true } },
            category: { select: { name: true } },
          },
          orderBy: { date: 'desc' },
        })

        csvContent = [
          'Date,Description,Category,Property,Vendor,Amount,Tax Deductible,Notes',
          ...expenses.map((exp) =>
            [
              formatDateForExport(exp.date),
              escapeCSV(exp.description),
              escapeCSV(exp.category.name),
              escapeCSV(exp.property?.address),
              escapeCSV(exp.vendorName),
              exp.amount,
              exp.taxDeductible ? 'Yes' : 'No',
              escapeCSV(exp.notes),
            ].join(',')
          ),
        ].join('\n')
        filename = 'expenses.csv'
        break
    }

    return new NextResponse(csvContent, {
      headers: {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    })
  } catch (error) {
    console.error('Error exporting data:', error)
    return NextResponse.json(
      { error: 'Failed to export data' },
      { status: 500 }
    )
  }
}

async function exportQuickBooksIIF(
  userId: string,
  dateFilter: { gte: Date; lte: Date } | undefined,
  propertyId: string | null
) {
  // Fetch all necessary data
  const [accounts, expenses, payments] = await Promise.all([
    prisma.chartOfAccount.findMany({
      where: { userId },
      orderBy: { code: 'asc' },
    }),
    prisma.expense.findMany({
      where: {
        userId,
        ...(dateFilter ? { date: dateFilter } : {}),
        ...(propertyId ? { propertyId } : {}),
      },
      include: {
        property: { select: { address: true } },
        category: { select: { name: true } },
        account: { select: { name: true } },
      },
      orderBy: { date: 'asc' },
    }),
    prisma.payment.findMany({
      where: {
        invoice: {
          userId,
          ...(propertyId ? { propertyId } : {}),
        },
        status: 'COMPLETED',
        ...(dateFilter ? { paidAt: dateFilter } : {}),
      },
      include: {
        invoice: {
          select: {
            invoiceNumber: true,
            type: true,
            property: { select: { address: true } },
          },
        },
        tenant: { select: { firstName: true, lastName: true } },
      },
      orderBy: { paidAt: 'asc' },
    }),
  ])

  // Build IIF content
  let iifContent = ''

  // Header for Chart of Accounts
  iifContent += '!ACCNT\tNAME\tACCNTTYPE\tDESC\n'

  // Map our account types to QuickBooks types
  const typeMap: Record<string, string> = {
    ASSET: 'BANK',
    LIABILITY: 'OCASSET',
    EQUITY: 'EQUITY',
    INCOME: 'INC',
    EXPENSE: 'EXP',
  }

  // Export accounts
  for (const account of accounts) {
    const qbType = typeMap[account.type] || 'EXP'
    iifContent += `ACCNT\t${account.name}\t${qbType}\t${account.description || ''}\n`
  }

  // Header for Transactions
  iifContent += '\n!TRNS\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO\n'
  iifContent += '!SPL\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO\n'
  iifContent += '!ENDTRNS\n'

  // Export expenses as GENERAL JOURNAL entries
  for (const expense of expenses) {
    const date = expense.date.toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
    })
    const expenseAccount = expense.account?.name || expense.category.name
    const memo = expense.description + (expense.property ? ` - ${expense.property.address}` : '')

    // Debit expense account
    iifContent += `TRNS\tGENERAL JOURNAL\t${date}\t${expenseAccount}\t${expense.vendorName || ''}\t${expense.amount}\t${memo}\n`
    // Credit cash/bank account
    iifContent += `SPL\tGENERAL JOURNAL\t${date}\tCash\t\t${-expense.amount}\t${memo}\n`
    iifContent += 'ENDTRNS\n'
  }

  // Export payments as DEPOSIT entries
  for (const payment of payments) {
    if (!payment.paidAt) continue

    const date = payment.paidAt.toLocaleDateString('en-US', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
    })
    const tenantName = `${payment.tenant.firstName} ${payment.tenant.lastName}`
    const incomeAccount =
      payment.invoice.type === 'RENT'
        ? 'Rental Income'
        : payment.invoice.type === 'LATE_FEE'
        ? 'Late Fee Income'
        : 'Other Income'
    const memo = `${payment.invoice.invoiceNumber}${payment.invoice.property ? ` - ${payment.invoice.property.address}` : ''}`

    // Debit cash
    iifContent += `TRNS\tDEPOSIT\t${date}\tCash\t${tenantName}\t${payment.amount}\t${memo}\n`
    // Credit income account
    iifContent += `SPL\tDEPOSIT\t${date}\t${incomeAccount}\t${tenantName}\t${-payment.amount}\t${memo}\n`
    iifContent += 'ENDTRNS\n'
  }

  return new NextResponse(iifContent, {
    headers: {
      'Content-Type': 'text/plain',
      'Content-Disposition': 'attachment; filename="quickbooks-export.iif"',
    },
  })
}
