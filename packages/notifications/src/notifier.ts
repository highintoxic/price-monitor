export type NotifierStatus = { connected: boolean; state: string };
export type DeliveryResult = { accepted: boolean; messageId?: string; error?: string };

export interface Notifier {
  getStatus(): Promise<NotifierStatus>;
  sendText(recipient: string, text: string): Promise<DeliveryResult>;
  getQrCode(): Promise<string | null>;
}
