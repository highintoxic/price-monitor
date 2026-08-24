import { describe, expect, it, vi } from 'vitest';
import { processPriceCheck } from './price-check.js';

describe('processPriceCheck', () => {
  it('does nothing for paused monitors', async () => {
    const updateMonitor = vi.fn();
    await processPriceCheck('m1', {
      getMonitor: async () => ({ status: 'paused' }), getProduct: vi.fn(), getPreviousPrice: vi.fn(), saveObservation: vi.fn(), updateMonitor,
      claimAlert: vi.fn(), enqueueNotification: vi.fn(), adapterFor: vi.fn(),
    });
    expect(updateMonitor).not.toHaveBeenCalled();
  });
});
