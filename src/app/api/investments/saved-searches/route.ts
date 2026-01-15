import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const savedSearches = await prisma.savedSearch.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: 'desc' },
      include: {
        savedProperties: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
      },
    })

    return NextResponse.json(savedSearches)
  } catch (error) {
    console.error('Error fetching saved searches:', error)
    return NextResponse.json(
      { error: 'Failed to fetch saved searches' },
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

    const savedSearch = await prisma.savedSearch.create({
      data: {
        userId: session.user.id,
        name: body.name,
        centerLat: body.centerLat,
        centerLng: body.centerLng,
        radiusMiles: body.radiusMiles || 50,
        minPrice: body.minPrice,
        maxPrice: body.maxPrice,
        propertyTypes: body.propertyTypes || [],
        nearUniversity: body.nearUniversity || false,
        nearHospital: body.nearHospital || false,
        nearCommercial: body.nearCommercial || false,
        alertEnabled: body.alertEnabled ?? true,
      },
    })

    return NextResponse.json(savedSearch, { status: 201 })
  } catch (error) {
    console.error('Error creating saved search:', error)
    return NextResponse.json(
      { error: 'Failed to create saved search' },
      { status: 500 }
    )
  }
}
