import { Worker } from 'bullmq';
import { processNotification, type NotificationDependencies } from './notification.js';

export function createNotificationWorker(redisUrl: string, dependencies: Omit<NotificationDependencies, 'type' | 'price' | 'monitorId'> & { forJob: (job: { monitorId: string; type: string; price: number }) => Omit<NotificationDependencies, 'type' | 'price' | 'monitorId'> }) {
  return new Worker('whatsapp-notification', async (job) => processNotification({ ...dependencies.forJob(job.data), type: job.data.type, price: job.data.price, monitorId: job.data.monitorId }), { connection: { url: redisUrl } as any, concurrency: 1 });
}
