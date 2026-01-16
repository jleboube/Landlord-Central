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
    extractCityStateZip(address), // Start with city, state, zip (most reliable)
    address, // Full address
    address.replace(/\d{5}(-\d{4})?/, '').trim(), // Without zip code
  ].filter(Boolean)

  console.log('Geocoding address:', address)
  console.log('Query variants:', queryVariants)

  for (const query of queryVariants) {
    try {
      const encoded = encodeURIComponent(query)
      const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&limit=1&countrycodes=us`
      console.log('Trying geocode URL:', url)

      const response = await fetch(url, {
        headers: {
          'User-Agent': 'RentalAdmin/1.0',
        },
      })

      console.log('Geocode response status:', response.status)

      if (!response.ok) {
        console.error('Geocoding failed:', response.status, await response.text())
        continue
      }

      const results = await response.json()
      console.log('Geocode results:', JSON.stringify(results))

      if (results.length > 0) {
        const coords = {
          lat: parseFloat(results[0].lat),
          lng: parseFloat(results[0].lon),
        }
        console.log('Geocoding successful:', coords)
        return coords
      }
    } catch (error) {
      console.error('Geocoding error for query:', query, error)
    }
  }

  console.log('Geocoding failed for all variants')
  return null
}

function extractCityStateZip(address: string): string {
  // Try to extract city, state, zip from address
  // Common formats: "123 Main St, City, ST 12345" or "123 Main St City, ST 12345"

  // First, try to match "City, ST ZIP" or "City, ST" pattern at the end
  const cityStateZipMatch = address.match(/,\s*([A-Za-z\s]+),\s*([A-Z]{2})\s*(\d{5})?/)
  if (cityStateZipMatch) {
    const city = cityStateZipMatch[1].trim()
    const state = cityStateZipMatch[2]
    const zip = cityStateZipMatch[3] || ''
    return `${city}, ${state} ${zip}`.trim()
  }

  // Fallback: try to match just "City, ST ZIP" without leading comma
  const simpleMatch = address.match(/([A-Za-z]+),\s*([A-Z]{2})\s*(\d{5})/)
  if (simpleMatch) {
    const city = simpleMatch[1].trim()
    const state = simpleMatch[2]
    const zip = simpleMatch[3] || ''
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
    let geocodeError: string | null = null

    if (primaryAddress) {
      try {
        console.log('Starting geocoding for:', primaryAddress)
        const coords = await geocodeAddress(primaryAddress)
        console.log('Geocoding result:', coords)
        if (coords) {
          primaryLat = coords.lat
          primaryLng = coords.lng
        } else {
          geocodeError = 'No coordinates found'
        }
      } catch (err) {
        console.error('Geocoding exception:', err)
        geocodeError = err instanceof Error ? err.message : 'Unknown error'
      }
    }

    console.log('Saving to database:', { primaryAddress, primaryLat, primaryLng })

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
      _debug: {
        geocodeError,
        savedLat: primaryLat,
        savedLng: primaryLng,
      },
    })
  } catch (error) {
    console.error('Error updating user settings:', error)
    return NextResponse.json(
      { error: 'Failed to update user settings' },
      { status: 500 }
    )
  }
}
