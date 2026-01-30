import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { savedRoutes, users } from '@/lib/db/schema'
import { v4 as uuidv4 } from 'uuid'
import { eq } from 'drizzle-orm'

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

    const body = await req.json()

    const newRoute = await db.insert(savedRoutes).values({
      id: uuidv4(),
      userId,
      name: body.name,
      description: body.description,
      activityType: body.activityType,
      scenery: body.scenery,
      difficulty: body.difficulty,
      roadType: body.roadType,
      startLat: body.startLat,
      startLng: body.startLng,
      startAddress: body.startAddress,
      distance: body.distance,
      duration: body.duration,
      elevationGain: body.elevationGain,
      geometry: JSON.stringify(body.geometry),
      waypoints: JSON.stringify(body.waypoints),
      isPublic: body.isPublic || false,
    }).returning()

    return NextResponse.json(newRoute[0])
  } catch (error) {
    console.error('Failed to save route:', error)
    return NextResponse.json({ error: 'Failed to save route' }, { status: 500 })
  }
}
