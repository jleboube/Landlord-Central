'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft,
  Search,
  MapPin,
  DollarSign,
  Home,
  GraduationCap,
  Hospital,
  Building2,
  Bell,
  Loader2,
  ExternalLink,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { getStateTaxSaleResources } from '@/lib/services/investment-sources'

const US_STATES = [
  { value: 'AL', label: 'Alabama' },
  { value: 'AK', label: 'Alaska' },
  { value: 'AZ', label: 'Arizona' },
  { value: 'AR', label: 'Arkansas' },
  { value: 'CA', label: 'California' },
  { value: 'CO', label: 'Colorado' },
  { value: 'CT', label: 'Connecticut' },
  { value: 'DE', label: 'Delaware' },
  { value: 'FL', label: 'Florida' },
  { value: 'GA', label: 'Georgia' },
  { value: 'HI', label: 'Hawaii' },
  { value: 'ID', label: 'Idaho' },
  { value: 'IL', label: 'Illinois' },
  { value: 'IN', label: 'Indiana' },
  { value: 'IA', label: 'Iowa' },
  { value: 'KS', label: 'Kansas' },
  { value: 'KY', label: 'Kentucky' },
  { value: 'LA', label: 'Louisiana' },
  { value: 'ME', label: 'Maine' },
  { value: 'MD', label: 'Maryland' },
  { value: 'MA', label: 'Massachusetts' },
  { value: 'MI', label: 'Michigan' },
  { value: 'MN', label: 'Minnesota' },
  { value: 'MS', label: 'Mississippi' },
  { value: 'MO', label: 'Missouri' },
  { value: 'MT', label: 'Montana' },
  { value: 'NE', label: 'Nebraska' },
  { value: 'NV', label: 'Nevada' },
  { value: 'NH', label: 'New Hampshire' },
  { value: 'NJ', label: 'New Jersey' },
  { value: 'NM', label: 'New Mexico' },
  { value: 'NY', label: 'New York' },
  { value: 'NC', label: 'North Carolina' },
  { value: 'ND', label: 'North Dakota' },
  { value: 'OH', label: 'Ohio' },
  { value: 'OK', label: 'Oklahoma' },
  { value: 'OR', label: 'Oregon' },
  { value: 'PA', label: 'Pennsylvania' },
  { value: 'RI', label: 'Rhode Island' },
  { value: 'SC', label: 'South Carolina' },
  { value: 'SD', label: 'South Dakota' },
  { value: 'TN', label: 'Tennessee' },
  { value: 'TX', label: 'Texas' },
  { value: 'UT', label: 'Utah' },
  { value: 'VT', label: 'Vermont' },
  { value: 'VA', label: 'Virginia' },
  { value: 'WA', label: 'Washington' },
  { value: 'WV', label: 'West Virginia' },
  { value: 'WI', label: 'Wisconsin' },
  { value: 'WY', label: 'Wyoming' },
]

const DATA_SOURCES = [
  { value: 'TAX_SALE', label: 'County Tax Sales', description: 'Government auction listings' },
  { value: 'FSBO', label: 'For Sale By Owner', description: 'Owner-listed properties' },
  { value: 'FORECLOSURE', label: 'Foreclosures', description: 'Bank-owned properties' },
  { value: 'ESTATE_SALE', label: 'Estate Sales', description: 'Probate & estate properties' },
  { value: 'PUBLIC_RECORD', label: 'Public Records', description: 'Assessor data' },
] as const

type DataSourceValue = typeof DATA_SOURCES[number]['value']

