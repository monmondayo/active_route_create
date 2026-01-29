'use client'

import { Scenery } from '@/lib/types'

interface Props {
  value: Scenery
  onChange: (scenery: Scenery) => void
}

const options: { value: Scenery; label: string }[] = [
  { value: 'river', label: 'Riverside' },
  { value: 'park', label: 'Parks' },
  { value: 'urban', label: 'Urban' },
  { value: 'residential', label: 'Residential' },
  { value: 'random', label: 'Random' },
]

export default function ScenerySelector({ value, onChange }: Props) {
  return (
    <div className="mb-6">
      <label className="block text-sm font-medium mb-2">Route Preference</label>

      <div className="grid grid-cols-2 gap-2">
        {options.map((option) => (
          <button
            key={option.value}
            onClick={() => onChange(option.value)}
            className={`py-2 px-3 rounded border-2 text-sm transition-colors ${
              value === option.value
                ? 'border-blue-500 bg-blue-50 text-blue-700'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  )
}
