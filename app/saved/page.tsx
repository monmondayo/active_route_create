'use client'

import { useEffect, useState } from 'react'
import { useUser } from '@clerk/nextjs'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import Header from '@/components/Header'
import { SavedRoute } from '@/lib/db/schema'
import { generateGoogleMapsUrl, generateGpxContent, downloadFile } from '@/lib/utils/exportRoute'
import { GeneratedRoute } from '@/lib/types'

const MapContainer = dynamic(() => import('@/components/Map/MapContainer'), {
  ssr: false,
  loading: () => <div className="h-32 w-full bg-gray-100 animate-pulse rounded" />
})

const RouteLayer = dynamic(() => import('@/components/Map/RouteLayer'), { ssr: false })

interface ParsedRoute extends Omit<SavedRoute, 'geometry' | 'waypoints'> {
  geometry: GeoJSON.LineString
  waypoints: { lat: number; lng: number }[]
}

// Convert ParsedRoute to GeneratedRoute for export functions
function toGeneratedRoute(route: ParsedRoute): GeneratedRoute {
  return {
    id: route.id,
    settings: {
      startPoint: { lat: route.startLat, lng: route.startLng },
      activityType: route.activityType as 'foot' | 'bicycle',
      scenery: route.scenery as 'river' | 'park' | 'urban' | 'residential' | 'random',
      roadType: route.roadType as 'main' | 'backstreet' | 'balanced',
      targetMode: 'distance',
      runningPace: 6,
      cyclingSpeed: 20,
      fatigueLevel: 1,
    },
    geometry: route.geometry,
    distance: route.distance,
    duration: route.duration,
    waypoints: route.waypoints,
    description: route.description || '',
    createdAt: new Date(route.createdAt),
  }
}

