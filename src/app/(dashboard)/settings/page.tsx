'use client'

import { useState, useEffect } from 'react'
import { useSession } from 'next-auth/react'
import { useForm } from 'react-hook-form'
import { User, MapPin, Bell, CreditCard, Shield } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'

interface UserSettings {
  name: string
  email: string
  phone: string
  primaryAddress: string
}

export default function SettingsPage() {
  const { data: session, update } = useSession()
  const [isLoading, setIsLoading] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UserSettings>()

  useEffect(() => {
    if (session?.user) {
      fetch('/api/user/settings')
        .then((res) => res.json())
        .then((data) => {
          reset({
            name: data.name || '',
            email: data.email || '',
            phone: data.phone || '',
            primaryAddress: data.primaryAddress || '',
          })
        })
        .catch(console.error)
    }
  }, [session, reset])

  const onSubmit = async (data: UserSettings) => {
    setIsLoading(true)
    setMessage(null)

    try {
      const response = await fetch('/api/user/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result.error || 'Failed to update settings')
      }

      // Update session
      await update({ name: data.name })

      // Show success with coordinates info
      const latLng = result.primaryLat && result.primaryLng
        ? ` (${result.primaryLat.toFixed(4)}, ${result.primaryLng.toFixed(4)})`
        : ' (coordinates not found)'
      setMessage({ type: 'success', text: `Settings updated successfully${latLng}` })
    } catch {
      setMessage({ type: 'error', text: 'Failed to update settings' })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Settings</h1>
        <p className="mt-1 text-sm text-gray-500">
          Manage your account settings and preferences
        </p>
      </div>

      {message && (
        <div
          className={`rounded-md p-3 text-sm ${
            message.type === 'success'
              ? 'bg-green-50 text-green-600'
              : 'bg-red-50 text-red-600'
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Profile Settings */}
      <form onSubmit={handleSubmit(onSubmit)}>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-blue-100 p-2">
                <User className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <CardTitle>Profile</CardTitle>
                <CardDescription>
                  Your personal information
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input
              id="name"
              label="Full Name"
              placeholder="John Doe"
              {...register('name')}
            />

            <Input
              id="email"
              label="Email"
              type="email"
              disabled
              {...register('email')}
            />

            <Input
              id="phone"
              label="Phone Number"
              placeholder="(555) 123-4567"
              {...register('phone')}
            />
          </CardContent>
        </Card>

        {/* Location Settings */}
        <Card className="mt-6">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="rounded-full bg-green-100 p-2">
                <MapPin className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <CardTitle>Primary Location</CardTitle>
                <CardDescription>
                  Used for investment property feed
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <Input
              id="primaryAddress"
              label="Primary Address"
              placeholder="123 Main St, Evansville, IN 47708"
              {...register('primaryAddress')}
            />
            <p className="mt-2 text-sm text-gray-500">
              This address is used to find investment properties within a 50-mile
              radius.
            </p>
          </CardContent>
        </Card>

        <div className="flex justify-end mt-6">
          <Button type="submit" isLoading={isLoading}>
            Save Changes
          </Button>
        </div>
      </form>

      {/* Notification Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-purple-100 p-2">
              <Bell className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <CardTitle>Notifications</CardTitle>
              <CardDescription>
                Configure how you receive alerts
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Email Notifications</p>
                <p className="text-sm text-gray-500">
                  Receive emails for maintenance reminders and rent due dates
                </p>
              </div>
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                defaultChecked
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium">Investment Alerts</p>
                <p className="text-sm text-gray-500">
                  Get notified when new properties match your search criteria
                </p>
              </div>
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                defaultChecked
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Payment Settings */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-yellow-100 p-2">
              <CreditCard className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <CardTitle>Payment Integration</CardTitle>
              <CardDescription>
                Connect payment providers for rent collection
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-4 border rounded-lg">
            <div className="flex items-center gap-3">
              <div className="w-12 h-8 bg-purple-600 rounded flex items-center justify-center text-white text-xs font-bold">
                Stripe
              </div>
              <div>
                <p className="font-medium">Stripe</p>
                <p className="text-sm text-gray-500">Accept online payments</p>
              </div>
            </div>
            <Button variant="outline" size="sm">
              Configure
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Security */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="rounded-full bg-red-100 p-2">
              <Shield className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <CardTitle>Security</CardTitle>
              <CardDescription>
                Manage your account security
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Button variant="outline">Change Password</Button>
            <p className="text-sm text-gray-500">
              Last password change: Never
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
