'use client'

import { FatigueLevel } from '@/lib/types'

interface Props {
  value: FatigueLevel
  onChange: (level: FatigueLevel) => void
}

const fatigueDescriptions: Record<FatigueLevel, string> = {
  1: '余裕なし（一定ペース）',
  2: '少し余裕（+25%）',
  3: 'やや余裕（+50%）',
  4: '余裕あり（+75%）',
  5: '最大余裕（+100%）'
}

const fatigueLabels: Record<FatigueLevel, string> = {
  1: 'なし',
  2: '少',
  3: '中',
  4: '多',
  5: '最大'
}

export default function FatigueSlider({ value, onChange }: Props) {
  return (
    <div className="mb-4">
      <label className="block text-sm font-medium mb-2">
        時間余裕: {fatigueLabels[value]}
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
