import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { expenseCategorySchema } from '@/lib/validations'

// Default expense categories for rental property management
const defaultCategories = [
  { name: 'Repairs & Maintenance', color: '#ef4444', icon: 'wrench' },
  { name: 'Property Management', color: '#f97316', icon: 'building' },
  { name: 'Insurance', color: '#eab308', icon: 'shield' },
  { name: 'Property Taxes', color: '#84cc16', icon: 'receipt' },
  { name: 'Utilities', color: '#22c55e', icon: 'zap' },
  { name: 'Mortgage Interest', color: '#14b8a6', icon: 'bank' },
  { name: 'Legal & Professional', color: '#06b6d4', icon: 'briefcase' },
  { name: 'Advertising', color: '#3b82f6', icon: 'megaphone' },
  { name: 'Office Supplies', color: '#8b5cf6', icon: 'folder' },
  { name: 'Travel & Mileage', color: '#a855f7', icon: 'car' },
  { name: 'Cleaning & Landscaping', color: '#ec4899', icon: 'leaf' },
  { name: 'HOA Fees', color: '#f43f5e', icon: 'home' },
]

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const categories = await prisma.expenseCategory.findMany({
      where: { userId: session.user.id },
      orderBy: { name: 'asc' },
      include: {
        parent: { select: { name: true } },
        children: { select: { id: true, name: true } },
        _count: { select: { expenses: true } },
      },
    })

    return NextResponse.json(categories)
  } catch (error) {
    console.error('Error fetching expense categories:', error)
    return NextResponse.json(
      { error: 'Failed to fetch expense categories' },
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

    // Check if this is a request to initialize default categories
    if (body.initializeDefaults === true) {
      const existingCategories = await prisma.expenseCategory.count({
        where: { userId: session.user.id },
      })

      if (existingCategories > 0) {
        return NextResponse.json(
          { error: 'Expense categories already initialized' },
          { status: 400 }
        )
      }

      const createdCategories = await prisma.expenseCategory.createMany({
        data: defaultCategories.map((category) => ({
          ...category,
          userId: session.user.id,
        })),
      })

      return NextResponse.json(
        { message: 'Default categories created', count: createdCategories.count },
        { status: 201 }
      )
    }

    const validatedData = expenseCategorySchema.parse(body)

    // Check for duplicate name
    const existingCategory = await prisma.expenseCategory.findFirst({
      where: { userId: session.user.id, name: validatedData.name },
    })

    if (existingCategory) {
      return NextResponse.json(
        { error: 'Category name already exists' },
        { status: 400 }
      )
    }

    const category = await prisma.expenseCategory.create({
      data: {
        ...validatedData,
        userId: session.user.id,
      },
    })

    return NextResponse.json(category, { status: 201 })
  } catch (error) {
    console.error('Error creating expense category:', error)
    return NextResponse.json(
      { error: 'Failed to create expense category' },
      { status: 500 }
    )
  }
}
