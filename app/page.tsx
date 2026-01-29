'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { RouteSettings, GeneratedRoute, LatLng } from '@/lib/types'
import LocationInput from '@/components/Controls/LocationInput'
import ActivitySelector from '@/components/Controls/ActivitySelector'
import TargetModeSelector from '@/components/Controls/TargetModeSelector'
import SpeedInput from '@/components/Controls/SpeedInput'
import FatigueSlider from '@/components/Controls/FatigueSlider'
import ScenerySelector from '@/components/Controls/ScenerySelector'
import GenerateButton from '@/components/Controls/GenerateButton'
import CollapsibleSection from '@/components/Controls/CollapsibleSection'
import RouteStats from '@/components/RouteInfo/RouteStats'
import SaveRouteDialog from '@/components/SaveRouteDialog'
import Header from '@/components/Header'
import { generateUniqueRoute, filterDuplicateRoutes } from '@/lib/services/routeGenerator'
import { generateGoogleMapsUrl, generateGpxContent, downloadFile } from '@/lib/utils/exportRoute'

const MapContainer = dynamic(() => import('@/components/Map/MapContainer'), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-gray-100 animate-pulse" />
})

const RouteLayer = dynamic(() => import('@/components/Map/RouteLayer'), { ssr: false })
const MarkerLayer = dynamic(() => import('@/components/Map/MarkerLayer'), { ssr: false })

// Calculate how many routes to generate based on target distance
const getRouteCount = (distance: number) => {
  if (distance > 50) return 3  // Long routes: fewer options
  if (distance > 30) return 5  // Medium routes
  return 10                     // Short routes: more options
}

// Calculate target distance from settings
const calculateDistance = (settings: RouteSettings): number => {
  if (settings.targetMode === 'distance') {
    return settings.targetDistance || 5
  }
  const durationMinutes = settings.targetDuration || 60
  if (settings.activityType === 'foot') {
    return durationMinutes / settings.runningPace
  }
  return (durationMinutes / 60) * settings.cyclingSpeed
}

