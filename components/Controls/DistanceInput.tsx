'use client'

interface Props {
  value: number
  onChange: (distance: number) => void
}

export default function DistanceInput({ value, onChange }: Props) {
  return (
    <div className="mb-6">
      <label className="block text-sm font-medium mb-2">
        Distance: {value} km
      </label>

      <input
        type="range"
        min="1"
        max="50"
        step="1"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer"
      />

      <div className="flex justify-between text-xs text-gray-500 mt-1">
        <span>1km</span>
        <span>50km</span>
      </div>
    </div>
  )
}
