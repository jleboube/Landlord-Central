import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { runAllScrapers, runScrapers, DATA_SOURCES, SearchParams } from '@/lib/scrapers'

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()

    // Validate required parameters
    if (!body.state) {
      return NextResponse.json({ error: 'State is required' }, { status: 400 })
    }

    // Build search parameters - support both old and new formats
    const searchParams: SearchParams = {
      state: body.state.toUpperCase(),
      city: body.city || body.county || undefined,
      zipCode: body.zipCode || undefined,
      minPrice: body.minPrice ? parseFloat(body.minPrice) : undefined,
      maxPrice: body.maxPrice ? parseFloat(body.maxPrice) : undefined,
      propertyTypes: body.propertyTypes || undefined,
      radius: body.radiusMiles || body.radius ? parseFloat(body.radiusMiles || body.radius) : undefined,
      lat: body.centerLat ? parseFloat(body.centerLat) : undefined,
      lng: body.centerLng ? parseFloat(body.centerLng) : undefined,
    }

    console.log(`[Search API] Search request from user ${session.user.id}:`, searchParams)

    // Run scrapers
    let result
    if (body.sources && Array.isArray(body.sources) && body.sources.length > 0) {
      // Run only specified sources
      result = await runScrapers(searchParams, body.sources)
    } else {
      // Run all scrapers
      result = await runAllScrapers(searchParams)
    }

    // Return in compatible format
    return NextResponse.json({
      success: result.success,
      results: result.properties,
      count: result.totalProperties,
      sources: result.sources,
      criteria: searchParams,
      duration: result.duration,
      scrapedAt: result.scrapedAt,
    })
  } catch (error) {
    console.error('[Search API] Error:', error)
    return NextResponse.json(
      { error: 'Search failed', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

// GET endpoint to retrieve available data sources
export async function GET() {
  try {
    const session = await getServerSession(authOptions)

    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    return NextResponse.json({
      sources: DATA_SOURCES,
      total: DATA_SOURCES.length,
      active: DATA_SOURCES.filter(s => s.status === 'active').length,
    })
  } catch (error) {
    console.error('[Search API] Error getting sources:', error)
    return NextResponse.json(
      { error: 'Failed to get data sources' },
      { status: 500 }
    )
  }
}
