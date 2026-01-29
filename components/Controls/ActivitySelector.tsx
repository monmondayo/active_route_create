'use client'

import { ActivityType } from '@/lib/types'

interface Props {
  value: ActivityType
  onChange: (type: ActivityType) => void
}

export default function ActivitySelector({ value, onChange }: Props) {
  return (
    <div className="mb-6">
      <label className="block text-sm font-medium mb-2">Activity</label>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => onChange('foot')}
          className={`py-3 rounded border-2 transition-colors ${
            value === 'foot'
              ? 'border-blue-500 bg-blue-50 text-blue-700'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          Running
        </button>

        <button
          onClick={() => onChange('bicycle')}
          className={`py-3 rounded border-2 transition-colors ${
            value === 'bicycle'
              ? 'border-green-500 bg-green-50 text-green-700'
              : 'border-gray-200 hover:border-gray-300'
          }`}
        >
          Cycling
        </button>
      </div>
    </div>
  )
}
