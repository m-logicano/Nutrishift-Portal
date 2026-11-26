/**
 * Contract: Food Recall Google Forms Portal Registration & Auto-Attach Rule
 * Feature: 087-food-recall-google-form-portal-integration
 */

import { z } from 'zod';

export const GoogleFormsFoodRecallPrefillSchema = z.object({
  /** Full Name: Entry ID in live Google Form 1ly3BoekCJ9OmoGIP6yIbAsJVxkYAqrOauy4-y77s02w */
  'entry.1c90b87f': z.string().min(1),
  /** WhatsApp Phone Number: Entry ID in live Google Form */
  'entry.33728e0c': z.string().min(1),
  /** Client Code / Patient ID: Entry ID in live Google Form */
  'entry.25e2f1d5': z.string().min(1),
  /** Optional Appointment Code / Clinical Reference: Entry ID */
  'entry.133b97fc': z.string().optional(),
});

export type GoogleFormsFoodRecallPrefill = z.infer<typeof GoogleFormsFoodRecallPrefillSchema>;

export const FoodRecallFormCatalogContract = {
  formId: 'nutrishift-food-recall-72h',
  platform: 'google_forms' as const,
  formKind: 'external' as const,
  baseUrl: 'https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform',
  urlParams: {
    nameKey: 'entry.1c90b87f',
    phoneKey: 'entry.33728e0c',
    codeKey: 'entry.25e2f1d5',
    appointmentKey: 'entry.133b97fc',
  },
  schemaAdapterKey: 'food_recall_v1',
  allowMultiplePerAppointment: true,
  isActive: true,
} as const;

export const FoodRecallAssignmentRuleContract = {
  id: 'rule_seed_food_recall_auto_attach',
  formId: 'nutrishift-food-recall-72h',
  ruleName: 'استدعاء الوجبات (72 ساعة) — إرفاق تلقائي بالموعد وإرسال يدوي',
  assignmentMode: 'auto_attach_manual_send' as const,
  matchScope: 'all_appointments' as const,
  matchValue: null,
  priority: 45,
  triggerTiming: 'on_booking' as const,
  dispatchChannels: ['whatsapp'] as const,
  isActive: true,
} as const;
