import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'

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

    const savedSearch = await prisma.savedSearch.findFirst({
      where: { id, userId: session.user.id },
      include: {
        savedProperties: {
          orderBy: { createdAt: 'desc' },
        },
      },
    })

    if (!savedSearch) {
      return NextResponse.json({ error: 'Search not found' }, { status: 404 })
    }

    return NextResponse.json(savedSearch)
  } catch (error) {
    console.error('Error fetching saved search:', error)
    return NextResponse.json(
      { error: 'Failed to fetch saved search' },
      { status: 500 }
    )
  }
}

async function updateSearch(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    const { id } = await params

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const existingSearch = await prisma.savedSearch.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!existingSearch) {
      return NextResponse.json({ error: 'Search not found' }, { status: 404 })
    }

    const body = await request.json()

    const updatedSearch = await prisma.savedSearch.update({
      where: { id },
      data: {
        name: body.name,
        centerLat: body.centerLat,
        centerLng: body.centerLng,
        radiusMiles: body.radiusMiles,
        minPrice: body.minPrice,
        maxPrice: body.maxPrice,
        propertyTypes: body.propertyTypes,
        nearUniversity: body.nearUniversity,
        nearHospital: body.nearHospital,
        nearCommercial: body.nearCommercial,
        alertEnabled: body.alertEnabled,
      },
    })

    return NextResponse.json(updatedSearch)
  } catch (error) {
    console.error('Error updating saved search:', error)
    return NextResponse.json(
      { error: 'Failed to update saved search' },
      { status: 500 }
    )
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return updateSearch(request, context)
}

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  return updateSearch(request, context)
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

    const existingSearch = await prisma.savedSearch.findFirst({
      where: { id, userId: session.user.id },
    })

    if (!existingSearch) {
      return NextResponse.json({ error: 'Search not found' }, { status: 404 })
    }

    // Delete associated saved properties first
    await prisma.savedProperty.deleteMany({
      where: { searchId: id },
    })

    await prisma.savedSearch.delete({ where: { id } })

    return NextResponse.json({ message: 'Search deleted successfully' })
  } catch (error) {
    console.error('Error deleting saved search:', error)
    return NextResponse.json(
      { error: 'Failed to delete saved search' },
      { status: 500 }
    )
  }
}
