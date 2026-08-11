import { v4 as uuidv4 } from 'uuid'
import { RouteSettings, GeneratedRoute, LatLng } from '../types'
import { getRoute } from './osrm'
import { calculateDestinationPoint } from '../utils/geoCalculations'

const LOOP_WAYPOINT_COUNT = 5
const ROUTE_GENERATION_CONCURRENCY = 3
const RADIUS_SCALE_CANDIDATES = [0.75, 0.55, 0.4, 0.25, 1, 1.2, 0.15]
const TARGET_TOLERANCE_RATIO = 0.06
const MIN_RADIUS_KM = 0.05

/**
 * Generate routes in small batches with different directions
 * Each route is a one-way loop that doesn't backtrack
 */
export async function generateAllRoutes(
  settings: RouteSettings,
  count: number = 10
): Promise<GeneratedRoute[]> {
  const distance = calculateTargetDistance(settings)
  const targetDistanceMeters = distance * 1000
  const angleStep = 360 / count

  const routeGenerators = Array.from({ length: count }, (_, i) => {
    const startAngle = i * angleStep
    // Alternate between clockwise and counter-clockwise for variety
    const clockwise = i % 2 === 0
    return () => generateLoopRoute(settings, distance, startAngle, clockwise)
  })

  const results: Array<GeneratedRoute | null> = []

  for (let i = 0; i < routeGenerators.length; i += ROUTE_GENERATION_CONCURRENCY) {
    const batch = routeGenerators.slice(i, i + ROUTE_GENERATION_CONCURRENCY)
    results.push(...await Promise.all(batch.map((generate) => generate())))
  }

  return results
    .filter((r): r is GeneratedRoute => r !== null)
    .sort((a, b) => (
      Math.abs(a.distance - targetDistanceMeters) - Math.abs(b.distance - targetDistanceMeters)
    ))
}

/**
 * Generate a loop route that doesn't backtrack
 * Tests multiple loop sizes and keeps the route closest to the target distance
 */
async function generateLoopRoute(
  settings: RouteSettings,
  targetDistanceKm: number,
  startAngle: number,
  clockwise: boolean
): Promise<GeneratedRoute | null> {
  const { startPoint, activityType } = settings
  const targetDistanceMeters = targetDistanceKm * 1000
  const baseRadius = calculateInitialLoopRadius(targetDistanceKm)
  let bestCandidate: {
    route: NonNullable<Awaited<ReturnType<typeof getRoute>>>
    waypoints: LatLng[]
  } | null = null

  for (const radiusScale of RADIUS_SCALE_CANDIDATES) {
    const radius = Math.max(MIN_RADIUS_KM, baseRadius * radiusScale)
    const waypoints = generateLoopWaypoints(startPoint, radius, startAngle, clockwise)
    const routePoints = [startPoint, ...waypoints, startPoint]
    const route = await getRoute(routePoints, activityType)

    if (!route) {
      continue
    }

    if (
      !bestCandidate ||
      distanceError(route.distance, targetDistanceMeters) <
        distanceError(bestCandidate.route.distance, targetDistanceMeters)
    ) {
      bestCandidate = { route, waypoints }
    }

    if (isWithinTargetTolerance(route.distance, targetDistanceMeters)) {
      break
    }
  }

  if (!bestCandidate) {
    return null
  }

  const { route, waypoints } = bestCandidate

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
  const points: LatLng[] = []
  const center = calculateDestinationPoint(start, radius, startAngle)
  const startBearingFromCenter = (startAngle + 180) % 360
  const direction = clockwise ? 1 : -1

  for (let i = 0; i < LOOP_WAYPOINT_COUNT; i++) {
    const fraction = (i + 1) / (LOOP_WAYPOINT_COUNT + 1)
    const bearing = startBearingFromCenter + direction * fraction * 360

    points.push(calculateDestinationPoint(center, radius, bearing))
  }

  return points
}

function calculateInitialLoopRadius(targetDistanceKm: number): number {
  const segmentCount = LOOP_WAYPOINT_COUNT + 1
  const regularPolygonLengthFactor = 2 * segmentCount * Math.sin(Math.PI / segmentCount)

  return Math.max(MIN_RADIUS_KM, targetDistanceKm / regularPolygonLengthFactor)
}

function distanceError(distanceMeters: number, targetDistanceMeters: number): number {
  return Math.abs(distanceMeters - targetDistanceMeters)
}

function isWithinTargetTolerance(distanceMeters: number, targetDistanceMeters: number): boolean {
  return distanceError(distanceMeters, targetDistanceMeters) <= targetDistanceMeters * TARGET_TOLERANCE_RATIO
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
  void _existingRoutes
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
