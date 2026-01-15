'use client'

import { Bell, Search, User } from 'lucide-react'
import { useSession } from 'next-auth/react'
import Link from 'next/link'
import { Input } from '../ui/input'

export function Header() {
  const { data: session } = useSession()

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-gray-200">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Search */}
        <div className="flex-1 max-w-md lg:ml-64">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              type="search"
              placeholder="Search properties, tenants..."
              className="pl-10 bg-gray-50 border-gray-200"
            />
          </div>
        </div>

        {/* Right section */}
        <div className="flex items-center gap-4">
          {/* Notifications */}
          <Link
            href="/notifications"
            className="relative rounded-full p-2 hover:bg-gray-100 transition-colors"
          >
            <Bell className="h-5 w-5 text-gray-600" />
            <span className="absolute top-1 right-1 h-2 w-2 rounded-full bg-red-500" />
          </Link>

          {/* User menu */}
          <Link
            href="/settings"
            className="flex items-center gap-3 rounded-full p-1.5 hover:bg-gray-100 transition-colors"
          >
            {session?.user?.image ? (
              <img
                src={session.user.image}
                alt={session.user.name || 'User'}
                className="h-8 w-8 rounded-full object-cover"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100">
                <User className="h-5 w-5 text-blue-600" />
              </div>
            )}
            <span className="hidden sm:block text-sm font-medium text-gray-700">
              {session?.user?.name || session?.user?.email}
            </span>
          </Link>
        </div>
      </div>
    </header>
  )
}
