'use server';

import { revalidatePath } from 'next/cache';
import { requireStaff } from '@/lib/auth/guards';
import { revalidateVitalsCaches } from '@/lib/care/revalidate-vitals-caches';
import { careGateway } from '@/modules/care/infrastructure/erpnext-care.gateway';
import {
  QuickVitalsInputSchema,
  UpdateQuickVitalsInputSchema,
  DeleteQuickVitalsInputSchema,
} from '@/modules/care/domain/vitals.types';
import type {
  CareSession,
  CareSessionStatus,
  CareModality,
} from '@/modules/care/domain/care-session.types';
import type {
  VitalSignsRecord,
  QuickVitalsInput,
  UpdateQuickVitalsInput,
  DeleteQuickVitalsInput,
} from '@/modules/care/domain/vitals.types';
import type {
  CareSessionFilter,
  CareVitalsFilter,
  CareAssessmentListItem,
} from '@/modules/care/domain/care-gateway.interface';
import type { CareTaskboardResponse } from '@/modules/online-care/contracts/online-care.contract';
import { CARE_CONFIG } from '@/config/care';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { ASSESSMENT_CONFIG, type PrefillSourceKey } from '@/config/assessments';
import { CARE_COPY } from '@/copy/care';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { resolveAuthorizedTenantId } from '@/modules/tenants/application/resolve-authorized-tenant';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { getPatientProfile } from '@/lib/erpnext/services';
import { formatZodError } from '@/lib/validation/zod-error';
import { AssessmentDispatcherService } from '@/modules/assessments/application/dispatch-assessment-link.service';
import type {
  AppointmentAssessmentsModalPayload,
  AssignFormToAppointmentInput,
  DispatchFormForAppointmentInput,
  DispatchStatus,
} from '@/modules/assessments/domain/assessment.types';
import { evaluateFormPrerequisites } from '@/modules/assessments/domain/evaluate-prerequisites';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { appointmentAssessmentsQueryService } from '@/modules/assessments/application/appointment-assessments-query.service';
import { resolveAppointmentModality } from '@/modules/assessments/application/resolve-appointment-modality';
import { resolveAppointmentAssessmentPrefill } from '@/modules/assessments/application/resolve-appointment-prefill';
import {
  resumeHeldAssessmentFlowsForAppointment,
  resumeHeldAssessmentFlowsForPatient,
} from '@/modules/assessments/application/resume-held-after-vitals.service';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';

function formatPrerequisitesBlockedError(missingKeys: PrefillSourceKey[]): string {
  const labels = assessmentsCopyAr.modal.prerequisites.fieldLabels as Record<PrefillSourceKey, string>;
  const formatted = missingKeys.map((k) => labels[k] || k).join('، ');
  return assessmentsCopyAr.modal.prerequisites.blockedError(formatted);
}

/**
 * Retrieves care sessions filtered by modality (online-care or physical-clinic)
 */
export async function getCareSessionsAction(
  filter: CareSessionFilter
): Promise<{ success: boolean; data?: CareSession[]; error?: string }> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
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
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    const { tenantId } = await resolveAuthorizedTenantId();
    await careGateway.updateSessionStatus(sessionId, newStatus, {
      email: staff.email,
      name: staff.name || staff.email,
      role: staff.staffRole,
    }, tenantId);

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
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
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

async function tryResumeHeldFlows(
  actionName: string,
  appointmentId: string | null | undefined,
  patientId: string
): Promise<void> {
  try {
    if (appointmentId) {
      await resumeHeldAssessmentFlowsForAppointment(appointmentId, patientId);
    } else if (ASSESSMENT_CONFIG.prerequisites.vitalsFallbackPolicy !== 'appointment_only') {
      await resumeHeldAssessmentFlowsForPatient(patientId);
    }
  } catch (resumeErr) {
    console.error(
      `[${actionName}] Failed resuming held assessment flows for ${appointmentId ? `appointment "${appointmentId}"` : `patient "${patientId}"`}:`,
      resumeErr
    );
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
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

    const created = await careGateway.recordQuickVitals(validatedInput, {
      email: staff.email,
      name: staff.name || staff.email,
      role: staff.staffRole,
    });

    await tryResumeHeldFlows(
      'recordQuickVitalsAction',
      validatedInput.appointmentId,
      validatedInput.patientId
    );
    revalidateVitalsCaches(validatedInput.patientId, validatedInput.appointmentId);
    return { success: true, data: created };
  } catch (error: unknown) {
    console.error('[recordQuickVitalsAction] Error:', error);
    return {
      success: false,
      error: formatZodError(error, CARE_COPY.ar.vitals.toasts.vitalsSavedError),
    };
  }
}

