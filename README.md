# Price Monitor

Self-hosted price monitor and WhatsApp notifier for products on Amazon, Flipkart, and Myntra.

The application provides a web dashboard for adding product URLs, configuring price targets, viewing monitors, managing WhatsApp recipients, and sending test notifications through [OpenWA](https://github.com/rmyndharis/OpenWA).

> **Current status:** The Docker deployment is runnable and verified locally. The project uses unofficial WhatsApp Web automation through OpenWA. Use a separate WhatsApp number and review the terms and account-risk implications before pairing it.

## Architecture

```text
Browser
  │ HTTPS
  ▼
Caddy ───────────────► web (React/Nginx)
  │
  └──────────────────► api (TypeScript)
                         │
                         ├── PostgreSQL
                         ├── Redis/BullMQ
                         └── OpenWA ───► WhatsApp

worker (TypeScript) ────┘
```

Docker Compose runs these services:

- `web`: production React dashboard served by Nginx
- `api`: authenticated HTTP API
- `worker`: price-check and WhatsApp notification workers
- `postgres`: application database
- `redis`: BullMQ job backend
- `openwa`: self-hosted WhatsApp API gateway
- `caddy`: HTTPS reverse proxy

PostgreSQL, Redis, and OpenWA are private Docker-network services. Only Caddy publishes ports `80` and `443`.

## Requirements

### Local development

- Git
- Node.js 22 or later
- pnpm 10
- Docker Desktop or Docker Engine if running the full stack

### VPS deployment

- Ubuntu 22.04 or later
- At least 2 GB RAM recommended; OpenWA with the WhatsApp Web engine can require more
- A domain name with DNS `A`/`AAAA` records pointing to the VPS
- Docker Engine and the Docker Compose plugin
- A separate WhatsApp number for notifications

## Quick Start: Local Docker

Clone the repository and enter it:

```bash
git clone git@github.com:highintoxic/price-monitor.git
cd price-monitor
```

Create local configuration:

```bash
cp .env.example .env
```

For Docker Compose, use service names in the connection strings. The values below are suitable for local testing:

```env
NODE_ENV=development
ADMIN_USERNAME=admin
ADMIN_PASSWORD=change-this-password
SESSION_SECRET=replace-with-a-random-value-at-least-32-characters
DATABASE_URL=postgres://price_monitor:change-me@postgres:5432/price_monitor
REDIS_URL=redis://redis:6379
DEFAULT_PINCODE=395007
POSTGRES_PASSWORD=change-me
DOMAIN=localhost
OPENWA_BASE_URL=http://openwa:2785
OPENWA_API_KEY=replace-after-openwa-first-start
```

Start the stack:

```bash
docker compose up -d --build
```

Run the database migration:

```bash
docker compose run --rm api pnpm db:migrate
```

Check service status:

```bash
docker compose ps
curl -k https://localhost/health
```

Open the dashboard:

```text
https://localhost
```

Caddy creates a local certificate for `localhost`, so your browser may show a certificate warning during local development.

Stop the stack without deleting data:

```bash
docker compose stop
```

Remove containers but preserve named volumes:

```bash
docker compose down
```

Do not use `docker compose down -v` unless you intentionally want to delete PostgreSQL, Redis, OpenWA, and Caddy data.

## Ubuntu VPS Deployment

### 1. Point DNS to the VPS

Create DNS records before starting Caddy:

```text
A      price.example.com      <VPS IPv4 address>
AAAA   price.example.com      <VPS IPv6 address, if used>
```

Verify that DNS resolves to the VPS:

```bash
dig +short price.example.com
```

Allow HTTP and HTTPS through the VPS firewall:

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

### 2. Install Docker on Ubuntu

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl git
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
```

Log out and back in so the Docker group change takes effect, then verify:

```bash
docker --version
docker compose version
```

### 3. Clone and configure the application

```bash
sudo mkdir -p /opt/price-monitor
sudo chown "$USER":"$USER" /opt/price-monitor
git clone git@github.com:highintoxic/price-monitor.git /opt/price-monitor
cd /opt/price-monitor
cp .env.example .env
chmod 600 .env
```

Edit `.env`:

```env
NODE_ENV=production
ADMIN_USERNAME=choose-a-username
ADMIN_PASSWORD=choose-a-long-random-password
SESSION_SECRET=generate-a-random-secret-at-least-32-characters
DATABASE_URL=postgres://price_monitor:choose-db-password@postgres:5432/price_monitor
REDIS_URL=redis://redis:6379
DEFAULT_PINCODE=395007
POSTGRES_PASSWORD=choose-db-password
DOMAIN=price.example.com
OPENWA_BASE_URL=http://openwa:2785
OPENWA_API_KEY=replace-after-openwa-first-start
```

The `DATABASE_URL` password and `POSTGRES_PASSWORD` must match. Do not use `localhost` for PostgreSQL or Redis inside Compose; those names refer to the container itself. Use the service names `postgres` and `redis`.

Generate a strong secret with OpenSSL:

```bash
openssl rand -base64 48
```

### 4. Start the services

```bash
docker compose up -d --build
docker compose ps
```

Apply the database migration:

```bash
docker compose run --rm api pnpm db:migrate
```

Check the application:

```bash
curl -fsS https://price.example.com/health
```

Caddy obtains and renews the public TLS certificate automatically when the domain resolves correctly and ports `80` and `443` are reachable.

### 5. Pair OpenWA

OpenWA is intentionally not exposed to the public internet. Inspect its first-start logs from the VPS:

```bash
docker compose logs --no-log-prefix openwa | less
```

OpenWA prints a newly generated API key on first startup. Copy that key into `.env` as `OPENWA_API_KEY`, then restart the application services:

```bash
docker compose up -d api worker
```

The OpenWA session and QR pairing are stored in the `openwa_data` named volume. Pair a separate WhatsApp number using the OpenWA dashboard or session QR endpoint according to the OpenWA documentation.

Do not commit `.env` or paste the API key into issues, chat, or shell history. If the key is exposed, rotate it through OpenWA and update `.env`.

## Configuration

| Variable | Required | Description |
|---|---:|---|
| `NODE_ENV` | Yes | `development` or `production` |
| `ADMIN_USERNAME` | Yes | Single administrator username |
| `ADMIN_PASSWORD` | Yes | Administrator password used to create the Argon2id credential at API startup |
| `ADMIN_PASSWORD_HASH` | Optional | Precomputed Argon2id hash; preferred for production secret management |
| `SESSION_SECRET` | Yes | Secret used by the session layer; use a random value of at least 32 characters |
| `DATABASE_URL` | Yes | PostgreSQL URL; use `postgres` as the Compose hostname |
| `REDIS_URL` | Yes | Redis URL; use `redis` as the Compose hostname |
| `DEFAULT_PINCODE` | Yes | Default Indian delivery pincode; current default is `395007` |
| `POSTGRES_PASSWORD` | Yes | Password used by the PostgreSQL container |
| `DOMAIN` | Yes | Public DNS name handled by Caddy |
| `OPENWA_BASE_URL` | Yes | Internal OpenWA URL, normally `http://openwa:2785` |
| `OPENWA_API_KEY` | After OpenWA start | API key printed by OpenWA on first startup |

Use a per-product pincode override when a product's delivery availability differs from the global default.

## Updating the deployment

Back up the database and OpenWA session before updating:

```bash
cd /opt/price-monitor
docker compose exec -T postgres pg_dump -U price_monitor -d price_monitor > "backup-$(date +%Y%m%d-%H%M%S).sql"
docker run --rm -v price-monitor_openwa_data:/data -v "$PWD":/backup alpine tar czf /backup/openwa-"$(date +%Y%m%d-%H%M%S)".tar.gz -C /data .
```

Pull and deploy the new version:

```bash
git pull --ff-only origin main
docker compose up -d --build
docker compose run --rm api pnpm db:migrate
docker compose ps
curl -fsS https://price.example.com/health
```

Never delete named volumes during a normal upgrade.

## Troubleshooting

### API or worker exits immediately

Inspect logs:

```bash
docker compose logs --tail=200 api worker
```

Common causes are missing `.env` values, invalid internal hostnames, or a stale image. Rebuild after changing dependencies:

```bash
docker compose build --no-cache api worker
```

### Caddy returns `502 Bad Gateway`

Check that `api` and `web` are running:

```bash
docker compose ps
docker compose logs --tail=100 caddy api web
```

### HTTPS certificate is not issued

Confirm DNS and firewall access:

```bash
dig +short price.example.com
sudo ufw status
```

Caddy cannot obtain a public certificate for `localhost` or a domain that does not resolve to the VPS.

### Database migration fails

Check the database health and connection string:

```bash
docker compose ps postgres
docker compose logs --tail=100 postgres
```

Inside Compose, `DATABASE_URL` must point to `postgres:5432`, not `localhost:5432`.

### WhatsApp notifications fail

Check OpenWA status and logs:

```bash
docker compose ps openwa
docker compose logs --tail=200 openwa
```

Confirm that:

- The OpenWA API key in `.env` is the key printed by OpenWA.
- The WhatsApp session has been paired.
- The recipient number includes the Indian country code, for example `919999999999`.
- The separate notification number is not logged out or restricted.

## Development and verification

Install dependencies:

```bash
pnpm install
```

Run tests, typecheck, and builds:

```bash
pnpm test
pnpm typecheck
pnpm build
pnpm build:web
pnpm db:generate
```

Validate the Compose file:

```bash
cp .env.example .env
POSTGRES_PASSWORD=test-only docker compose config
rm .env
```

The repository includes unit tests for configuration, alert rules, retailer URL and price parsing, retailer adapters, API routes, password hashing, OpenWA requests, notification fan-out, queue contracts, and Compose topology.

## Security and operational notes

- Do not expose PostgreSQL, Redis, or OpenWA directly to the internet.
- Keep `.env`, database dumps, Caddy data, and OpenWA session data private.
- Use a dedicated WhatsApp number for automation.
- Keep checks and notifications conservative to reduce retailer blocking and WhatsApp account restrictions.
- The retailer adapters do not implement aggressive CAPTCHA bypassing or proxy rotation.
- Price observations must be treated as public-page snapshots; login-only discounts, payment offers, and cart-specific prices may not be visible.
- Back up PostgreSQL and the `openwa_data` volume before upgrades.
- Review the terms of service of the retailers and WhatsApp before operating this system.

## License

This project is currently maintained as a personal self-hosted application. Add the repository's intended license before distributing it publicly.
