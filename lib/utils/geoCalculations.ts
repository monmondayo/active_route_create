import { LatLng } from '../types'

// Convert degrees to radians
function toRad(degrees: number): number {
  return degrees * Math.PI / 180
}

// Convert radians to degrees
function toDeg(radians: number): number {
  return radians * 180 / Math.PI
}

// Calculate distance between two points using Haversine formula
export function calculateDistance(point1: LatLng, point2: LatLng): number {
  const R = 6371 // Earth's radius in km
  const dLat = toRad(point2.lat - point1.lat)
  const dLng = toRad(point2.lng - point1.lng)

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(point1.lat)) * Math.cos(toRad(point2.lat)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2)

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
  return R * c
}

// Calculate destination point given start, distance, and bearing
export function calculateDestinationPoint(
  start: LatLng,
  distance: number, // km
  bearing: number // degrees
): LatLng {
  const R = 6371
  const d = distance / R
  const brng = toRad(bearing)
  const lat1 = toRad(start.lat)
  const lng1 = toRad(start.lng)

  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(d) +
    Math.cos(lat1) * Math.sin(d) * Math.cos(brng)
  )

  const lng2 = lng1 + Math.atan2(
    Math.sin(brng) * Math.sin(d) * Math.cos(lat1),
    Math.cos(d) - Math.sin(lat1) * Math.sin(lat2)
  )

  return {
    lat: toDeg(lat2),
    lng: toDeg(lng2)
  }
}

// Generate points on a circle around a center point
export function generateCircularPoints(
  center: LatLng,
  radius: number, // km
  numPoints: number,
  startAngle: number = 0
): LatLng[] {
  const points: LatLng[] = []
  const angleStep = 360 / numPoints

  for (let i = 0; i < numPoints; i++) {
    const angle = startAngle + (i * angleStep)
    points.push(calculateDestinationPoint(center, radius, angle))
  }

  return points
}

// Sort points by angle from center for better route
export function sortPointsByAngle(center: LatLng, points: LatLng[]): LatLng[] {
  return [...points].sort((a, b) => {
    const angleA = Math.atan2(a.lat - center.lat, a.lng - center.lng)
    const angleB = Math.atan2(b.lat - center.lat, b.lng - center.lng)
    return angleA - angleB
  })
}

// Calculate bearing between two points
export function calculateBearing(from: LatLng, to: LatLng): number {
  const lat1 = toRad(from.lat)
  const lat2 = toRad(to.lat)
  const dLng = toRad(to.lng - from.lng)

  const y = Math.sin(dLng) * Math.cos(lat2)
  const x = Math.cos(lat1) * Math.sin(lat2) -
            Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng)

  return (toDeg(Math.atan2(y, x)) + 360) % 360
}
