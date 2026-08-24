import { randomUUID } from 'node:crypto';
import { marketplaceForUrl } from '../../../packages/retailers/src/url.js';
import { calculateNextCheck } from '../../../packages/monitoring/src/price-rules.js';
import type { Notifier } from '../../../packages/notifications/src/notifier.js';
import { verifyPassword } from './auth.js';
import { AmazonAdapter, FlipkartAdapter, MyntraAdapter } from '../../../packages/retailers/src/adapters.js';

type Config = { username: string; password?: string; passwordHash?: string };
type Product = { id: string; userId: string; marketplace: string; url: string; title: string | null; defaultPincode: string; active: boolean };
type Monitor = { id: string; productId: string; userId: string; targetPrice: number | null; notifyOnDecrease: boolean; notifyOnTargetReached: boolean; intervalMinutes: number; pincodeOverride: string | null; status: 'active' | 'paused' | 'degraded' | 'deleted'; targetReached: boolean; nextCheckAt: string };
type Observation = { monitorId: string; price: number | null; priceType: string; observedAt: string };
type Recipient = { id: string; userId: string; phoneNumber: string; displayName: string; enabled: boolean };
type ApiConfig = Config & { notifier?: Notifier };

const sessions = new Map<string, string>();

function json(body: unknown, status = 200, headers: HeadersInit = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

async function body(request: Request) {
  try { return await request.json() as Record<string, unknown>; } catch { return null; }
}

function sessionUser(request: Request) {
  const value = request.headers.get('cookie')?.match(/(?:^|; )session=([^;]+)/)?.[1];
  return value ? sessions.get(value) ?? null : null;
}

export function createApi(config: ApiConfig) {
  const products: Product[] = [];
  const monitors: Monitor[] = [];
  const observations: Observation[] = [];
  const recipients: Recipient[] = [];
  const userId = 'admin';

  return async function api(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/health') return json({ status: 'ok' });

    if (url.pathname === '/api/auth/login' && request.method === 'POST') {
      const input = await body(request);
      const validPassword = typeof input?.password === 'string' && (config.passwordHash ? await verifyPassword(config.passwordHash, input.password) : input.password === config.password);
      if (input?.username !== config.username || !validPassword) return json({ error: 'invalid_credentials' }, 401);
      const token = randomUUID(); sessions.set(token, userId);
      return json({ user: { username: config.username } }, 200, { 'set-cookie': `session=${token}; HttpOnly; SameSite=Lax; Path=/` });
    }

    if (url.pathname === '/api/auth/logout' && request.method === 'POST') {
      const token = request.headers.get('cookie')?.match(/(?:^|; )session=([^;]+)/)?.[1];
      if (token) sessions.delete(token);
      return json({ ok: true }, 200, { 'set-cookie': 'session=; HttpOnly; SameSite=Lax; Max-Age=0; Path=/' });
    }

    if (!sessionUser(request)) return json({ error: 'unauthorized' }, 401);

    if (url.pathname === '/api/search' && request.method === 'GET') {
      const query = url.searchParams.get('q')?.trim() ?? '';
      if (query.length < 2) return json({ error: 'invalid_search_query' }, 400);
      const requested = new Set((url.searchParams.get('marketplaces') ?? 'amazon,flipkart,myntra').split(','));
      const adapters = [new AmazonAdapter(), new FlipkartAdapter(), new MyntraAdapter()].filter((adapter) => requested.has(adapter.marketplace));
      const settled = await Promise.allSettled(adapters.map((adapter) => adapter.search(query, { pincode: '395007' })));
      return json({ results: settled.flatMap((result) => result.status === 'fulfilled' ? result.value : []) });
    }

    if (url.pathname === '/api/whatsapp/status' && request.method === 'GET') return json({ status: await config.notifier?.getStatus() ?? { connected: false, state: 'not_configured' } });
    if (url.pathname === '/api/whatsapp/qr' && request.method === 'GET') return json({ qrCode: await config.notifier?.getQrCode() ?? null });
    if (url.pathname === '/api/whatsapp/recipients' && request.method === 'GET') return json({ recipients });
    if (url.pathname === '/api/whatsapp/recipients' && request.method === 'POST') {
      const input = await body(request);
      const phoneNumber = typeof input?.phoneNumber === 'string' ? input.phoneNumber.replace(/\D/g, '') : '';
      if (!/^91\d{10}$/.test(phoneNumber) || typeof input?.displayName !== 'string' || !input.displayName.trim()) return json({ error: 'invalid_recipient' }, 400);
      const recipient: Recipient = { id: randomUUID(), userId, phoneNumber, displayName: input.displayName.trim(), enabled: true };
      recipients.push(recipient);
      return json({ recipient }, 201);
    }
    if (url.pathname === '/api/whatsapp/test' && request.method === 'POST') {
      const input = await body(request);
      const phoneNumber = typeof input?.phoneNumber === 'string' ? input.phoneNumber.replace(/\D/g, '') : '';
      if (!config.notifier || !/^91\d{10}$/.test(phoneNumber) || typeof input?.text !== 'string' || !input.text.trim()) return json({ error: 'invalid_test_message' }, 400);
      const result = await config.notifier.sendText(phoneNumber, input.text.trim());
      return json(result, result.accepted ? 200 : 502);
    }

    if (url.pathname === '/api/products' && request.method === 'GET') return json({ products });
    if (url.pathname === '/api/products' && request.method === 'POST') {
      const input = await body(request);
      const marketplace = typeof input?.url === 'string' ? marketplaceForUrl(input.url) : null;
      if (!marketplace || typeof input?.url !== 'string') return json({ error: 'unsupported_product_url' }, 400);
      const intervalMinutes = Number(input.intervalMinutes ?? 360);
      if (!Number.isInteger(intervalMinutes) || intervalMinutes < 60 || intervalMinutes > 10080) return json({ error: 'invalid_interval' }, 400);
      const product: Product = { id: randomUUID(), userId, marketplace, url: input.url, title: null, defaultPincode: typeof input.pincode === 'string' ? input.pincode : '395007', active: true };
      const monitor: Monitor = { id: randomUUID(), productId: product.id, userId, targetPrice: input.targetPrice == null ? null : Number(input.targetPrice), notifyOnDecrease: input.notifyOnDecrease === true, notifyOnTargetReached: input.notifyOnTargetReached !== false, intervalMinutes, pincodeOverride: typeof input.pincodeOverride === 'string' ? input.pincodeOverride : null, status: 'active', targetReached: false, nextCheckAt: calculateNextCheck(new Date(), intervalMinutes).toISOString() };
      products.push(product); monitors.push(monitor);
      return json({ product, monitor }, 201);
    }

    const monitorMatch = url.pathname.match(/^\/api\/monitors\/([^/]+)(?:\/([^/]+))?$/);
    if (monitorMatch) {
      const monitor = monitors.find((item) => item.id === monitorMatch[1]);
      if (!monitor) return json({ error: 'not_found' }, 404);
      if (request.method === 'GET' && !monitorMatch[2]) return json({ monitor });
      if (request.method === 'GET' && monitorMatch[2] === 'history') return json({ observations: observations.filter((item) => item.monitorId === monitor.id) });
      if (request.method === 'POST' && monitorMatch[2] === 'pause') { monitor.status = 'paused'; return json({ monitor }); }
      if (request.method === 'POST' && monitorMatch[2] === 'resume') { monitor.status = 'active'; monitor.nextCheckAt = new Date().toISOString(); return json({ monitor }); }
      if (request.method === 'PATCH') {
        const input = await body(request);
        if (input?.targetPrice !== undefined) monitor.targetPrice = input.targetPrice == null ? null : Number(input.targetPrice);
        if (input?.notifyOnDecrease !== undefined) monitor.notifyOnDecrease = input.notifyOnDecrease === true;
        if (input?.notifyOnTargetReached !== undefined) monitor.notifyOnTargetReached = input.notifyOnTargetReached === true;
        return json({ monitor });
      }
    }

    if (url.pathname === '/api/monitors' && request.method === 'GET') return json({ monitors });
    return json({ error: 'not_found' }, 404);
  };
}
