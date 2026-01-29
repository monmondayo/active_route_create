import { v4 as uuidv4 } from 'uuid'
import { RouteSettings, GeneratedRoute, LatLng } from '../types'
import { generateCircularPoints, sortPointsByAngle } from '../utils/geoCalculations'
import { getRoute } from './osrm'
import { getPOIs } from './overpass'

const MAX_RETRIES = 5
const SIMILARITY_THRESHOLD = 0.15 // Routes within 15% similarity are considered duplicates

// Generate a hash from route geometry for comparison
function getRouteHash(geometry: GeoJSON.LineString): string {
  const coords = geometry.coordinates
  // Sample 10 points evenly from the route
  const sampleCount = Math.min(10, coords.length)
  const step = Math.floor(coords.length / sampleCount)
  const samples: string[] = []

  for (let i = 0; i < sampleCount; i++) {
    const [lng, lat] = coords[i * step]
    // Round to 4 decimal places (~11m precision)
    samples.push(`${lat.toFixed(4)},${lng.toFixed(4)}`)
  }

  return samples.join('|')
}

// Check if a route is similar to existing routes
function isSimilarToExisting(
  newRoute: GeneratedRoute,
  existingRoutes: GeneratedRoute[]
): boolean {
  if (existingRoutes.length === 0) return false

  const newCoords = newRoute.geometry.coordinates

  for (const existing of existingRoutes) {
    const existingCoords = existing.geometry.coordinates

    // Quick check: if distances are very different, they're not duplicates
    const distanceDiff = Math.abs(newRoute.distance - existing.distance) / existing.distance
    if (distanceDiff > 0.3) continue

    // Sample and compare coordinates
    const sampleCount = Math.min(5, newCoords.length, existingCoords.length)
    let matchCount = 0

    for (let i = 0; i < sampleCount; i++) {
      const newIdx = Math.floor((i / sampleCount) * newCoords.length)
      const [newLng, newLat] = newCoords[newIdx]

      // Check if this point is close to any point in existing route
      for (let j = 0; j < existingCoords.length; j++) {
        const [existLng, existLat] = existingCoords[j]
        const latDiff = Math.abs(newLat - existLat)
        const lngDiff = Math.abs(newLng - existLng)

        // Within ~100m
        if (latDiff < 0.001 && lngDiff < 0.001) {
          matchCount++
          break
        }
      }
    }

    // If more than 60% of sample points match, consider it a duplicate
    if (matchCount / sampleCount > 0.6) {
      return true
    }
  }

  return false
}

export async function generateRoute(
  settings: RouteSettings
): Promise<GeneratedRoute | null> {
  const { startPoint, activityType, scenery } = settings
  const distance = calculateTargetDistance(settings)

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    // Generate waypoints
    const waypoints = await generateWaypoints(startPoint, distance, scenery, attempt)

    if (waypoints.length === 0) {
      continue
    }

    // Get route from OSRM
    const routeWaypoints = [startPoint, ...waypoints, startPoint]
    const route = await getRoute(routeWaypoints, activityType)

    if (!route) {
      continue
    }

    // Check distance tolerance (within 30%)
    const routeDistanceKm = route.distance / 1000
    const tolerance = distance * 0.3

    if (Math.abs(routeDistanceKm - distance) > tolerance) {
      // Adjust and retry
      continue
    }

    return {
      id: uuidv4(),
      settings,
      geometry: route.geometry as GeoJSON.LineString,
      distance: route.distance,
      duration: route.duration,
      waypoints,
      description: generateDescription(settings),
      createdAt: new Date()
    }
  }

  // Fallback: generate a simple circular route
  return generateFallbackRoute(settings, distance)
}

