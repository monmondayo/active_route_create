'use client'

import { GeneratedRoute, FatigueLevel } from '@/lib/types'

interface Props {
  route: GeneratedRoute
}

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

export default function RouteOverlay({ route }: Props) {
  const distanceKm = route.distance / 1000
  const { activityType, runningPace, cyclingSpeed, fatigueLevel } = route.settings

  // Calculate base time based on user speed settings
  let baseTimeMin: number
  if (activityType === 'foot') {
    baseTimeMin = distanceKm * runningPace
  } else {
    baseTimeMin = (distanceKm / cyclingSpeed) * 60
  }

  // Apply fatigue multiplier
  const fatigueMultiplier = getFatigueMultiplier(fatigueLevel)
  const adjustedTimeMin = Math.round(baseTimeMin * fatigueMultiplier)

  const formatDuration = (minutes: number) => {
    const hours = Math.floor(minutes / 60)
    const mins = minutes % 60
    if (hours > 0) {
      return `${hours}時間${mins}分`
    }
    return `${minutes}分`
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
    <div className="absolute bottom-4 left-4 right-4 md:right-auto bg-white/95 backdrop-blur-sm rounded-lg shadow-lg p-3 md:p-4 z-[1000] md:min-w-[200px]">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b">
        <span className="text-2xl">
          {activityType === 'foot' ? '🏃' : '🚴'}
        </span>
        <span className="font-bold text-lg">
          {activityType === 'foot' ? 'ランニング' : 'サイクリング'}
        </span>
      </div>

      <div className="space-y-2 text-sm">
        <div className="flex justify-between items-center">
          <span className="text-gray-600">距離</span>
          <span className="font-bold text-xl text-blue-600">{distanceKm.toFixed(2)} km</span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-gray-600">
            {fatigueLevel > 1 ? '予想時間' : '基本時間'}
          </span>
          <span className="font-bold text-lg">
            {formatDuration(fatigueLevel > 1 ? adjustedTimeMin : Math.round(baseTimeMin))}
          </span>
        </div>

        <div className="flex justify-between items-center">
          <span className="text-gray-600">ペース</span>
          <span className="font-medium">{formatPace()}</span>
        </div>
      </div>

      <div className="mt-3 pt-2 border-t text-xs text-gray-400 text-center">
        Active Route Create
      </div>
    </div>
  )
}
