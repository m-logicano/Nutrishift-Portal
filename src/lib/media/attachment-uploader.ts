import { z } from 'zod';
import { COMMUNICATION_CONFIG } from '@/config/communications';
import type { MetaWhatsAppConfig } from '@/modules/communications/domain/provider-account.types';
import type { MessageAttachmentPayload } from '../../../specs/017-omnichannel-notifications/contracts/channel-adapter.contract';

export const AllowedMimeTypeSchema = z.enum(
  COMMUNICATION_CONFIG.attachments.allowedMimeTypes
);
export type AllowedMimeType = z.infer<typeof AllowedMimeTypeSchema>;

const MIME_EXTENSION_MAP: Record<AllowedMimeType, string[]> = {
  'application/pdf': ['.pdf'],
  'image/png': ['.png'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/webp': ['.webp'],
};

export interface ValidatedAttachment {
  filename: string;
  mimeType: AllowedMimeType;
  buffer: Buffer;
  base64: string;
  sizeBytes: number;
  caption?: string;
  url?: string;
}

/**
 * Converts a base64 string to a Node Buffer.
 */
export function base64ToBuffer(base64: string): Buffer {
  // Strip potential data URL prefix (e.g. data:application/pdf;base64,...)
  const cleanBase64 = base64.replace(/^data:[^;]+;base64,/, '');
  return Buffer.from(cleanBase64, 'base64');
}

/**
 * Converts a Node Buffer to a base64 string.
 */
export function bufferToBase64(buffer: Buffer): string {
  return buffer.toString('base64');
}

/**
 * Validates attachment payload according to strict MIME type, file size,
 * and filename extension rules according to channel constraints.
 * Fails loud on any unauthorized pattern or oversized file.
 */
export function validateAttachment(
  payload: MessageAttachmentPayload,
  channel: 'whatsapp' | 'email' | 'default' = 'default'
): ValidatedAttachment {
  // 1. Validate MIME type
  const mimeResult = AllowedMimeTypeSchema.safeParse(payload.mimeType);
  if (!mimeResult.success) {
    throw new Error(
      `Invalid attachment MIME type "${payload.mimeType}". Allowed types: ${COMMUNICATION_CONFIG.attachments.allowedMimeTypes.join(', ')}`
    );
  }
  const mimeType = mimeResult.data;

  // 2. Validate filename extension matches MIME type
  const lowerName = payload.filename.toLowerCase();
  const allowedExtensions = MIME_EXTENSION_MAP[mimeType];
  const hasValidExtension = allowedExtensions.some((ext) => lowerName.endsWith(ext));
  if (!hasValidExtension) {
    throw new Error(
      `Filename "${payload.filename}" extension does not match expected MIME type "${mimeType}". Expected extension: ${allowedExtensions.join(' or ')}`
    );
  }

  // 3. Resolve binary Buffer
  let buffer: Buffer;
  if (Buffer.isBuffer(payload.content)) {
    buffer = payload.content;
  } else if (typeof payload.content === 'string') {
    buffer = base64ToBuffer(payload.content);
  } else {
    throw new Error(
      `Invalid attachment content for "${payload.filename}". Content must be a Buffer or base64 string.`
    );
  }

  const sizeBytes = buffer.length;
  if (sizeBytes === 0) {
    throw new Error(`Attachment "${payload.filename}" is empty (0 bytes).`);
  }

  // 4. Validate channel-specific size limit
  const maxAllowedBytes =
    channel === 'whatsapp'
      ? COMMUNICATION_CONFIG.attachments.maxSizeBytes.whatsapp
      : channel === 'email'
      ? COMMUNICATION_CONFIG.attachments.maxSizeBytes.email
      : COMMUNICATION_CONFIG.attachments.maxSizeBytes.default;

  if (sizeBytes > maxAllowedBytes) {
    const sizeMb = (sizeBytes / (1024 * 1024)).toFixed(2);
    const maxMb = (maxAllowedBytes / (1024 * 1024)).toFixed(0);
    throw new Error(
      `Attachment "${payload.filename}" exceeds maximum size limit for channel "${channel}": ${sizeMb} MB > ${maxMb} MB`
    );
  }

  return {
    filename: payload.filename,
    mimeType,
    buffer,
    base64: bufferToBase64(buffer),
    sizeBytes,
    caption: payload.caption,
    url: payload.url,
  };
}

/**
 * Uploads a validated document or media binary to Meta WhatsApp Cloud API.
 * Returns the Meta media ID (`wamid` or `id`) for dispatch in document messages.
 */
export async function uploadToMetaMedia(
  config: MetaWhatsAppConfig,
  attachment: ValidatedAttachment
): Promise<string> {
  const url = `https://graph.facebook.com/${config.apiVersion}/${config.phoneNumberId}/media`;

  const formData = new FormData();
  formData.append('messaging_product', 'whatsapp');
  formData.append('type', attachment.mimeType);

  // Convert Node Buffer to Blob
  const blob = new Blob([new Uint8Array(attachment.buffer)], { type: attachment.mimeType });
  formData.append('file', blob, attachment.filename);

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(
      `Meta WhatsApp Media Upload Failed (HTTP ${response.status}): ${errorBody}`
    );
  }

  const json = (await response.json()) as { id?: string };
  if (!json.id) {
    throw new Error(
      `Meta WhatsApp Media Upload Error: Missing media ID in response: ${JSON.stringify(json)}`
    );
  }

  return json.id;
}
