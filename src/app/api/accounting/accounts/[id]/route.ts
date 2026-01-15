import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { chartOfAccountSchema } from '@/lib/validations'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = await params

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const account = await prisma.chartOfAccount.findFirst({
      where: { id, userId: session.user.id },
      include: {
        parent: { select: { code: true, name: true } },
        children: { select: { id: true, code: true, name: true } },
      },
    })

    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    }

    return NextResponse.json(account)
  } catch (error) {
    console.error('Error fetching account:', error)
    return NextResponse.json(
      { error: 'Failed to fetch account' },
      { status: 500 }
    )
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = await params

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const existingAccount = await prisma.chartOfAccount.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!existingAccount) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    }

    const body = await request.json()
    const validatedData = chartOfAccountSchema.parse(body)

    // Check for duplicate code (excluding current account)
    if (validatedData.code !== existingAccount.code) {
      const duplicateCode = await prisma.chartOfAccount.findFirst({
        where: {
          userId: session.user.id,
          code: validatedData.code,
          id: { not: id },
        },
      })

      if (duplicateCode) {
        return NextResponse.json(
          { error: 'Account code already exists' },
          { status: 400 }
        )
      }
    }

    const account = await prisma.chartOfAccount.update({
      where: { id },
      data: validatedData,
    })

    return NextResponse.json(account)
  } catch (error) {
    console.error('Error updating account:', error)
    return NextResponse.json(
      { error: 'Failed to update account' },
      { status: 500 }
    )
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = await params

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const account = await prisma.chartOfAccount.findFirst({
      where: { id, userId: session.user.id },
      include: {
        debitEntries: { take: 1 },
        creditEntries: { take: 1 },
      },
    })

    if (!account) {
      return NextResponse.json({ error: 'Account not found' }, { status: 404 })
    }

    // Prevent deletion if account has transactions
    if (account.debitEntries.length > 0 || account.creditEntries.length > 0) {
      return NextResponse.json(
        { error: 'Cannot delete account with existing transactions' },
        { status: 400 }
      )
    }

    // Prevent deletion of system accounts
    if (account.isSystemAccount) {
      return NextResponse.json(
        { error: 'Cannot delete system accounts. You can deactivate it instead.' },
        { status: 400 }
      )
    }

    await prisma.chartOfAccount.delete({ where: { id } })

    return NextResponse.json({ message: 'Account deleted' })
  } catch (error) {
    console.error('Error deleting account:', error)
    return NextResponse.json(
      { error: 'Failed to delete account' },
      { status: 500 }
    )
  }
}
