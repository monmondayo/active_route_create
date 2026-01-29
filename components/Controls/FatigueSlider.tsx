'use client'

import { FatigueLevel } from '@/lib/types'

interface Props {
  value: FatigueLevel
  onChange: (level: FatigueLevel) => void
}

const fatigueDescriptions: Record<FatigueLevel, string> = {
  1: 'No margin (constant pace)',
  2: 'Slight margin (+25% time)',
  3: 'Moderate margin (+50% time)',
  4: 'Comfortable margin (+75% time)',
  5: 'Maximum margin (+100% time)'
}

const fatigueLabels: Record<FatigueLevel, string> = {
  1: 'None',
  2: 'Low',
  3: 'Medium',
  4: 'High',
  5: 'Max'
}

export default function FatigueSlider({ value, onChange }: Props) {
  return (
    <div className="mb-6">
      <label className="block text-sm font-medium mb-2">
        Fatigue Margin: {fatigueLabels[value]}
      </label>

      <div className="flex gap-1 mb-2">
        {([1, 2, 3, 4, 5] as FatigueLevel[]).map((level) => (
          <button
            key={level}
            onClick={() => onChange(level)}
            className={`flex-1 py-2 text-xs rounded transition-colors ${
              value === level
                ? 'bg-blue-500 text-white'
                : 'bg-gray-100 hover:bg-gray-200 text-gray-700'
            }`}
          >
            {level}
          </button>
        ))}
      </div>

      <p className="text-xs text-gray-500">
        {fatigueDescriptions[value]}
      </p>
    </div>
  )
}
