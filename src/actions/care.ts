'use server';

import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth/guards';
import { careGateway } from '@/modules/care/infrastructure/erpnext-care.gateway';
import { QuickVitalsInputSchema } from '@/modules/care/domain/vitals.types';
import type {
  CareSession,
  CareSessionStatus,
  CareModality,
} from '@/modules/care/domain/care-session.types';
import type {
  VitalSignsRecord,
  QuickVitalsInput,
} from '@/modules/care/domain/vitals.types';
import type {
  CareSessionFilter,
  CareVitalsFilter,
  CareAssessmentListItem,
} from '@/modules/care/domain/care-gateway.interface';
import type { CareTaskboardResponse } from '@/modules/online-care/contracts/online-care.contract';
import { CARE_CONFIG } from '@/config/care';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { CARE_COPY } from '@/copy/care';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { getPatientProfile } from '@/lib/erpnext/services';
import { AssessmentDispatcherService } from '@/modules/assessments/application/dispatch-assessment-link.service';
import type {
  AppointmentAssessmentsModalPayload,
  AssignFormToAppointmentInput,
  DispatchFormForAppointmentInput,
  DispatchStatus,
} from '@/modules/assessments/domain/assessment.types';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { appointmentAssessmentsQueryService } from '@/modules/assessments/application/appointment-assessments-query.service';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';

/**
 * Retrieves care sessions filtered by modality (online-care or physical-clinic)
 */
