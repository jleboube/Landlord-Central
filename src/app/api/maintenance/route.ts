import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { maintenanceTaskSchema } from '@/lib/validations'
import { calculateNextDueDate } from '@/lib/recurring-tasks'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const tasks = await prisma.maintenanceTask.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        property: { select: { address: true, city: true } },
        component: { select: { name: true, type: true } },
      },
    })

    return NextResponse.json(tasks)
  } catch (error) {
    console.error('Error fetching maintenance tasks:', error)
    return NextResponse.json(
      { error: 'Failed to fetch maintenance tasks' },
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
    const validatedData = maintenanceTaskSchema.parse(body)

    // Verify property belongs to user
    const property = await prisma.property.findFirst({
      where: { id: validatedData.propertyId, userId: session.user.id },
    })

    if (!property) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 })
    }

    // Calculate next due date for recurring tasks
    let nextDueDate: Date | null = null
    let recurrenceRule: string | null = null

    if (validatedData.recurring && validatedData.recurrenceInterval && validatedData.recurrenceUnit) {
      const startDate = validatedData.scheduledDate
        ? new Date(validatedData.scheduledDate)
        : new Date()

      nextDueDate = calculateNextDueDate(
        startDate,
        validatedData.recurrenceInterval,
        validatedData.recurrenceUnit
      )

      // Build RRULE-like string for reference
      recurrenceRule = `FREQ=${validatedData.recurrenceUnit};INTERVAL=${validatedData.recurrenceInterval}`
    }

    const task = await prisma.maintenanceTask.create({
      data: {
        propertyId: validatedData.propertyId,
        componentId: validatedData.componentId || null,
        title: validatedData.title,
        description: validatedData.description || null,
        type: validatedData.type,
        priority: validatedData.priority || 'MEDIUM',
        scheduledDate: validatedData.scheduledDate ? new Date(validatedData.scheduledDate) : null,
        estimatedCost: validatedData.estimatedCost || null,
        vendor: validatedData.vendor || null,
        vendorPhone: validatedData.vendorPhone || null,
        recurring: validatedData.recurring || false,
        recurrenceInterval: validatedData.recurrenceInterval || null,
        recurrenceUnit: validatedData.recurrenceUnit || null,
        recurrenceRule,
        costType: validatedData.costType || 'PER_OCCURRENCE',
        totalBudget: validatedData.totalBudget || null,
        nextDueDate,
        userId: session.user.id,
        status: validatedData.scheduledDate ? 'SCHEDULED' : 'PENDING',
      },
    })

    return NextResponse.json(task, { status: 201 })
  } catch (error) {
    console.error('Error creating maintenance task:', error)
    return NextResponse.json(
      { error: 'Failed to create maintenance task' },
      { status: 500 }
    )
  }
}
