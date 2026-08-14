import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { savedRoutes, users } from '@/lib/db/schema'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'
import { parseNewRoute, readRouteJson, RouteValidationError } from '@/lib/validation/routes'

export const dynamic = 'force-dynamic'

export async function POST(req: NextRequest) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    // Create user if doesn't exist
    const existingUser = await db.select().from(users).where(eq(users.id, userId)).limit(1)
    if (existingUser.length === 0) {
      await db.insert(users).values({
        id: userId,
        email: '',
      })
    }

    const route = parseNewRoute(await readRouteJson(req))

    const newRoute = await db.insert(savedRoutes).values({
      id: uuidv4(),
      userId,
      name: route.name,
      description: route.description,
      activityType: route.activityType,
      scenery: route.scenery,
      difficulty: route.difficulty,
      roadType: route.roadType,
      startLat: route.startLat,
      startLng: route.startLng,
      startAddress: route.startAddress,
      distance: route.distance,
      duration: route.duration,
      elevationGain: route.elevationGain,
      geometry: JSON.stringify(route.geometry),
      waypoints: JSON.stringify(route.waypoints),
      isPublic: route.isPublic,
    }).returning()

    return NextResponse.json(newRoute[0])
  } catch (error) {
    if (error instanceof RouteValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('Failed to save route:', error)
    return NextResponse.json({ error: 'Failed to save route' }, { status: 500 })
  }
}
