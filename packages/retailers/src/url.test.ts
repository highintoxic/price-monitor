import { describe, expect, it } from 'vitest';
import { canonicalUrl, marketplaceForUrl } from './url.js';

describe('retailer URLs', () => {
  it('detects supported marketplaces', () => {
    expect(marketplaceForUrl('https://www.amazon.in/dp/ABC')).toBe('amazon');
    expect(marketplaceForUrl('https://flipkart.com/item/p/xyz')).toBe('flipkart');
    expect(marketplaceForUrl('https://www.myntra.com/shoes/item')).toBe('myntra');
    expect(marketplaceForUrl('https://example.com/item')).toBeNull();
  });

  it('removes tracking parameters while preserving product parameters', () => {
    expect(canonicalUrl('https://amazon.in/dp/ABC?tag=test&utm_source=x&color=red#details'))
      .toBe('https://amazon.in/dp/ABC?color=red');
  });
});
