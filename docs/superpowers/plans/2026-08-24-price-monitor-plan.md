# Price Monitor & WhatsApp Notifier Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:subagent-driven-development` (recommended) or `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a TypeScript web application that monitors Amazon, Flipkart, and Myntra product prices on a VPS and sends configurable WhatsApp alerts through OpenWA.

**Architecture:** A React dashboard talks to a NestJS API. PostgreSQL is the source of truth for users, products, monitors, observations, alerts, and settings. A separate NestJS worker uses BullMQ and Redis for durable scheduled checks, retries, and notification delivery; OpenWA runs as an internal Docker service behind a provider-neutral notifier interface.

**Tech Stack:** TypeScript, NestJS, React/Vite, PostgreSQL, Drizzle ORM, BullMQ, Redis, OpenWA, Docker Compose, Caddy, Vitest, Supertest, Playwright.

## Global Constraints

- Use TypeScript for frontend, backend, worker, shared contracts, and tests.
- Use PostgreSQL with Drizzle ORM for application state.
- Use BullMQ with Redis for background work; do not use Celery, Graphile Worker, or Temporal.
- Use OpenWA through an adapter; do not couple price-monitoring logic directly to OpenWA.
- Default delivery pincode is `395007`; support a global setting and per-monitor override.
- Support Amazon, Flipkart, and Myntra URL parsing and search boundaries.
- Do not implement aggressive CAPTCHA bypassing, proxy rotation, or high-volume retailer requests.
- Never trigger price alerts from failed, unavailable, stale, or unverified observations.
- Protect the dashboard with a single administrator login; do not add public registration.
- Keep PostgreSQL, Redis, and OpenWA on the private Docker network.
- Use a separate WhatsApp notification number and document unofficial WhatsApp automation risk.

---

## File Map

Create this initial structure:

```text
price-monitor/
├── apps/
│   ├── api/                 # NestJS HTTP API
│   ├── worker/              # BullMQ consumers and scheduled jobs
│   └── web/                 # React/Vite dashboard
├── packages/
│   ├── config/              # validated environment configuration
│   ├── contracts/           # shared Zod schemas and API DTO types
│   ├── db/                  # Drizzle schema, migrations, repositories
│   ├── monitoring/          # price normalization and alert rules
│   ├── retailers/           # marketplace adapter interfaces/implementations
│   └── notifications/       # notifier interface and OpenWA client
├── tests/fixtures/          # saved retailer HTML fixtures
├── infra/                   # Docker Compose, Caddy, backup scripts
├── docs/                    # deployment and operations documentation
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── docker-compose.yml
├── .env.example
└── README.md
```

Each package must expose a small public interface and keep provider-specific code behind that interface.

---

### Task 1: Scaffold the TypeScript monorepo

**Files:**
- Create: `package.json`
- Create: `pnpm-workspace.yaml`
- Create: `tsconfig.base.json`
- Create: `apps/api/src/main.ts`
- Create: `apps/worker/src/main.ts`
- Create: `apps/web/src/main.tsx`
- Create: `packages/config/src/index.ts`
- Create: `.env.example`
- Create: `README.md`
- Test: `packages/config/src/index.test.ts`

**Interfaces:**
- Produces `loadConfig(env: NodeJS.ProcessEnv): AppConfig`.
- Produces runnable API, worker, and web development commands.

- [ ] **Step 1: Write the failing configuration test**

```ts
it('uses the Indian default pincode and rejects missing secrets', () => {
  expect(() => loadConfig({ NODE_ENV: 'test' })).toThrow();
  const config = loadConfig({
    NODE_ENV: 'test', ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'secret',
    SESSION_SECRET: '12345678901234567890123456789012',
    DATABASE_URL: 'postgres://localhost/price_monitor',
    REDIS_URL: 'redis://localhost:6379', DEFAULT_PINCODE: '395007',
  });
  expect(config.defaultPincode).toBe('395007');
});
```

