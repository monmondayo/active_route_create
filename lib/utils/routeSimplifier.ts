import { GeneratedRoute, LatLng } from '@/lib/types'
import { getRoute } from '@/lib/services/osrm'

// 2点間の距離を計算（メートル）
function haversineDistance(p1: [number, number], p2: [number, number]): number {
  const R = 6371000 // 地球の半径（メートル）
  const lat1 = p1[1] * Math.PI / 180
  const lat2 = p2[1] * Math.PI / 180
  const deltaLat = (p2[1] - p1[1]) * Math.PI / 180
  const deltaLng = (p2[0] - p1[0]) * Math.PI / 180

  const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) *
    Math.sin(deltaLng / 2) * Math.sin(deltaLng / 2)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))

  return R * c
}

// 小さなループを検出して除去（ウェイポイント用）
function removeSmallLoopsFromWaypoints(
  points: LatLng[],
  minLoopDistance: number = 50
): LatLng[] {
  if (points.length < 4) return points

  const result: LatLng[] = [points[0]]

  for (let i = 1; i < points.length; i++) {
    for (let j = result.length - 3; j >= 0; j--) {
      const distance = haversineDistance(
        [points[i].lng, points[i].lat],
        [result[j].lng, result[j].lat]
      )
      if (distance < minLoopDistance) {
        result.splice(j + 1)
        break
      }
    }
    result.push(points[i])
  }

  return result
}

// 折り返しを検出して除去（ウェイポイント用）
function removeBacktracksFromWaypoints(
  points: LatLng[],
  backtrackThreshold: number = 30
): LatLng[] {
  if (points.length < 5) return points

  const result: LatLng[] = [points[0], points[1]]

  for (let i = 2; i < points.length; i++) {
    const current = points[i]
    const prev = result[result.length - 1]
    const prevPrev = result[result.length - 2]

    const distToPrevPrev = haversineDistance(
      [current.lng, current.lat],
      [prevPrev.lng, prevPrev.lat]
    )
    const distPrevToPrevPrev = haversineDistance(
      [prev.lng, prev.lat],
      [prevPrev.lng, prevPrev.lat]
    )

    if (distToPrevPrev < backtrackThreshold && distPrevToPrevPrev < backtrackThreshold * 2) {
      result.pop()
    }

    result.push(current)
  }

  return result
}

// 座標配列からウェイポイントを抽出（均等にサンプリング）
function extractWaypoints(
  coordinates: [number, number][],
  targetCount: number = 20
): LatLng[] {
  if (coordinates.length <= targetCount) {
    return coordinates.map(([lng, lat]) => ({ lat, lng }))
  }

  const step = Math.floor(coordinates.length / targetCount)
  const waypoints: LatLng[] = []

  for (let i = 0; i < coordinates.length; i += step) {
    waypoints.push({
      lat: coordinates[i][1],
      lng: coordinates[i][0]
    })
  }

  // 最後の点を必ず含める
  const last = coordinates[coordinates.length - 1]
  const lastWaypoint = waypoints[waypoints.length - 1]
  if (lastWaypoint.lng !== last[0] || lastWaypoint.lat !== last[1]) {
    waypoints.push({ lat: last[1], lng: last[0] })
  }

  return waypoints
}

/**
 * ルートを単純化する（OSRMで道路に沿って再ルート計算）
 * @param route 元のルート
 * @returns 単純化されたルート
 */
export async function simplifyRoute(route: GeneratedRoute): Promise<GeneratedRoute> {
  const originalCoordinates = route.geometry.coordinates as [number, number][]

  // 元の座標が2点未満の場合は新しいオブジェクトとして返す
  if (originalCoordinates.length < 2) {
    return { ...route }
  }

  // Step 1: 座標からウェイポイントを抽出（OSRMの制限を考慮して最大25点）
  let waypoints = extractWaypoints(originalCoordinates, 25)

  // Step 2: 小さなループを除去
  waypoints = removeSmallLoopsFromWaypoints(waypoints, 50)

  // Step 3: 折り返しを除去
  waypoints = removeBacktracksFromWaypoints(waypoints, 40)

  // 最低2点は必要
  if (waypoints.length < 2) {
    return { ...route }
  }

  // Step 4: OSRMで再ルート計算
  try {
    const osrmRoute = await getRoute(waypoints, route.settings.activityType)

    if (!osrmRoute || !osrmRoute.geometry) {
      // OSRMが失敗した場合は元のルートを返す
      console.warn('OSRM route calculation failed, returning original route')
      return { ...route }
    }

    const newCoordinates = osrmRoute.geometry.coordinates as [number, number][]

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
