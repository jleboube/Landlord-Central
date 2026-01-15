import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { maintenanceTaskSchema } from '@/lib/validations'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const task = await prisma.maintenanceTask.findFirst({
      where: { id, userId: session.user.id },
      include: {
        property: { select: { address: true, city: true, state: true } },
        component: { select: { name: true, type: true } },
        reminders: true,
      },
    })

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    return NextResponse.json(task)
  } catch (error) {
    console.error('Error fetching maintenance task:', error)
    return NextResponse.json(
      { error: 'Failed to fetch maintenance task' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const existingTask = await prisma.maintenanceTask.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!existingTask) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    const body = await request.json()
    const validatedData = maintenanceTaskSchema.partial().parse(body)

    const task = await prisma.maintenanceTask.update({
      where: { id },
      data: {
        ...validatedData,
        completedDate:
          body.status === 'COMPLETED' && !existingTask.completedDate
            ? new Date()
            : existingTask.completedDate,
      },
    })

    return NextResponse.json(task)
  } catch (error) {
    console.error('Error updating maintenance task:', error)
    return NextResponse.json(
      { error: 'Failed to update maintenance task' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const existingTask = await prisma.maintenanceTask.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!existingTask) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 })
    }

    await prisma.maintenanceTask.delete({ where: { id } })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deleting maintenance task:', error)
    return NextResponse.json(
      { error: 'Failed to delete maintenance task' },
      { status: 500 }
    )
  }
}
