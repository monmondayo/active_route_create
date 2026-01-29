import { v4 as uuidv4 } from 'uuid'
import { RouteSettings, GeneratedRoute, LatLng } from '../types'
import { generateCircularPoints, sortPointsByAngle } from '../utils/geoCalculations'
import { getRoute } from './osrm'
import { getPOIs } from './overpass'

// Adjust retries based on distance - fewer retries for longer routes
const getMaxRetries = (distance: number) => {
  if (distance > 50) return 2
  if (distance > 30) return 3
  return 4
}

// Skip POI lookups for long routes to speed up generation and avoid rate limiting
const shouldUsePOIs = (distance: number) => distance <= 15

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

// Check if two routes are similar (stricter check)
function areRoutesSimilar(route1: GeneratedRoute, route2: GeneratedRoute): boolean {
  // Quick check: if distances differ by more than 20%, they're different
  const distanceDiff = Math.abs(route1.distance - route2.distance) / Math.max(route1.distance, route2.distance)
  if (distanceDiff > 0.2) return false

  const coords1 = route1.geometry.coordinates
  const coords2 = route2.geometry.coordinates

  // Sample 6 points from each route for comparison
  const sampleCount = 6
  let matchCount = 0

  // Pre-sample route2 coordinates
  const step2 = Math.max(1, Math.floor(coords2.length / 30))
  const samples2: [number, number][] = []
  for (let j = 0; j < coords2.length; j += step2) {
    samples2.push(coords2[j] as [number, number])
  }

  for (let i = 0; i < sampleCount; i++) {
    const idx1 = Math.floor((i / sampleCount) * coords1.length)
    const [lng1, lat1] = coords1[idx1]

    // Check if this point is close to any point in route2
    for (const [lng2, lat2] of samples2) {
      const latDiff = Math.abs(lat1 - lat2)
      const lngDiff = Math.abs(lng1 - lng2)

      // Within ~100m
      if (latDiff < 0.001 && lngDiff < 0.001) {
        matchCount++
        break
      }
    }
  }

  // If more than 50% of sample points match, consider it a duplicate
  return matchCount / sampleCount >= 0.5
}

// Check if a route is similar to any existing routes
function isSimilarToExisting(
  newRoute: GeneratedRoute,
  existingRoutes: GeneratedRoute[]
): boolean {
  for (const existing of existingRoutes) {
    if (areRoutesSimilar(newRoute, existing)) {
      return true
    }
  }
  return false
}

// Filter out duplicate routes from an array
export function filterDuplicateRoutes(routes: GeneratedRoute[]): GeneratedRoute[] {
  const uniqueRoutes: GeneratedRoute[] = []

  for (const route of routes) {
    if (!isSimilarToExisting(route, uniqueRoutes)) {
      uniqueRoutes.push(route)
    }
  }

  return uniqueRoutes
}

export async function generateRoute(
  settings: RouteSettings
): Promise<GeneratedRoute | null> {
  const { startPoint, activityType, scenery } = settings
  const distance = calculateTargetDistance(settings)
  const maxRetries = getMaxRetries(distance)

  for (let attempt = 0; attempt < maxRetries; attempt++) {
    // Generate waypoints - skip POIs for long routes
    const useScenery = shouldUsePOIs(distance) ? scenery : 'random'
    const waypoints = await generateWaypoints(startPoint, distance, useScenery, attempt)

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
  const distance = calculateTargetDistance(settings)
  // Fewer attempts for longer routes
  const maxAttempts = distance > 50 ? 2 : distance > 30 ? 3 : 4

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const route = await generateRoute(settings)

    if (!route) continue

    // Skip duplicate check for first few routes (faster initial generation)
    if (existingRoutes.length < 2 || !isSimilarToExisting(route, existingRoutes)) {
      return route
    }

    // Minimal delay before retrying
    if (attempt < maxAttempts - 1) {
      await new Promise(resolve => setTimeout(resolve, 100))
    }
  }

  // If we can't find a unique route, return the last generated one if valid
  const fallback = await generateRoute(settings)
  return fallback
}
