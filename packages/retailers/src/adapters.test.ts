import { describe, expect, it, vi } from 'vitest';
import { AmazonAdapter, FlipkartAdapter, MyntraAdapter } from './adapters.js';

const html = `<html><head><meta property="og:title" content="Test Shoes"><meta property="og:image" content="https://cdn.test/shoe.jpg"><script type="application/ld+json">{"@type":"Product","name":"Test Shoes","offers":{"@type":"Offer","price":"1299","availability":"https://schema.org/InStock"}}</script></head></html>`;

describe('retailer adapters', () => {
  it('extracts public product data from JSON-LD and metadata', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => new Response(html, { status: 200, headers: { 'content-type': 'text/html' } }));
    for (const [Adapter, url, marketplace] of [[AmazonAdapter, 'https://www.amazon.in/dp/ABC', 'amazon'], [FlipkartAdapter, 'https://www.flipkart.com/item/p/ABC', 'flipkart'], [MyntraAdapter, 'https://www.myntra.com/shoes/test', 'myntra']] as const) {
      const snapshot = await new Adapter().getProduct(url, { pincode: '395007' });
      expect(snapshot.marketplace).toBe(marketplace);
      expect(snapshot.price).toBe(1299);
      expect(snapshot.title).toBe('Test Shoes');
      expect(snapshot.priceType).toBe('displayed_product_price');
    }
    vi.restoreAllMocks();
  });

  it('fails closed when the response has no price', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('<html></html>', { status: 200 }));
    const snapshot = await new AmazonAdapter().getProduct('https://www.amazon.in/dp/ABC', { pincode: '395007' });
    expect(snapshot.price).toBeNull();
    expect(snapshot.priceType).toBe('unavailable');
    vi.restoreAllMocks();
  });
});
