import { describe, expect, it } from 'vitest';
import { evaluatePriceRules } from './price-rules.js';

describe('evaluatePriceRules', () => {
  it('creates a decrease alert when current price is lower', () => {
    expect(evaluatePriceRules({
      currentPrice: 900,
      previousPrice: 1000,
      targetPrice: 800,
      notifyOnDecrease: true,
      notifyOnTargetReached: true,
      targetReached: false,
    })).toEqual([{ type: 'price_decrease', price: 900 }]);
  });

  it('creates a target alert only when entering the target range', () => {
    expect(evaluatePriceRules({
      currentPrice: 800,
      previousPrice: 850,
      targetPrice: 800,
      notifyOnDecrease: false,
      notifyOnTargetReached: true,
      targetReached: false,
    })).toEqual([{ type: 'target_reached', price: 800 }]);

    expect(evaluatePriceRules({
      currentPrice: 790,
      previousPrice: 800,
      targetPrice: 800,
      notifyOnDecrease: false,
      notifyOnTargetReached: true,
      targetReached: true,
    })).toEqual([]);
  });

  it('does not alert for unavailable prices', () => {
    expect(evaluatePriceRules({
      currentPrice: null,
      previousPrice: 1000,
      targetPrice: 800,
      notifyOnDecrease: true,
      notifyOnTargetReached: true,
      targetReached: false,
    })).toEqual([]);
  });
});
