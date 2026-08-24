import { describe, expect, it } from 'vitest';
import { PRICE_CHECK_QUEUE, WHATSAPP_QUEUE, RECONCILIATION_QUEUE } from './queues.js';

describe('queue contracts', () => {
  it('exposes stable queue names', () => {
    expect([PRICE_CHECK_QUEUE, WHATSAPP_QUEUE, RECONCILIATION_QUEUE]).toEqual([
      'price-check', 'whatsapp-notification', 'monitor-reconciliation',
    ]);
  });
});
