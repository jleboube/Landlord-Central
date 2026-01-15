import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import prisma from '@/lib/db'
import {
  searchAllSources,
  type SearchCriteria,
  type PropertyListing,
} from '@/lib/services/investment-sources'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()

    const criteria: SearchCriteria = {
      centerLat: body.centerLat,
      centerLng: body.centerLng,
      radiusMiles: body.radiusMiles || 50,
      state: body.state,
      county: body.county,
      minPrice: body.minPrice,
      maxPrice: body.maxPrice,
      propertyTypes: body.propertyTypes,
      sources: body.sources,
    }

    // Validate required fields
    if (!criteria.centerLat || !criteria.centerLng || !criteria.state) {
      return NextResponse.json(
        { error: 'Missing required fields: centerLat, centerLng, and state are required' },
        { status: 400 }
      )
    }

    // Search all configured sources
    const results = await searchAllSources(criteria)

    return NextResponse.json({
      results,
      count: results.length,
      criteria,
    })
  } catch (error) {
    console.error('Error searching investment properties:', error)
    return NextResponse.json(
      { error: 'Failed to search investment properties' },
      { status: 500 }
    )
  }
}
