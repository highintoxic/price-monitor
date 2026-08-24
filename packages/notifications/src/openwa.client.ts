import type { DeliveryResult, Notifier, NotifierStatus } from './notifier.js';

export class OpenWaClient implements Notifier {
  constructor(private readonly baseUrl: string, private readonly apiKey: string, private readonly session = 'default') {}

  private async request(path: string, init?: RequestInit): Promise<Response> {
    return fetch(`${this.baseUrl.replace(/\/$/, '')}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${this.apiKey}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      signal: AbortSignal.timeout(10_000),
    });
  }

  async getStatus(): Promise<NotifierStatus> {
    const response = await this.request(`/api/sessions/${this.session}`);
    if (!response.ok) return { connected: false, state: `http_${response.status}` };
    const body = await response.json() as { status?: string; state?: string };
    const state = body.status ?? body.state ?? 'unknown';
    return { connected: ['WORKING', 'CONNECTED', 'READY'].includes(state.toUpperCase()), state };
  }

  async getQrCode(): Promise<string | null> {
    const response = await this.request(`/api/sessions/${this.session}/qr`);
    if (!response.ok) return null;
    const body = await response.json() as { qr?: string; data?: string };
    return body.qr ?? body.data ?? null;
  }

  async sendText(recipient: string, text: string): Promise<DeliveryResult> {
    const response = await this.request(`/api/sessions/${this.session}/messages/send-text`, {
      method: 'POST', body: JSON.stringify({ chatId: `${recipient}@c.us`, text }),
    });
    if (!response.ok) return { accepted: false, error: `http_${response.status}` };
    const body = await response.json() as { id?: string; messageId?: string };
    return { accepted: true, messageId: body.id ?? body.messageId };
  }
}
