import { GeneratedRoute, LatLng } from '@/lib/types'
import { getRoute } from '@/lib/services/osrm'

// 座標配列からウェイポイントを抽出（均等にサンプリング）
function extractWaypoints(
  coordinates: [number, number][],
  targetCount: number
): LatLng[] {
  if (coordinates.length <= targetCount) {
    return coordinates.map(([lng, lat]) => ({ lat, lng }))
  }

  const waypoints: LatLng[] = []

  // 始点を追加
  waypoints.push({
    lat: coordinates[0][1],
    lng: coordinates[0][0]
  })

  // 中間点を均等にサンプリング
  const step = (coordinates.length - 1) / (targetCount - 1)
  for (let i = 1; i < targetCount - 1; i++) {
    const index = Math.round(i * step)
    waypoints.push({
      lat: coordinates[index][1],
      lng: coordinates[index][0]
    })
  }

  // 終点を追加
  const last = coordinates[coordinates.length - 1]
  waypoints.push({ lat: last[1], lng: last[0] })

  return waypoints
}

/**
 * ルートを単純化する（OSRMで道路に沿って再ルート計算）
 * @param route 元のルート
 * @returns 単純化されたルート
 */
export async function simplifyRoute(route: GeneratedRoute): Promise<GeneratedRoute> {
  const originalCoordinates = route.geometry.coordinates as [number, number][]

  // 元の座標が少ない場合は単純化しない
  if (originalCoordinates.length < 10) {
    return { ...route }
  }

  // ウェイポイントを抽出（15点に固定）
  // OSRMの制限を考慮しつつ、ルートの形状を保持
  const waypoints = extractWaypoints(originalCoordinates, 15)

  // OSRMで再ルート計算
  try {
    const osrmRoute = await getRoute(waypoints, route.settings.activityType)

    if (!osrmRoute || !osrmRoute.geometry) {
      console.warn('OSRM route calculation failed, returning original route')
      return { ...route }
    }

    const newCoordinates = osrmRoute.geometry.coordinates as [number, number][]

    // 新しいルートが極端に短い場合は元のルートを返す
    if (osrmRoute.distance < route.distance * 0.3) {
      console.warn('Simplified route too short, returning original route')
      return { ...route }
    }

    return {
      ...route,
      geometry: {
        type: 'LineString',
        coordinates: newCoordinates
      },
      distance: osrmRoute.distance,
      duration: osrmRoute.duration,
      waypoints
    }
  } catch (error) {
    console.error('Route simplification error:', error)
    return { ...route }
  }
}
