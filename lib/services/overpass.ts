import { LatLng, Scenery } from '../types'

const OVERPASS_BASE_URL = 'https://overpass-api.de/api/interpreter'

export async function getPOIs(
  center: LatLng,
  radius: number, // meters
  scenery: Scenery
): Promise<LatLng[]> {
  if (scenery === 'random') {
    return []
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
      return []
    }

    // Check content type before parsing
    const contentType = response.headers.get('content-type')
    if (!contentType || !contentType.includes('application/json')) {
      console.error('Overpass API returned non-JSON response')
      return []
    }

    const data = await response.json()
    return extractPoints(data)
  } catch (error) {
    console.error('Overpass API error:', error)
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