/**
 * Updates an existing Vital Signs record in place instead of inserting a duplicate row
 */
export async function updateQuickVitalsAction(
  rawInput: UpdateQuickVitalsInput
): Promise<{ success: boolean; data?: VitalSignsRecord; error?: string }> {
  try {
    const validatedInput = UpdateQuickVitalsInputSchema.parse(rawInput);
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);

    const updated = await careGateway.updateQuickVitals(validatedInput, {
      email: staff.email,
      name: staff.name || staff.email,
      role: staff.staffRole,
    });

    const linkedAppointmentId = updated.appointmentId || validatedInput.appointmentId;
    await tryResumeHeldFlows(
      'updateQuickVitalsAction',
      linkedAppointmentId,
      validatedInput.patientId
    );
    revalidateVitalsCaches(validatedInput.patientId, linkedAppointmentId);
    return { success: true, data: updated };
  } catch (error: unknown) {
    console.error('[updateQuickVitalsAction] Error:', error);
    return {
      success: false,
      error: formatZodError(error, CARE_COPY.ar.vitals.toasts.vitalsUpdatedError),
    };
  }
}

/**
 * Permanently deletes a draft ERPNext Vital Signs record.
 * Restricted to clinical practitioners (admin, clinic_manager, dietitian, nurse).
 */
