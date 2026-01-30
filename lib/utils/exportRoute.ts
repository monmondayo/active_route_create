import { GeneratedRoute, LatLng } from '../types'

/**
 * Generate a Google Maps directions URL for the route
 * Uses actual route geometry points for more accurate reproduction
 */
export function generateGoogleMapsUrl(route: GeneratedRoute): string {
  const { startPoint } = route.settings

  // Start and end at the same point (circular route)
  const origin = `${startPoint.lat},${startPoint.lng}`
  const destination = origin

  // Extract waypoints from actual route geometry for better accuracy
  const routeCoords = route.geometry.coordinates.map(([lng, lat]) => ({ lat, lng }))

  // Select up to 9 waypoints from the actual route (Google Maps limit)
  const selectedWaypoints = selectEvenlySpacedPoints(routeCoords, 9)
  const waypointsParam = selectedWaypoints
    .map(wp => `${wp.lat.toFixed(6)},${wp.lng.toFixed(6)}`)
    .join('|')

  const travelMode = route.settings.activityType === 'foot' ? 'walking' : 'bicycling'

  let url = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=${travelMode}`

  if (waypointsParam) {
    url += `&waypoints=${encodeURIComponent(waypointsParam)}`
  }

  return url
}

/**
 * Select evenly spaced points from an array
 */
function selectEvenlySpacedPoints(points: LatLng[], maxCount: number): LatLng[] {
  if (points.length <= maxCount) {
    return points
  }

  const result: LatLng[] = []
  const step = points.length / maxCount

  for (let i = 0; i < maxCount; i++) {
    const index = Math.floor(i * step)
    result.push(points[index])
  }

  return result
}

/**
 * Export route as GPX file
 */
export function generateGpxContent(route: GeneratedRoute): string {
  const coordinates = route.geometry.coordinates
  const { startPoint } = route.settings
  const name = `RouteLoop - ${route.settings.activityType === 'foot' ? 'Running' : 'Cycling'}`

  const trackPoints = coordinates
    .map(([lng, lat]) => `      <trkpt lat="${lat}" lon="${lng}"></trkpt>`)
    .join('\n')

  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="RouteLoop"
  xmlns="http://www.topografix.com/GPX/1/1"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.topografix.com/GPX/1/1 http://www.topografix.com/GPX/1/1/gpx.xsd">
  <metadata>
    <name>${name}</name>
    <desc>Distance: ${(route.distance / 1000).toFixed(2)} km</desc>
  </metadata>
  <wpt lat="${startPoint.lat}" lon="${startPoint.lng}">
    <name>Start/Finish</name>
  </wpt>
  <trk>
    <name>${name}</name>
    <trkseg>
${trackPoints}
    </trkseg>
  </trk>
</gpx>`
}

/**
 * Download a file with the given content
 */
export function downloadFile(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

/**
 * Export route as GeoJSON
 */
export function generateGeoJsonContent(route: GeneratedRoute): string {
  return JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: {
          name: `RouteLoop Route`,
          distance: route.distance,
          duration: route.duration,
          activityType: route.settings.activityType
        },
        geometry: route.geometry
      },
      {
        type: 'Feature',
        properties: {
          name: 'Start/Finish'
        },
        geometry: {
          type: 'Point',
          coordinates: [route.settings.startPoint.lng, route.settings.startPoint.lat]
        }
      }
    ]
  }, null, 2)
}
