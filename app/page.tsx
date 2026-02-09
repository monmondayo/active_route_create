'use client'

import { useState, useEffect, useRef } from 'react'
import dynamic from 'next/dynamic'
import { useUser } from '@clerk/nextjs'
import { domToPng } from 'modern-screenshot'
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
import SaveRouteDialog, { getPendingRoute, clearPendingRoute } from '@/components/SaveRouteDialog'
import Header from '@/components/Header'
import { generateAllRoutes } from '@/lib/services/routeGenerator'
import { generateGoogleMapsUrl, generateGpxContent, downloadFile } from '@/lib/utils/exportRoute'
import { simplifyRoute } from '@/lib/utils/routeSimplifier'

const MapContainer = dynamic(() => import('@/components/Map/MapContainer'), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-gray-100 animate-pulse" />
})

const RouteLayer = dynamic(() => import('@/components/Map/RouteLayer'), { ssr: false })
const MarkerLayer = dynamic(() => import('@/components/Map/MarkerLayer'), { ssr: false })
const RouteOverlay = dynamic(() => import('@/components/Map/RouteOverlay'), { ssr: false })

export default function Home() {
  const { isSignedIn, isLoaded } = useUser()
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false)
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
  const [isSavingPendingRoute, setIsSavingPendingRoute] = useState(false)
  const [isSimplifying, setIsSimplifying] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const mapAreaRef = useRef<HTMLDivElement>(null)

  const currentRoute = routes[currentIndex] || null

  // ログイン後に保留中のルートを自動保存
  useEffect(() => {
    const savePendingRouteData = async () => {
      if (!isLoaded || !isSignedIn || isSavingPendingRoute) return

      const pendingData = getPendingRoute()
      if (!pendingData) return

      setIsSavingPendingRoute(true)
      try {
        const { name, description, route } = pendingData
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
          clearPendingRoute()
          alert(`ルート「${name}」を保存しました`)
        } else {
          throw new Error('Save failed')
        }
      } catch (error) {
        console.error('Pending route save error:', error)
        alert('ルートの保存に失敗しました。もう一度お試しください。')
        clearPendingRoute()
      } finally {
        setIsSavingPendingRoute(false)
      }
    }

    savePendingRouteData()
  }, [isLoaded, isSignedIn, isSavingPendingRoute])

  const handleGenerate = async () => {
    setIsGenerating(true)
    setGenerationProgress(0)
    setRoutes([])
    setCurrentIndex(0)

    const targetCount = 10
    setRouteCount(targetCount)

    try {
      // Generate all 10 routes in parallel (single call)
      const generatedRoutes = await generateAllRoutes(settings, targetCount)
      setRoutes(generatedRoutes)
      setGenerationProgress(generatedRoutes.length)

      if (generatedRoutes.length === 0) {
        alert('ルートを生成できませんでした。設定を変更してお試しください。')
      } else {
        setMobileSheetOpen(false)
      }
    } catch (error) {
      console.error('Route generation error:', error)
      alert('ルート生成中にエラーが発生しました。')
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

  const handleSimplifyRoute = async () => {
    if (!currentRoute || isSimplifying) return

    setIsSimplifying(true)
    try {
      const simplified = await simplifyRoute(currentRoute)
      const newRoutes = [...routes]
      newRoutes[currentIndex] = simplified
      setRoutes(newRoutes)
    } catch (error) {
      console.error('Route simplification error:', error)
      alert('ルートの単純化に失敗しました')
    } finally {
      setIsSimplifying(false)
    }
  }

  const handleExportImage = async () => {
    if (!mapAreaRef.current || !currentRoute || isExporting) return

    setIsExporting(true)
    try {
      const dataUrl = await domToPng(mapAreaRef.current, {
        scale: 2,
        backgroundColor: '#ffffff',
      })

      // Download the image
      const link = document.createElement('a')
      link.href = dataUrl
      const distanceKm = (currentRoute.distance / 1000).toFixed(1)
      link.download = `route-${distanceKm}km.png`
      link.click()
    } catch (error) {
      console.error('Image export error:', error)
      alert('画像の出力に失敗しました')
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="flex flex-col h-screen">
      <Header />

      <div className="flex flex-1 overflow-hidden relative">
        {/* Desktop Sidebar */}
        <div className="hidden md:block w-96 bg-white shadow-lg overflow-y-auto p-4 flex-shrink-0">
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
                  onClick={handleSimplifyRoute}
                  disabled={isSimplifying}
                  className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white py-2 rounded transition-colors"
                >
                  {isSimplifying ? '単純化中...' : 'ルートを単純化'}
                </button>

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
                  <button
                    onClick={handleExportImage}
                    disabled={isExporting}
                    className="w-full mt-2 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-300 text-white py-2 text-sm rounded transition-colors"
                  >
                    {isExporting ? '出力中...' : '画像として保存'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Map Area */}
        <div className="flex-1 relative" ref={mapAreaRef}>
          <MapContainer center={settings.startPoint} onMapClick={handleMapClick}>
            {currentRoute && <RouteLayer route={currentRoute} />}
            <MarkerLayer
              position={settings.startPoint}
              label="スタート/ゴール"
              draggable={true}
              onDragEnd={handleMarkerDrag}
            />
          </MapContainer>
          {currentRoute && <RouteOverlay route={currentRoute} />}

          {/* Mobile: Settings toggle button */}
          <button
            onClick={() => setMobileSheetOpen(!mobileSheetOpen)}
            className="md:hidden absolute top-4 right-4 z-[1000] bg-white shadow-lg rounded-full w-12 h-12 flex items-center justify-center text-gray-700 active:bg-gray-100"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileSheetOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
              )}
            </svg>
          </button>
        </div>

        {/* Mobile: Bottom sheet overlay */}
        {mobileSheetOpen && (
          <div
            className="md:hidden fixed inset-0 bg-black/30 z-[1100]"
            onClick={() => setMobileSheetOpen(false)}
          />
        )}
        <div className={`
          md:hidden fixed bottom-0 left-0 right-0 z-[1200] bg-white rounded-t-2xl shadow-2xl
          transition-transform duration-300 ease-in-out
          ${mobileSheetOpen ? 'translate-y-0' : 'translate-y-full'}
        `}
          style={{ maxHeight: '50vh' }}
        >
          {/* Drag handle */}
          <div className="flex justify-center pt-3 pb-2">
            <div className="w-10 h-1 bg-gray-300 rounded-full" />
          </div>
          <div className="overflow-y-auto px-4 pb-6" style={{ maxHeight: 'calc(50vh - 20px)' }}>
            <h2 className="text-lg font-bold mb-3">ルート設定</h2>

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
                    onClick={handleSimplifyRoute}
                    disabled={isSimplifying}
                    className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-orange-300 text-white py-2 rounded transition-colors"
                  >
                    {isSimplifying ? '単純化中...' : 'ルートを単純化'}
                  </button>
                  <button
                    onClick={() => setShowSaveDialog(true)}
                    className="w-full bg-green-500 hover:bg-green-600 text-white py-2 rounded transition-colors"
                  >
                    ルートを保存
                  </button>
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
                    <button
                      onClick={handleExportImage}
                      disabled={isExporting}
                      className="w-full mt-2 bg-purple-500 hover:bg-purple-600 disabled:bg-purple-300 text-white py-2 text-sm rounded transition-colors"
                    >
                      {isExporting ? '出力中...' : '画像として保存'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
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