export async function deleteQuickVitalsAction(
  rawInput: DeleteQuickVitalsInput
): Promise<{ success: boolean; error?: string }> {
  try {
    const validatedInput = DeleteQuickVitalsInputSchema.parse(rawInput);
    const staff = await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);

    const deleted = await careGateway.deleteQuickVitals(validatedInput, {
      email: staff.email,
      name: staff.name || staff.email,
      role: staff.staffRole,
    });

    revalidateVitalsCaches(validatedInput.patientId, deleted.appointmentId);
    return { success: true };
  } catch (error: unknown) {
    console.error('[deleteQuickVitalsAction] Error:', error);
    return {
      success: false,
      error: formatZodError(error, CARE_COPY.ar.vitals.toasts.vitalsDeletedError),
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
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);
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
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalPractitioners);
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
  formId: z.string().trim().min(1).optional(),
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
  missingPrerequisites?: PrefillSourceKey[];
  providerMessageId?: string | null;
  error?: string;
  recoverable?: boolean;
}> {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
  const parsed = ManualDispatchActionInputSchema.parse(rawInput);

  let patientId = '';
  let patientName = '';
  let patientPhone = '';
  let patientEmail: string | null = null;
  let formId: string = parsed.formId ?? ASSESSMENT_CONFIG.primaryFormId;

  // 1. Try finding existing dispatch record in MariaDB (if DB is available)
  try {
    const existing = parsed.formId
      ? await assessmentDispatchRepository.findByAppointmentAndForm(
          parsed.appointmentId,
          parsed.formId
        )
      : await assessmentDispatchRepository.findByAppointmentId(parsed.appointmentId);
    if (existing) {
      patientId = existing.patientId;
      patientName = existing.patientName;
      patientPhone = existing.patientPhone ?? '';
      patientEmail = existing.patientEmail ?? null;
      formId = parsed.formId ?? existing.formId ?? formId;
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

  let formDef = null;
  try {
    formDef = await assessmentFormCatalogRepository.findByFormId(formId);
  } catch (catalogErr) {
    console.warn('[dispatchAssessmentLinkAction] Form catalog lookup fallback:', catalogErr);
  }

  const [prefill, modality] = await Promise.all([
    resolveAppointmentAssessmentPrefill({
      appointmentId: parsed.appointmentId,
      patientId: patientId || null,
    }),
    resolveAppointmentModality(parsed.appointmentId),
  ]);
  const effectiveEmail = patientEmail || prefill.patientEmail;

  const prereqEval = evaluateFormPrerequisites({
    formSchema: formDef?.formSchema,
    modality,
    prefill: {
      patientCode: patientId || parsed.appointmentId,
      appointmentId: parsed.appointmentId,
      patientPhone,
      patientName: patientName || ASSESSMENT_CONFIG.dispatch.defaultFallbackName,
      patientEmail: effectiveEmail,
      vitals: prefill.vitals,
    },
  });

  if (!prereqEval.satisfied && prereqEval.blockDispatch) {
    return {
      success: false,
      dispatchStatus: 'awaiting_prerequisites',
      assessmentUrl: '',
      missingPrerequisites: prereqEval.missingKeys,
      providerMessageId: null,
      error: formatPrerequisitesBlockedError(prereqEval.missingKeys),
      recoverable: false,
    };
  }

  // Compute deterministic URL in all cases
  const targetUrl = buildPersonalizedAssessmentUrl({
    appointmentId: parsed.appointmentId,
    patientId: patientId || parsed.appointmentId,
    patientName: patientName || ASSESSMENT_CONFIG.dispatch.defaultFallbackName,
    patientPhone,
    patientEmail: effectiveEmail,
    vitals: prefill.vitals,
    modality,
    formId,
    baseFormUrl: formDef?.baseUrl,
    urlParamsMapping: formDef?.urlParams,
    formSchema: formDef?.formSchema,
  });

  // 3. Attempt automated omnichannel dispatch
  try {
    const dispatcher = new AssessmentDispatcherService();
    const result = await dispatcher.dispatchAssessmentInvitation({
      appointmentId: parsed.appointmentId,
      patientId: patientId || parsed.appointmentId,
      patientName: patientName || ASSESSMENT_CONFIG.dispatch.defaultFallbackName,
      patientPhone,
      patientEmail: effectiveEmail,
      customerId: '',
      formId,
      baseFormUrl: formDef?.baseUrl,
      urlParamsMapping: formDef?.urlParams,
      formSchema: formDef?.formSchema,
      vitals: prefill.vitals,
      modality,
      targetChannels: [parsed.channel],
      attemptKey: parsed.forceResend ? String(Date.now()) : undefined,
      dispatchMode: 'sync',
    });

    try {
      revalidatePath('/admin/appointments');
      if (patientId) revalidatePath(`/admin/patients/${encodeURIComponent(patientId)}`);
    } catch {
      // ignore revalidate failures in testing or background environments
    }

    return {
      success: ['sent', 'partial'].includes(result.dispatchStatus),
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
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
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
): Promise<{
  success: boolean;
  dispatchStatus?: DispatchStatus;
  missingPrerequisites?: PrefillSourceKey[];
  error?: string;
}> {
  try {
    const session = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    const form = await assessmentFormCatalogRepository.findByFormId(input.formId);
    if (!form) {
      return { success: false, error: 'النموذج المحدد غير موجود' };
    }

    const [prefill, modality] = await Promise.all([
      resolveAppointmentAssessmentPrefill({
        appointmentId: input.appointmentId,
        patientId: input.patientId,
      }),
      form.formSchema?.dispatchRequirements?.rules?.length
        ? resolveAppointmentModality(input.appointmentId)
        : Promise.resolve('unassigned' as const),
    ]);
    const effectiveEmail = input.patientEmail || prefill.patientEmail;

    const prereqEval = evaluateFormPrerequisites({
      formSchema: form.formSchema,
      modality,
      prefill: {
        patientCode: input.patientId,
        appointmentId: input.appointmentId,
        patientPhone: input.patientPhone,
        patientName: input.patientName,
        patientEmail: effectiveEmail,
        vitals: prefill.vitals,
      },
    });
    const isBlocked = !prereqEval.satisfied && prereqEval.blockDispatch;

    const assessmentUrl = isBlocked
      ? ''
      : buildPersonalizedAssessmentUrl({
          appointmentId: input.appointmentId,
          patientId: input.patientId,
          patientName: input.patientName,
          patientPhone: input.patientPhone || '',
          patientEmail: effectiveEmail,
          vitals: prefill.vitals,
          modality,
          formId: input.formId,
          baseFormUrl: form.baseUrl,
          urlParamsMapping: form.urlParams,
          formSchema: form.formSchema,
        });

    await assessmentDispatchRepository.upsertForAppointmentForm({
      appointmentId: input.appointmentId,
      patientId: input.patientId,
      patientName: input.patientName,
      patientPhone: input.patientPhone || null,
      patientEmail: effectiveEmail,
      formId: input.formId,
      assessmentUrl,
      primaryChannel: input.channel || 'whatsapp',
      dispatchStatus: isBlocked ? 'awaiting_prerequisites' : 'pending',
      assignmentSource: 'manual_staff',
      assignedBy: session.email,
      autoDispatchWhenReady: false,
    });

    if (isBlocked) {
      if (input.sendImmediately) {
        return {
          success: false,
          dispatchStatus: 'awaiting_prerequisites',
          missingPrerequisites: prereqEval.missingKeys,
          error: formatPrerequisitesBlockedError(prereqEval.missingKeys),
        };
      }
      return {
        success: true,
        dispatchStatus: 'awaiting_prerequisites',
        missingPrerequisites: prereqEval.missingKeys,
      };
    }

    if (input.sendImmediately) {
      return await dispatchFormForAppointmentAction({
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
): Promise<{
  success: boolean;
  dispatchStatus: DispatchStatus;
  assessmentUrl: string;
  missingPrerequisites?: PrefillSourceKey[];
  error?: string;
}> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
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

    const [form, prefill, modality] = await Promise.all([
      assessmentFormCatalogRepository.findByFormId(input.formId),
      resolveAppointmentAssessmentPrefill({
        appointmentId: input.appointmentId,
        patientId: patientId || null,
      }),
      resolveAppointmentModality(input.appointmentId),
    ]);
    const effectiveEmail = patientEmail || prefill.patientEmail;

    const prereqEval = evaluateFormPrerequisites({
      formSchema: form?.formSchema,
      modality,
      prefill: {
        patientCode: patientId,
        appointmentId: input.appointmentId,
        patientPhone,
        patientName,
        patientEmail: effectiveEmail,
        vitals: prefill.vitals,
      },
    });

    if (!prereqEval.satisfied && prereqEval.blockDispatch) {
      return {
        success: false,
        dispatchStatus: 'awaiting_prerequisites',
        assessmentUrl: '',
        missingPrerequisites: prereqEval.missingKeys,
        error: formatPrerequisitesBlockedError(prereqEval.missingKeys),
      };
    }

    const targetUrl =
      form || dispatch?.assessmentUrl
        ? buildPersonalizedAssessmentUrl({
            appointmentId: input.appointmentId,
            patientId,
            patientName,
            patientPhone,
            patientEmail: effectiveEmail,
            vitals: prefill.vitals,
            modality,
            formId: input.formId,
            baseFormUrl: form?.baseUrl,
            urlParamsMapping: form?.urlParams,
            formSchema: form?.formSchema,
          })
        : '';

    try {
      const dispatcher = new AssessmentDispatcherService();
      const result = await dispatcher.dispatchAssessmentInvitation({
        appointmentId: input.appointmentId,
        patientId,
        patientName,
        patientPhone,
        patientEmail: effectiveEmail,
        customerId: '',
        formId: input.formId,
        baseFormUrl: form?.baseUrl,
        urlParamsMapping: form?.urlParams,
        formSchema: form?.formSchema,
        vitals: prefill.vitals,
        modality,
        targetChannels: [input.channel || 'whatsapp'],
        attemptKey: input.forceResend ? String(Date.now()) : undefined,
        dispatchMode: 'sync',
      });

      return {
        success: ['sent', 'partial'].includes(result.dispatchStatus),
        dispatchStatus: result.dispatchStatus,
        assessmentUrl: result.targetUrl,
        missingPrerequisites: result.missingPrerequisites,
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

export async function dispatchAssessmentFormAction(
  input: Parameters<typeof dispatchFormForAppointmentAction>[0]
) {
  return dispatchFormForAppointmentAction(input);
}

const ConfirmManualAssessmentDispatchSchema = z.object({
  appointmentId: z.string().trim().min(1, 'Appointment ID is required'),
  formId: z.string().trim().min(1, 'Form ID is required'),
});

export type ConfirmManualAssessmentDispatchInput = z.infer<typeof ConfirmManualAssessmentDispatchSchema>;

/**
 * Confirms manual dispatch of an assessment form instance for an appointment.
 * Sets dispatch_status to 'sent' and logs manual confirmation channel outcome.
 */
export async function confirmManualAssessmentDispatchAction(
  rawInput: unknown
): Promise<{ success: boolean; dispatchStatus?: DispatchStatus; error?: string }> {
  try {
    const session = await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    const parsed = ConfirmManualAssessmentDispatchSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || 'بيانات تأكيد الإرسال غير صحيحة',
      };
    }

    const { appointmentId, formId } = parsed.data;

    let dispatch = await assessmentDispatchRepository.findByAppointmentAndForm(appointmentId, formId);
    const catalogForm = await assessmentFormCatalogRepository.findByFormId(formId).catch(() => null);
    const hasPrereqRules = Boolean(catalogForm?.formSchema?.dispatchRequirements?.rules?.length);

    if (hasPrereqRules) {
      const [modality, prefill] = await Promise.all([
        resolveAppointmentModality(appointmentId),
        resolveAppointmentAssessmentPrefill({
          appointmentId,
          patientId: dispatch?.patientId || null,
        }),
      ]);
      const prereqEval = evaluateFormPrerequisites({
        formSchema: catalogForm?.formSchema,
        modality,
        prefill: {
          patientCode: dispatch?.patientId,
          appointmentId,
          patientPhone: dispatch?.patientPhone,
          patientName: dispatch?.patientName,
          patientEmail: dispatch?.patientEmail || prefill.patientEmail,
          vitals: prefill.vitals,
        },
      });
      if (!prereqEval.satisfied && prereqEval.blockDispatch) {
        return {
          success: false,
          dispatchStatus: 'awaiting_prerequisites',
          error: formatPrerequisitesBlockedError(prereqEval.missingKeys),
        };
      }
    }

    if (!dispatch) {
      let patientId = '';
      let patientName = '';
      let patientPhone = '';
      let patientEmail: string | null = null;

      try {
        const appt = await erpnext.get<Record<string, unknown>>(
          `resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
          z.record(z.string(), z.unknown())
        );
        if (appt?.patient) {
          patientId = String(appt.patient);
          patientName = String(appt.patient_name || '');
          patientPhone = String(appt.custom_patient_phone || appt.patient_phone || '');
          patientEmail = appt.custom_patient_email ? String(appt.custom_patient_email) : null;
        }
      } catch (e) {
        console.warn('[confirmManualAssessmentDispatchAction] ERPNext appointment lookup fallback:', e);
      }

      const [prefill, modality] = await Promise.all([
        resolveAppointmentAssessmentPrefill({
          appointmentId,
          patientId: patientId || null,
        }),
        resolveAppointmentModality(appointmentId),
      ]);
      const effectiveEmail = patientEmail || prefill.patientEmail;
      const assessmentUrl = buildPersonalizedAssessmentUrl({
        appointmentId,
        patientId,
        patientName,
        patientPhone,
        patientEmail: effectiveEmail,
        vitals: prefill.vitals,
        modality,
        formId,
        baseFormUrl: catalogForm?.baseUrl,
        urlParamsMapping: catalogForm?.urlParams,
        formSchema: catalogForm?.formSchema,
      });

      dispatch = await assessmentDispatchRepository.upsertForAppointmentForm({
        appointmentId,
        patientId,
        patientName,
        patientPhone: patientPhone || null,
        patientEmail: effectiveEmail,
        formId,
        assessmentUrl,
        primaryChannel: 'whatsapp',
        assignmentSource: 'manual_staff',
        assignedBy: session.email,
      });
    }

    const updated = await assessmentDispatchRepository.markAttemptOutcome(appointmentId, formId, {
      dispatchStatus: 'sent',
      channelResults: {
        whatsapp: {
          status: 'sent',
          messageId: `manual-${Date.now()}`,
          providerType: 'manual_staff',
        },
      },
      providerMessageId: `manual-${Date.now()}`,
      lastError: null,
    });

    try {
      revalidatePath('/admin/appointments');
      if (dispatch.patientId) {
        revalidatePath(`/admin/patients/${encodeURIComponent(dispatch.patientId)}`);
      }
    } catch {
      // ignore revalidation in test or background environments
    }

    return {
      success: true,
      dispatchStatus: updated.dispatchStatus,
    };
  } catch (error: unknown) {
    console.error('[confirmManualAssessmentDispatchAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل تأكيد الإرسال يدوياً',
    };
  }
}

/**
 * Reverts a manual assessment send confirmation back to 'pending'.
 */
export async function undoManualAssessmentDispatchAction(
  rawInput: ConfirmManualAssessmentDispatchInput
): Promise<{ success: boolean; dispatchStatus?: string; error?: string }> {
  try {
    await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
    const parsed = ConfirmManualAssessmentDispatchSchema.safeParse(rawInput);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues.map((i) => i.message).join(', '),
      };
    }

    const { appointmentId, formId } = parsed.data;
    const dispatch = await assessmentDispatchRepository.findByAppointmentAndForm(
      appointmentId,
      formId
    );

    if (!dispatch) {
      return {
        success: false,
        error: 'سجل إرسال التقييم غير موجود لهذا الموعد',
      };
    }

    const updated = await assessmentDispatchRepository.markAttemptOutcome(appointmentId, formId, {
      dispatchStatus: 'pending',
      channelResults: {},
      providerMessageId: null,
      lastError: null,
    });

    try {
      revalidatePath('/admin/appointments');
      if (dispatch.patientId) {
        revalidatePath(`/admin/patients/${encodeURIComponent(dispatch.patientId)}`);
      }
    } catch {
      // ignore revalidation in test environments
    }

    return {
      success: true,
      dispatchStatus: updated.dispatchStatus,
    };
  } catch (error: unknown) {
    console.error('[undoManualAssessmentDispatchAction] Error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'فشل التراجع عن تأكيد الإرسال',
    };
  }
}

