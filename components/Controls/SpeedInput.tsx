'use client'

import { ActivityType } from '@/lib/types'

interface Props {
  activityType: ActivityType
  runningPace: number // min/km
  cyclingSpeed: number // km/h
  onRunningPaceChange: (pace: number) => void
  onCyclingSpeedChange: (speed: number) => void
}

export default function SpeedInput({
  activityType,
  runningPace,
  cyclingSpeed,
  onRunningPaceChange,
  onCyclingSpeedChange
}: Props) {
  if (activityType === 'foot') {
    // Running pace in min/km
    const minutes = Math.floor(runningPace)
    const seconds = Math.round((runningPace - minutes) * 60)

    return (
      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">
          Running Pace: {minutes}:{seconds.toString().padStart(2, '0')} /km
        </label>
        <input
          type="range"
          min="3"
          max="10"
          step="0.1"
          value={runningPace}
          onChange={(e) => onRunningPaceChange(Number(e.target.value))}
          className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
        />
        <div className="flex justify-between text-xs text-gray-500 mt-1">
          <span>3:00 (fast)</span>
          <span>10:00 (slow)</span>
        </div>
      </div>
    )
  }

  // Cycling speed in km/h
  return (
    <div className="mb-6">
      <label className="block text-sm font-medium mb-2">
        Cycling Speed: {cyclingSpeed} km/h
      </label>
      <input
        type="range"
        min="10"
        max="40"
        step="1"
        value={cyclingSpeed}
        onChange={(e) => onCyclingSpeedChange(Number(e.target.value))}
        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
      />
      <div className="flex justify-between text-xs text-gray-500 mt-1">
        <span>10 km/h (slow)</span>
        <span>40 km/h (fast)</span>
      </div>
    </div>
  )
}
