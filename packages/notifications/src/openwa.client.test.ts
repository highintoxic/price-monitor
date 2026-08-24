import { describe, expect, it, vi } from 'vitest';
import { OpenWaClient } from './openwa.client.js';

describe('OpenWaClient', () => {
  it('sends an authenticated text message', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ id: 'm1' }), { status: 200 }));
    const result = await new OpenWaClient('http://openwa:2785', 'secret').sendText('919999999999', 'Price drop');
    expect(result).toEqual({ accepted: true, messageId: 'm1' });
    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({ headers: expect.objectContaining({ Authorization: 'Bearer secret' }) });
    fetchMock.mockRestore();
  });

  it('returns a normalized failure for an HTTP error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('', { status: 503 }));
    await expect(new OpenWaClient('http://openwa', 'secret').sendText('919999999999', 'x')).resolves.toEqual({ accepted: false, error: 'http_503' });
    vi.restoreAllMocks();
  });
});
