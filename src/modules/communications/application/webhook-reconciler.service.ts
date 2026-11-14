import { communicationMessageRepo } from '../infrastructure/communication-message.repo';
import { formatMariaDbDateTime } from '@/server/db/schema';

export interface ReconcileDeliveryReceiptInput {
  providerType: string;
  providerMessageId: string;
  status: 'dispatched' | 'delivered' | 'read' | 'failed' | 'bounced';
  timestamp?: string | Date | number | null;
  errorCode?: string | null;
  errorMessage?: string | null;
}

export interface ReconcileDeliveryReceiptResult {
  success: boolean;
  updated: boolean;
  duplicate?: boolean;
  reason?: 'not_found' | 'monotonic_guard' | string;
  messageId?: string;
}

export class WebhookReconcilerService {
  async reconcileDeliveryReceipt(input: ReconcileDeliveryReceiptInput): Promise<ReconcileDeliveryReceiptResult> {
    const existingMsg = await communicationMessageRepo.findByProviderMessageId(
      input.providerType,
      input.providerMessageId
    );

    if (!existingMsg) {
      return { success: false, updated: false, reason: 'not_found' };
    }

    if (existingMsg.status === input.status) {
      return { success: true, updated: false, duplicate: true, messageId: existingMsg.id };
    }

    let deliveredAt: string | null = null;
    if (input.status === 'delivered' || input.status === 'read') {
      if (typeof input.timestamp === 'number') {
        const ms = input.timestamp > 1e11 ? input.timestamp : input.timestamp * 1000;
        deliveredAt = formatMariaDbDateTime(new Date(ms));
      } else if (input.timestamp instanceof Date || typeof input.timestamp === 'string') {
        deliveredAt = formatMariaDbDateTime(input.timestamp);
      } else {
        deliveredAt = formatMariaDbDateTime();
      }
    }

    const updateRes = await communicationMessageRepo.updateStatus(existingMsg.id, {
      status: input.status,
      deliveredAt,
      errorCode: input.errorCode ?? null,
      errorMessage: input.errorMessage ?? null,
    });

    return {
      success: updateRes.updated,
      updated: updateRes.updated,
      reason: updateRes.reason,
      messageId: existingMsg.id,
    };
  }

  async isDuplicateInbound(providerType: string, providerMessageId: string): Promise<boolean> {
    if (!providerMessageId) return false;
    const existing = await communicationMessageRepo.findByProviderMessageId(providerType, providerMessageId);
    return Boolean(existing);
  }
}

export const webhookReconcilerService = new WebhookReconcilerService();
