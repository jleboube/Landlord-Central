'use client'

import { useState, useEffect } from 'react'
import { useRouter, useParams } from 'next/navigation'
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
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

export default function EditSearchPage() {
  const router = useRouter()
  const params = useParams()
  const searchId = params.id as string

  const [loading, setLoading] = useState(false)
  const [fetching, setFetching] = useState(true)
  const [deleting, setDeleting] = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [formData, setFormData] = useState({
    name: '',
    centerLat: '',
    centerLng: '',
    radiusMiles: '50',
    minPrice: '',
    maxPrice: '',
    nearUniversity: false,
    nearHospital: false,
    nearCommercial: false,
    alertEnabled: true,
  })

  useEffect(() => {
    const fetchSearch = async () => {
      try {
        const response = await fetch(`/api/investments/saved-searches/${searchId}`)
        if (!response.ok) {
          if (response.status === 404) {
            router.push('/investments')
            return
          }
          throw new Error('Failed to fetch search')
        }
        const search = await response.json()
        setFormData({
          name: search.name || '',
          centerLat: search.centerLat?.toString() || '',
          centerLng: search.centerLng?.toString() || '',
          radiusMiles: search.radiusMiles?.toString() || '50',
          minPrice: search.minPrice?.toString() || '',
          maxPrice: search.maxPrice?.toString() || '',
          nearUniversity: search.nearUniversity || false,
          nearHospital: search.nearHospital || false,
          nearCommercial: search.nearCommercial || false,
          alertEnabled: search.alertEnabled ?? true,
        })
      } catch (err) {
        console.error('Error fetching search:', err)
        setError('Failed to load search data')
      } finally {
        setFetching(false)
      }
    }

    fetchSearch()
  }, [searchId, router])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const response = await fetch(`/api/investments/saved-searches/${searchId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: formData.name,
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
        const result = await response.json()
        setError(result.error || 'Failed to update search')
      }
    } catch (err) {
      console.error('Error updating search:', err)
      setError('Failed to update search')
    } finally {
      setLoading(false)
    }
  }

  const handleDelete = async () => {
    setDeleting(true)
    setError(null)

    try {
      const response = await fetch(`/api/investments/saved-searches/${searchId}`, {
        method: 'DELETE',
      })

      if (response.ok) {
        router.push('/investments')
      } else {
        const result = await response.json()
        setError(result.error || 'Failed to delete search')
        setDeleting(false)
      }
    } catch (err) {
      console.error('Error deleting search:', err)
      setError('Failed to delete search')
      setDeleting(false)
    }
  }

  if (fetching) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/investments">
            <Button variant="ghost" size="icon">
              <ArrowLeft className="h-5 w-5" />
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Edit Search</h1>
            <p className="mt-1 text-sm text-gray-500">
              Update your investment property search criteria
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="text-red-600 hover:bg-red-50 hover:text-red-700 border-red-200"
          onClick={() => setShowDeleteConfirm(true)}
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Delete
        </Button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle className="text-red-600">Delete Search</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600">
                Are you sure you want to delete this search? All saved properties associated with this search will also be deleted.
              </p>
              {error && (
                <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
                  {error}
                </div>
              )}
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={deleting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    'Delete Search'
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {error && !showDeleteConfirm && (
        <div className="rounded-md bg-red-50 p-3 text-sm text-red-600">
          {error}
        </div>
      )}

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
                Save Changes
              </>
            )}
          </Button>
        </div>
      </form>
    </div>
  )
}