export async function getCareSessionsAction(
  filter: CareSessionFilter
): Promise<{ success: boolean; data?: CareSession[]; error?: string }> {
  try {
    await requireStaff('admin', 'receptionist', 'dietitian');
    const sessions = await careGateway.getSessions(filter);
    return { success: true, data: sessions };
  } catch (error: unknown) {
    console.error('[getCareSessionsAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

/**
 * Updates status of a care session with authenticated staff context
 */
export async function updateCareSessionStatusAction(
  sessionId: string,
  newStatus: CareSessionStatus,
  modality: CareModality
): Promise<{ success: boolean; error?: string }> {
  try {
    const staff = await requireStaff('admin', 'receptionist', 'dietitian');
    await careGateway.updateSessionStatus(sessionId, newStatus, {
      email: staff.email,
      name: staff.name || staff.email,
      role: staff.staffRole,
    });

    const route = modality === 'online-care' ? CARE_CONFIG.routes.online.sessions : CARE_CONFIG.routes.clinic.sessions;
    revalidatePath(route);
    return { success: true };
  } catch (error: unknown) {
    console.error('[updateCareSessionStatusAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.updateStatusFailed,
    };
  }
}

/**
 * Retrieves cross-facility Vitals Ledger
 */
export async function getVitalsLedgerAction(
  filter: CareVitalsFilter = {}
): Promise<{ success: boolean; data?: VitalSignsRecord[]; error?: string }> {
  try {
    await requireStaff('admin', 'receptionist', 'dietitian');
    const ledger = await careGateway.getVitalsLedger(filter);
    return { success: true, data: ledger };
  } catch (error: unknown) {
    console.error('[getVitalsLedgerAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

/**
 * Records quick vitals with automatic clinical metric computation
 */
export async function recordQuickVitalsAction(
  rawInput: QuickVitalsInput
): Promise<{ success: boolean; data?: VitalSignsRecord; error?: string }> {
  try {
    const validatedInput = QuickVitalsInputSchema.parse(rawInput);
    const staff = await requireStaff('admin', 'receptionist', 'dietitian');

    const created = await careGateway.recordQuickVitals(validatedInput, {
      email: staff.email,
      name: staff.name || staff.email,
      role: staff.staffRole,
    });

    revalidatePath(CARE_CONFIG.routes.vitals.root);
    return { success: true, data: created };
  } catch (error: unknown) {
    console.error('[recordQuickVitalsAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

/**
 * Retrieves modality-filtered patient assessments (online-care or physical-clinic)
 */
export async function getFilteredAssessmentsAction(
  modality: CareModality,
  status?: string
): Promise<{ success: boolean; data?: CareAssessmentListItem[]; error?: string }> {
  try {
    await requireStaff('admin', 'dietitian');
    const items = await careGateway.getFilteredAssessments(modality, status);
    return { success: true, data: items };
  } catch (error: unknown) {
    console.error('[getFilteredAssessmentsAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

/**
 * Retrieves modality-filtered care taskboard (assessments awaiting audit & due plans)
 */
export async function getCareTaskboardAction(
  modality: CareModality
): Promise<{ success: boolean; data?: CareTaskboardResponse; error?: string }> {
  try {
    await requireStaff('admin', 'dietitian');
    const board = await careGateway.getCareTaskboard(modality);
    return { success: true, data: board };
  } catch (error: unknown) {
    console.error('[getCareTaskboardAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : CARE_COPY.ar.errors.fetchFailed,
    };
  }
}

const ManualDispatchActionInputSchema = z.object({
  appointmentId: z.string().min(1),
  channel: z.enum(['whatsapp', 'email']).default('whatsapp'),
  forceResend: z.boolean().default(true),
});

const AppointmentLookupSchema = z.object({
  name: z.string(),
  patient: z.string(),
  patient_name: z.string().optional().nullable(),
  custom_patient_phone: z.string().optional().nullable(),
  patient_phone: z.string().optional().nullable(),
});

/**
 * Generates or resends a personalized Fillout assessment link for an appointment via WhatsApp or Email.
 * Resilient against database/provider downtime: returns deterministic URL and recoverable flag without throwing.
 */
export async function dispatchAssessmentLinkAction(rawInput: unknown): Promise<{
  success: boolean;
  dispatchStatus: DispatchStatus;
  assessmentUrl: string;
  providerMessageId?: string | null;
  error?: string;
  recoverable?: boolean;
}> {
  await requireStaff('admin', 'receptionist', 'dietitian');
  const parsed = ManualDispatchActionInputSchema.parse(rawInput);

  let patientId = '';
  let patientName = '';
  let patientPhone = '';
  let patientEmail: string | null = null;
  let formId: string = ASSESSMENT_CONFIG.primaryFormId;

  // 1. Try finding existing dispatch record in MariaDB (if DB is available)
  try {
    const existing = await assessmentDispatchRepository.findByAppointmentId(parsed.appointmentId);
    if (existing) {
      patientId = existing.patientId;
      patientName = existing.patientName;
      patientPhone = existing.patientPhone ?? '';
      patientEmail = existing.patientEmail ?? null;
      formId = existing.formId ?? formId;
    }
  } catch (dbError) {
    console.warn('[dispatchAssessmentLinkAction] MariaDB read fallback:', dbError);
  }

  // 2. If not found in dispatch repository or DB unavailable, look up appointment from ERPNext
  if (!patientId) {
    try {
      const appt = await erpnext.get(
        `/api/resource/Patient Appointment/${encodeURIComponent(parsed.appointmentId)}`,
        AppointmentLookupSchema
      );
      if (appt?.patient) {
        patientId = appt.patient;
        patientName = appt.patient_name || ASSESSMENT_CONFIG.dispatch.defaultFallbackName;
        patientPhone = appt.custom_patient_phone || appt.patient_phone || '';
        try {
          const profile = await getPatientProfile(appt.patient);
          if (profile?.patient_name) patientName = profile.patient_name;
          if (profile?.mobile) patientPhone = profile.mobile;
          if (profile?.email) patientEmail = profile.email;
        } catch {
          // ignore profile lookup failure
        }
      }
    } catch (erpError) {
      console.warn('[dispatchAssessmentLinkAction] ERPNext appointment lookup fallback:', erpError);
    }
  }

  // Compute deterministic URL in all cases
  const targetUrl = buildPersonalizedAssessmentUrl({
    appointmentId: parsed.appointmentId,
    patientId: patientId || parsed.appointmentId,
    patientName: patientName || ASSESSMENT_CONFIG.dispatch.defaultFallbackName,
    patientPhone,
    formId,
  });

  // 3. Attempt automated omnichannel dispatch
  try {
    const dispatcher = new AssessmentDispatcherService();
    const result = await dispatcher.dispatchAssessmentInvitation({
      appointmentId: parsed.appointmentId,
      patientId: patientId || parsed.appointmentId,
      patientName: patientName || ASSESSMENT_CONFIG.dispatch.defaultFallbackName,
      patientPhone,
      patientEmail,
      customerId: '',
      formId,
      targetChannels: [parsed.channel],
      attemptKey: parsed.forceResend ? String(Date.now()) : undefined,
    });

    try {
      revalidatePath('/admin/appointments');
      if (patientId) revalidatePath(`/admin/patients/${encodeURIComponent(patientId)}`);
    } catch {
      // ignore revalidate failures in testing or background environments
    }

    return {
      success: result.dispatchStatus === 'sent' || result.dispatchStatus === 'partial',
      dispatchStatus: result.dispatchStatus,
      assessmentUrl: result.targetUrl,
      providerMessageId: result.providerMessageId,
      error: result.lastError ?? undefined,
      recoverable: true,
    };
  } catch (dispatchError: unknown) {
    const errMessage = dispatchError instanceof Error ? dispatchError.message : String(dispatchError);
    console.warn('[dispatchAssessmentLinkAction] Automated dispatch failed, returning deterministic URL:', errMessage);

    return {
      success: false,
      dispatchStatus: 'skipped_no_provider',
      assessmentUrl: targetUrl,
      providerMessageId: null,
      error: 'تعذر الإرسال التلقائي عبر النظام — يمكنك إرسال الرابط يدوياً عبر واتساب',
      recoverable: true,
    };
  }
}

/**
 * Retrieves the full multi-form modal payload for an appointment.
 */
export async function getAppointmentAssessmentFormsAction(
  appointmentId: string
): Promise<{ success: boolean; data?: AppointmentAssessmentsModalPayload; error?: string }> {
  try {
    await requireStaff('admin', 'dietitian', 'receptionist');
    const data = await appointmentAssessmentsQueryService.getAppointmentAssessmentsModalPayload(appointmentId);
    return { success: true, data };
  } catch (error: unknown) {
    console.error('[getAppointmentAssessmentFormsAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تحميل نماذج التقييم للموعد',
    };
  }
}

/**
 * Assigns an additional form from catalog to an appointment.
 */
export async function assignAssessmentFormAction(
  input: AssignFormToAppointmentInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const session = await requireStaff('admin', 'dietitian', 'receptionist');
    const form = await assessmentFormCatalogRepository.findByFormId(input.formId);
    if (!form) {
      return { success: false, error: 'النموذج المحدد غير موجود' };
    }

    const assessmentUrl = buildPersonalizedAssessmentUrl({
      appointmentId: input.appointmentId,
      patientId: input.patientId,
      patientName: input.patientName,
      patientPhone: input.patientPhone || '',
      formId: input.formId,
    });

    await assessmentDispatchRepository.upsertForAppointmentForm({
      appointmentId: input.appointmentId,
      patientId: input.patientId,
      patientName: input.patientName,
      patientPhone: input.patientPhone || null,
      patientEmail: input.patientEmail || null,
      formId: input.formId,
      assessmentUrl,
      primaryChannel: input.channel || 'whatsapp',
      assignmentSource: 'manual_staff',
      assignedBy: session.email,
    });

    if (input.sendImmediately) {
      await dispatchFormForAppointmentAction({
        appointmentId: input.appointmentId,
        formId: input.formId,
        channel: input.channel || 'whatsapp',
      });
    }

    return { success: true };
  } catch (error: unknown) {
    console.error('[assignAssessmentFormAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تعيين نموذج التقييم',
    };
  }
}

/**
 * Dispatches or resends a specific form instance for an appointment.
 */
export async function dispatchFormForAppointmentAction(
  input: DispatchFormForAppointmentInput
): Promise<{ success: boolean; dispatchStatus: DispatchStatus; assessmentUrl: string; error?: string }> {
  try {
    await requireStaff('admin', 'dietitian', 'receptionist');
    const dispatch = await assessmentDispatchRepository.findByAppointmentAndForm(
      input.appointmentId,
      input.formId
    );

    let patientId = dispatch?.patientId || '';
    let patientName = dispatch?.patientName || '';
    let patientPhone = dispatch?.patientPhone || '';
    const patientEmail = dispatch?.patientEmail || null;

    if (!dispatch) {
      try {
        const appt = await erpnext.get<Record<string, unknown>>(
          `resource/Patient Appointment/${encodeURIComponent(input.appointmentId)}`,
          z.record(z.string(), z.unknown())
        );
        if (appt?.patient) {
          patientId = String(appt.patient);
          patientName = String(appt.patient_name || '');
          patientPhone = String(appt.custom_patient_phone || appt.patient_phone || '');
        }
      } catch (e) {
        console.warn('[dispatchFormForAppointmentAction] ERPNext appointment lookup fallback:', e);
      }
    }

    const targetUrl =
      dispatch?.assessmentUrl ||
      buildPersonalizedAssessmentUrl({
        appointmentId: input.appointmentId,
        patientId,
        patientName,
        patientPhone,
        formId: input.formId,
      });

    try {
      const dispatcher = new AssessmentDispatcherService();
      const result = await dispatcher.dispatchAssessmentInvitation({
        appointmentId: input.appointmentId,
        patientId,
        patientName,
        patientPhone,
        patientEmail,
        customerId: '',
        formId: input.formId,
        targetChannels: [input.channel || 'whatsapp'],
      });

      return {
        success: result.dispatchStatus === 'sent' || result.dispatchStatus === 'partial',
        dispatchStatus: result.dispatchStatus,
        assessmentUrl: result.targetUrl,
        error: result.lastError ?? undefined,
      };
    } catch (dispatchErr: unknown) {
      return {
        success: false,
        dispatchStatus: 'skipped_no_provider',
        assessmentUrl: targetUrl,
        error: dispatchErr instanceof Error ? dispatchErr.message : 'تعذر الإرسال الآلي',
      };
    }
  } catch (error: unknown) {
    console.error('[dispatchFormForAppointmentAction] Error:', error);
    return {
      success: false,
      dispatchStatus: 'failed',
      assessmentUrl: '',
      error: error instanceof Error ? error.message : 'فشل معالجة الإرسال',
    };
  }
}

export const dispatchAssessmentFormAction = dispatchFormForAppointmentAction;

