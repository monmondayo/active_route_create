'use client'

import { TargetMode, ActivityType } from '@/lib/types'

interface Props {
  mode: TargetMode
  targetDistance: number
  targetDuration: number
  activityType: ActivityType
  onModeChange: (mode: TargetMode) => void
  onDistanceChange: (distance: number) => void
  onDurationChange: (duration: number) => void
}

export default function TargetModeSelector({
  mode,
  targetDistance,
  targetDuration,
  activityType,
  onModeChange,
  onDistanceChange,
  onDurationChange
}: Props) {
  // Different limits for running vs cycling
  const maxDistance = activityType === 'bicycle' ? 100 : 50
  const maxDuration = activityType === 'bicycle' ? 360 : 180 // 6 hours for cycling, 3 hours for running

  return (
    <div>
      {/* Mode Toggle */}
      <div className="flex mb-3 bg-gray-100 rounded-lg p-1">
        <button
          onClick={() => onModeChange('distance')}
          className={`flex-1 py-2 text-sm rounded-md transition-colors ${
            mode === 'distance'
              ? 'bg-white shadow text-blue-600 font-medium'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          距離
        </button>
        <button
          onClick={() => onModeChange('time')}
          className={`flex-1 py-2 text-sm rounded-md transition-colors ${
            mode === 'time'
              ? 'bg-white shadow text-blue-600 font-medium'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          時間
        </button>
      </div>

      {/* Value Input */}
      {mode === 'distance' ? (
        <div>
          <div className="text-sm text-gray-600 mb-1">
            距離: {targetDistance} km
          </div>
          <input
            type="range"
            min="1"
            max={maxDistance}
            step="1"
            value={Math.min(targetDistance, maxDistance)}
            onChange={(e) => onDistanceChange(Number(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>1 km</span>
            <span>{maxDistance} km</span>
          </div>
        </div>
      ) : (
        <div>
          <div className="text-sm text-gray-600 mb-1">
            時間: {targetDuration >= 60
              ? `${Math.floor(targetDuration / 60)}時間${targetDuration % 60 > 0 ? targetDuration % 60 + '分' : ''}`
              : `${targetDuration}分`}
          </div>
          <input
            type="range"
            min="15"
            max={maxDuration}
            step="5"
            value={Math.min(targetDuration, maxDuration)}
            onChange={(e) => onDurationChange(Number(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>15分</span>
            <span>{maxDuration >= 60 ? `${Math.floor(maxDuration / 60)}時間` : `${maxDuration}分`}</span>
          </div>
        </div>
      )}
    </div>
  )
}
