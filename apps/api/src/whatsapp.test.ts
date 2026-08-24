import { describe, expect, it, vi } from 'vitest';
import { createApi } from './app.js';

async function login(api: ReturnType<typeof createApi>) {
  const response = await api(new Request('http://localhost/api/auth/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: 'admin', password: 'secret' }) }));
  return response.headers.get('set-cookie')!.split(';')[0];
}

describe('WhatsApp recipient routes', () => {
  it('validates and manages multiple recipients', async () => {
    const api = createApi({ username: 'admin', password: 'secret' });
    const cookie = await login(api);
    const invalid = await api(new Request('http://localhost/api/whatsapp/recipients', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ phoneNumber: 'abc', displayName: 'bad' }) }));
    expect(invalid.status).toBe(400);
    const valid = await api(new Request('http://localhost/api/whatsapp/recipients', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ phoneNumber: '919999999999', displayName: 'Primary' }) }));
    expect(valid.status).toBe(201);
    expect((await valid.json()).recipient.enabled).toBe(true);
    const list = await api(new Request('http://localhost/api/whatsapp/recipients', { headers: { cookie } }));
    expect((await list.json()).recipients).toHaveLength(1);
  });

  it('reports notifier status and sends a test message', async () => {
    const sendText = vi.fn().mockResolvedValue({ accepted: true, messageId: 'm1' });
    const api = createApi({ username: 'admin', password: 'secret', notifier: { getStatus: vi.fn().mockResolvedValue({ connected: true, state: 'READY' }), getQrCode: vi.fn().mockResolvedValue(null), sendText } });
    const cookie = await login(api);
    const response = await api(new Request('http://localhost/api/whatsapp/test', { method: 'POST', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify({ phoneNumber: '919999999999', text: 'test' }) }));
    expect(response.status).toBe(200);
    expect(sendText).toHaveBeenCalledWith('919999999999', 'test');
  });
});
