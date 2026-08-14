const MAX_REQUEST_BYTES = 512 * 1024
const MAX_ROUTE_POINTS = 20_000
const MAX_WAYPOINTS = 1_000

const activityTypes = new Set(['foot', 'bicycle'] as const)
const sceneryTypes = new Set(['river', 'park', 'urban', 'residential', 'random'] as const)
const difficultyTypes = new Set(['flat', 'moderate', 'challenging'] as const)
const roadTypes = new Set(['main', 'backstreet', 'balanced'] as const)

type ActivityType = 'foot' | 'bicycle'
type Scenery = 'river' | 'park' | 'urban' | 'residential' | 'random'
type Difficulty = 'flat' | 'moderate' | 'challenging'
type RoadType = 'main' | 'backstreet' | 'balanced'

type JsonObject = Record<string, unknown>

export class RouteValidationError extends Error {
  constructor(message: string, public readonly status = 400) {
    super(message)
  }
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function assertAllowedKeys(value: JsonObject, allowed: Set<string>) {
  const unknownKey = Object.keys(value).find((key) => !allowed.has(key))
  if (unknownKey) {
    throw new RouteValidationError(`Unknown field: ${unknownKey}`)
  }
}

function requiredString(value: unknown, field: string, maxLength: number) {
  if (typeof value !== 'string') {
    throw new RouteValidationError(`${field} must be a string`)
  }
  const trimmed = value.trim()
  if (trimmed.length === 0 || trimmed.length > maxLength) {
    throw new RouteValidationError(`${field} must be 1-${maxLength} characters`)
  }
  return trimmed
}

function optionalString(value: unknown, field: string, maxLength: number) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || value.length > maxLength) {
    throw new RouteValidationError(`${field} must be at most ${maxLength} characters`)
  }
  return value.trim()
}

function finiteNumber(value: unknown, field: string, min: number, max: number) {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) {
    throw new RouteValidationError(`${field} must be between ${min} and ${max}`)
  }
  return value
}

function enumValue<T extends string>(value: unknown, field: string, allowed: ReadonlySet<T>): T {
  if (typeof value !== 'string' || !allowed.has(value as T)) {
    throw new RouteValidationError(`${field} has an invalid value`)
  }
  return value as T
}

function coordinate(value: unknown, field: string): [number, number] {
  if (!Array.isArray(value) || value.length !== 2) {
    throw new RouteValidationError(`${field} must be a [longitude, latitude] pair`)
  }
  return [
    finiteNumber(value[0], `${field}[0]`, -180, 180),
    finiteNumber(value[1], `${field}[1]`, -90, 90),
  ]
}

function geometry(value: unknown) {
  if (!isObject(value) || value.type !== 'LineString' || !Array.isArray(value.coordinates)) {
    throw new RouteValidationError('geometry must be a GeoJSON LineString')
  }
  if (value.coordinates.length < 2 || value.coordinates.length > MAX_ROUTE_POINTS) {
    throw new RouteValidationError(`geometry must contain 2-${MAX_ROUTE_POINTS} points`)
  }
  return {
    type: 'LineString' as const,
    coordinates: value.coordinates.map((point, index) => coordinate(point, `geometry.coordinates[${index}]`)),
  }
}

function waypoints(value: unknown) {
  if (!Array.isArray(value) || value.length > MAX_WAYPOINTS) {
    throw new RouteValidationError(`waypoints must contain at most ${MAX_WAYPOINTS} points`)
  }
  return value.map((point, index) => {
    if (!isObject(point)) {
      throw new RouteValidationError(`waypoints[${index}] must be an object`)
    }
    return {
      lat: finiteNumber(point.lat, `waypoints[${index}].lat`, -90, 90),
      lng: finiteNumber(point.lng, `waypoints[${index}].lng`, -180, 180),
    }
  })
}

export async function readRouteJson(request: Request): Promise<JsonObject> {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
    throw new RouteValidationError('Content-Type must be application/json', 415)
  }

  const contentLength = Number(request.headers.get('content-length'))
  if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
    throw new RouteValidationError('Request body is too large', 413)
  }

  const text = await request.text()
  if (new TextEncoder().encode(text).byteLength > MAX_REQUEST_BYTES) {
    throw new RouteValidationError('Request body is too large', 413)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new RouteValidationError('Request body must be valid JSON')
  }
  if (!isObject(parsed)) {
    throw new RouteValidationError('Request body must be an object')
  }
  return parsed
}

export function parseNewRoute(value: JsonObject) {
  assertAllowedKeys(value, new Set([
    'name', 'description', 'activityType', 'scenery', 'difficulty', 'roadType',
    'startLat', 'startLng', 'startAddress', 'distance', 'duration', 'elevationGain',
    'geometry', 'waypoints', 'isPublic',
  ]))

  if (value.isPublic !== undefined && typeof value.isPublic !== 'boolean') {
    throw new RouteValidationError('isPublic must be a boolean')
  }

  return {
    name: requiredString(value.name, 'name', 100),
    description: optionalString(value.description, 'description', 1_000),
    activityType: enumValue<ActivityType>(value.activityType, 'activityType', activityTypes),
    scenery: enumValue<Scenery>(value.scenery, 'scenery', sceneryTypes),
    difficulty: value.difficulty === undefined || value.difficulty === null
      ? null
      : enumValue<Difficulty>(value.difficulty, 'difficulty', difficultyTypes),
    roadType: enumValue<RoadType>(value.roadType, 'roadType', roadTypes),
    startLat: finiteNumber(value.startLat, 'startLat', -90, 90),
    startLng: finiteNumber(value.startLng, 'startLng', -180, 180),
    startAddress: optionalString(value.startAddress, 'startAddress', 300),
    distance: finiteNumber(value.distance, 'distance', 1, 1_000_000),
    duration: Math.round(finiteNumber(value.duration, 'duration', 1, 604_800)),
    elevationGain: value.elevationGain === undefined || value.elevationGain === null
      ? null
      : finiteNumber(value.elevationGain, 'elevationGain', 0, 20_000),
    geometry: geometry(value.geometry),
    waypoints: waypoints(value.waypoints),
    isPublic: value.isPublic ?? false,
  }
}

export function parseRouteUpdate(value: JsonObject) {
  assertAllowedKeys(value, new Set(['name', 'description', 'isPublic']))
  if (Object.keys(value).length === 0) {
    throw new RouteValidationError('At least one field is required')
  }

  const update: { name?: string; description?: string | null; isPublic?: boolean } = {}
  if (value.name !== undefined) update.name = requiredString(value.name, 'name', 100)
  if (value.description !== undefined) {
    update.description = optionalString(value.description, 'description', 1_000)
  }
  if (value.isPublic !== undefined) {
    if (typeof value.isPublic !== 'boolean') {
      throw new RouteValidationError('isPublic must be a boolean')
    }
    update.isPublic = value.isPublic
  }
  return update
}