// 日付をフォーマットする関数
function formatDate(date: Date): string {
  return new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export default function SavedRoutesPage() {
  const { isSignedIn, isLoaded } = useUser()
  const [routes, setRoutes] = useState<ParsedRoute[]>([])
  const [loading, setLoading] = useState(true)
  const [selectedRoute, setSelectedRoute] = useState<ParsedRoute | null>(null)
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null)
  const [editName, setEditName] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!isSignedIn) return

    const fetchRoutes = async () => {
      try {
        const response = await fetch('/api/routes/list')
        const data = await response.json()
        setRoutes(data)
      } catch (error) {
        console.error('Failed to fetch routes:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchRoutes()
  }, [isSignedIn])

  const handleDelete = async (id: string) => {
    if (!confirm('このルートを削除しますか？')) return

    try {
      await fetch(`/api/routes/${id}`, { method: 'DELETE' })
      setRoutes(routes.filter(r => r.id !== id))
      if (selectedRoute?.id === id) {
        setSelectedRoute(null)
      }
    } catch {
      alert('ルートの削除に失敗しました')
    }
  }

  const handleEditStart = (route: ParsedRoute, e: React.MouseEvent) => {
    e.stopPropagation()
    setEditingRouteId(route.id)
    setEditName(route.name)
    setEditDescription(route.description || '')
  }

  const handleEditCancel = () => {
    setEditingRouteId(null)
    setEditName('')
    setEditDescription('')
  }

  const handleEditSave = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation()
    if (!editName.trim()) {
      alert('ルート名を入力してください')
      return
    }

    setIsSaving(true)
    try {
      const response = await fetch(`/api/routes/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editName,
          description: editDescription,
        }),
      })

      if (response.ok) {
        setRoutes(routes.map(r =>
          r.id === id ? { ...r, name: editName, description: editDescription } : r
        ))
        if (selectedRoute?.id === id) {
          setSelectedRoute({ ...selectedRoute, name: editName, description: editDescription })
        }
        setEditingRouteId(null)
      } else {
        throw new Error('Update failed')
      }
    } catch {
      alert('ルートの更新に失敗しました')
    } finally {
      setIsSaving(false)
    }
  }

  if (!isLoaded || loading) {
    return (
      <div className="flex flex-col h-screen">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
        </div>
      </div>
    )
  }

  if (!isSignedIn) {
    return (
      <div className="flex flex-col h-screen">
        <Header />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <p className="mb-4">保存したルートを見るにはログインしてください</p>
            <Link
              href="/sign-in"
              className="bg-blue-500 text-white px-6 py-2 rounded hover:bg-blue-600 transition-colors"
            >
              ログイン
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-screen">
      <Header />

      <div className="flex flex-1 overflow-hidden">
        {/* Route List */}
        <div className="w-96 bg-white shadow-lg overflow-y-auto p-6 flex-shrink-0">
          <h1 className="text-2xl font-bold mb-6">保存したルート</h1>

          {routes.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 mb-4">保存したルートはありません</p>
              <Link
                href="/"
                className="bg-blue-500 text-white px-6 py-2 rounded inline-block hover:bg-blue-600 transition-colors"
              >
                ルートを作成
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {routes.map((route) => (
                <div
                  key={route.id}
                  className={`border rounded-lg p-4 cursor-pointer transition-all ${
                    selectedRoute?.id === route.id
                      ? 'border-blue-500 bg-blue-50'
                      : 'hover:border-gray-300'
                  }`}
                  onClick={() => setSelectedRoute(route)}
                >
                  {editingRouteId === route.id ? (
                    // 編集モード
                    <div onClick={(e) => e.stopPropagation()}>
                      <div className="mb-3">
                        <label className="block text-sm font-medium mb-1">ルート名</label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          maxLength={100}
                          className="w-full border rounded px-3 py-2 text-sm"
                          placeholder="ルート名"
                        />
                      </div>
                      <div className="mb-3">
                        <label className="block text-sm font-medium mb-1">説明</label>
                        <textarea
                          value={editDescription}
                          onChange={(e) => setEditDescription(e.target.value)}
                          maxLength={1000}
                          className="w-full border rounded px-3 py-2 text-sm"
                          placeholder="説明（任意）"
                          rows={2}
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => handleEditSave(route.id, e)}
                          disabled={isSaving}
                          className="flex-1 bg-blue-500 text-white py-1.5 rounded text-sm hover:bg-blue-600 disabled:bg-gray-300 transition-colors"
                        >
                          {isSaving ? '保存中...' : '保存'}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEditCancel()
                          }}
                          className="px-4 py-1.5 border rounded text-sm hover:bg-gray-50 transition-colors"
                        >
                          キャンセル
                        </button>
                      </div>
                    </div>
                  ) : (
                    // 表示モード
                    <>
                      <h3 className="font-bold text-lg mb-1">{route.name}</h3>
                      {route.description && (
                        <p className="text-sm text-gray-600 mb-2 line-clamp-2">{route.description}</p>
                      )}

                      <div className="text-sm space-y-1 mb-3">
                        <p>
                          <span className="text-gray-500">距離:</span>{' '}
                          {(route.distance / 1000).toFixed(2)} km
                        </p>
                        <p>
                          <span className="text-gray-500">時間:</span>{' '}
                          {Math.floor(route.duration / 60)}分
                        </p>
                        <p>
                          <span className="text-gray-500">種類:</span>{' '}
                          {route.activityType === 'foot' ? 'ランニング' : 'サイクリング'}
                        </p>
                        <p>
                          <span className="text-gray-500">保存日時:</span>{' '}
                          {formatDate(new Date(route.createdAt))}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          onClick={(e) => handleEditStart(route, e)}
                          className="text-gray-600 hover:text-gray-800 text-sm transition-colors"
                        >
                          編集
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            window.open(generateGoogleMapsUrl(toGeneratedRoute(route)), '_blank')
                          }}
                          className="text-blue-500 hover:text-blue-700 text-sm transition-colors"
                        >
                          Google Maps
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            const gpx = generateGpxContent(toGeneratedRoute(route))
                            downloadFile(gpx, `${route.name}.gpx`, 'application/gpx+xml')
                          }}
                          className="text-green-500 hover:text-green-700 text-sm transition-colors"
                        >
                          GPX
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(route.id)
                          }}
                          className="text-red-500 hover:text-red-700 text-sm transition-colors"
                        >
                          削除
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Map Area */}
        <div className="flex-1 relative">
          {selectedRoute ? (
            <MapContainer center={{ lat: selectedRoute.startLat, lng: selectedRoute.startLng }}>
              <RouteLayer
                route={{
                  id: selectedRoute.id,
                  settings: {
                    startPoint: { lat: selectedRoute.startLat, lng: selectedRoute.startLng },
                    activityType: selectedRoute.activityType as 'foot' | 'bicycle',
                    scenery: selectedRoute.scenery as 'river' | 'park' | 'urban' | 'residential' | 'random',
                    roadType: selectedRoute.roadType as 'main' | 'backstreet' | 'balanced',
                    targetMode: 'distance',
                    runningPace: 6,
                    cyclingSpeed: 20,
                    fatigueLevel: 1,
                  },
                  geometry: selectedRoute.geometry,
                  distance: selectedRoute.distance,
                  duration: selectedRoute.duration,
                  waypoints: selectedRoute.waypoints,
                  description: selectedRoute.description || '',
                  createdAt: new Date(selectedRoute.createdAt),
                }}
              />
            </MapContainer>
          ) : (
            <div className="h-full flex items-center justify-center bg-gray-100">
              <p className="text-gray-500">ルートを選択して地図に表示</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
