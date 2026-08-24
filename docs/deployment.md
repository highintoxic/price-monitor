# Deployment

1. Copy `.env.example` to `.env` and replace every `change-me` value.
2. Set `DOMAIN` to a DNS name pointing at the Ubuntu VPS.
3. Run `docker compose up -d --build`.
4. Open the OpenWA dashboard through the internal setup procedure and scan the QR code with a separate WhatsApp number.
5. Verify `https://DOMAIN/health` through the reverse proxy.
6. Back up PostgreSQL and the `openwa_data` volume before upgrades.

PostgreSQL, Redis, and OpenWA do not publish host ports. This project uses unofficial WhatsApp automation; keep alert volume low and do not use a personal primary number.