- [ ] **Step 2: Run `pnpm vitest run packages/config/src/index.test.ts` and verify it fails because the package is not implemented.**
- [ ] **Step 3: Add strict TypeScript configs, workspace scripts, NestJS/Fastify API bootstrap, worker bootstrap, Vite bootstrap, and Zod-based environment validation.**
- [ ] **Step 4: Run `pnpm lint && pnpm typecheck && pnpm vitest run` and verify the scaffold passes.**
- [ ] **Step 5: Commit with `git add . && git commit -m "chore: scaffold TypeScript monorepo"`.**

### Task 2: Implement PostgreSQL schema, migrations, and repositories

**Files:**
- Create: `packages/db/src/schema.ts`
- Create: `packages/db/src/client.ts`
- Create: `packages/db/src/migrate.ts`
- Create: `packages/db/drizzle/0001_initial.sql`
- Create: `packages/db/src/repositories/*.ts`
- Test: `packages/db/src/repositories/*.integration.test.ts`

**Interfaces:**
- `createProduct(input): Promise<Product>`
- `createMonitor(input): Promise<Monitor>`
- `getDueMonitor(id): Promise<Monitor | null>`
- `recordObservation(input): Promise<PriceObservation>`
- `claimAlertEvent(input): Promise<AlertEvent | null>` using a unique deduplication key.

- [ ] **Step 1: Write integration tests for ownership, monitor state, observations, and duplicate alert claims using PostgreSQL in Docker.**
- [ ] **Step 2: Run `pnpm vitest run packages/db/src/repositories --reporter=verbose` and verify the tests fail.**
- [ ] **Step 3: Implement Drizzle enums, tables, indexes, foreign keys, timestamps, unique constraints, and repositories. Include `targetReached` state on `Monitor` so threshold re-entry is persisted.**
- [ ] **Step 4: Run the integration tests and `pnpm db:migrate`; verify all tests pass and migration is repeatable.**
- [ ] **Step 5: Commit with `git add packages/db && git commit -m "feat: add database schema and repositories"`.**

### Task 3: Add authentication and protected API foundation

**Files:**
- Create: `apps/api/src/auth/auth.module.ts`
- Create: `apps/api/src/auth/auth.service.ts`
- Create: `apps/api/src/auth/auth.controller.ts`
- Create: `apps/api/src/auth/session.guard.ts`
- Create: `apps/api/src/common/csrf.guard.ts`
- Test: `apps/api/src/auth/auth.e2e.test.ts`

**Interfaces:**
- `POST /api/auth/login` accepts `{ username, password }` and sets a secure session cookie.
- `POST /api/auth/logout` clears the session.
- `GET /api/auth/me` returns the authenticated user.

- [ ] **Step 1: Write Supertest tests for valid login, invalid login, rate-limited repeated failures, protected route rejection, logout, and CSRF rejection.**
- [ ] **Step 2: Run `pnpm vitest run apps/api/src/auth/auth.e2e.test.ts` and verify failure.**
- [ ] **Step 3: Implement Argon2id verification, server-side session storage, HTTP-only SameSite cookies, login throttling, and CSRF tokens. Seed the administrator from environment variables on first startup.**
- [ ] **Step 4: Run the auth suite and verify cookies are not marked insecure in test mode but are secure in production configuration.**
- [ ] **Step 5: Commit with `git add apps/api && git commit -m "feat: add administrator authentication"`.**

### Task 4: Implement retailer contracts, URL validation, and price normalization

**Files:**
- Create: `packages/retailers/src/types.ts`
- Create: `packages/retailers/src/registry.ts`
- Create: `packages/retailers/src/url.ts`
- Create: `packages/retailers/src/normalize.ts`
- Create: `packages/retailers/src/adapters/amazon.adapter.ts`
- Create: `packages/retailers/src/adapters/flipkart.adapter.ts`
- Create: `packages/retailers/src/adapters/myntra.adapter.ts`
- Test: `packages/retailers/src/*.test.ts`
- Test: `tests/fixtures/amazon.html`, `tests/fixtures/flipkart.html`, `tests/fixtures/myntra.html`

**Interfaces:**