export default function NewSearchPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [geolocating, setGeolocating] = useState(false)

  const [formData, setFormData] = useState({
    name: '',
    address: '',
    centerLat: '',
    centerLng: '',
    state: '',
    county: '',
    radiusMiles: '50',
    minPrice: '',
    maxPrice: '',
    sources: ['TAX_SALE', 'FSBO', 'FORECLOSURE', 'ESTATE_SALE'] as DataSourceValue[],
    nearUniversity: false,
    nearHospital: false,
    nearCommercial: false,
    alertEnabled: true,
  })

  const [taxSaleResources, setTaxSaleResources] = useState<{ name: string; url: string }[]>([])

  const handleStateChange = (state: string) => {
    setFormData({ ...formData, state })
    if (state) {
      setTaxSaleResources(getStateTaxSaleResources(state))
    } else {
      setTaxSaleResources([])
    }
  }

  const handleSourceToggle = (source: DataSourceValue) => {
    const newSources = formData.sources.includes(source)
      ? formData.sources.filter((s) => s !== source)
      : [...formData.sources, source]
    setFormData({ ...formData, sources: newSources })
  }

  const handleGeolocate = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser')
      return
    }

    setGeolocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData({
          ...formData,
          centerLat: position.coords.latitude.toString(),
          centerLng: position.coords.longitude.toString(),
        })
        setGeolocating(false)
      },
      (error) => {
        console.error('Geolocation error:', error)
        alert('Unable to get your location. Please enter coordinates manually.')
        setGeolocating(false)
      }
    )
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      // Save the search
      const response = await fetch('/api/investments/saved-searches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name || `Search in ${formData.state}`,
          centerLat: parseFloat(formData.centerLat),
          centerLng: parseFloat(formData.centerLng),
          radiusMiles: parseInt(formData.radiusMiles),
          minPrice: formData.minPrice ? parseFloat(formData.minPrice) : null,
          maxPrice: formData.maxPrice ? parseFloat(formData.maxPrice) : null,
          nearUniversity: formData.nearUniversity,
          nearHospital: formData.nearHospital,
          nearCommercial: formData.nearCommercial,
          alertEnabled: formData.alertEnabled,
        }),
      })

      if (response.ok) {
        router.push('/investments')
      } else {
        const error = await response.json()
        alert(error.error || 'Failed to save search')
      }
    } catch (error) {
      console.error('Error saving search:', error)
      alert('Failed to save search')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/investments">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-5 w-5" />
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Create Investment Search</h1>
          <p className="mt-1 text-sm text-gray-500">
            Set up a search to find investment properties in your target area
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Search Name */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Search Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <Label htmlFor="name">Search Name</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., North Dallas Properties"
              />
            </div>
          </CardContent>
        </Card>

        {/* Location */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <MapPin className="h-5 w-5" />
              Location
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="state">State *</Label>
                <select
                  id="state"
                  value={formData.state}
                  onChange={(e) => handleStateChange(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                  required
                >
                  <option value="">Select a state</option>
                  {US_STATES.map((state) => (
                    <option key={state.value} value={state.value}>
                      {state.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="county">County (Optional)</Label>
                <Input
                  id="county"
                  value={formData.county}
                  onChange={(e) => setFormData({ ...formData, county: e.target.value })}
                  placeholder="e.g., Dallas County"
                />
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <Label htmlFor="centerLat">Center Latitude *</Label>
                <Input
                  id="centerLat"
                  type="number"
                  step="any"
                  value={formData.centerLat}
                  onChange={(e) => setFormData({ ...formData, centerLat: e.target.value })}
                  placeholder="32.7767"
                  required
                />
              </div>
              <div>
                <Label htmlFor="centerLng">Center Longitude *</Label>
                <Input
                  id="centerLng"
                  type="number"
                  step="any"
                  value={formData.centerLng}
                  onChange={(e) => setFormData({ ...formData, centerLng: e.target.value })}
                  placeholder="-96.7970"
                  required
                />
              </div>
              <div className="flex items-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleGeolocate}
                  disabled={geolocating}
                  className="w-full"
                >
                  {geolocating ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Locating...
                    </>
                  ) : (
                    <>
                      <MapPin className="mr-2 h-4 w-4" />
                      Use My Location
                    </>
                  )}
                </Button>
              </div>
            </div>

            <div>
              <Label htmlFor="radiusMiles">Search Radius (miles)</Label>
              <select
                id="radiusMiles"
                value={formData.radiusMiles}
                onChange={(e) => setFormData({ ...formData, radiusMiles: e.target.value })}
                className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
              >
                <option value="10">10 miles</option>
                <option value="25">25 miles</option>
                <option value="50">50 miles</option>
                <option value="75">75 miles</option>
                <option value="100">100 miles</option>
              </select>
            </div>
          </CardContent>
        </Card>

        {/* Price Range */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <DollarSign className="h-5 w-5" />
              Price Range
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <Label htmlFor="minPrice">Minimum Price</Label>
                <Input
                  id="minPrice"
                  type="number"
                  value={formData.minPrice}
                  onChange={(e) => setFormData({ ...formData, minPrice: e.target.value })}
                  placeholder="0"
                />
              </div>
              <div>
                <Label htmlFor="maxPrice">Maximum Price</Label>
                <Input
                  id="maxPrice"
                  type="number"
                  value={formData.maxPrice}
                  onChange={(e) => setFormData({ ...formData, maxPrice: e.target.value })}
                  placeholder="500000"
                />
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Data Sources */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Search className="h-5 w-5" />
              Data Sources
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-500 mb-4">
              Select which free public data sources to search. No paid API subscriptions required.
            </p>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {DATA_SOURCES.map((source) => (
                <label
                  key={source.value}
                  className={`flex items-start gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                    formData.sources.includes(source.value)
                      ? 'border-blue-500 bg-blue-50'
                      : 'border-gray-200 hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={formData.sources.includes(source.value)}
                    onChange={() => handleSourceToggle(source.value)}
                    className="mt-1"
                  />
                  <div>
                    <p className="font-medium text-gray-900">{source.label}</p>
                    <p className="text-xs text-gray-500">{source.description}</p>
                  </div>
                </label>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Proximity Filters */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Home className="h-5 w-5" />
              Proximity Preferences
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-gray-500 mb-4">
              Prioritize properties near high-demand rental areas.
            </p>
            <div className="grid gap-3 md:grid-cols-3">
              <label
                className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                  formData.nearUniversity
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formData.nearUniversity}
                  onChange={(e) =>
                    setFormData({ ...formData, nearUniversity: e.target.checked })
                  }
                />
                <GraduationCap className="h-5 w-5 text-blue-600" />
                <span className="font-medium text-gray-900">Near University</span>
              </label>

              <label
                className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                  formData.nearHospital
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formData.nearHospital}
                  onChange={(e) =>
                    setFormData({ ...formData, nearHospital: e.target.checked })
                  }
                />
                <Hospital className="h-5 w-5 text-red-600" />
                <span className="font-medium text-gray-900">Near Hospital</span>
              </label>

              <label
                className={`flex items-center gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                  formData.nearCommercial
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:bg-gray-50'
                }`}
              >
                <input
                  type="checkbox"
                  checked={formData.nearCommercial}
                  onChange={(e) =>
                    setFormData({ ...formData, nearCommercial: e.target.checked })
                  }
                />
                <Building2 className="h-5 w-5 text-purple-600" />
                <span className="font-medium text-gray-900">Near Commercial</span>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Notifications */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Bell className="h-5 w-5" />
              Notifications
            </CardTitle>
          </CardHeader>
          <CardContent>
            <label className="flex items-center gap-3">
              <input
                type="checkbox"
                checked={formData.alertEnabled}
                onChange={(e) =>
                  setFormData({ ...formData, alertEnabled: e.target.checked })
                }
              />
              <div>
                <p className="font-medium text-gray-900">
                  Notify me of new listings
                </p>
                <p className="text-sm text-gray-500">
                  Receive notifications when new properties matching your criteria are found
                </p>
              </div>
            </label>
          </CardContent>
        </Card>

        {/* Tax Sale Resources */}
        {taxSaleResources.length > 0 && (
          <Card className="border-green-200 bg-green-50">
            <CardHeader>
              <CardTitle className="text-lg text-green-900">
                Tax Sale Resources for {US_STATES.find((s) => s.value === formData.state)?.label}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-green-800 mb-3">
                Here are some websites where you can find tax sale listings in your selected state:
              </p>
              <div className="space-y-2">
                {taxSaleResources.map((resource, index) => (
                  <a
                    key={index}
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 text-green-700 hover:text-green-900 text-sm"
                  >
                    <ExternalLink className="h-4 w-4" />
                    {resource.name}
                  </a>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Submit */}
        <div className="flex gap-4">
          <Link href="/investments" className="flex-1">
            <Button type="button" variant="outline" className="w-full">
              Cancel
            </Button>
          </Link>
          <Button type="submit" disabled={loading} className="flex-1">
            {loading ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Search className="mr-2 h-4 w-4" />
                Create Search
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
