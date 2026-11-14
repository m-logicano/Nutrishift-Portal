/**
 * Contract: Automated Assessment Link Dispatch Service
 * Feature: 049-patient-assessment-system
 */

import { z } from 'zod';
import { AssessmentDispatchPayloadSchema } from '../data-model';

export const GeneratedAssessmentUrlSchema = z.object({
  appointmentId: z.string(),
  patientId: z.string(),
  targetUrl: z.string().url(),
  channelResults: z.record(z.string(), z.boolean()),
  dispatchedAt: z.string(),
});

export type GeneratedAssessmentUrl = z.infer<typeof GeneratedAssessmentUrlSchema>;

export interface IAssessmentDispatcherService {
  /**
   * Generates a personalized Fillout/Tally URL pre-filled with patient credentials
   */
  generatePersonalizedAssessmentUrl(data: {
    appointmentId: string;
    patientId: string;
    patientName: string;
    patientPhone: string;
    formId?: string;
  }): string;

  /**
   * Dispatches assessment link to patient across omnichannel communications (WhatsApp, SMS, Email)
   */
  dispatchAssessmentInvitation(
    payload: z.infer<typeof AssessmentDispatchPayloadSchema>
  ): Promise<GeneratedAssessmentUrl>;
}
