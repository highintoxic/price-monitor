import { describe, expect, it } from 'vitest';
import { choosePrice, parseInr } from './normalize.js';

describe('price normalization', () => {
  it('parses Indian currency text', () => expect(parseInr('₹1,299.00')).toBe(1299));
  it('prefers a publicly visible final price', () => expect(choosePrice({ finalPrice: 1200, displayedPrice: 1300 })).toEqual({ price: 1200, priceType: 'final_public_price' }));
  it('falls back to displayed price', () => expect(choosePrice({ finalPrice: null, displayedPrice: 1300 })).toEqual({ price: 1300, priceType: 'displayed_product_price' }));
  it('marks missing price unavailable', () => expect(choosePrice({ finalPrice: null, displayedPrice: null })).toEqual({ price: null, priceType: 'unavailable' }));
});
