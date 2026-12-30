import { z } from 'zod';
import { NOTIFICATION_CATEGORIES, NOTIFICATION_PRIORITIES } from '@/config/notifications';

export const CohortFilterCriteriaSchema = z.object({
  audienceType: z.enum([
    'all_patients',
    'active_subscribers',
    'free_tier',
    'staff',
    'custom_selection',
  ]),
  subscriptionTier: z.enum(['free', 'paid', 'vip']).optional(),
  practitionerId: z.string().optional(),
  gender: z.enum(['Male', 'Female']).optional(),
  searchQuery: z.string().optional(),
  specificPatientIds: z.array(z.string()).optional(),
});
export type CohortFilterCriteria = z.infer<typeof CohortFilterCriteriaSchema>;

export const SendBroadcastInputSchema = z.object({
  tenantId: z.string().min(1),
  senderUserId: z.string().min(1),
  title: z.string().min(3, 'العنوان يجب أن يتكون من 3 أحرف على الأقل').max(255),
  message: z.string().min(5, 'نص الإشعار يجب أن يتكون من 5 أحرف على الأقل'),
  category: z.enum(NOTIFICATION_CATEGORIES),
  priority: z.enum(NOTIFICATION_PRIORITIES),
  actionUrl: z
    .string()
    .trim()
    .refine((val) => !val || val.startsWith('/') || /^https?:\/\//.test(val), {
      message: 'الرابط يجب أن يبدأ بـ / أو https://',
    })
    .nullable()
    .optional(),
  criteria: CohortFilterCriteriaSchema,
  templateId: z.string().max(64).nullable().optional(),
});
export type SendBroadcastInput = z.infer<typeof SendBroadcastInputSchema>;

export interface RecipientPreviewDTO {
  id: string;
  name: string;
  identifier: string;
  tier?: string;
  gender?: string;
}

export interface AudienceEstimationResult {
  estimatedCount: number;
  sampleRecipients: RecipientPreviewDTO[];
}

export interface BroadcastSummaryDTO {
  id: string;
  senderUserId: string;
  title: string;
  message: string;
  category: string;
  priority: string;
  actionUrl?: string | null;
  totalRecipients: number;
  readCount: number;
  readRatePercentage: number;
  createdAt: string;
}
