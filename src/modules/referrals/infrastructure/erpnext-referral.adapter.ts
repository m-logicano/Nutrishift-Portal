/**
 * ERPNext Referral Adapter
 * Location: src/modules/referrals/infrastructure/erpnext-referral.adapter.ts
 * Implements non-destructive integration with ERPNext Healthcare entities.
 */

import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import type { ClinicalReferral } from '../domain/referral.types';

export interface ErpNextPractitionerSummary {
  id: string;
  name: string;
  department: string;
}

const PractitionerListSchema = z.array(
  z.object({
    name: z.string(),
    practitioner_name: z.string().optional(),
    department: z.string().optional(),
  })
);

export class ErpNextReferralAdapter {
  /**
   * Fetches active healthcare practitioners for internal referral options.
   */
  async getActivePractitioners(): Promise<ErpNextPractitionerSummary[]> {
    try {
      const items = await erpnext.get<Array<{ name: string; practitioner_name?: string; department?: string }>>(
        '/api/resource/Healthcare Practitioner?filters=[["status","=","Active"]]&fields=["name","practitioner_name","department"]&limit_page_length=50',
        PractitionerListSchema
      );

      return (items || []).map((p) => ({
        id: p.name,
        name: p.practitioner_name || p.name,
        department: p.department || 'عام',
      }));
    } catch (err) {
      console.warn('[ErpNextReferralAdapter] getActivePractitioners fallback:', err);
      return [
        { id: 'Mahmoud Mostafa', name: 'د. محمود مصطفى', department: 'تغذية علاجية وسمنة' },
        { id: 'Dr. Nada Ahmed', name: 'د. ندى أحمد', department: 'تغذية أطفال وسكري' },
      ];
    }
  }

  /**
   * Attaches referral metadata as a non-destructive clinical record / comment on patient document.
   */
  async syncReferralToPatientRecord(referral: ClinicalReferral): Promise<{ synced: boolean; erpNextRef?: string }> {
    try {
      const content = `[تحويل طبي ${referral.referralNumber}] إلى: ${referral.externalFacilityName || referral.targetOperatorName || referral.scope} - الاستعجال: ${referral.urgency} - الهدف: ${referral.referralGoal}`;

      await erpnext.post(
        '/api/resource/Comment',
        z.unknown(),
        {
          comment_type: 'Comment',
          reference_doctype: 'Patient',
          reference_name: referral.patientId,
          content,
        }
      );

      return { synced: true, erpNextRef: referral.referralNumber };
    } catch (err) {
      console.warn('[ErpNextReferralAdapter] Failed to sync comment to Patient in ERPNext:', err);
      return { synced: false };
    }
  }
}

export const erpNextReferralAdapter = new ErpNextReferralAdapter();
