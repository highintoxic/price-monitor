# Price Monitor & WhatsApp Notifier Design

**Date:** 2026-08-24
**Status:** Approved

## Goal

Build a single-user, multi-user-ready web application that monitors public product prices on Amazon, Flipkart, and Myntra, evaluates configurable price rules, and sends WhatsApp notifications through self-hosted OpenWA on an Ubuntu VPS.

## Scope

The MVP allows an administrator to:

- Log in to a private dashboard.
- Add products by URL.
- Search Amazon, Flipkart, and Myntra and select a listing to monitor.
- Configure a target price, any-decrease alerts, a custom check interval, and an optional product-specific delivery pincode.
- View current price, price basis, price history, availability, and check failures.
- Manage multiple enabled or disabled WhatsApp recipients.
- Connect and test OpenWA.
- Pause, resume, edit, and delete monitors.

The data model includes user ownership boundaries, but the first release has one administrator, no public registration, and no multi-user account-management UI.

## Technology and deployment

- TypeScript throughout.
- React + TypeScript dashboard.
- NestJS + TypeScript API and worker application.
- PostgreSQL with Drizzle ORM.
- BullMQ + Redis for scheduled checks, retries, concurrency limits, and notification jobs.
- OpenWA in a separate Docker container for WhatsApp messaging.
- Docker Compose on an Ubuntu VPS.
- Caddy or Nginx reverse proxy with HTTPS.

The deployable services are `frontend`, `api`, `worker`, `postgres`, `redis`, `openwa`, and `reverse-proxy`. The API and worker share application code but run as separate processes.

## Data model

Core entities:

- `User`: `id`, `username`, `passwordHash`, `createdAt`.
- `Product`: `id`, `userId`, `marketplace`, `url`, `title`, `imageUrl`, `currency`, `defaultPincode`, `active`, `createdAt`.
- `Monitor`: `id`, `productId`, `userId`, `targetPrice`, `notifyOnDecrease`, `notifyOnTargetReached`, `intervalMinutes`, `pincodeOverride`, `status`, `nextCheckAt`, `consecutiveFailures`, `lastCheckedAt`, `lastSuccessfulCheckAt`.
- `PriceObservation`: `id`, `productId`, `monitorId`, `price`, `priceType`, `deliveryCharge`, `availability`, `observedAt`, `rawStatus`.
- `AlertEvent`: `id`, `monitorId`, `type`, `price`, `deduplicationKey`, `sentAt`, `status`, `errorMessage`.
- `WhatsAppRecipient`: `id`, `userId`, `phoneNumber`, `displayName`, `enabled`.
- `Setting`: `key`, `value`.

`priceType` distinguishes `final_public_price`, `displayed_product_price`, and `unavailable`. The price checker tries to determine the final publicly visible price without login. If checkout, login, location, or payment context prevents that, it falls back to the displayed product price and exposes the basis in the dashboard and alerts.

## Monitoring architecture

Each marketplace has an adapter implementing:

```ts
interface RetailerAdapter {
  supports(url: string): boolean;
  getProduct(url: string, context: PriceCheckContext): Promise<ProductSnapshot>;
  search(query: string, context: SearchContext): Promise<SearchResult[]>;
}
```

Initial adapters are `AmazonAdapter`, `FlipkartAdapter`, and `MyntraAdapter`. Adapters use conservative request rates and do not implement aggressive CAPTCHA bypassing or proxy rotation.

A BullMQ job loads the monitor from PostgreSQL, stops if it is paused or deleted, selects the adapter, fetches and normalizes the price, saves an observation, evaluates rules, queues WhatsApp alerts, and schedules the next check. PostgreSQL is the source of truth for monitor state; BullMQ is the execution and scheduling mechanism.

The system stores `status`, `intervalMinutes`, `nextCheckAt`, `consecutiveFailures`, `lastSuccessfulCheckAt`, and related timestamps so a reconciliation job can re-enqueue overdue active monitors after failures or restarts. Job keys and database idempotency keys prevent duplicate pending checks and duplicate alerts.

## Price and alert rules

The checker first attempts a publicly visible final price including visible delivery charges and discounts without login. It falls back to the displayed product price when necessary. It does not claim to know login-only checkout discounts, payment-specific discounts, or cart-only prices.

A decrease alert is eligible when `currentPrice < previousKnownPrice`. A target alert is eligible when `currentPrice <= targetPrice`. A target alert is sent only when entering the target condition; the condition resets after the price rises above the target, allowing a later crossing to alert again. Failed or stale checks never trigger price alerts. Alerts include product, current and previous prices, target, price basis, marketplace, and URL.

Each enabled WhatsApp recipient receives an independently tracked notification job. Delivery outcomes are stored separately so partial delivery failures are visible and retryable.

## Error handling

Temporary network and retailer errors use exponential-backoff retries and retailer-specific concurrency limits. The last successful price is preserved, failure count is incremented, and failed checks do not become price observations. Failure categories include `NETWORK_ERROR`, `TIMEOUT`, `PAGE_CHANGED`, `PRODUCT_UNAVAILABLE`, `CAPTCHA_REQUIRED`, `ACCESS_BLOCKED`, and `PRICE_NOT_FOUND`.

After repeated failures the system records the reason, marks the monitor degraded in the dashboard, and sends a WhatsApp warning. The monitor remains active unless the configured failure policy requires pausing. No aggressive anti-bot bypassing is included.

## Dashboard routes and features

Routes:

- `/login`
- `/dashboard`
- `/products`
- `/products/new`
- `/products/:id`
- `/monitors`
- `/monitors/:id/history`
- `/search`
- `/settings/whatsapp`
- `/settings/general`

The UI provides summary cards, monitor tables, current price and target status, price-history charts, URL addition, marketplace search and filters, monitor editing, pause/resume, failure status, OpenWA QR/session status, recipient management, and a test-notification action.

## Security

Passwords use Argon2id. Sessions use secure HTTP-only SameSite cookies. Login attempts are rate-limited. CSRF protection applies to browser state-changing requests. Auth protects API routes. OpenWA, PostgreSQL, and Redis remain on the internal Docker network and are not publicly exposed. HTTPS terminates at the reverse proxy. Secrets come from environment variables, and VPS database backups are configured.

## Deployment

Docker Compose supplies persistent volumes for PostgreSQL, OpenWA WhatsApp session data, Caddy certificates, and other required state. The deployment guide documents VPS preparation, domain configuration, environment variables, database initialization, OpenWA QR pairing, administrator creation, HTTPS, backups, health checks, and container updates.

## Testing

Tests cover alert-rule evaluation, price normalization, deduplication, adapter parsing with saved HTML fixtures, authentication and monitor APIs, workers with mocked adapters and OpenWA, and PostgreSQL/Redis integration. End-to-end coverage includes login, adding a URL, configuring a monitor, viewing price history, managing recipients, and sending a test notification. Live retailer and OpenWA behavior is manually verified because it depends on external pages and session state.

## Constraints and risks

OpenWA is an unofficial WhatsApp automation gateway using reverse-engineered clients, not Meta's official Cloud API. The deployment should use a separate notification number, conservative alert volume, and a fallback notification path in future work. Retailer pages may change, require CAPTCHA, or vary by delivery pincode. The application must report price basis and freshness rather than presenting uncertain prices as verified facts.
