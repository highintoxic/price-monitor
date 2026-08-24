import { describe, expect, it, vi } from 'vitest';
import { AmazonAdapter } from './adapters.js';

describe('retailer search', () => {
  it('returns normalized candidates from product links', async () => {
    const html = `<a href="/dp/ABC"><span class="product-title">Test Headphones</span><span class="price">₹2,499</span></a>`;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(html, { status: 200 }));
    const results = await new AmazonAdapter().search('headphones', { pincode: '395007' });
    expect(results[0]).toMatchObject({ title: 'Test Headphones', price: 2499, marketplace: 'amazon' });
    vi.restoreAllMocks();
  });
});
