import { v4 as uuidv4 } from 'uuid'
import { RouteSettings, GeneratedRoute, LatLng } from '../types'
import { generateCircularPoints } from '../utils/geoCalculations'
import { getRoute } from './osrm'

// Route shape patterns for variety
type RouteShape = 'circle' | 'teardrop' | 'figure8' | 'triangle' | 'square'

const ROUTE_SHAPES: RouteShape[] = ['circle', 'teardrop', 'figure8', 'triangle', 'square']

/**
 * Generate all routes in parallel with different directions
 * This is the main high-speed generation function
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
    const shape = ROUTE_SHAPES[i % ROUTE_SHAPES.length]
    return generateRouteWithDirection(settings, distance, startAngle, shape)
  })

  const results = await Promise.all(promises)
  return results.filter((r): r is GeneratedRoute => r !== null)
}

/**
 * Generate a single route in a specific direction with a specific shape
 */
async function generateRouteWithDirection(
  settings: RouteSettings,
  distance: number,
  startAngle: number,
  shape: RouteShape
): Promise<GeneratedRoute | null> {
  const { startPoint, activityType } = settings
  const radius = distance / (2 * Math.PI)

  // Generate waypoints based on shape and direction
  const waypoints = generateShapedWaypoints(startPoint, radius, startAngle, shape)

  // Get route from OSRM (single call, no retry)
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
    description: generateDescription(settings, startAngle),
    createdAt: new Date()
  }
}

/**
 * Generate waypoints for different route shapes
 */
function generateShapedWaypoints(
  start: LatLng,
  radius: number,
  startAngle: number,
  shape: RouteShape
): LatLng[] {
  switch (shape) {
    case 'circle':
      return generateCircleWaypoints(start, radius, startAngle, 5)

    case 'teardrop':
      return generateTeardropWaypoints(start, radius, startAngle)

    case 'figure8':
      return generateFigure8Waypoints(start, radius, startAngle)

    case 'triangle':
      return generateCircleWaypoints(start, radius, startAngle, 3)

    case 'square':
      return generateCircleWaypoints(start, radius, startAngle, 4)

    default:
      return generateCircleWaypoints(start, radius, startAngle, 5)
  }
}

/**
 * Generate circular waypoints with randomness
 */
function generateCircleWaypoints(
  start: LatLng,
  radius: number,
  startAngle: number,
  numPoints: number
): LatLng[] {
  const points = generateCircularPoints(start, radius, numPoints, startAngle)

  // Add slight randomness for natural variation
  return points.map(p => ({
    lat: p.lat + (Math.random() - 0.5) * 0.005,
    lng: p.lng + (Math.random() - 0.5) * 0.005
  }))
}

/**
 * Generate teardrop shaped route (elongated in one direction)
 */
function generateTeardropWaypoints(
  start: LatLng,
  radius: number,
  startAngle: number
): LatLng[] {
  const points: LatLng[] = []
  const angleRad = (startAngle * Math.PI) / 180

  // Teardrop: go far in one direction, curve back
  const farPoint = offsetPoint(start, radius * 1.5, angleRad)
  const leftPoint = offsetPoint(start, radius * 0.7, angleRad + Math.PI / 2)
  const rightPoint = offsetPoint(start, radius * 0.7, angleRad - Math.PI / 2)

  points.push(leftPoint)
  points.push(farPoint)
  points.push(rightPoint)

  return points.map(p => ({
    lat: p.lat + (Math.random() - 0.5) * 0.003,
    lng: p.lng + (Math.random() - 0.5) * 0.003
  }))
}

/**
 * Generate figure-8 shaped route
 */
function generateFigure8Waypoints(
  start: LatLng,
  radius: number,
  startAngle: number
): LatLng[] {
  const points: LatLng[] = []
  const angleRad = (startAngle * Math.PI) / 180
  const smallRadius = radius * 0.6

  // First loop
  const center1 = offsetPoint(start, smallRadius, angleRad)
  points.push(offsetPoint(center1, smallRadius * 0.8, angleRad + Math.PI / 2))
  points.push(offsetPoint(center1, smallRadius * 0.8, angleRad + Math.PI))

  // Second loop (opposite direction)
  const center2 = offsetPoint(start, smallRadius, angleRad + Math.PI)
  points.push(offsetPoint(center2, smallRadius * 0.8, angleRad - Math.PI / 2))
  points.push(offsetPoint(center2, smallRadius * 0.8, angleRad))

  return points.map(p => ({
    lat: p.lat + (Math.random() - 0.5) * 0.003,
    lng: p.lng + (Math.random() - 0.5) * 0.003
  }))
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

function generateDescription(settings: RouteSettings, angle: number): string {
  const { activityType } = settings
  const activity = activityType === 'foot' ? 'ランニング' : 'サイクリング'

  // Direction based on angle
  const directions = ['北', '北東', '東', '南東', '南', '南西', '西', '北西']
  const dirIndex = Math.floor(((angle + 22.5) % 360) / 45)
  const direction = directions[dirIndex]

  return `${activity}コース（${direction}方面）`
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
  return routes // No filtering needed with direction-based generation
}

export async function generateMultipleRoutes(
  settings: RouteSettings,
  count: number = 10
): Promise<GeneratedRoute[]> {
  return generateAllRoutes(settings, count)
}
