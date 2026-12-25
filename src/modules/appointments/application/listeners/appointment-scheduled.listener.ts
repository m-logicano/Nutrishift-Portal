import { ASSESSMENT_CONFIG } from '@/config/assessments';
import {
  AssessmentDispatcherService,
  type GeneratedAssessmentUrl,
} from '@/modules/assessments/application/dispatch-assessment-link.service';
import type {
  AssessmentDispatchPayload,
  AssessmentModality,
  AssessmentPrefillVitals,
  DispatchChannel,
  InternalFormSchemaDefinition,
  UrlParamsMapping,
} from '@/modules/assessments/domain/assessment.types';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';

export interface AppointmentScheduledEvent {
  appointmentId: string;
  patientId: string;
  patientName: string;
  patientPhone: string;
  patientEmail?: string | null;
  customerId?: string;
  tenantId?: string;
  branchId?: string | null;
  formId?: string;
  baseFormUrl?: string;
  urlParamsMapping?: Partial<UrlParamsMapping>;
  formSchema?: InternalFormSchemaDefinition | null;
  vitals?: AssessmentPrefillVitals | null;
  modality?: AssessmentModality;
  autoDispatchOnUnlock?: boolean;
  channel?: DispatchChannel;
  targetChannels?: DispatchChannel[];
}

export async function onAppointmentScheduledListener(
  event: AppointmentScheduledEvent
): Promise<GeneratedAssessmentUrl | null> {
  if (!event.appointmentId || !event.patientId) {
    console.warn(
      '[AppointmentScheduledListener] Missing appointment or patient identifier; skipping assessment dispatch.'
    );
    return null;
  }

  const targetFormId = event.formId || ASSESSMENT_CONFIG.primaryFormId;
  const targetChannels =
    event.targetChannels || (event.channel ? [event.channel] : [...ASSESSMENT_CONFIG.dispatch.defaultChannels]);

  const dispatcher = new AssessmentDispatcherService();
  const payload: AssessmentDispatchPayload = {
    appointmentId: event.appointmentId,
    patientId: event.patientId,
    patientName: event.patientName || ASSESSMENT_CONFIG.dispatch.defaultFallbackName,
    patientPhone: event.patientPhone || '',
    patientEmail: event.patientEmail ?? null,
    tenantId: event.tenantId,
    branchId: event.branchId ?? null,
    customerId: event.customerId || '',
    formId: targetFormId,
    baseFormUrl: event.baseFormUrl,
    urlParamsMapping: event.urlParamsMapping,
    formSchema: event.formSchema,
    vitals: event.vitals,
    modality: event.modality,
    autoDispatchOnUnlock: event.autoDispatchOnUnlock ?? true,
    targetChannels,
  };

  try {
    const result = await dispatcher.dispatchAssessmentInvitation(payload);
    if (result.dispatchStatus === 'failed') {
      console.error(
        `[AppointmentScheduledListener] Dispatch failed for ${event.appointmentId}: ${result.lastError ?? 'unknown'}`
      );
    }
    return result;
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(
      `[AppointmentScheduledListener] Unexpected dispatch error for ${event.appointmentId}:`,
      err
    );
    try {
      await assessmentDispatchRepository.markAttemptOutcome(event.appointmentId, {
        dispatchStatus: 'failed',
        channelResults: {},
        lastError: message,
      });
    } catch (repoErr) {
      console.error(
        `[AppointmentScheduledListener] Failed persisting dispatch error state for ${event.appointmentId}:`,
        repoErr
      );
    }
    return null;
  }
}
