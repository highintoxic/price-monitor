import { describe, expect, it, vi } from 'vitest';
import { processNotification } from './notification.js';

describe('processNotification', () => {
  it('sends one message to every enabled recipient', async () => {
    const sendText = vi.fn().mockResolvedValue({ accepted: true, messageId: 'm1' });
    await processNotification({
      type: 'price_decrease', price: 999, monitorId: 'monitor-1',
      getContext: async () => ({ productTitle: 'Shoes', productUrl: 'https://amazon.in/dp/1', previousPrice: 1099, targetPrice: 900 }),
      getRecipients: async () => [{ phoneNumber: '919999999999' }, { phoneNumber: '918888888888' }],
      notifier: { sendText },
      recordDelivery: vi.fn(),
    });
    expect(sendText).toHaveBeenCalledTimes(2);
    expect(sendText.mock.calls[0]?.[1]).toContain('₹999');
  });
});
