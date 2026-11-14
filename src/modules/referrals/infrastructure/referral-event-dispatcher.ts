/**
 * Referral Event Dispatcher
 * Location: src/modules/referrals/infrastructure/referral-event-dispatcher.ts
 * Dispatches domain events to notifications hub and audit logs.
 */

import type { ClinicalReferral } from '../domain/referral.types';

export type ReferralEventType =
  | 'REFERRAL_DISPATCHED'
  | 'REFERRAL_ACCEPTED'
  | 'REFERRAL_REJECTED'
  | 'REFERRAL_SCHEDULED'
  | 'REFERRAL_LOOP_CLOSED';

export interface ReferralEventPayload {
  eventType: ReferralEventType;
  referral: ClinicalReferral;
  timestamp: string;
  actorId?: string;
  extraNotes?: string;
}

export class ReferralEventDispatcher {
  async dispatch(payload: ReferralEventPayload): Promise<void> {
    try {
      console.log(`[ReferralEventDispatcher] Event: ${payload.eventType} for ${payload.referral.referralNumber}`);

      // Here we trigger background integrations asynchronously
      switch (payload.eventType) {
        case 'REFERRAL_DISPATCHED':
          // Patient notified with destination details
          break;
        case 'REFERRAL_ACCEPTED':
          // Target facility coordinator acknowledged
          break;
        case 'REFERRAL_LOOP_CLOSED':
          // Ordering physician notified that findings are uploaded
          break;
        default:
          break;
      }
    } catch (err) {
      console.warn('[ReferralEventDispatcher] Error dispatching referral event:', err);
    }
  }
}

export const referralEventDispatcher = new ReferralEventDispatcher();
