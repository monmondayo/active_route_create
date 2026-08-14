import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@clerk/nextjs/server'
import { db } from '@/lib/db'
import { savedRoutes } from '@/lib/db/schema'
import { eq, and } from 'drizzle-orm'
import { validate as isUuid } from 'uuid'
import { parseRouteUpdate, readRouteJson, RouteValidationError } from '@/lib/validation/routes'

export const dynamic = 'force-dynamic'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Invalid route id' }, { status: 400 })
    }

    const route = await db
      .select()
      .from(savedRoutes)
      .where(and(eq(savedRoutes.id, id), eq(savedRoutes.userId, userId)))
      .limit(1)

    if (route.length === 0) {
      return NextResponse.json({ error: 'Route not found' }, { status: 404 })
    }

    const parsed = {
      ...route[0],
      geometry: JSON.parse(route[0].geometry),
      waypoints: JSON.parse(route[0].waypoints),
    }

    return NextResponse.json(parsed)
  } catch (error) {
    console.error('Failed to fetch route:', error)
    return NextResponse.json({ error: 'Failed to fetch route' }, { status: 500 })
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Invalid route id' }, { status: 400 })
    }

    await db
      .delete(savedRoutes)
      .where(and(eq(savedRoutes.id, id), eq(savedRoutes.userId, userId)))

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Failed to delete route:', error)
    return NextResponse.json({ error: 'Failed to delete route' }, { status: 500 })
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { userId } = await auth()
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    if (!isUuid(id)) {
      return NextResponse.json({ error: 'Invalid route id' }, { status: 400 })
    }
    const update = parseRouteUpdate(await readRouteJson(req))

    const updated = await db
      .update(savedRoutes)
      .set(update)
      .where(and(eq(savedRoutes.id, id), eq(savedRoutes.userId, userId)))
      .returning()

    if (updated.length === 0) {
      return NextResponse.json({ error: 'Route not found' }, { status: 404 })
    }

    return NextResponse.json(updated[0])
  } catch (error) {
    if (error instanceof RouteValidationError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error('Failed to update route:', error)
    return NextResponse.json({ error: 'Failed to update route' }, { status: 500 })
  }
}
