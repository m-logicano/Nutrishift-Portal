/**
 * Universal Channel Adapter Contract
 * Every communication channel vendor (Meta WhatsApp, Twilio, Resend, Infobip, etc.)
 * implements this strict interface.
 */

export type ChannelType = 'in_app' | 'email' | 'sms' | 'whatsapp' | 'push';

export interface MessageAttachmentPayload {
  filename: string;
  mimeType: 'application/pdf' | 'image/png' | 'image/jpeg' | 'image/webp' | string;
  /** Binary buffer or base64 encoded string */
  content: string | Buffer;
  /** Optional public URL if already hosted on CDN/S3 */
  url?: string;
  /** Optional caption for WhatsApp documents/images */
  caption?: string;
}

export interface ChannelDispatchPayload {
  messageId: string;
  tenantId: string;
  recipientId: string;
  destination: string; // phone number, email, or device push token
  subject?: string;
  body: string;
  templateKey?: string;
  templateVariables?: Record<string, string>;
  mediaUrls?: string[];
  attachments?: MessageAttachmentPayload[];
  idempotencyKey: string;
}

/**
 * Synchronous dispatch response from the external carrier/vendor.
 * Note: This captures the immediate submission outcome ('dispatched' or vendor rejection).
 * Downstream terminal delivery states ('delivered', 'read', 'bounced') are captured
 * asynchronously via carrier webhook callbacks and updated in communication_messages.
 */
export interface ChannelDispatchResponse {
  success: boolean;
  providerMessageId: string;
  dispatchedAt: Date;
  rawResponse?: unknown;
}

export interface ChannelHealthCheckResult {
  isHealthy: boolean;
  latencyMs: number;
  message?: string;
}

export interface IChannelAdapter<TConfig = unknown> {
  readonly channelType: ChannelType;
  readonly providerType: string;

  /**
   * Dispatches a message using the resolved provider configuration.
   * Throws explicit typed errors on network, auth, or formatting failures.
   */
  dispatch(
    config: TConfig,
    payload: ChannelDispatchPayload
  ): Promise<ChannelDispatchResponse>;

  /**
   * Probes the external provider to verify credential validity.
   */
  checkHealth(config: TConfig): Promise<ChannelHealthCheckResult>;
}
