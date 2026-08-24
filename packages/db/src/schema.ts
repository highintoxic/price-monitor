import { boolean, integer, numeric, pgEnum, pgTable, text, timestamp, uuid, uniqueIndex } from 'drizzle-orm/pg-core';

export const marketplaceEnum = pgEnum('marketplace', ['amazon', 'flipkart', 'myntra']);
export const monitorStatusEnum = pgEnum('monitor_status', ['active', 'paused', 'degraded', 'deleted']);
export const priceTypeEnum = pgEnum('price_type', ['final_public_price', 'displayed_product_price', 'unavailable']);
export const alertTypeEnum = pgEnum('alert_type', ['price_decrease', 'target_reached', 'check_failure']);
export const alertStatusEnum = pgEnum('alert_status', ['pending', 'sent', 'failed']);

const createdAt = timestamp('created_at', { withTimezone: true }).defaultNow().notNull();

export const users = pgTable('users', {
  id: uuid('id').defaultRandom().primaryKey(),
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  createdAt,
});

export const products = pgTable('products', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  marketplace: marketplaceEnum('marketplace').notNull(),
  url: text('url').notNull(),
  title: text('title'),
  imageUrl: text('image_url'),
  currency: text('currency').notNull().default('INR'),
  defaultPincode: text('default_pincode').notNull().default('395007'),
  active: boolean('active').notNull().default(true),
  createdAt,
}, (table) => ({ userUrl: uniqueIndex('products_user_url_idx').on(table.userId, table.url) }));

export const monitors = pgTable('monitors', {
  id: uuid('id').defaultRandom().primaryKey(),
  productId: uuid('product_id').notNull().references(() => products.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  targetPrice: numeric('target_price', { precision: 12, scale: 2 }),
  notifyOnDecrease: boolean('notify_on_decrease').notNull().default(false),
  notifyOnTargetReached: boolean('notify_on_target_reached').notNull().default(true),
  intervalMinutes: integer('interval_minutes').notNull().default(360),
  pincodeOverride: text('pincode_override'),
  status: monitorStatusEnum('status').notNull().default('active'),
  targetReached: boolean('target_reached').notNull().default(false),
  nextCheckAt: timestamp('next_check_at', { withTimezone: true }).notNull(),
  consecutiveFailures: integer('consecutive_failures').notNull().default(0),
  lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
  lastSuccessfulCheckAt: timestamp('last_successful_check_at', { withTimezone: true }),
  createdAt,
});

export const priceObservations = pgTable('price_observations', {
  id: uuid('id').defaultRandom().primaryKey(),
  productId: uuid('product_id').notNull().references(() => products.id),
  monitorId: uuid('monitor_id').notNull().references(() => monitors.id),
  price: numeric('price', { precision: 12, scale: 2 }),
  priceType: priceTypeEnum('price_type').notNull(),
  deliveryCharge: numeric('delivery_charge', { precision: 12, scale: 2 }),
  availability: boolean('availability').notNull().default(true),
  observedAt: timestamp('observed_at', { withTimezone: true }).defaultNow().notNull(),
  rawStatus: text('raw_status').notNull(),
});

export const alertEvents = pgTable('alert_events', {
  id: uuid('id').defaultRandom().primaryKey(),
  monitorId: uuid('monitor_id').notNull().references(() => monitors.id),
  type: alertTypeEnum('type').notNull(),
  price: numeric('price', { precision: 12, scale: 2 }),
  deduplicationKey: text('deduplication_key').notNull().unique(),
  sentAt: timestamp('sent_at', { withTimezone: true }),
  status: alertStatusEnum('status').notNull().default('pending'),
  errorMessage: text('error_message'),
});

export const whatsappRecipients = pgTable('whatsapp_recipients', {
  id: uuid('id').defaultRandom().primaryKey(),
  userId: uuid('user_id').notNull().references(() => users.id),
  phoneNumber: text('phone_number').notNull(),
  displayName: text('display_name').notNull(),
  enabled: boolean('enabled').notNull().default(true),
  createdAt,
}, (table) => ({ userPhone: uniqueIndex('whatsapp_recipients_user_phone_idx').on(table.userId, table.phoneNumber) }));

export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
