import { sql } from 'drizzle-orm'
import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core'

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull(),
  username: text('username'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
})

export const savedRoutes = sqliteTable('saved_routes', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  description: text('description'),
  activityType: text('activity_type', { enum: ['foot', 'bicycle'] }).notNull(),
  scenery: text('scenery', {
    enum: ['river', 'park', 'urban', 'residential', 'random']
  }).notNull(),
  difficulty: text('difficulty', { enum: ['flat', 'moderate', 'challenging'] }),
  roadType: text('road_type', { enum: ['main', 'backstreet', 'balanced'] }).notNull(),
  startLat: real('start_lat').notNull(),
  startLng: real('start_lng').notNull(),
  startAddress: text('start_address'),
  distance: real('distance').notNull(),
  duration: integer('duration').notNull(),
  elevationGain: real('elevation_gain'),
  geometry: text('geometry').notNull(),
  waypoints: text('waypoints').notNull(),
  isPublic: integer('is_public', { mode: 'boolean' }).default(false),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  index('user_id_idx').on(table.userId),
  index('activity_type_idx').on(table.activityType),
])

export type User = typeof users.$inferSelect
export type SavedRoute = typeof savedRoutes.$inferSelect
export type NewSavedRoute = typeof savedRoutes.$inferInsert
