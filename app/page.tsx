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

export default function Home() {
  const [settings, setSettings] = useState<RouteSettings>({
    startPoint: { lat: 35.6812, lng: 139.7671 }, // Tokyo Station
    targetDistance: 5,
    activityType: 'foot',
    scenery: 'random',
    roadType: 'balanced'
  })

  const [route, setRoute] = useState<GeneratedRoute | null>(null)
  const [isGenerating, setIsGenerating] = useState(false)
  const [showSaveDialog, setShowSaveDialog] = useState(false)

  const handleGenerate = async () => {
    setIsGenerating(true)
    try {
      const newRoute = await generateRoute(settings)
      if (newRoute) {
        setRoute(newRoute)
      } else {
        alert('Failed to generate route. Please try different settings.')
      }
    } catch (error) {
      console.error('Route generation error:', error)
      alert('An error occurred while generating the route')
    } finally {
      setIsGenerating(false)
    }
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

          {route && (
            <>
              <RouteStats route={route} />

              <div className="mt-4 space-y-2">
                <button
                  onClick={handleGenerate}
                  disabled={isGenerating}
                  className="w-full bg-gray-100 hover:bg-gray-200 text-gray-800 py-2 rounded transition-colors disabled:opacity-50"
                >
                  Generate New Route
                </button>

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
            {route && <RouteLayer route={route} />}
            <MarkerLayer
              position={settings.startPoint}
              label="Start / Finish"
              draggable={true}
              onDragEnd={handleMarkerDrag}
            />
          </MapContainer>
        </div>
      </div>

      {showSaveDialog && route && (
        <SaveRouteDialog
          route={route}
          onClose={() => setShowSaveDialog(false)}
        />
      )}
    </div>
  )
}
