import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const propertyId = searchParams.get('propertyId')

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: 'Start and end dates are required' },
        { status: 400 }
      )
    }

    const dateFilter = {
      gte: new Date(startDate),
      lte: new Date(endDate),
    }

    // Build property filter
    const propertyFilter = propertyId ? { propertyId } : {}

    // Get income from payments
    const [rentalIncome, lateFeeIncome, otherIncome] = await Promise.all([
      // Rental payments
      prisma.payment.aggregate({
        where: {
          invoice: {
            userId: session.user.id,
            type: 'RENT',
            ...propertyFilter,
          },
          status: 'COMPLETED',
          paidAt: dateFilter,
        },
        _sum: { amount: true },
      }),
      // Late fee payments
      prisma.payment.aggregate({
        where: {
          invoice: {
            userId: session.user.id,
            type: 'LATE_FEE',
            ...propertyFilter,
          },
          status: 'COMPLETED',
          paidAt: dateFilter,
        },
        _sum: { amount: true },
      }),
      // Other income
      prisma.payment.aggregate({
        where: {
          invoice: {
            userId: session.user.id,
            type: { in: ['SECURITY_DEPOSIT', 'UTILITY', 'OTHER'] },
            ...propertyFilter,
          },
          status: 'COMPLETED',
          paidAt: dateFilter,
        },
        _sum: { amount: true },
      }),
    ])

    // Get expenses by category
    const expensesByCategory = await prisma.expense.groupBy({
      by: ['categoryId'],
      where: {
        userId: session.user.id,
        date: dateFilter,
        ...(propertyId ? { propertyId } : {}),
      },
      _sum: { amount: true },
    })

    // Get category details
    const categoryIds = expensesByCategory.map((e) => e.categoryId)
    const categories = await prisma.expenseCategory.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true, color: true },
    })

    const categoryMap = new Map(categories.map((c) => [c.id, c]))

    const expenseBreakdown = expensesByCategory.map((e) => {
      const category = categoryMap.get(e.categoryId)
      return {
        name: category?.name || 'Unknown',
        amount: e._sum.amount || 0,
        color: category?.color || '#6b7280',
      }
    }).sort((a, b) => b.amount - a.amount)

    // Calculate totals
    const incomeTotal =
      (rentalIncome._sum.amount || 0) +
      (lateFeeIncome._sum.amount || 0) +
      (otherIncome._sum.amount || 0)

    const expenseTotal = expenseBreakdown.reduce((sum, e) => sum + e.amount, 0)

    // Get by property breakdown (if not filtering by single property)
    let byProperty: {
      propertyId: string
      address: string
      income: number
      expenses: number
      netProfit: number
    }[] = []

    if (!propertyId) {
      const properties = await prisma.property.findMany({
        where: { userId: session.user.id },
        select: { id: true, address: true },
      })

      byProperty = await Promise.all(
        properties.map(async (property) => {
          const [propIncome, propExpenses] = await Promise.all([
            prisma.payment.aggregate({
              where: {
                invoice: {
                  userId: session.user.id,
                  propertyId: property.id,
                },
                status: 'COMPLETED',
                paidAt: dateFilter,
              },
              _sum: { amount: true },
            }),
            prisma.expense.aggregate({
              where: {
                userId: session.user.id,
                propertyId: property.id,
                date: dateFilter,
              },
              _sum: { amount: true },
            }),
          ])

          const income = propIncome._sum.amount || 0
          const expenses = propExpenses._sum.amount || 0

          return {
            propertyId: property.id,
            address: property.address,
            income,
            expenses,
            netProfit: income - expenses,
          }
        })
      )

      // Sort by net profit descending
      byProperty.sort((a, b) => b.netProfit - a.netProfit)
    }

    return NextResponse.json({
      income: {
        rental: rentalIncome._sum.amount || 0,
        lateFees: lateFeeIncome._sum.amount || 0,
        other: otherIncome._sum.amount || 0,
        total: incomeTotal,
      },
      expenses: {
        byCategory: expenseBreakdown,
        total: expenseTotal,
      },
      netProfit: incomeTotal - expenseTotal,
      byProperty,
    })
  } catch (error) {
    console.error('Error generating report:', error)
    return NextResponse.json(
      { error: 'Failed to generate report' },
      { status: 500 }
    )
  }
}