```ts
export type Marketplace = 'amazon' | 'flipkart' | 'myntra';
export type PriceType = 'final_public_price' | 'displayed_product_price' | 'unavailable';
export interface RetailerAdapter {
  supports(url: string): boolean;
  getProduct(url: string, context: PriceCheckContext): Promise<ProductSnapshot>;
  search(query: string, context: SearchContext): Promise<SearchResult[]>;
}
```

- [ ] **Step 1: Add fixture-based tests for marketplace detection, canonical URLs, INR parsing, visible delivery charges, final-price preference, displayed-price fallback, missing price, and unavailable products.**
- [ ] **Step 2: Run `pnpm vitest run packages/retailers` and verify failure.**
- [ ] **Step 3: Implement conservative HTTP fetching with timeout, user-agent, pincode context, and parser boundaries. Never return a successful snapshot without a parsed price or explicit unavailable status.**
- [ ] **Step 4: Run fixture tests and verify adapter selection rejects non-supported domains.**
- [ ] **Step 5: Commit with `git add packages/retailers tests/fixtures && git commit -m "feat: add retailer adapter contracts"`.**

### Task 5: Implement monitor and alert-rule domain logic

**Files:**
- Create: `packages/monitoring/src/price-rules.ts`
- Create: `packages/monitoring/src/price-service.ts`
- Create: `packages/monitoring/src/failure-policy.ts`
- Test: `packages/monitoring/src/*.test.ts`

**Interfaces:**
- `evaluatePriceRules(input: RuleEvaluationInput): AlertCandidate[]`.
- `calculateNextCheck(now: Date, intervalMinutes: number): Date`.
- `classifyCheckFailure(error: unknown): FailureCategory`.

- [ ] **Step 1: Write tests for decrease alerts, target entry, target reset after price rises, no alerts on unavailable snapshots, no duplicate candidates, interval validation, and failure classification.**
- [ ] **Step 2: Run `pnpm vitest run packages/monitoring` and verify failure.**
- [ ] **Step 3: Implement pure rule functions. A target event is generated only when the previous `targetReached` state is false and the new valid price is at or below target; reset the state when a valid price rises above target.**
- [ ] **Step 4: Run the domain suite and verify it passes without network or database dependencies.**
- [ ] **Step 5: Commit with `git add packages/monitoring && git commit -m "feat: add price alert rules"`.**

### Task 6: Add BullMQ queues and worker processing

**Files:**
- Create: `packages/queues/src/queues.ts`
- Create: `apps/worker/src/processors/price-check.processor.ts`
- Create: `apps/worker/src/processors/notification.processor.ts`
- Create: `apps/worker/src/processors/reconciliation.processor.ts`
- Create: `apps/worker/src/scheduler.ts`
- Test: `apps/worker/src/*.test.ts`

