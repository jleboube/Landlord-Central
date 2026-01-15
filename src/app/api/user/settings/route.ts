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

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: {
        name: true,
        email: true,
        phone: true,
        primaryAddress: true,
        primaryLat: true,
        primaryLng: true,
      },
    })

    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 })
    }

    return NextResponse.json(user)
  } catch (error) {
    console.error('Error fetching user settings:', error)
    return NextResponse.json(
      { error: 'Failed to fetch user settings' },
      { status: 500 }
    )
  }
}

async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  // Try multiple query formats for better geocoding results
  const queryVariants = [
    address, // Full address
    address.replace(/\d{5}(-\d{4})?/, '').trim(), // Without zip code
    extractCityStateZip(address), // Just city, state, zip
  ].filter(Boolean)

  for (const query of queryVariants) {
    try {
      const encoded = encodeURIComponent(query)
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&limit=1&countrycodes=us`,
        {
          headers: {
            'User-Agent': 'RentalAdmin/1.0',
          },
        }
      )

      if (!response.ok) {
        console.error('Geocoding failed:', response.status)
        continue
      }

      const results = await response.json()
      if (results.length > 0) {
        return {
          lat: parseFloat(results[0].lat),
          lng: parseFloat(results[0].lon),
        }
      }
    } catch (error) {
      console.error('Geocoding error for query:', query, error)
    }
  }

  return null
}

function extractCityStateZip(address: string): string {
  // Try to extract city, state, zip from address
  // Common formats: "123 Main St, City, ST 12345" or "123 Main St City, ST 12345"
  const match = address.match(/([A-Za-z\s]+),?\s*([A-Z]{2})\s*(\d{5})?/)
  if (match) {
    const city = match[1].trim()
    const state = match[2]
    const zip = match[3] || ''
    return `${city}, ${state} ${zip}`.trim()
  }
  return address
}

export async function PUT(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, phone, primaryAddress } = body

    // Geocode the address to get lat/lng
    let primaryLat: number | null = null
    let primaryLng: number | null = null

    if (primaryAddress) {
      const coords = await geocodeAddress(primaryAddress)
      if (coords) {
        primaryLat = coords.lat
        primaryLng = coords.lng
      }
    }

    const user = await prisma.user.update({
      where: { id: session.user.id },
      data: {
        name,
        phone,
        primaryAddress,
        primaryLat,
        primaryLng,
      },
    })

    return NextResponse.json({
      name: user.name,
      email: user.email,
      phone: user.phone,
      primaryAddress: user.primaryAddress,
      primaryLat: user.primaryLat,
      primaryLng: user.primaryLng,
    })
  } catch (error) {
    console.error('Error updating user settings:', error)
    return NextResponse.json(
      { error: 'Failed to update user settings' },
      { status: 500 }
    )
  }
}
