import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { accountingTransactionSchema } from '@/lib/validations'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const propertyId = searchParams.get('propertyId')
    const type = searchParams.get('type')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const status = searchParams.get('status')

    const where: Record<string, unknown> = { userId: session.user.id }

    if (propertyId) where.propertyId = propertyId
    if (type) where.type = type
    if (status) where.status = status
    if (startDate || endDate) {
      where.date = {}
      if (startDate) (where.date as Record<string, Date>).gte = new Date(startDate)
      if (endDate) (where.date as Record<string, Date>).lte = new Date(endDate)
    }

    const transactions = await prisma.accountingTransaction.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        property: { select: { address: true, city: true } },
        entries: {
          include: {
            debitAccount: { select: { code: true, name: true } },
            creditAccount: { select: { code: true, name: true } },
          },
        },
      },
    })

    return NextResponse.json(transactions)
  } catch (error) {
    console.error('Error fetching transactions:', error)
    return NextResponse.json(
      { error: 'Failed to fetch transactions' },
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
    const validatedData = accountingTransactionSchema.parse(body)

    // Verify property belongs to user if provided
    if (validatedData.propertyId) {
      const property = await prisma.property.findFirst({
        where: { id: validatedData.propertyId, userId: session.user.id },
      })

      if (!property) {
        return NextResponse.json({ error: 'Property not found' }, { status: 404 })
      }
    }

    // Validate entries if provided
    if (validatedData.entries && validatedData.entries.length > 0) {
      // Calculate total to ensure debits equal credits
      const totalDebits = validatedData.entries.reduce((sum, entry) => sum + entry.amount, 0)

      if (Math.abs(totalDebits - validatedData.totalAmount) > 0.01) {
        return NextResponse.json(
          { error: 'Journal entries must balance with transaction total' },
          { status: 400 }
        )
      }
    }

    // Generate reference number
    const lastTransaction = await prisma.accountingTransaction.findFirst({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      select: { referenceNumber: true },
    })

    let refNumber = 'TXN-0001'
    if (lastTransaction?.referenceNumber) {
      const match = lastTransaction.referenceNumber.match(/TXN-(\d+)/)
      if (match) {
        const nextNum = parseInt(match[1], 10) + 1
        refNumber = `TXN-${nextNum.toString().padStart(4, '0')}`
      }
    }

    const { entries, ...transactionData } = validatedData

    const transaction = await prisma.accountingTransaction.create({
      data: {
        ...transactionData,
        date: new Date(validatedData.date),
        referenceNumber: validatedData.referenceNumber || refNumber,
        userId: session.user.id,
        entries: entries
          ? {
              create: entries.map((entry) => ({
                userId: session.user.id,
                debitAccountId: entry.debitAccountId,
                creditAccountId: entry.creditAccountId,
                amount: entry.amount,
                description: entry.description,
                date: new Date(validatedData.date),
              })),
            }
          : undefined,
      },
      include: {
        entries: {
          include: {
            debitAccount: { select: { code: true, name: true } },
            creditAccount: { select: { code: true, name: true } },
          },
        },
      },
    })

    // Update account balances if transaction is posted
    if (transaction.status === 'POSTED' && entries) {
      for (const entry of entries) {
        // Increase debit account balance
        await prisma.chartOfAccount.update({
          where: { id: entry.debitAccountId },
          data: { balance: { increment: entry.amount } },
        })

        // Decrease credit account balance
        await prisma.chartOfAccount.update({
          where: { id: entry.creditAccountId },
          data: { balance: { decrement: entry.amount } },
        })
      }
    }

    return NextResponse.json(transaction, { status: 201 })
  } catch (error) {
    console.error('Error creating transaction:', error)
    return NextResponse.json(
      { error: 'Failed to create transaction' },
      { status: 500 }
    )
  }
}
