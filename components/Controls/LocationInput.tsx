'use client'

import { useState } from 'react'
import { StartPoint } from '@/lib/types'
import { searchAddress, parseNominatimResult } from '@/lib/services/nominatim'

interface Props {
  value: StartPoint
  onChange: (point: StartPoint) => void
}

interface SearchResult {
  lat: string
  lon: string
  display_name: string
}

export default function LocationInput({ value, onChange }: Props) {
  const [address, setAddress] = useState(value.address || '')
  const [searchResults, setSearchResults] = useState<SearchResult[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [showResults, setShowResults] = useState(false)

  const handleSearch = async () => {
    if (!address.trim()) return

    setIsSearching(true)
    try {
      const results = await searchAddress(address)
      setSearchResults(results)
      setShowResults(true)
    } catch (error) {
      console.error('Search error:', error)
    } finally {
      setIsSearching(false)
    }
  }

  const handleSelectResult = (result: SearchResult) => {
    const parsed = parseNominatimResult(result)
    setAddress(parsed.address)
    onChange({
      ...parsed.point,
      address: parsed.address
    })
    setShowResults(false)
  }

  const handleCurrentLocation = () => {
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          onChange({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            address: '現在地'
          })
          setAddress('現在地')
        },
        (error) => {
          alert('現在地を取得できませんでした')
          console.error(error)
        }
      )
    } else {
      alert('位置情報がサポートされていません')
    }
  }

  return (
    <div>
      <div className="space-y-2">
        <div className="flex gap-2">
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="住所を入力"
            className="flex-1 border rounded px-3 py-2 text-sm"
          />
          <button
            onClick={handleSearch}
            disabled={isSearching}
            className="px-4 py-2 bg-gray-100 hover:bg-gray-200 rounded text-sm"
          >
            {isSearching ? '...' : '検索'}
          </button>
        </div>

        {showResults && searchResults.length > 0 && (
          <div className="border rounded max-h-40 overflow-y-auto">
            {searchResults.map((result, index) => (
              <button
                key={index}
                onClick={() => handleSelectResult(result)}
                className="w-full text-left px-3 py-2 text-sm hover:bg-gray-100 border-b last:border-b-0"
              >
                {result.display_name}
              </button>
            ))}
          </div>
        )}

        <button
          onClick={handleCurrentLocation}
          className="w-full bg-gray-100 hover:bg-gray-200 py-2 rounded text-sm"
        >
          現在地を使用
        </button>

        <p className="text-xs text-gray-500">
          または地図をクリックして地点を選択
        </p>
      </div>
    </div>
  )
}
