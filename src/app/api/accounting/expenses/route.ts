import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { expenseSchema } from '@/lib/validations'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const propertyId = searchParams.get('propertyId')
    const categoryId = searchParams.get('categoryId')
    const startDate = searchParams.get('startDate')
    const endDate = searchParams.get('endDate')
    const taxDeductible = searchParams.get('taxDeductible')

    const where: Record<string, unknown> = { userId: session.user.id }

    if (propertyId) where.propertyId = propertyId
    if (categoryId) where.categoryId = categoryId
    if (taxDeductible !== null) where.taxDeductible = taxDeductible === 'true'
    if (startDate || endDate) {
      where.date = {}
      if (startDate) (where.date as Record<string, Date>).gte = new Date(startDate)
      if (endDate) (where.date as Record<string, Date>).lte = new Date(endDate)
    }

    const expenses = await prisma.expense.findMany({
      where,
      orderBy: { date: 'desc' },
      include: {
        property: { select: { address: true, city: true } },
        category: { select: { name: true, color: true, icon: true } },
        account: { select: { code: true, name: true } },
      },
    })

    return NextResponse.json(expenses)
  } catch (error) {
    console.error('Error fetching expenses:', error)
    return NextResponse.json(
      { error: 'Failed to fetch expenses' },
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
    const validatedData = expenseSchema.parse(body)

    // Verify property belongs to user if provided
    if (validatedData.propertyId) {
      const property = await prisma.property.findFirst({
        where: { id: validatedData.propertyId, userId: session.user.id },
      })

      if (!property) {
        return NextResponse.json({ error: 'Property not found' }, { status: 404 })
      }
    }

    // Verify category belongs to user
    const category = await prisma.expenseCategory.findFirst({
      where: { id: validatedData.categoryId, userId: session.user.id },
    })

    if (!category) {
      return NextResponse.json({ error: 'Category not found' }, { status: 404 })
    }

    // Verify account belongs to user if provided
    if (validatedData.accountId) {
      const account = await prisma.chartOfAccount.findFirst({
        where: { id: validatedData.accountId, userId: session.user.id },
      })

      if (!account) {
        return NextResponse.json({ error: 'Account not found' }, { status: 404 })
      }
    }

    const expense = await prisma.expense.create({
      data: {
        ...validatedData,
        date: new Date(validatedData.date),
        userId: session.user.id,
      },
      include: {
        property: { select: { address: true, city: true } },
        category: { select: { name: true, color: true, icon: true } },
        account: { select: { code: true, name: true } },
      },
    })

    return NextResponse.json(expense, { status: 201 })
  } catch (error) {
    console.error('Error creating expense:', error)
    return NextResponse.json(
      { error: 'Failed to create expense' },
      { status: 500 }
    )
  }
}
