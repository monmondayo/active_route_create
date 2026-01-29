import { LatLng } from '../types'

const NOMINATIM_BASE_URL = 'https://nominatim.openstreetmap.org'

interface NominatimResult {
  lat: string
  lon: string
  display_name: string
  address?: {
    city?: string
    town?: string
    village?: string
    suburb?: string
    neighbourhood?: string
  }
}

export async function searchAddress(query: string): Promise<NominatimResult[]> {
  const url = `${NOMINATIM_BASE_URL}/search?q=${encodeURIComponent(query)}&format=json&limit=5&countrycodes=jp`

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'RouteLoop/1.0'
      }
    })
    const data = await response.json()
    return data
  } catch (error) {
    console.error('Nominatim search error:', error)
    return []
  }
}

export async function reverseGeocode(point: LatLng): Promise<string | null> {
  const url = `${NOMINATIM_BASE_URL}/reverse?lat=${point.lat}&lon=${point.lng}&format=json`

  try {
    const response = await fetch(url, {
      headers: {
        'User-Agent': 'RouteLoop/1.0'
      }
    })
    const data = await response.json()

    if (data.display_name) {
      return data.display_name
    }
    return null
  } catch (error) {
    console.error('Nominatim reverse geocode error:', error)
    return null
  }
}

export function parseNominatimResult(result: NominatimResult): { point: LatLng; address: string } {
  return {
    point: {
      lat: parseFloat(result.lat),
      lng: parseFloat(result.lon)
    },
    address: result.display_name
  }
}