**Interfaces:**
- Queue names: `price-check`, `whatsapp-notification`, `monitor-reconciliation`.
- `enqueuePriceCheck(monitorId: string, runAt?: Date): Promise<Job>``.
- `PriceCheckProcessor` loads current monitor state before acting.

- [ ] **Step 1: Write mocked-worker tests for paused/deleted monitors, successful observation, retryable failures, alert enqueueing, next-check scheduling, notification fan-out, and reconciliation of overdue active monitors.**
- [ ] **Step 2: Run `pnpm vitest run apps/worker` and verify failure.**
- [ ] **Step 3: Implement BullMQ connections, job IDs based on monitor IDs and check time, exponential backoff, retailer concurrency limits, database transactions, and a periodic reconciliation job.**
- [ ] **Step 4: Run worker tests with Redis/PostgreSQL containers and verify restart-safe processing and idempotent alert claims.**
- [ ] **Step 5: Commit with `git add packages/queues apps/worker && git commit -m "feat: add BullMQ price monitoring worker"`.**

### Task 7: Implement OpenWA notifier integration

**Files:**
- Create: `packages/notifications/src/notifier.ts`
- Create: `packages/notifications/src/openwa.client.ts`
- Create: `apps/api/src/whatsapp/whatsapp.controller.ts`
- Create: `apps/api/src/whatsapp/whatsapp.service.ts`
- Test: `packages/notifications/src/openwa.client.test.ts`
- Test: `apps/api/src/whatsapp/whatsapp.e2e.test.ts`

**Interfaces:**

```ts
export interface Notifier {
  getStatus(): Promise<NotifierStatus>;
  sendText(recipient: string, text: string): Promise<DeliveryResult>;
  getQrCode(): Promise<string | null>;
}
```

- [ ] **Step 1: Write tests for OpenWA request authentication, status mapping, QR retrieval, successful text delivery, timeout, and non-2xx responses.**
- [ ] **Step 2: Run `pnpm vitest run packages/notifications apps/api/src/whatsapp/whatsapp.e2e.test.ts` and verify failure.**
- [ ] **Step 3: Implement an HTTP client with timeout, API-key header, normalized status/errors, and no logging of phone numbers or message contents. Add authenticated API endpoints for status, QR, recipients, and test messages.**
- [ ] **Step 4: Run notifier tests and verify the worker can fan out one notification job per enabled recipient.**
- [ ] **Step 5: Commit with `git add packages/notifications apps/api/src/whatsapp && git commit -m "feat: integrate OpenWA notifications"`.**

### Task 8: Implement product, monitor, search, and history APIs

**Files:**
- Create: `apps/api/src/products/products.controller.ts`
- Create: `apps/api/src/products/products.service.ts`
- Create: `apps/api/src/monitors/monitors.controller.ts`
- Create: `apps/api/src/monitors/monitors.service.ts`
- Create: `apps/api/src/search/search.controller.ts`
- Create: `apps/api/src/search/search.service.ts`
- Test: `apps/api/src/products/*.e2e.test.ts`
- Test: `apps/api/src/monitors/*.e2e.test.ts`
- Test: `apps/api/src/search/*.e2e.test.ts`

**Interfaces:**
- `POST /api/products` creates a URL-based product and monitor.
- `GET /api/search?q=&marketplaces=` returns normalized candidate listings.
- `POST /api/products/from-search` confirms a selected search result.
- `GET/PATCH/DELETE /api/monitors/:id` manages a monitor.
- `POST /api/monitors/:id/pause` and `/resume` update status and queue state.
- `GET /api/monitors/:id/history` returns paginated observations.

- [ ] **Step 1: Write API tests for authenticated ownership, URL validation, search filters, pincode override, target/rule validation, pause/resume, delete, and history pagination.**
- [ ] **Step 2: Run the API suites and verify failure.**
- [ ] **Step 3: Implement DTO validation with Zod/class validation, service transactions, adapter registry search, initial job enqueueing, and ownership checks on every query. Enforce a documented minimum interval of 60 minutes and maximum interval of 7 days.**
- [ ] **Step 4: Run API integration tests with PostgreSQL and Redis and verify responses do not expose secrets or internal errors.**
- [ ] **Step 5: Commit with `git add apps/api/src/products apps/api/src/monitors apps/api/src/search && git commit -m "feat: add product and monitor APIs"`.**

### Task 9: Build the React dashboard

**Files:**
- Create: `apps/web/src/app/router.tsx`
- Create: `apps/web/src/lib/api.ts`
- Create: `apps/web/src/features/auth/*`
- Create: `apps/web/src/features/dashboard/*`
- Create: `apps/web/src/features/search/*`
- Create: `apps/web/src/features/monitors/*`
- Create: `apps/web/src/features/settings/*`
- Test: `apps/web/src/**/*.test.tsx`

**Interfaces:**
- API client functions mirror the endpoints from Task 8 and Task 7.
- Forms submit ISO dates, numeric INR values, booleans, and pincode strings exactly as API contracts define.

- [ ] **Step 1: Write component tests for login, monitor table, add-by-URL form, search/filter/select flow, monitor editor, history display, failure status, recipient management, and OpenWA test action.**
- [ ] **Step 2: Run `pnpm vitest run apps/web` and verify failure.**
- [ ] **Step 3: Implement accessible responsive pages with loading, empty, error, paused, degraded, unavailable, and stale-price states. Display price basis, observation time, pincode, and marketplace in monitor details and alerts.**
- [ ] **Step 4: Run component tests and `pnpm build`; verify the web app builds with the API base URL supplied by configuration.**
- [ ] **Step 5: Commit with `git add apps/web && git commit -m "feat: add monitoring dashboard"`.**

### Task 10: Add Docker Compose, OpenWA, Caddy, and operations documentation

**Files:**
- Create: `docker-compose.yml`
- Create: `infra/Caddyfile`
- Create: `infra/postgres-backup.sh`
- Create: `infra/healthcheck.sh`
- Create: `docs/deployment.md`
- Create: `docs/operations.md`
- Modify: `.env.example`
- Modify: `README.md`
- Test: `tests/smoke/compose.test.ts`

**Interfaces:**
- `docker compose up -d` starts all required services.
- API health endpoint: `GET /health` returns `{ status: 'ok' }` when database and Redis are reachable.
- Worker health check reports queue connectivity.

- [ ] **Step 1: Write a smoke test that starts the Compose stack, checks API health, verifies PostgreSQL and Redis are not bound to the host, and confirms OpenWA is reachable only from the internal network.**
- [ ] **Step 2: Run `docker compose config` and the smoke test; verify failure before deployment files exist.**
- [ ] **Step 3: Add non-root API/worker images, health checks, named volumes, internal-only database/Redis/OpenWA networking, environment references, Caddy HTTPS routing, and a backup script using `pg_dump`. Pin image versions instead of using floating `latest` in production.**
- [ ] **Step 4: Run `docker compose config`, `pnpm build`, the full test suite, and the smoke test. Verify all services become healthy and the OpenWA QR pairing procedure is documented.**
- [ ] **Step 5: Commit with `git add docker-compose.yml infra docs .env.example README.md && git commit -m "ops: add VPS deployment stack"`.**

### Task 11: Add end-to-end verification and release checklist

**Files:**
- Create: `tests/e2e/auth.spec.ts`
- Create: `tests/e2e/monitor.spec.ts`
- Create: `playwright.config.ts`
- Create: `docs/release-checklist.md`

- [ ] **Step 1: Write Playwright tests for login, adding a fixture product URL, configuring a monitor, pausing/resuming it, viewing history, and managing recipients.**
- [ ] **Step 2: Run `pnpm test:e2e`; verify failures identify missing routes or integration defects.**
- [ ] **Step 3: Configure a deterministic test environment with mocked retailer adapters and a fake notifier; do not make automated tests depend on live Amazon, Flipkart, Myntra, or WhatsApp sessions.**
- [ ] **Step 4: Run `pnpm lint && pnpm typecheck && pnpm test && pnpm test:e2e && docker compose config`; verify all commands pass.**
- [ ] **Step 5: Complete a manual checklist for live OpenWA pairing, one test WhatsApp message, one successful price check, one target alert, one decrease alert, a retailer failure, a restart, and a backup restore. Commit with `git add . && git commit -m "test: add release verification"`.**

---

## Plan Self-Review

- **Spec coverage:** Authentication is Task 3; schema and ownership are Task 2; retailer URL/search/normalization is Task 4 and Task 8; BullMQ scheduling/retries/reconciliation is Task 6; alert rules are Task 5; OpenWA and recipient fan-out are Task 7; dashboard routes and states are Task 9; security/deployment/backups are Task 10; testing and live verification are Task 11.
- **Placeholder scan:** No `TBD`, `TODO`, or unspecified implementation step is required. The implementation has explicit minimum and maximum intervals, failure categories, queue names, endpoint signatures, and test commands.
- **Type consistency:** `RetailerAdapter`, `Notifier`, `PriceType`, queue names, repository methods, and API routes are defined before consumers. `targetReached` is explicitly persisted to support threshold re-entry.
- **Scope check:** The plan is one cohesive MVP. OpenWA is integrated as an external service, while retailer adapters, API, worker, and dashboard are bounded packages in one TypeScript repository.
