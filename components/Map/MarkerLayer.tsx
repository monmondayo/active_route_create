'use client'

import { useEffect } from 'react'
import { Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import { LatLng } from '@/lib/types'

// Fix for Leaflet default icon issue in Next.js
const icon = L.icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
})

interface Props {
  position: LatLng
  label?: string
  draggable?: boolean
  onDragEnd?: (position: LatLng) => void
}

export default function MarkerLayer({ position, label, draggable = false, onDragEnd }: Props) {
  const map = useMap()

  useEffect(() => {
    // Center map on marker when position changes
    map.setView([position.lat, position.lng], map.getZoom())
  }, [position, map])

  const handleDragEnd = (e: L.DragEndEvent) => {
    if (onDragEnd) {
      const latlng = e.target.getLatLng()
      onDragEnd({ lat: latlng.lat, lng: latlng.lng })
    }
  }

  return (
    <Marker
      position={[position.lat, position.lng]}
      icon={icon}
      draggable={draggable}
      eventHandlers={{
        dragend: handleDragEnd
      }}
    >
      {label && <Popup>{label}</Popup>}
    </Marker>
  )
}
