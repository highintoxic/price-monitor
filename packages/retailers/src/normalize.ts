import type { PriceType, ProductSnapshot } from './types.js';

export function parseInr(value: string | null | undefined): number | null {
  if (!value) return null;
  const normalized = value.replace(/[^0-9.]/g, '');
  if (!normalized) return null;
  const price = Number(normalized);
  return Number.isFinite(price) ? price : null;
}

export function choosePrice(input: { finalPrice?: number | null; displayedPrice?: number | null }): { price: number | null; priceType: PriceType } {
  if (input.finalPrice !== null && input.finalPrice !== undefined) return { price: input.finalPrice, priceType: 'final_public_price' };
  if (input.displayedPrice !== null && input.displayedPrice !== undefined) return { price: input.displayedPrice, priceType: 'displayed_product_price' };
  return { price: null, priceType: 'unavailable' };
}

export function snapshotFromPrice(input: Omit<ProductSnapshot, 'price' | 'priceType'> & { finalPrice?: number | null; displayedPrice?: number | null }): ProductSnapshot {
  return { ...input, ...choosePrice(input) };
}
