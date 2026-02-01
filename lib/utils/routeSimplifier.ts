import { GeneratedRoute, LatLng } from '@/lib/types'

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

// 点から線分への垂直距離を計算
function perpendicularDistance(
  point: [number, number],
  lineStart: [number, number],
  lineEnd: [number, number]
): number {
  const dx = lineEnd[0] - lineStart[0]
  const dy = lineEnd[1] - lineStart[1]

  if (dx === 0 && dy === 0) {
    return haversineDistance(point, lineStart)
  }

  const t = Math.max(0, Math.min(1,
    ((point[0] - lineStart[0]) * dx + (point[1] - lineStart[1]) * dy) / (dx * dx + dy * dy)
  ))

  const nearestPoint: [number, number] = [
    lineStart[0] + t * dx,
    lineStart[1] + t * dy
  ]

  return haversineDistance(point, nearestPoint)
}

// Ramer-Douglas-Peucker アルゴリズム（円形ルート対応）
function rdpSimplify(
  points: [number, number][],
  epsilon: number
): [number, number][] {
  if (points.length < 3) return points

  // 始点と終点が近い（円形ルート）かチェック
  const startEndDistance = haversineDistance(points[0], points[points.length - 1])
  const isCircularRoute = startEndDistance < 50 // 50メートル以内なら円形ルート

  if (isCircularRoute) {
    // 円形ルートの場合は、ルートを2分割して処理
    const midIndex = Math.floor(points.length / 2)
    const firstHalf = rdpSimplifyLinear(points.slice(0, midIndex + 1), epsilon)
    const secondHalf = rdpSimplifyLinear(points.slice(midIndex), epsilon)
    return [...firstHalf.slice(0, -1), ...secondHalf]
  }

  return rdpSimplifyLinear(points, epsilon)
}

// 線形ルート用のRDPアルゴリズム
function rdpSimplifyLinear(
  points: [number, number][],
  epsilon: number
): [number, number][] {
  if (points.length < 3) return points

  let maxDistance = 0
  let maxIndex = 0

  for (let i = 1; i < points.length - 1; i++) {
    const distance = perpendicularDistance(points[i], points[0], points[points.length - 1])
    if (distance > maxDistance) {
      maxDistance = distance
      maxIndex = i
    }
  }

  if (maxDistance > epsilon) {
    const left = rdpSimplifyLinear(points.slice(0, maxIndex + 1), epsilon)
    const right = rdpSimplifyLinear(points.slice(maxIndex), epsilon)
    return [...left.slice(0, -1), ...right]
  } else {
    return [points[0], points[points.length - 1]]
  }
}

// 小さなループを検出して除去
function removeSmallLoops(
  points: [number, number][],
  minLoopDistance: number = 50 // 50メートル以内のループを検出
): [number, number][] {
  if (points.length < 4) return points

  const result: [number, number][] = [points[0]]

  for (let i = 1; i < points.length; i++) {
    // 現在の点から、過去の点（直近を除く）に近いものがあるかチェック
    let loopFound = false

    for (let j = result.length - 3; j >= 0; j--) {
      const distance = haversineDistance(points[i], result[j])
      if (distance < minLoopDistance) {
        // ループを検出：jからresult.length-1までの点を除去
        result.splice(j + 1)
        loopFound = true
        break
      }
    }

    result.push(points[i])
  }

  return result
}

// 折り返し（バックトラック）を検出して除去
function removeBacktracks(
  points: [number, number][],
  backtrackThreshold: number = 30 // 30メートル以内で戻る場合
): [number, number][] {
  if (points.length < 5) return points

  const result: [number, number][] = [points[0], points[1]]

  for (let i = 2; i < points.length; i++) {
    const current = points[i]
    const prev = result[result.length - 1]
    const prevPrev = result[result.length - 2]

    // 現在点がprevPrevに非常に近い場合、prevを除去（折り返しの可能性）
    const distToPrevPrev = haversineDistance(current, prevPrev)
    const distPrevToPrevPrev = haversineDistance(prev, prevPrev)

    if (distToPrevPrev < backtrackThreshold && distPrevToPrevPrev < backtrackThreshold * 2) {
      // 折り返しを検出：前の点を除去
      result.pop()
    }

    result.push(current)
  }

  return result
}

