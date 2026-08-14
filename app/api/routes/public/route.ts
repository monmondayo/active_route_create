import { NextRequest, NextResponse } from 'next/server'
import { db } from '@/lib/db'
import { savedRoutes } from '@/lib/db/schema'
import { eq, desc } from 'drizzle-orm'

export const dynamic = 'force-dynamic'

function publicRoute(route: typeof savedRoutes.$inferSelect) {
  const { userId: _userId, ...safeRoute } = route
  void _userId
  return {
    ...safeRoute,
    geometry: JSON.parse(route.geometry),
    waypoints: JSON.parse(route.waypoints),
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const id = searchParams.get('id')

    if (id) {
      // Get a specific public route
      const route = await db
        .select()
        .from(savedRoutes)
        .where(eq(savedRoutes.id, id))
        .limit(1)

      if (route.length === 0 || !route[0].isPublic) {
        return NextResponse.json({ error: 'Route not found' }, { status: 404 })
      }

      return NextResponse.json(publicRoute(route[0]))
    }

    // Get all public routes
    const routes = await db
      .select()
      .from(savedRoutes)
      .where(eq(savedRoutes.isPublic, true))
      .orderBy(desc(savedRoutes.createdAt))
      .limit(50)

    const parsed = routes.map(publicRoute)

    return NextResponse.json(parsed)
  } catch (error) {
    console.error('Failed to fetch public routes:', error)
    return NextResponse.json({ error: 'Failed to fetch routes' }, { status: 500 })
  }
}
