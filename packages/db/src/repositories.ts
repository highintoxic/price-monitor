import { eq, and } from 'drizzle-orm';
import { alertEvents, monitors, products, priceObservations, whatsappRecipients } from './schema.js';

export async function createProduct(db: any, input: typeof products.$inferInsert) {
  const [product] = await db.insert(products).values(input).returning();
  return product;
}

export async function createMonitor(db: any, input: typeof monitors.$inferInsert) {
  const [monitor] = await db.insert(monitors).values(input).returning();
  return monitor;
}

export async function getMonitorForUser(db: any, userId: string, monitorId: string) {
  const [monitor] = await db.select().from(monitors).where(and(eq(monitors.id, monitorId), eq(monitors.userId, userId)));
  return monitor ?? null;
}

export async function recordObservation(db: any, input: typeof priceObservations.$inferInsert) {
  const [observation] = await db.insert(priceObservations).values(input).returning();
  return observation;
}

export async function claimAlertEvent(db: any, input: typeof alertEvents.$inferInsert) {
  const [event] = await db.insert(alertEvents).values(input).onConflictDoNothing({ target: alertEvents.deduplicationKey }).returning();
  return event ?? null;
}

export async function listEnabledRecipients(db: any, userId: string) {
  return db.select().from(whatsappRecipients).where(and(eq(whatsappRecipients.userId, userId), eq(whatsappRecipients.enabled, true)));
}