async function generateWaypoints(
  start: LatLng,
  targetDistance: number,
  scenery: string,
  attempt: number
): Promise<LatLng[]> {
  // Calculate radius for circular route
  // For a circuit with N waypoints, the total distance is approximately:
  // 2 * radius * N * sin(PI/N) which is roughly 2 * PI * radius for large N
  const numPoints = Math.floor(Math.random() * 3) + 4 // 4-6 points
  const radius = targetDistance / (2 * Math.PI) * (0.8 + attempt * 0.1) // Adjust radius on retries

  if (scenery === 'random') {
    // Random circular route with variation
    const startAngle = Math.random() * 360
    const points = generateCircularPoints(start, radius, numPoints, startAngle)

    // Add some randomness to the points
    return points.map(p => ({
      lat: p.lat + (Math.random() - 0.5) * 0.01,
      lng: p.lng + (Math.random() - 0.5) * 0.01
    }))
  }

  // POI-based route
  const pois = await getPOIs(start, radius * 1000, scenery as 'river' | 'park' | 'urban' | 'residential' | 'random')

  if (pois.length < 3) {
    // Fallback to random if not enough POIs
    const startAngle = Math.random() * 360
    return generateCircularPoints(start, radius, numPoints, startAngle)
  }

  // Select random POIs and sort by angle for a circular route
  const numToSelect = Math.min(pois.length, numPoints)
  const selected = selectRandomPoints(pois, numToSelect)

  // Sort points by angle from start to create a proper loop
  return sortPointsByAngle(start, selected)
}

function selectRandomPoints(points: LatLng[], count: number): LatLng[] {
  const shuffled = [...points].sort(() => Math.random() - 0.5)
  return shuffled.slice(0, count)
}

function calculateTargetDistance(settings: RouteSettings): number {
  const { targetMode, targetDistance, targetDuration, activityType, runningPace, cyclingSpeed } = settings

  if (targetMode === 'distance') {
    return targetDistance || 5
  }

  // Time mode: calculate distance based on user's speed settings
  const durationMinutes = targetDuration || 60

  if (activityType === 'foot') {
    // Running: pace is min/km, so distance = duration / pace
    return durationMinutes / runningPace
  } else {
    // Cycling: speed is km/h, so distance = (duration/60) * speed
    return (durationMinutes / 60) * cyclingSpeed
  }
}

function generateDescription(settings: RouteSettings): string {
  const { scenery, activityType } = settings
  const activity = activityType === 'foot' ? 'Running' : 'Cycling'

  const sceneryDesc: Record<string, string> = {
    river: 'along the river',
    park: 'through parks and green spaces',
    urban: 'through the city center',
    residential: 'through residential areas',
    random: 'with varied scenery'
  }

  return `${activity} route ${sceneryDesc[scenery]}`
}

async function generateFallbackRoute(
  settings: RouteSettings,
  distance: number
): Promise<GeneratedRoute | null> {
  const { startPoint, activityType } = settings

  // Generate a simple square route
  const sideLength = distance / 4
  const radius = sideLength / Math.sqrt(2)

  const waypoints = generateCircularPoints(startPoint, radius, 4, 45)

  const route = await getRoute([startPoint, ...waypoints, startPoint], activityType)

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
    description: generateDescription(settings),
    createdAt: new Date()
  }
}

export async function generateMultipleRoutes(
  settings: RouteSettings,
  count: number = 3
): Promise<GeneratedRoute[]> {
  const routes: GeneratedRoute[] = []

  for (let i = 0; i < count; i++) {
    const route = await generateRoute(settings)
    if (route) {
      routes.push(route)
    }
    // Add delay to avoid rate limiting
    await new Promise(resolve => setTimeout(resolve, 1000))
  }

  return routes
}

// Generate a unique route that's not similar to existing routes
export async function generateUniqueRoute(
  settings: RouteSettings,
  existingRoutes: GeneratedRoute[]
): Promise<GeneratedRoute | null> {
  const maxAttempts = 5

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const route = await generateRoute(settings)

    if (!route) continue

    // Check if this route is similar to existing ones
    if (!isSimilarToExisting(route, existingRoutes)) {
      return route
    }

    // Add small delay before retrying
    await new Promise(resolve => setTimeout(resolve, 200))
  }

  // If we can't find a unique route after max attempts, return null
  return null
}
