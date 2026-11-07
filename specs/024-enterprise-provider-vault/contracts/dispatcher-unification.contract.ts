/**
 * Contract: Dispatcher Unification
 * 
 * Documents the shape change required in src/lib/queue/workers.ts
 * to eliminate dispatcher.ts and route all outbound messages through
 * the vault-aware CommunicationService.
 */

import type { NotificationPayload } from '@/modules/notifications/types';
import type { SendMessageRequest } from '@/modules/communications/domain/contracts/communication-service';
import { DEFAULT_TENANT_ID } from '@/config/tenants';

/**
 * Adapter function that maps a NotificationPayload (the notification module's
 * job format) into a SendMessageRequest (the communications module's format).
 *
 * This lives in src/lib/queue/workers.ts and replaces the import of dispatcher.ts.
 *
 * File: src/lib/queue/workers.ts
 */
export function notificationPayloadToSendRequest(
  payload: NotificationPayload,
  subject: string,
  body: string
): SendMessageRequest {
  const tenantId = payload.tenantId || DEFAULT_TENANT_ID;
  if (!tenantId) {
    throw new Error('[NotificationWorker] Missing required tenantId in notification payload');
  }

  return {
    tenantId,
    sourceModule: 'notifications',
    correlationId: payload.correlationId ?? null,
    recipientId: payload.recipientId ?? payload.to,
    channel: payload.channel,
    destination: payload.to,
    subject,
    body,
    priority: payload.priority ?? 5,
    allowFallback: true,
  };
}

/**
 * BEFORE (current broken state in workers.ts):
 *
 * import { dispatchMessage } from '@/modules/communications/dispatcher'; // ← env-var based
 * const result = await dispatchMessage({ channel, to, plainText, ... });
 *
 * AFTER (unified vault-aware path):
 *
 * import { communicationService } from '@/modules/communications/application/communication.service';
 * import { notificationPayloadToSendRequest } from './dispatcher-adapter';
 * const request = notificationPayloadToSendRequest(payload, subject, body);
 * const result = await communicationService.sendMessage(request);
 *
 * Files changed:
 *   - src/lib/queue/workers.ts                    (update import + logic)
 *   - src/modules/communications/dispatcher.ts    (DELETE — no longer needed)
 *
 * Files NOT changed:
 *   - src/modules/communications/infrastructure/worker.ts (already correct — just not started)
 *   - src/modules/communications/application/communication.service.ts (no changes)
 */
export type DispatcherUnificationDocs = 'See above';

/**
 * NotificationPayload assumed shape (from src/modules/notifications/types.ts).
 * Workers must map this to SendMessageRequest — no changes to either type,
 * only the glue adapter function.
 */
export interface NotificationPayloadShape {
  type: string;
  channel: 'whatsapp' | 'sms' | 'email' | 'push';
  to: string;              // destination phone/email
  tenantId?: string;
  recipientId?: string;
  correlationId?: string;
  priority?: number;
  subject?: string;
  body?: string;
  templateData?: Record<string, unknown>;
}
