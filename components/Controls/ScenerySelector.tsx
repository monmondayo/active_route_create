'use client'

import { Scenery } from '@/lib/types'

interface Props {
  value: Scenery
  onChange: (scenery: Scenery) => void
}

const options: { value: Scenery; label: string }[] = [
  { value: 'river', label: '川沿い' },
  { value: 'park', label: '公園' },
  { value: 'urban', label: '市街地' },
  { value: 'residential', label: '住宅街' },
  { value: 'random', label: 'おまかせ' },
]

export default function ScenerySelector({ value, onChange }: Props) {
  return (
    <div>
      <label className="block text-sm font-medium mb-2">ルートの種類</label>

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
