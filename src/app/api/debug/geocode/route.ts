import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const address = request.nextUrl.searchParams.get('address') || 'Evansville, IN 47725'

  console.log('Debug geocoding for:', address)

  // Extract city, state, zip
  const simpleMatch = address.match(/([A-Za-z]+),\s*([A-Z]{2})\s*(\d{5})/)
  let query = address
  if (simpleMatch) {
    const city = simpleMatch[1].trim()
    const state = simpleMatch[2]
    const zip = simpleMatch[3] || ''
    query = `${city}, ${state} ${zip}`.trim()
  }

  console.log('Query to geocode:', query)

  try {
    const encoded = encodeURIComponent(query)
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encoded}&limit=1&countrycodes=us`
    console.log('Fetching:', url)

    const response = await fetch(url, {
      headers: {
        'User-Agent': 'RentalAdmin/1.0',
      },
    })

    console.log('Response status:', response.status)

    if (!response.ok) {
      const text = await response.text()
      return NextResponse.json({
        error: 'Geocoding failed',
        status: response.status,
        body: text
      })
    }

    const results = await response.json()
    console.log('Results:', results)

    if (results.length > 0) {
      return NextResponse.json({
        success: true,
        address,
        query,
        lat: parseFloat(results[0].lat),
        lng: parseFloat(results[0].lon),
        displayName: results[0].display_name,
      })
    }

    return NextResponse.json({
      success: false,
      address,
      query,
      message: 'No results found',
    })
  } catch (error) {
    console.error('Geocoding error:', error)
    return NextResponse.json({
      error: 'Geocoding error',
      message: error instanceof Error ? error.message : String(error),
    })
  }
}
