'use client'

import { useState } from 'react'
import { useUser } from '@clerk/nextjs'
import Link from 'next/link'
import { GeneratedRoute } from '@/lib/types'

interface Props {
  route: GeneratedRoute
  onClose: () => void
  onSaved?: () => void
}

export default function SaveRouteDialog({ route, onClose, onSaved }: Props) {
  const { isSignedIn } = useUser()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async () => {
    if (!name.trim()) {
      alert('Please enter a route name')
      return
    }

    setIsSaving(true)
    try {
      const response = await fetch('/api/routes/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          activityType: route.settings.activityType,
          scenery: route.settings.scenery,
          difficulty: route.settings.difficulty,
          roadType: route.settings.roadType,
          startLat: route.settings.startPoint.lat,
          startLng: route.settings.startPoint.lng,
          startAddress: route.settings.startPoint.address,
          distance: route.distance,
          duration: route.duration,
          geometry: route.geometry,
          waypoints: route.waypoints,
        }),
      })

      if (response.ok) {
        alert('Route saved successfully!')
        onClose()
        onSaved?.()
      } else {
        throw new Error('Save failed')
      }
    } catch (error) {
      console.error('Save error:', error)
      alert('Failed to save route')
    } finally {
      setIsSaving(false)
    }
  }

  if (!isSignedIn) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999]">
        <div className="bg-white p-6 rounded-lg max-w-md mx-4 shadow-xl">
          <h2 className="text-xl font-bold mb-4">Save Route</h2>
          <p className="mb-4">Please sign in to save routes</p>
          <div className="flex gap-2">
            <Link
              href="/sign-in"
              className="flex-1 bg-blue-500 text-white text-center py-2 rounded hover:bg-blue-600 transition-colors"
            >
              Sign In
            </Link>
            <button
              onClick={onClose}
              className="px-4 py-2 border rounded hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999]">
      <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4 shadow-xl">
        <h2 className="text-xl font-bold mb-4">Save Route</h2>

        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">Route Name *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g., Morning River Run"
            className="w-full border rounded px-3 py-2"
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">Description (optional)</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Notes about this route..."
            rows={3}
            className="w-full border rounded px-3 py-2"
          />
        </div>

        <div className="mb-4 text-sm text-gray-600 bg-gray-50 p-3 rounded">
          <p>Distance: {(route.distance / 1000).toFixed(2)} km</p>
          <p>Est. Time: {Math.floor(route.duration / 60)} min</p>
          <p>Type: {route.settings.activityType === 'foot' ? 'Running' : 'Cycling'}</p>
        </div>

        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 bg-blue-500 text-white py-2 rounded hover:bg-blue-600 disabled:bg-gray-300 transition-colors"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 border rounded hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
