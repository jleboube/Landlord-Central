import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import { vacancyListingSchema } from '@/lib/validations'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const listings = await prisma.vacancyListing.findMany({
      where: { property: { userId: session.user.id } },
      orderBy: { createdAt: 'desc' },
      include: {
        property: {
          select: {
            address: true,
            city: true,
            state: true,
            bedrooms: true,
            bathrooms: true,
            images: true,
          },
        },
      },
    })

    return NextResponse.json(listings)
  } catch (error) {
    console.error('Error fetching vacancy listings:', error)
    return NextResponse.json(
      { error: 'Failed to fetch vacancy listings' },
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
    const validatedData = vacancyListingSchema.parse(body)

    // Verify property belongs to user
    const property = await prisma.property.findFirst({
      where: { id: validatedData.propertyId, userId: session.user.id },
    })

    if (!property) {
      return NextResponse.json({ error: 'Property not found' }, { status: 404 })
    }

    const listing = await prisma.vacancyListing.create({
      data: {
        ...validatedData,
        utilities: validatedData.utilities || [],
        status: 'ACTIVE',
        publishedAt: new Date(),
      },
    })

    // Update property status to listed
    await prisma.property.update({
      where: { id: validatedData.propertyId },
      data: { status: 'LISTED' },
    })

    return NextResponse.json(listing, { status: 201 })
  } catch (error) {
    console.error('Error creating vacancy listing:', error)
    return NextResponse.json(
      { error: 'Failed to create vacancy listing' },
      { status: 500 }
    )
  }
}
