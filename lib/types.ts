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

export interface RouteSettings {
  startPoint: StartPoint
  targetDistance?: number
  targetDuration?: number
  activityType: ActivityType
  scenery: Scenery
  difficulty?: Difficulty
  roadType: RoadType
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
