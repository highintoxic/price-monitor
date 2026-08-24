import type { PriceCheckContext, ProductSnapshot, RetailerAdapter, SearchContext, SearchResult } from './types.js';
import { choosePrice, parseInr } from './normalize.js';

function meta(html: string, property: string): string | null {
  const match = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${property}["'][^>]+content=["']([^"']+)["']`, 'i'));
  return match?.[1] ?? null;
}

function jsonLd(html: string): Record<string, unknown> | null {
  const raw = html.match(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i)?.[1];
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as unknown;
    if (Array.isArray(value)) return (value.find((item) => typeof item === 'object' && item !== null && (item as { '@type'?: string })['@type'] === 'Product') as Record<string, unknown> | undefined) ?? null;
    return typeof value === 'object' && value !== null ? value as Record<string, unknown> : null;
  } catch { return null; }
}

async function fetchHtml(url: string): Promise<string> {
  const response = await fetch(url, { headers: { 'user-agent': 'PriceMonitor/0.1 (+conservative public price checker)' }, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`retailer_http_${response.status}`);
  return response.text();
}

abstract class BaseAdapter implements RetailerAdapter {
  abstract readonly marketplace: 'amazon' | 'flipkart' | 'myntra';
  abstract supports(url: string): boolean;

  async getProduct(url: string, _context: PriceCheckContext): Promise<ProductSnapshot> {
    const html = await fetchHtml(url);
    const data = jsonLd(html);
    const offer = typeof data?.offers === 'object' && data.offers !== null ? data.offers as Record<string, unknown> : {};
    const prices = choosePrice({ finalPrice: null, displayedPrice: parseInr(String(offer.price ?? meta(html, 'product:price:amount') ?? '')) });
    return {
      marketplace: this.marketplace, url, title: typeof data?.name === 'string' ? data.name : meta(html, 'og:title'), imageUrl: meta(html, 'og:image'),
      ...prices, deliveryCharge: null, availability: String(offer.availability ?? '').toLowerCase().includes('instock'), rawStatus: prices.price === null ? 'PRICE_NOT_FOUND' : 'OK',
    };
  }

  async search(query: string, _context: SearchContext): Promise<SearchResult[]> {
    const html = await fetchHtml(this.searchUrl(query));
    const results: SearchResult[] = [];
    const links = [...html.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)];
    for (const [, href, content] of links) {
      const absolute = new URL(href, this.searchBaseUrl()).toString();
      if (!this.supports(absolute) || results.some((result) => result.url === absolute)) continue;
      const title = content.replace(/<[^>]+>/g, ' ').replace(/₹\s*[\d,]+(?:\.\d+)?/g, ' ').replace(/\s+/g, ' ').trim();
      const price = parseInr(content.match(/₹\s*[\d,]+(?:\.\d+)?/)?.[0]);
      if (!title || price === null) continue;
      results.push({ marketplace: this.marketplace, url: absolute, title, imageUrl: null, price });
      if (results.length === 20) break;
    }
    return results;
  }

  protected searchBaseUrl(): string { return `https://www.${this.marketplace}.com`; }
  protected searchUrl(query: string): string { return `${this.searchBaseUrl()}/search?q=${encodeURIComponent(query)}`; }
}

export class AmazonAdapter extends BaseAdapter { readonly marketplace = 'amazon' as const; supports(url: string) { return new URL(url).hostname.endsWith('amazon.in'); } protected searchBaseUrl() { return 'https://www.amazon.in'; } }
export class FlipkartAdapter extends BaseAdapter { readonly marketplace = 'flipkart' as const; supports(url: string) { return new URL(url).hostname.endsWith('flipkart.com'); } }
export class MyntraAdapter extends BaseAdapter { readonly marketplace = 'myntra' as const; supports(url: string) { return new URL(url).hostname.endsWith('myntra.com'); } }

export function adapterForUrl(url: string): RetailerAdapter {
  const adapter = [new AmazonAdapter(), new FlipkartAdapter(), new MyntraAdapter()].find((item) => item.supports(url));
  if (!adapter) throw new Error('unsupported_marketplace');
  return adapter;
}
