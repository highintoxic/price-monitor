import { Worker } from 'bullmq';
import type { Notifier } from '../../../packages/notifications/src/notifier.js';
import type { RetailerAdapter } from '../../../packages/retailers/src/types.js';
import { calculateNextCheck, evaluatePriceRules, isTargetReached } from '../../../packages/monitoring/src/price-rules.js';

export type PriceCheckDependencies = {
  getMonitor: (id: string) => Promise<any | null>;
  getProduct: (id: string) => Promise<any | null>;
  getPreviousPrice: (monitorId: string) => Promise<number | null>;
  saveObservation: (monitorId: string, snapshot: any) => Promise<void>;
  updateMonitor: (id: string, update: Record<string, unknown>) => Promise<void>;
  claimAlert: (monitorId: string, candidate: { type: string; price: number }) => Promise<boolean>;
  enqueueNotification: (payload: { monitorId: string; type: string; price: number }) => Promise<void>;
  adapterFor: (url: string) => RetailerAdapter;
  notifier?: Notifier;
};

export async function processPriceCheck(monitorId: string, deps: PriceCheckDependencies): Promise<void> {
  const monitor = await deps.getMonitor(monitorId);
  if (!monitor || monitor.status === 'paused' || monitor.status === 'deleted') return;
  const product = await deps.getProduct(monitor.productId);
  if (!product) return;

  try {
    const snapshot = await deps.adapterFor(product.url).getProduct(product.url, { pincode: monitor.pincodeOverride ?? product.defaultPincode });
    const previousPrice = await deps.getPreviousPrice(monitorId);
    await deps.saveObservation(monitorId, snapshot);
    if (snapshot.price !== null) {
      const candidates = evaluatePriceRules({ ...monitor, currentPrice: snapshot.price, previousPrice });
      for (const candidate of candidates) {
        if (await deps.claimAlert(monitorId, candidate)) await deps.enqueueNotification({ monitorId, ...candidate });
      }
    }
    await deps.updateMonitor(monitorId, {
      targetReached: isTargetReached(snapshot.price, monitor.targetPrice),
      consecutiveFailures: 0,
      lastCheckedAt: new Date(),
      lastSuccessfulCheckAt: new Date(),
      nextCheckAt: calculateNextCheck(new Date(), monitor.intervalMinutes),
    });
  } catch (error) {
    await deps.updateMonitor(monitorId, { consecutiveFailures: (monitor.consecutiveFailures ?? 0) + 1, lastCheckedAt: new Date() });
    throw error;
  }
}

export function createPriceCheckWorker(redisUrl: string, deps: PriceCheckDependencies) {
  return new Worker('price-check', async (job) => processPriceCheck(job.data.monitorId, deps), { connection: { url: redisUrl } as any, concurrency: 2 });
}