export default function Home() {
  const [settings, setSettings] = useState<RouteSettings>({
    startPoint: { lat: 35.6812, lng: 139.7671 }, // Tokyo Station
    targetDistance: 5,
    targetDuration: 60,
    targetMode: 'distance',
    activityType: 'foot',
    scenery: 'random',
    roadType: 'balanced',
    runningPace: 6, // 6 min/km
    cyclingSpeed: 20, // 20 km/h
    fatigueLevel: 1
  })

  const [routes, setRoutes] = useState<GeneratedRoute[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationProgress, setGenerationProgress] = useState(0)
  const [routeCount, setRouteCount] = useState(10)
  const [showSaveDialog, setShowSaveDialog] = useState(false)

  const currentRoute = routes[currentIndex] || null

  const handleGenerate = async () => {
    setIsGenerating(true)
    setGenerationProgress(0)
    setRoutes([])
    setCurrentIndex(0)

    const distance = calculateDistance(settings)
    const targetCount = getRouteCount(distance)
    setRouteCount(targetCount)

    const generatedRoutes: GeneratedRoute[] = []

    // For longer routes, generate in parallel batches
    const batchSize = distance > 30 ? 2 : 3

    for (let i = 0; i < targetCount; i += batchSize) {
      const batch = Math.min(batchSize, targetCount - i)
      const promises: Promise<GeneratedRoute | null>[] = []

      for (let j = 0; j < batch; j++) {
        promises.push(generateUniqueRoute(settings, generatedRoutes))
      }

      try {
        const results = await Promise.all(promises)
        const validResults = results.filter((r): r is GeneratedRoute => r !== null)

        // Filter duplicates within this batch and against existing routes
        const uniqueResults = filterDuplicateRoutes([...generatedRoutes, ...validResults])
        const newRoutes = uniqueResults.slice(generatedRoutes.length)

        for (const route of newRoutes) {
          generatedRoutes.push(route)
        }
        setRoutes([...generatedRoutes])
        setGenerationProgress(Math.min(i + batch, targetCount))
      } catch (error) {
        console.error('Route generation error:', error)
      }

      // Short delay between batches (reduced from 500ms)
      if (i + batch < targetCount) {
        await new Promise(resolve => setTimeout(resolve, 200))
      }
    }

    if (generatedRoutes.length === 0) {
      alert('ルートを生成できませんでした。設定を変更してお試しください。')
    }

    setIsGenerating(false)
  }

  const handlePrevRoute = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : routes.length - 1))
  }

  const handleNextRoute = () => {
    setCurrentIndex((prev) => (prev < routes.length - 1 ? prev + 1 : 0))
  }

  const handleMapClick = (point: LatLng) => {
    setSettings({
      ...settings,
      startPoint: { ...point, address: undefined }
    })
  }

  const handleMarkerDrag = (point: LatLng) => {
    setSettings({
      ...settings,
      startPoint: { ...point, address: undefined }
    })
  }

  return (
    <div className="flex flex-col h-screen">
      <Header />

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar */}
        <div className="w-96 bg-white shadow-lg overflow-y-auto p-4 flex-shrink-0">
          <h2 className="text-xl font-bold mb-4">ルート設定</h2>

          <CollapsibleSection title="スタート地点" defaultOpen={true}>
            <LocationInput
              value={settings.startPoint}
              onChange={(point) => setSettings({ ...settings, startPoint: point })}
            />
          </CollapsibleSection>

          <CollapsibleSection title="アクティビティ & ペース" defaultOpen={true}>
            <ActivitySelector
              value={settings.activityType}
              onChange={(type) => setSettings({ ...settings, activityType: type })}
            />
            <SpeedInput
              activityType={settings.activityType}
              runningPace={settings.runningPace}
              cyclingSpeed={settings.cyclingSpeed}
              onRunningPaceChange={(pace) => setSettings({ ...settings, runningPace: pace })}
              onCyclingSpeedChange={(speed) => setSettings({ ...settings, cyclingSpeed: speed })}
            />
          </CollapsibleSection>

          <CollapsibleSection title="目標設定" defaultOpen={true}>
            <TargetModeSelector
              mode={settings.targetMode}
              targetDistance={settings.targetDistance || 5}
              targetDuration={settings.targetDuration || 60}
              activityType={settings.activityType}
              onModeChange={(mode) => setSettings({ ...settings, targetMode: mode })}
              onDistanceChange={(distance) => setSettings({ ...settings, targetDistance: distance })}
              onDurationChange={(duration) => setSettings({ ...settings, targetDuration: duration })}
            />
          </CollapsibleSection>

          <CollapsibleSection title="詳細設定" defaultOpen={false}>
            <FatigueSlider
              value={settings.fatigueLevel}
              onChange={(level) => setSettings({ ...settings, fatigueLevel: level })}
            />
            <ScenerySelector
              value={settings.scenery}
              onChange={(scenery) => setSettings({ ...settings, scenery })}
            />
          </CollapsibleSection>

          <GenerateButton
            onClick={handleGenerate}
            isLoading={isGenerating}
          />

          {isGenerating && (
            <div className="mt-4">
              <div className="flex justify-between text-sm text-gray-600 mb-1">
                <span>ルート生成中...</span>
                <span>{generationProgress} / {routeCount}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(generationProgress / routeCount) * 100}%` }}
                />
              </div>
            </div>
          )}

          {routes.length > 0 && currentRoute && (
            <>
              {/* Route Navigation */}
              <div className="mt-6 flex items-center justify-between">
                <button
                  onClick={handlePrevRoute}
                  className="p-2 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors"
                  aria-label="Previous route"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                <span className="text-sm font-medium">
                  ルート {currentIndex + 1} / {routes.length}
                </span>

                <button
                  onClick={handleNextRoute}
                  className="p-2 bg-gray-100 hover:bg-gray-200 rounded-full transition-colors"
                  aria-label="Next route"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              </div>

              <RouteStats route={currentRoute} />

              <div className="mt-4 space-y-2">
                <button
                  onClick={() => setShowSaveDialog(true)}
                  className="w-full bg-green-500 hover:bg-green-600 text-white py-2 rounded transition-colors"
                >
                  ルートを保存
                </button>

                {/* Export Options */}
                <div className="pt-2 border-t">
                  <p className="text-xs text-gray-500 mb-2">エクスポート:</p>
                  <div className="flex gap-2">
                    <button
                      onClick={() => window.open(generateGoogleMapsUrl(currentRoute), '_blank')}
                      className="flex-1 bg-blue-500 hover:bg-blue-600 text-white py-2 text-sm rounded transition-colors"
                    >
                      Google Maps
                    </button>
                    <button
                      onClick={() => {
                        const gpx = generateGpxContent(currentRoute)
                        downloadFile(gpx, 'route.gpx', 'application/gpx+xml')
                      }}
                      className="flex-1 bg-gray-500 hover:bg-gray-600 text-white py-2 text-sm rounded transition-colors"
                    >
                      GPX
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Map Area */}
        <div className="flex-1 relative">
          <MapContainer center={settings.startPoint} onMapClick={handleMapClick}>
            {currentRoute && <RouteLayer route={currentRoute} />}
            <MarkerLayer
              position={settings.startPoint}
              label="スタート/ゴール"
              draggable={true}
              onDragEnd={handleMarkerDrag}
            />
          </MapContainer>
        </div>
      </div>

      {showSaveDialog && currentRoute && (
        <SaveRouteDialog
          route={currentRoute}
          onClose={() => setShowSaveDialog(false)}
        />
      )}
    </div>
  )
}
