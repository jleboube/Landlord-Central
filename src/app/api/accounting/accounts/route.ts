import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { chartOfAccountSchema } from '@/lib/validations'
import { AccountType } from '@prisma/client'

// Default Chart of Accounts for rental property management
const defaultAccounts: { code: string; name: string; type: AccountType; subType: string }[] = [
  // Assets
  { code: '1000', name: 'Cash', type: 'ASSET', subType: 'Current Asset' },
  { code: '1100', name: 'Accounts Receivable', type: 'ASSET', subType: 'Current Asset' },
  { code: '1200', name: 'Security Deposits Held', type: 'ASSET', subType: 'Current Asset' },
  { code: '1500', name: 'Rental Properties', type: 'ASSET', subType: 'Fixed Asset' },
  { code: '1510', name: 'Accumulated Depreciation', type: 'ASSET', subType: 'Fixed Asset' },

  // Liabilities
  { code: '2000', name: 'Accounts Payable', type: 'LIABILITY', subType: 'Current Liability' },
  { code: '2100', name: 'Security Deposits Payable', type: 'LIABILITY', subType: 'Current Liability' },
  { code: '2500', name: 'Mortgage Payable', type: 'LIABILITY', subType: 'Long-term Liability' },

  // Equity
  { code: '3000', name: 'Owner Equity', type: 'EQUITY', subType: 'Equity' },
  { code: '3100', name: 'Retained Earnings', type: 'EQUITY', subType: 'Equity' },

  // Income
  { code: '4000', name: 'Rental Income', type: 'INCOME', subType: 'Operating Income' },
  { code: '4100', name: 'Late Fee Income', type: 'INCOME', subType: 'Operating Income' },
  { code: '4200', name: 'Application Fee Income', type: 'INCOME', subType: 'Operating Income' },
  { code: '4300', name: 'Other Income', type: 'INCOME', subType: 'Other Income' },

  // Expenses
  { code: '5000', name: 'Repairs & Maintenance', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5100', name: 'Property Management Fees', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5200', name: 'Insurance', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5300', name: 'Property Taxes', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5400', name: 'Utilities', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5500', name: 'Mortgage Interest', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5600', name: 'Depreciation Expense', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5700', name: 'Legal & Professional Fees', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5800', name: 'Advertising & Marketing', type: 'EXPENSE', subType: 'Operating Expense' },
  { code: '5900', name: 'Office & Administrative', type: 'EXPENSE', subType: 'Operating Expense' },
]

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const accounts = await prisma.chartOfAccount.findMany({
      where: { userId: session.user.id },
      orderBy: { code: 'asc' },
      include: {
        parent: { select: { code: true, name: true } },
        children: { select: { id: true, code: true, name: true } },
      },
    })

    return NextResponse.json(accounts)
  } catch (error) {
    console.error('Error fetching chart of accounts:', error)
    return NextResponse.json(
      { error: 'Failed to fetch chart of accounts' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()

    // Check if this is a request to initialize default accounts
    if (body.initializeDefaults === true) {
      // Check if user already has accounts
      const existingAccounts = await prisma.chartOfAccount.count({
        where: { userId: session.user.id },
      })

      if (existingAccounts > 0) {
        return NextResponse.json(
          { error: 'Chart of accounts already initialized' },
          { status: 400 }
        )
      }

      // Create default accounts
      const createdAccounts = await prisma.chartOfAccount.createMany({
        data: defaultAccounts.map((account) => ({
          ...account,
          userId: session.user.id,
          isSystemAccount: true,
        })),
      })

      return NextResponse.json(
        { message: 'Default accounts created', count: createdAccounts.count },
        { status: 201 }
      )
    }

    // Regular account creation
    const validatedData = chartOfAccountSchema.parse(body)

    // Check for duplicate code
    const existingAccount = await prisma.chartOfAccount.findFirst({
      where: { userId: session.user.id, code: validatedData.code },
    })

    if (existingAccount) {
      return NextResponse.json(
        { error: 'Account code already exists' },
        { status: 400 }
      )
    }

    const account = await prisma.chartOfAccount.create({
      data: {
        ...validatedData,
        userId: session.user.id,
      },
    })

    return NextResponse.json(account, { status: 201 })
  } catch (error) {
    console.error('Error creating account:', error)
    return NextResponse.json(
      { error: 'Failed to create account' },
      { status: 500 }
    )
  }
}
