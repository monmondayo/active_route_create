import { v4 as uuidv4 } from 'uuid'
import { RouteSettings, GeneratedRoute, LatLng } from '../types'
import { getRoute } from './osrm'

/**
 * Generate all routes in parallel with different directions
 * Each route is a one-way loop that doesn't backtrack
 */
export async function generateAllRoutes(
  settings: RouteSettings,
  count: number = 10
): Promise<GeneratedRoute[]> {
  const distance = calculateTargetDistance(settings)
  const angleStep = 360 / count

  // Generate all routes in parallel with different starting angles
  const promises = Array.from({ length: count }, (_, i) => {
    const startAngle = i * angleStep
    // Alternate between clockwise and counter-clockwise for variety
    const clockwise = i % 2 === 0
    return generateLoopRoute(settings, distance, startAngle, clockwise)
  })

  const results = await Promise.all(promises)
  return results.filter((r): r is GeneratedRoute => r !== null)
}

/**
 * Generate a loop route that doesn't backtrack
 * Uses many waypoints in a circular pattern to ensure one-way travel
 */
async function generateLoopRoute(
  settings: RouteSettings,
  distance: number,
  startAngle: number,
  clockwise: boolean
): Promise<GeneratedRoute | null> {
  const { startPoint, activityType } = settings

  // Calculate radius for the loop
  // Circumference = 2 * PI * radius, so radius = distance / (2 * PI)
  const radius = distance / (2 * Math.PI)

  // Generate 8 waypoints for a smooth loop (no backtracking)
  const waypoints = generateLoopWaypoints(startPoint, radius, startAngle, clockwise)

  // Get route from OSRM
  const routePoints = [startPoint, ...waypoints, startPoint]
  const route = await getRoute(routePoints, activityType)

  if (!route) {
    return null
  }

  return {
    id: uuidv4(),
    settings,
    geometry: route.geometry as GeoJSON.LineString,
    distance: route.distance,
    duration: route.duration,
    waypoints,
    description: generateDescription(settings, startAngle, clockwise),
    createdAt: new Date()
  }
}

/**
 * Generate waypoints in a loop pattern
 * Points are arranged in sequence around the circle to prevent backtracking
 */
function generateLoopWaypoints(
  start: LatLng,
  radius: number,
  startAngle: number,
  clockwise: boolean
): LatLng[] {
  const numPoints = 8 // More points = smoother loop, less chance of backtracking
  const points: LatLng[] = []

  // Direction multiplier
  const direction = clockwise ? 1 : -1

  // Generate points around the circle
  for (let i = 0; i < numPoints; i++) {
    // Distribute points evenly, but skip returning to start (that's handled separately)
    const fraction = (i + 1) / (numPoints + 1)
    const angle = startAngle + direction * fraction * 360
    const angleRad = (angle * Math.PI) / 180

    // Add some variation to radius for more interesting routes
    const radiusVariation = 0.8 + Math.random() * 0.4 // 80% to 120% of radius
    const adjustedRadius = radius * radiusVariation

    const point = offsetPoint(start, adjustedRadius, angleRad)

    // Add slight randomness to position
    points.push({
      lat: point.lat + (Math.random() - 0.5) * 0.002,
      lng: point.lng + (Math.random() - 0.5) * 0.002
    })
  }

  return points
}

/**
 * Offset a point by distance and angle
 */
function offsetPoint(point: LatLng, distanceKm: number, angleRad: number): LatLng {
  // Approximate conversion: 1 degree ≈ 111km at equator
  const latOffset = (distanceKm / 111) * Math.cos(angleRad)
  const lngOffset = (distanceKm / (111 * Math.cos(point.lat * Math.PI / 180))) * Math.sin(angleRad)

  return {
    lat: point.lat + latOffset,
    lng: point.lng + lngOffset
  }
}

function calculateTargetDistance(settings: RouteSettings): number {
  const { targetMode, targetDistance, targetDuration, activityType, runningPace, cyclingSpeed } = settings

  if (targetMode === 'distance') {
    return targetDistance || 5
  }

  const durationMinutes = targetDuration || 60

  if (activityType === 'foot') {
    return durationMinutes / runningPace
  } else {
    return (durationMinutes / 60) * cyclingSpeed
  }
}

function generateDescription(settings: RouteSettings, angle: number, clockwise: boolean): string {
  const { activityType } = settings
  const activity = activityType === 'foot' ? 'ランニング' : 'サイクリング'

  // Direction based on angle
  const directions = ['北', '北東', '東', '南東', '南', '南西', '西', '北西']
  const dirIndex = Math.floor(((angle + 22.5) % 360) / 45)
  const direction = directions[dirIndex]
  const rotation = clockwise ? '時計回り' : '反時計回り'

  return `${activity}コース（${direction}方面・${rotation}）`
}

// Legacy exports for compatibility
export async function generateRoute(settings: RouteSettings): Promise<GeneratedRoute | null> {
  const routes = await generateAllRoutes(settings, 1)
  return routes[0] || null
}

export async function generateUniqueRoute(
  settings: RouteSettings,
  _existingRoutes: GeneratedRoute[]
): Promise<GeneratedRoute | null> {
  return generateRoute(settings)
}

export function filterDuplicateRoutes(routes: GeneratedRoute[]): GeneratedRoute[] {
  return routes
}

export async function generateMultipleRoutes(
  settings: RouteSettings,
  count: number = 10
): Promise<GeneratedRoute[]> {
  return generateAllRoutes(settings, count)
}
