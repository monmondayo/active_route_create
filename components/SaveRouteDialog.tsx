'use client'

import { useState } from 'react'
import { useUser } from '@clerk/nextjs'
import { useRouter } from 'next/navigation'
import { GeneratedRoute } from '@/lib/types'

interface Props {
  route: GeneratedRoute
  onClose: () => void
  onSaved?: () => void
}

// ローカルストレージのキー
const PENDING_ROUTE_KEY = 'pendingRouteData'

// 保留中のルートデータを保存する関数
export function savePendingRoute(data: {
  name: string
  description: string
  route: GeneratedRoute
}) {
  if (typeof window !== 'undefined') {
    localStorage.setItem(PENDING_ROUTE_KEY, JSON.stringify(data))
  }
}

// 保留中のルートデータを取得する関数
export function getPendingRoute(): {
  name: string
  description: string
  route: GeneratedRoute
} | null {
  if (typeof window === 'undefined') return null
  const data = localStorage.getItem(PENDING_ROUTE_KEY)
  if (!data) return null
  try {
    return JSON.parse(data)
  } catch {
    return null
  }
}

// 保留中のルートデータを削除する関数
export function clearPendingRoute() {
  if (typeof window !== 'undefined') {
    localStorage.removeItem(PENDING_ROUTE_KEY)
  }
}

export default function SaveRouteDialog({ route, onClose, onSaved }: Props) {
  const { isSignedIn } = useUser()
  const router = useRouter()
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  const handleSave = async () => {
    if (!name.trim()) {
      alert('ルート名を入力してください')
      return
    }

    // 未ログインの場合、データを保存してログインページへ
    if (!isSignedIn) {
      savePendingRoute({ name, description, route })
      router.push('/sign-in?redirect_url=/')
      return
    }

    setIsSaving(true)
    try {
      const response = await fetch('/api/routes/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          description,
          activityType: route.settings.activityType,
          scenery: route.settings.scenery,
          difficulty: route.settings.difficulty,
          roadType: route.settings.roadType,
          startLat: route.settings.startPoint.lat,
          startLng: route.settings.startPoint.lng,
          startAddress: route.settings.startPoint.address,
          distance: route.distance,
          duration: route.duration,
          geometry: route.geometry,
          waypoints: route.waypoints,
        }),
      })

      if (response.ok) {
        alert('ルートを保存しました')
        onClose()
        onSaved?.()
      } else {
        throw new Error('Save failed')
      }
    } catch (error) {
      console.error('Save error:', error)
      alert('ルートの保存に失敗しました')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[9999]">
      <div className="bg-white p-6 rounded-lg max-w-md w-full mx-4 shadow-xl">
        <h2 className="text-xl font-bold mb-4">ルートを保存</h2>

        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">ルート名 *</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            placeholder="例: 朝の川沿いラン"
            className="w-full border rounded px-3 py-2"
          />
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium mb-1">説明（任意）</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={1000}
            placeholder="ルートについてのメモ..."
            rows={3}
            className="w-full border rounded px-3 py-2"
          />
        </div>

        <div className="mb-4 text-sm text-gray-600 bg-gray-50 p-3 rounded">
          <p>距離: {(route.distance / 1000).toFixed(2)} km</p>
          <p>予想時間: {Math.floor(route.duration / 60)}分</p>
          <p>種類: {route.settings.activityType === 'foot' ? 'ランニング' : 'サイクリング'}</p>
        </div>

        {!isSignedIn && (
          <div className="mb-4 text-sm text-amber-700 bg-amber-50 p-3 rounded border border-amber-200">
            ルートを保存するにはログインが必要です。ルート名を入力後、ログイン画面に移動します。
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 bg-blue-500 text-white py-2 rounded hover:bg-blue-600 disabled:bg-gray-300 transition-colors"
          >
            {isSaving ? '保存中...' : isSignedIn ? '保存' : 'ログインして保存'}
          </button>
          <button
            onClick={onClose}
            className="px-4 py-2 border rounded hover:bg-gray-50 transition-colors"
          >
            キャンセル
          </button>
        </div>
      </div>
    </div>
  )
}
