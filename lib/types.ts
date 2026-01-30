export interface LatLng {
  lat: number
  lng: number
}

export interface StartPoint extends LatLng {
  address?: string
}

export type ActivityType = 'foot' | 'bicycle'
export type Scenery = 'river' | 'park' | 'urban' | 'residential' | 'random'
export type Difficulty = 'flat' | 'moderate' | 'challenging'
export type RoadType = 'main' | 'backstreet' | 'balanced'
export type TargetMode = 'distance' | 'time'
export type FatigueLevel = 1 | 2 | 3 | 4 | 5

export interface RouteSettings {
  startPoint: StartPoint
  targetDistance?: number // km
  targetDuration?: number // minutes
  targetMode: TargetMode
  activityType: ActivityType
  scenery: Scenery
  difficulty?: Difficulty
  roadType: RoadType
  runningPace: number // minutes per km
  cyclingSpeed: number // km/h
  fatigueLevel: FatigueLevel // 1=no fatigue, 5=high fatigue (2x time)
}

export interface GeneratedRoute {
  id: string
  settings: RouteSettings
  geometry: GeoJSON.LineString
  distance: number
  duration: number
  waypoints: LatLng[]
  elevationGain?: number
  description: string
  createdAt: Date
}

export interface OSRMRoute {
  distance: number
  duration: number
  geometry: {
    type: 'LineString'
    coordinates: [number, number][]
  }
}
