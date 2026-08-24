import { Queue } from 'bullmq';
import IORedis from 'ioredis';

export const PRICE_CHECK_QUEUE = 'price-check';
export const WHATSAPP_QUEUE = 'whatsapp-notification';
export const RECONCILIATION_QUEUE = 'monitor-reconciliation';

export function createQueues(redisUrl: string) {
  const connection = new IORedis(redisUrl, { maxRetriesPerRequest: null });
  return {
    connection,
    priceChecks: new Queue(PRICE_CHECK_QUEUE, { connection }),
    notifications: new Queue(WHATSAPP_QUEUE, { connection }),
    reconciliation: new Queue(RECONCILIATION_QUEUE, { connection }),
  };
}

export async function enqueuePriceCheck(queue: Queue, monitorId: string, runAt = new Date()) {
  return queue.add('check-price', { monitorId }, {
    jobId: `monitor-${monitorId}`,
    delay: Math.max(0, runAt.getTime() - Date.now()),
    removeOnComplete: 100,
    removeOnFail: 1000,
    attempts: 4,
    backoff: { type: 'exponential', delay: 60_000 },
  });
}
