/**
 * Outbox Consumer Contract: 065-automated-whatsapp-fix
 */

import type { SendMessageResponse } from '@/modules/communications/domain/contracts/communication-service';
import {
  CommunicationOutboxPayloadSchema,
  type CommunicationOutboxPayload,
} from '@/modules/communications/domain/outbox-payload.types';

export { CommunicationOutboxPayloadSchema, type CommunicationOutboxPayload };

export interface ICommunicationOutboxConsumer {
  /**
   * Dispatches an existing message record stored in MariaDB without creating new rows.
   * Enforces idempotency: returns immediately if already dispatched or terminal.
   */
  dispatchOutboxMessage(payload: CommunicationOutboxPayload): Promise<SendMessageResponse>;
}
