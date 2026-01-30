'use client'

import { useEffect } from 'react'
import { useMap } from 'react-leaflet'
import L from 'leaflet'
import { GeneratedRoute } from '@/lib/types'

interface Props {
  route: GeneratedRoute
  color?: string
}

export default function RouteLayer({ route, color = '#DC2626' }: Props) {
  const map = useMap()

  useEffect(() => {
    if (!route || !route.geometry) return

    // Convert GeoJSON coordinates to Leaflet format
    const coords = route.geometry.coordinates.map(
      ([lng, lat]) => [lat, lng] as [number, number]
    )

    const polyline = L.polyline(coords, {
      color,
      weight: 6,
      opacity: 0.9
    }).addTo(map)

    // Fit map to route bounds
    map.fitBounds(polyline.getBounds(), { padding: [50, 50] })

    return () => {
      map.removeLayer(polyline)
    }
  }, [route, color, map])

  return null
}
