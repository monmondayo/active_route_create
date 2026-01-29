'use client'

import { TargetMode } from '@/lib/types'

interface Props {
  mode: TargetMode
  targetDistance: number
  targetDuration: number
  onModeChange: (mode: TargetMode) => void
  onDistanceChange: (distance: number) => void
  onDurationChange: (duration: number) => void
}

export default function TargetModeSelector({
  mode,
  targetDistance,
  targetDuration,
  onModeChange,
  onDistanceChange,
  onDurationChange
}: Props) {
  return (
    <div className="mb-6">
      <label className="block text-sm font-medium mb-2">Target</label>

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
          Distance
        </button>
        <button
          onClick={() => onModeChange('time')}
          className={`flex-1 py-2 text-sm rounded-md transition-colors ${
            mode === 'time'
              ? 'bg-white shadow text-blue-600 font-medium'
              : 'text-gray-600 hover:text-gray-800'
          }`}
        >
          Time
        </button>
      </div>

      {/* Value Input */}
      {mode === 'distance' ? (
        <div>
          <div className="text-sm text-gray-600 mb-1">
            Distance: {targetDistance} km
          </div>
          <input
            type="range"
            min="1"
            max="50"
            step="1"
            value={targetDistance}
            onChange={(e) => onDistanceChange(Number(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>1 km</span>
            <span>50 km</span>
          </div>
        </div>
      ) : (
        <div>
          <div className="text-sm text-gray-600 mb-1">
            Duration: {targetDuration >= 60
              ? `${Math.floor(targetDuration / 60)}h ${targetDuration % 60}m`
              : `${targetDuration} min`}
          </div>
          <input
            type="range"
            min="15"
            max="180"
            step="5"
            value={targetDuration}
            onChange={(e) => onDurationChange(Number(e.target.value))}
            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
          />
          <div className="flex justify-between text-xs text-gray-500 mt-1">
            <span>15 min</span>
            <span>3 hours</span>
          </div>
        </div>
      )}
    </div>
  )
}
