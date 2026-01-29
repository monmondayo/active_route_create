'use client'

import { GeneratedRoute, FatigueLevel } from '@/lib/types'

interface Props {
  route: GeneratedRoute
}

// Fatigue multiplier: level 1 = 1x, level 5 = 2x
const getFatigueMultiplier = (level: FatigueLevel): number => {
  const multipliers: Record<FatigueLevel, number> = {
    1: 1.0,
    2: 1.25,
    3: 1.5,
    4: 1.75,
    5: 2.0
  }
  return multipliers[level]
}

export default function RouteStats({ route }: Props) {
  const distanceKm = route.distance / 1000
  const { activityType, runningPace, cyclingSpeed, fatigueLevel } = route.settings

  // Calculate base time based on user speed settings
  let baseTimeMin: number
  if (activityType === 'foot') {
    // Running: pace is min/km
    baseTimeMin = distanceKm * runningPace
  } else {
    // Cycling: speed is km/h, convert to minutes
    baseTimeMin = (distanceKm / cyclingSpeed) * 60
  }

  // Apply fatigue multiplier
  const fatigueMultiplier = getFatigueMultiplier(fatigueLevel)
  const adjustedTimeMin = Math.round(baseTimeMin * fatigueMultiplier)

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    if (hours > 0) {
      return `${hours}h ${mins}m`
    }
    return `${minutes} min`
  }

  const formatPace = () => {
    if (activityType === 'foot') {
      const mins = Math.floor(runningPace)
      const secs = Math.round((runningPace - mins) * 60)
      return `${mins}:${secs.toString().padStart(2, '0')} /km`
    }
    return `${cyclingSpeed} km/h`
  }

  return (
    <div className="mt-6 p-4 bg-gray-50 rounded-lg">
      <h3 className="font-medium mb-3">Route Information</h3>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between">
          <span className="text-gray-600">Distance</span>
          <span className="font-medium">{distanceKm.toFixed(2)} km</span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600">Base Time</span>
          <span className="font-medium">{formatDuration(Math.round(baseTimeMin))}</span>
        </div>

        {fatigueLevel > 1 && (
          <div className="flex justify-between text-blue-600">
            <span>With Margin</span>
            <span className="font-medium">{formatDuration(adjustedTimeMin)}</span>
          </div>
        )}

        <div className="flex justify-between">
          <span className="text-gray-600">Your Pace</span>
          <span className="font-medium">{formatPace()}</span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600">Type</span>
          <span className="font-medium">
            {activityType === 'foot' ? 'Running' : 'Cycling'}
          </span>
        </div>

        <div className="flex justify-between">
          <span className="text-gray-600">Scenery</span>
          <span className="font-medium capitalize">{route.settings.scenery}</span>
        </div>
      </div>
    </div>
  )
}
