'use client'

import { GeneratedRoute } from '@/lib/types'

interface Props {
  route: GeneratedRoute
}

export default function RouteStats({ route }: Props) {
  const distanceKm = (route.distance / 1000).toFixed(2)
  const durationMin = Math.floor(route.duration / 60)
  const durationHours = Math.floor(durationMin / 60)
  const remainingMin = durationMin % 60

  const formatDuration = () => {
    if (durationHours > 0) {
      return `${durationHours}h ${remainingMin}m`
    }
    return `${durationMin} min`
  }

  return (
    <div className="mt-6 p-4 bg-gray-50 rounded-lg">
      <h3 className="font-medium mb-3">Route Information</h3>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">Distance</span>
          <span className="font-medium">{distanceKm} km</span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600">Est. Time</span>
          <span className="font-medium">{formatDuration()}</span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600">Type</span>
          <span className="font-medium">
            {route.settings.activityType === 'foot' ? 'Running' : 'Cycling'}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600">Scenery</span>
          <span className="font-medium capitalize">{route.settings.scenery}</span>
        </div>

        {route.description && (
          <div className="pt-2 border-t mt-2">
            <p className="text-gray-600">{route.description}</p>
          </div>
        )}
      </div>
    </div>
  )
}
