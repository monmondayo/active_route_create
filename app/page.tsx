'use client'

import { useState } from 'react'
import dynamic from 'next/dynamic'
import { RouteSettings, GeneratedRoute, LatLng } from '@/lib/types'
import LocationInput from '@/components/Controls/LocationInput'
import ActivitySelector from '@/components/Controls/ActivitySelector'
import DistanceInput from '@/components/Controls/DistanceInput'
import ScenerySelector from '@/components/Controls/ScenerySelector'
import GenerateButton from '@/components/Controls/GenerateButton'
import RouteStats from '@/components/RouteInfo/RouteStats'
import SaveRouteDialog from '@/components/SaveRouteDialog'
import Header from '@/components/Header'
import { generateRoute } from '@/lib/services/routeGenerator'

const MapContainer = dynamic(() => import('@/components/Map/MapContainer'), {
  ssr: false,
  loading: () => <div className="h-full w-full bg-gray-100 animate-pulse" />
})

const RouteLayer = dynamic(() => import('@/components/Map/RouteLayer'), { ssr: false })
const MarkerLayer = dynamic(() => import('@/components/Map/MarkerLayer'), { ssr: false })

const ROUTE_COUNT = 10

export default function Home() {
  const [settings, setSettings] = useState<RouteSettings>({
    startPoint: { lat: 35.6812, lng: 139.7671 }, // Tokyo Station
    targetDistance: 5,
    activityType: 'foot',
    scenery: 'random',
    roadType: 'balanced'
  })

  const [routes, setRoutes] = useState<GeneratedRoute[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [isGenerating, setIsGenerating] = useState(false)
  const [generationProgress, setGenerationProgress] = useState(0)
  const [showSaveDialog, setShowSaveDialog] = useState(false)

  const currentRoute = routes[currentIndex] || null

  const handleGenerate = async () => {
    setIsGenerating(true)
    setGenerationProgress(0)
    setRoutes([])
    setCurrentIndex(0)

    const generatedRoutes: GeneratedRoute[] = []

    for (let i = 0; i < ROUTE_COUNT; i++) {
      try {
        const newRoute = await generateRoute(settings)
        if (newRoute) {
          generatedRoutes.push(newRoute)
          setRoutes([...generatedRoutes])
          setGenerationProgress(i + 1)
        }
      } catch (error) {
        console.error(`Route generation error (${i + 1}):`, error)
      }
      // Rate limiting delay
      if (i < ROUTE_COUNT - 1) {
        await new Promise(resolve => setTimeout(resolve, 500))
      }
    }

    if (generatedRoutes.length === 0) {
      alert('Failed to generate routes. Please try different settings.')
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
        <div className="w-96 bg-white shadow-lg overflow-y-auto p-6 flex-shrink-0">
          <h2 className="text-2xl font-bold mb-6">Route Settings</h2>

          <LocationInput
            value={settings.startPoint}
            onChange={(point) => setSettings({ ...settings, startPoint: point })}
          />

          <ActivitySelector
            value={settings.activityType}
            onChange={(type) => setSettings({ ...settings, activityType: type })}
          />

          <DistanceInput
            value={settings.targetDistance || 5}
            onChange={(distance) => setSettings({ ...settings, targetDistance: distance })}
          />

          <ScenerySelector
            value={settings.scenery}
            onChange={(scenery) => setSettings({ ...settings, scenery })}
          />

          <GenerateButton
            onClick={handleGenerate}
            isLoading={isGenerating}
          />

          {isGenerating && (
            <div className="mt-4">
              <div className="flex justify-between text-sm text-gray-600 mb-1">
                <span>Generating routes...</span>
                <span>{generationProgress} / {ROUTE_COUNT}</span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2">
                <div
                  className="bg-blue-500 h-2 rounded-full transition-all duration-300"
                  style={{ width: `${(generationProgress / ROUTE_COUNT) * 100}%` }}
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
                  Route {currentIndex + 1} / {routes.length}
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

              <div className="mt-4">
                <button
                  onClick={() => setShowSaveDialog(true)}
                  className="w-full bg-green-500 hover:bg-green-600 text-white py-2 rounded transition-colors"
                >
                  Save Route
                </button>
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
              label="Start / Finish"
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