// 連続する非常に近い点を除去
function removeDuplicatePoints(
  points: [number, number][],
  minDistance: number = 5 // 5メートル未満の点を統合
): [number, number][] {
  if (points.length < 2) return points

  const result: [number, number][] = [points[0]]

  for (let i = 1; i < points.length; i++) {
    const distance = haversineDistance(points[i], result[result.length - 1])
    if (distance >= minDistance) {
      result.push(points[i])
    }
  }

  // 最後の点は必ず含める
  if (result.length > 1) {
    const lastOriginal = points[points.length - 1]
    const lastResult = result[result.length - 1]
    if (lastOriginal[0] !== lastResult[0] || lastOriginal[1] !== lastResult[1]) {
      result.push(lastOriginal)
    }
  }

  return result
}

// 座標配列からwaypointsを再生成
function regenerateWaypoints(
  coordinates: [number, number][],
  targetCount: number = 10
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

  // 最後の点を追加
  const last = coordinates[coordinates.length - 1]
  if (waypoints[waypoints.length - 1].lng !== last[0] ||
      waypoints[waypoints.length - 1].lat !== last[1]) {
    waypoints.push({ lat: last[1], lng: last[0] })
  }

  return waypoints
}

// 総距離を計算
function calculateTotalDistance(coordinates: [number, number][]): number {
  let total = 0
  for (let i = 1; i < coordinates.length; i++) {
    total += haversineDistance(coordinates[i - 1], coordinates[i])
  }
  return total
}

/**
 * ルートを単純化する
 * @param route 元のルート
 * @returns 単純化されたルート
 */
export function simplifyRoute(route: GeneratedRoute): GeneratedRoute {
  const originalCoordinates = route.geometry.coordinates as [number, number][]

  // 元の座標が2点未満の場合は新しいオブジェクトとして返す
  if (originalCoordinates.length < 2) {
    return { ...route }
  }

  let coordinates = [...originalCoordinates]
  let prevCoordinates = coordinates

  // Step 1: 重複点を除去
  prevCoordinates = coordinates
  coordinates = removeDuplicatePoints(coordinates, 5)
  if (coordinates.length < 2) {
    coordinates = prevCoordinates
  }

  // Step 2: 小さなループを除去
  prevCoordinates = coordinates
  coordinates = removeSmallLoops(coordinates, 40)
  if (coordinates.length < 2) {
    coordinates = prevCoordinates
  }

  // Step 3: 折り返しを除去
  prevCoordinates = coordinates
  coordinates = removeBacktracks(coordinates, 25)
  if (coordinates.length < 2) {
    coordinates = prevCoordinates
  }

  // Step 4: RDPアルゴリズムで形状を保ちながら簡略化
  prevCoordinates = coordinates
  coordinates = rdpSimplify(coordinates, 8) // 8メートルの許容誤差
  if (coordinates.length < 2) {
    coordinates = prevCoordinates
  }

  // Step 5: 最終的な重複除去
  prevCoordinates = coordinates
  coordinates = removeDuplicatePoints(coordinates, 3)
  if (coordinates.length < 2) {
    coordinates = prevCoordinates
  }

  // 最小座標数を保証（元の座標の10%以上、または最低10点）
  const minCoordinates = Math.max(10, Math.floor(originalCoordinates.length * 0.1))
  if (coordinates.length < minCoordinates) {
    // 座標が少なすぎる場合は、均等にサンプリングし直す
    const step = Math.max(1, Math.floor(originalCoordinates.length / minCoordinates))
    coordinates = []
    for (let i = 0; i < originalCoordinates.length; i += step) {
      coordinates.push(originalCoordinates[i])
    }
    // 最後の点を必ず含める
    const lastPoint = originalCoordinates[originalCoordinates.length - 1]
    if (coordinates[coordinates.length - 1][0] !== lastPoint[0] ||
        coordinates[coordinates.length - 1][1] !== lastPoint[1]) {
      coordinates.push(lastPoint)
    }
  }

  // 新しい距離を計算
  const newDistance = calculateTotalDistance(coordinates)

  // 距離が0の場合は元の距離を使用
  const finalDistance = newDistance > 0 ? newDistance : route.distance

  // 新しい所要時間を計算（元の速度を維持）
  let newDuration: number
  if (route.duration > 0 && route.distance > 0) {
    const speedRatio = route.distance / route.duration // メートル/秒
    newDuration = finalDistance / speedRatio
  } else {
    newDuration = route.duration
  }

  // waypointsを再生成
  const waypoints = regenerateWaypoints(coordinates, 10)

  return {
    ...route,
    geometry: {
      type: 'LineString',
      coordinates
    },
    distance: finalDistance,
    duration: newDuration,
    waypoints
  }
}
