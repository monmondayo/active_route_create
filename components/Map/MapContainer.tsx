'use client'

import { useEffect } from 'react'
import { MapContainer as LeafletMap, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import { LatLng } from '@/lib/types'
import 'leaflet/dist/leaflet.css'

interface Props {
  center: LatLng
  zoom?: number
  children?: React.ReactNode
  onMapClick?: (point: LatLng) => void
}

function SetViewOnChange({ center }: { center: LatLng }) {
  const map = useMap()
  useEffect(() => {
    // Preserve current zoom level when center changes
    map.setView([center.lat, center.lng], map.getZoom())
  }, [center, map])
  return null
}

function MapClickHandler({ onMapClick }: { onMapClick?: (point: LatLng) => void }) {
  useMapEvents({
    click: (e) => {
      if (onMapClick) {
        onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng })
      }
    }
  })
  return null
}

export default function MapContainer({ center, zoom = 13, children, onMapClick }: Props) {
  return (
    <LeafletMap
      center={[center.lat, center.lng]}
      zoom={zoom}
      className="h-full w-full"
      zoomControl={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <SetViewOnChange center={center} />
      <MapClickHandler onMapClick={onMapClick} />
      {children}
    </LeafletMap>
  )
}
