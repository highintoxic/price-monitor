import type { Notifier } from '../../../packages/notifications/src/notifier.js';

export type NotificationDependencies = {
  type: string;
  price: number;
  monitorId: string;
  getContext: () => Promise<{ productTitle: string | null; productUrl: string; previousPrice: number | null; targetPrice: number | null }>;
  getRecipients: () => Promise<Array<{ phoneNumber: string }>>;
  notifier: Pick<Notifier, 'sendText'>;
  recordDelivery: (input: { recipient: string; accepted: boolean; messageId?: string; error?: string }) => Promise<void> | void;
};

export async function processNotification(deps: NotificationDependencies): Promise<void> {
  const context = await deps.getContext();
  const message = `${deps.type === 'target_reached' ? 'Target price reached' : 'Price drop detected'}\n\nProduct: ${context.productTitle ?? 'Product'}\nCurrent price: ₹${deps.price}\nPrevious price: ${context.previousPrice == null ? 'n/a' : `₹${context.previousPrice}`}\nTarget price: ${context.targetPrice == null ? 'not set' : `₹${context.targetPrice}`}\nLink: ${context.productUrl}`;
  for (const recipient of await deps.getRecipients()) {
    const result = await deps.notifier.sendText(recipient.phoneNumber, message);
    await deps.recordDelivery({ recipient: recipient.phoneNumber, ...result });
  }
}
