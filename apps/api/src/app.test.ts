import { describe, expect, it } from 'vitest';
import { createApi } from './app.js';

async function request(api: ReturnType<typeof createApi>, path: string, init: RequestInit = {}) {
  return api(new Request(`http://localhost${path}`, init));
}

describe('API routes', () => {
  it('logs in and protects product routes', async () => {
    const api = createApi({ username: 'admin', password: 'secret' });
    expect((await request(api, '/api/products')).status).toBe(401);
    const login = await request(api, '/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'secret' }),
    });
    expect(login.status).toBe(200);
    const cookie = login.headers.get('set-cookie');
    expect(cookie).toContain('session=');
    expect((await request(api, '/api/products', { headers: { cookie: cookie!.split(';')[0] } })).status).toBe(200);
  });

  it('creates a product and monitor through the authenticated API', async () => {
    const api = createApi({ username: 'admin', password: 'secret' });
    const login = await request(api, '/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'secret' }) });
    const cookie = login.headers.get('set-cookie')!.split(';')[0];
    const response = await request(api, '/api/products', {
      method: 'POST', headers: { cookie, 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'https://www.amazon.in/dp/ABC', targetPrice: 1000, intervalMinutes: 360, notifyOnDecrease: true }),
    });
    expect(response.status).toBe(201);
    expect((await response.json()).monitor.targetPrice).toBe(1000);
  });
});
