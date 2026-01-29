import { LatLng, Scenery } from '../types'

const OVERPASS_BASE_URL = 'https://overpass-api.de/api/interpreter'

// Cache for POI results to avoid rate limiting
const poiCache = new Map<string, { data: LatLng[]; timestamp: number }>()
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

// Generate cache key based on location (rounded) and scenery
function getCacheKey(center: LatLng, radius: number, scenery: Scenery): string {
  // Round to 2 decimal places (~1km precision) for cache key
  const lat = center.lat.toFixed(2)
  const lng = center.lng.toFixed(2)
  const r = Math.round(radius / 500) * 500 // Round to nearest 500m
  return `${lat},${lng},${r},${scenery}`
}

export async function getPOIs(
  center: LatLng,
  radius: number, // meters
  scenery: Scenery
): Promise<LatLng[]> {
  if (scenery === 'random') {
    return []
  }

  // Check cache first
  const cacheKey = getCacheKey(center, radius, scenery)
  const cached = poiCache.get(cacheKey)
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data
  }

  const query = buildOverpassQuery(center, radius, scenery)

  try {
    const response = await fetch(OVERPASS_BASE_URL, {
      method: 'POST',
      body: `data=${encodeURIComponent(query)}`,
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    })

    // Check if response is OK
    if (!response.ok) {
      console.error('Overpass API error:', response.status, response.statusText)
      // Return cached data if available, even if expired
      if (cached) return cached.data
      return []
    }

    // Check content type before parsing
    const contentType = response.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      console.error('Overpass API returned non-JSON response')
      if (cached) return cached.data
      return []
    }

    const data = await response.json()
    const points = extractPoints(data)

    // Store in cache
    poiCache.set(cacheKey, { data: points, timestamp: Date.now() })

    return points
  } catch (error) {
    console.error('Overpass API error:', error)
    // Return cached data if available
    if (cached) return cached.data
    return []
  }
}

function buildOverpassQuery(
  center: LatLng,
  radius: number,
  scenery: Scenery
): string {
  let filter = ''

  switch (scenery) {
    case 'river':
      filter = `
        way["waterway"="river"](around:${radius},${center.lat},${center.lng});
        way["waterway"="stream"](around:${radius},${center.lat},${center.lng});
        way["natural"="water"](around:${radius},${center.lat},${center.lng});
      `
      break
    case 'park':
      filter = `
        way["leisure"="park"](around:${radius},${center.lat},${center.lng});
        way["landuse"="recreation_ground"](around:${radius},${center.lat},${center.lng});
        way["leisure"="garden"](around:${radius},${center.lat},${center.lng});
      `
      break
    case 'urban':
      filter = `
        way["highway"="primary"](around:${radius},${center.lat},${center.lng});
        way["highway"="secondary"](around:${radius},${center.lat},${center.lng});
        way["highway"="tertiary"](around:${radius},${center.lat},${center.lng});
      `
      break
    case 'residential':
      filter = `
        way["landuse"="residential"](around:${radius},${center.lat},${center.lng});
        way["highway"="residential"](around:${radius},${center.lat},${center.lng});
      `
      break
    default:
      return ''
  }

  return `
    [out:json][timeout:25];
    (
      ${filter}
    );
    out geom;
  `
}

function extractPoints(data: { elements?: Array<{ type: string; geometry?: Array<{ lat: number; lon: number }> }> }): LatLng[] {
  const points: LatLng[] = []

  if (!data.elements) return points

  for (const element of data.elements) {
    if (element.type === 'way' && element.geometry && element.geometry.length > 0) {
      // Get the midpoint of the way
      const midIndex = Math.floor(element.geometry.length / 2)
      if (element.geometry[midIndex]) {
        points.push({
          lat: element.geometry[midIndex].lat,
          lng: element.geometry[midIndex].lon
        })
      }
    }
  }

  return points
}
