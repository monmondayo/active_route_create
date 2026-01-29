import { LatLng, ActivityType, OSRMRoute } from '../types'

const OSRM_BASE_URL = 'https://router.project-osrm.org'

export async function getRoute(
  waypoints: LatLng[],
  activityType: ActivityType
): Promise<OSRMRoute | null> {
  const profile = activityType === 'foot' ? 'foot' : 'bike'
  const coords = waypoints.map(w => `${w.lng},${w.lat}`).join(';')

  const url = `${OSRM_BASE_URL}/route/v1/${profile}/${coords}?overview=full&geometries=geojson`

  try {
    const response = await fetch(url)

    if (!response.ok) {
      console.error('OSRM API error:', response.status, response.statusText)
      return null
    }

    const text = await response.text()
    if (!text || text.startsWith('<')) {
      console.error('OSRM API returned non-JSON response')
      return null
    }

    const data = JSON.parse(text)

    if (data.code !== 'Ok' || !data.routes || data.routes.length === 0) {
      return null
    }

    return data.routes[0]
  } catch (error) {
    console.error('OSRM API error:', error)
    return null
  }
}

export async function getRouteWithAlternatives(
  waypoints: LatLng[],
  activityType: ActivityType
): Promise<OSRMRoute[]> {
  const profile = activityType === 'foot' ? 'foot' : 'bike'
  const coords = waypoints.map(w => `${w.lng},${w.lat}`).join(';')

  const url = `${OSRM_BASE_URL}/route/v1/${profile}/${coords}?overview=full&geometries=geojson&alternatives=true`

  try {
    const response = await fetch(url)

    if (!response.ok) {
      console.error('OSRM API error:', response.status, response.statusText)
      return []
    }

    const text = await response.text()
    if (!text || text.startsWith('<')) {
      console.error('OSRM API returned non-JSON response')
      return []
    }

    const data = JSON.parse(text)

    if (data.code !== 'Ok' || !data.routes) {
      return []
    }

    return data.routes
  } catch (error) {
    console.error('OSRM API error:', error)
    return []
  }
}
