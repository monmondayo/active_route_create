'use client'

import Link from 'next/link'
import { UserButton, useUser } from '@clerk/nextjs'

export default function Header() {
  const { isSignedIn } = useUser()

  return (
    <header className="bg-white shadow-sm border-b">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <Link href="/" className="text-2xl font-bold text-blue-600">
            RouteLoop
          </Link>

          <nav className="flex items-center gap-4">
            <Link href="/" className="text-gray-700 hover:text-blue-600 transition-colors">
              Create Route
            </Link>

            {isSignedIn && (
              <Link href="/saved" className="text-gray-700 hover:text-blue-600 transition-colors">
                Saved Routes
              </Link>
            )}

            {isSignedIn ? (
              <UserButton afterSignOutUrl="/" />
            ) : (
              <Link
                href="/sign-in"
                className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded transition-colors"
              >
                Sign In
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  )
}
