import type { Marketplace } from './types.js';

const domains: Record<Marketplace, string[]> = {
  amazon: ['amazon.in', 'www.amazon.in'],
  flipkart: ['flipkart.com', 'www.flipkart.com'],
  myntra: ['myntra.com', 'www.myntra.com'],
};

export function marketplaceForUrl(value: string): Marketplace | null {
  let hostname: string;
  try { hostname = new URL(value).hostname.toLowerCase(); } catch { return null; }
  return (Object.entries(domains).find(([, names]) => names.includes(hostname))?.[0] as Marketplace | undefined) ?? null;
}

export function canonicalUrl(value: string): string {
  const url = new URL(value);
  url.hash = '';
  for (const key of [...url.searchParams.keys()]) {
    if (key.startsWith('utm_') || key === 'ref' || key === 'tag') url.searchParams.delete(key);
  }
  return url.toString();
}
