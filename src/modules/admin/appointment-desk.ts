import 'server-only';
import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { revalidateTag } from 'next/cache';
import { AppointmentDocSchema } from '@/lib/erpnext/types';
import { formatClinicDateTime } from '@/lib/timezone';
import { APPOINTMENTS_CONFIG } from '@/config/appointments';
import type { FinancialPaymentStatus, PaymentMode } from '@/modules/billing/types';
import {
  reconcileAppointmentPaymentStatus,
  resolvePersistedAppointmentAmounts,
} from '@/modules/billing/appointment-pricing-resolver';

export { reconcileAppointmentPaymentStatus };
import type { ConfirmationStatus } from '@/modules/appointments/domain/appointment.types';
import { getDoctorCustomizationsFromCache } from '@/modules/catalog/infrastructure/redis-catalog.repo';
import { resolveDoctorCustomization } from '@/modules/catalog/domain/practitioner-customization-resolver';
import { getClinicDefaults } from '@/modules/admin/clinic-settings';
import type { AppointmentTransitionTimestamps } from '@/modules/appointments/domain/queue-telemetry-contracts';
import { ConfigurationError } from '@/lib/errors';
import { assertAppointmentSchemaError } from '@/lib/erpnext/appointment-schema-guard';
import {
  resolveAppointmentServiceLabel,
  resolvePersistedAppointmentDuration,
} from '@/modules/appointments/domain/appointment-duration-snapshot';
import { loadCatalogNameMap } from '@/modules/catalog/infrastructure/catalog-name-map';
import { buildPersonalizedAssessmentUrl } from '@/lib/assessments/build-url';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { CARE_CONFIG } from '@/config/care';
import type {
  AppointmentAssessmentSummary,
  AssessmentPrefillVitals,
  DispatchStatus,
} from '@/modules/assessments/domain/assessment.types';
import { evaluateFormPrerequisites } from '@/modules/assessments/domain/evaluate-prerequisites';
import {
  hasCoreVitalsMeasurements,
  selectPrefillVitalsDoc,
} from '@/modules/assessments/domain/prefill-vitals';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { getRequiredDefaultTenantId } from '@/config/communications';
import {
  getAppointmentWorkflowSummaries,
  type AppointmentWorkflowSummary,
} from '@/lib/workflows/patient-workflows.service';
import { emitExaminationCompletedEvent } from '@/modules/appointments/application/emit-examination-completed.service';
import { erpnextPatientGateway } from '@/modules/patients/infrastructure/erpnext-patient.gateway';

function toOptionalNum(val: number | string | null | undefined): number | null {
  if (val === undefined || val === null || val === '') return null;
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function toDeskPrefillVitals(v: {
  weight?: number | string | null;
  height?: number | string | null;
  bmi?: number | string | null;
  upper_waist?: number | string | null;
  lower_waist?: number | string | null;
  mid_waist?: number | string | null;
  bp_systolic?: number | string | null;
  bp_diastolic?: number | string | null;
  pulse?: number | string | null;
  spo2?: number | string | null;
  respiratory_rate?: number | string | null;
  temperature?: number | string | null;
  rbs?: number | string | null;
}): AssessmentPrefillVitals | null {
  const rawH = toOptionalNum(v.height);
  const heightCm =
    rawH !== null
      ? rawH <= CARE_CONFIG.vitals.heightMetersThreshold
        ? Math.round(rawH * 100)
        : rawH
      : null;
  const weightKg = toOptionalNum(v.weight);
  if (weightKg === null && heightCm === null && toOptionalNum(v.bp_systolic) === null) {
    return null;
  }
  return {
    weightKg,
    heightCm,
    bmi: toOptionalNum(v.bmi),
    upperWaistCm: toOptionalNum(v.upper_waist),
    lowerWaistCm: toOptionalNum(v.lower_waist),
    midWaistCm: toOptionalNum(v.mid_waist),
    bpSystolic: toOptionalNum(v.bp_systolic) ? Math.round(toOptionalNum(v.bp_systolic)!) : null,
    bpDiastolic: toOptionalNum(v.bp_diastolic) ? Math.round(toOptionalNum(v.bp_diastolic)!) : null,
    pulse: toOptionalNum(v.pulse) ? Math.round(toOptionalNum(v.pulse)!) : null,
    spo2: toOptionalNum(v.spo2) ? Math.round(toOptionalNum(v.spo2)!) : null,
    respiratoryRate: toOptionalNum(v.respiratory_rate) ? Math.round(toOptionalNum(v.respiratory_rate)!) : null,
    temperature: toOptionalNum(v.temperature),
    rbs: toOptionalNum(v.rbs),
  };
}

// Extended appointment schema with receptionist-desk additional fields
export const DeskAppointmentDocSchema = AppointmentDocSchema.extend({
  practitioner: z.string().optional().nullable(),
  position_in_queue: z.number().optional().nullable(),
  paid_amount: z.number().optional().nullable(),
  billing_item: z.string().optional().nullable(),
  appointment_type: z.string().optional().nullable(),
  duration: z.number().optional().nullable(),
  custom_duration_minutes: z.number().int().nonnegative().optional().nullable(),
  custom_catalog_item_id: z.string().optional().nullable(),
  custom_price_snapshot: z.string().optional().nullable(),
  custom_fee_gross: z.number().optional().nullable(),
  custom_discount_amount: z.number().optional().nullable(),
  custom_net_amount: z.number().optional().nullable(),
  custom_payment_status: z.string().optional().nullable(),
  custom_payment_mode: z.string().optional().nullable(),
  ref_sales_invoice: z.string().optional().nullable(),
  custom_check_in_timestamp: z.string().optional().nullable(),
  custom_confirmation_status: z.string().optional().nullable(),
  custom_clinical_status: z.string().optional().nullable(),
  custom_examination_start_time: z.string().optional().nullable(),
  custom_examination_end_time: z.string().optional().nullable(),
  custom_patient_phone: z.string().optional().nullable(),
  patient_phone: z.string().optional().nullable(),
  contact_mobile: z.string().optional().nullable(),
  custom_visit_subtype: z.string().optional().nullable(),
  custom_patient_image: z.string().optional().nullable(),
  custom_modality: z.string().optional().nullable(),
  custom_meeting_link: z.string().optional().nullable(),
});

export interface TodayAppointmentItem {
  id: string;
  patientId: string;
  patientName: string;
  practitionerId?: string;
  practitionerName: string;
  appointmentDate: string;
  appointmentTime: string;
  status: string;
  clinicalStatus?: string;
  queueSequence?: number;
  checkInTimestamp?: string;
  examinationStartTime?: string;
  examinationEndTime?: string;
  confirmationStatus?: ConfirmationStatus;
  paidAmount?: number;
  billingItem?: string;
  appointmentType?: string;
  serviceName?: string;
  duration?: number;
  notes?: string;
  grossFee?: number;
  discountAmount?: number;
  netAmount?: number;
  paymentStatus?: FinancialPaymentStatus;
  paymentMode?: PaymentMode;
  refSalesInvoice?: string;
  patientPhone?: string;
  patientEmail?: string;
  patientImageUrl?: string;
  visitSubtype?: string;
  modality?: 'In-Clinic' | 'Telehealth';
  meetingLink?: string;
  assessmentUrl?: string;
  assessmentDispatchStatus?: DispatchStatus;
  assessmentSummary?: AppointmentAssessmentSummary;
  workflowSummary?: AppointmentWorkflowSummary;
  hasVitals?: boolean;
  vitalsRecordId?: string;
}

export interface AppointmentFilters {
  date?: string;          // YYYY-MM-DD
  fromDate?: string;      // YYYY-MM-DD
  toDate?: string;        // YYYY-MM-DD
  status?: string;        // 'all' | 'Scheduled' | 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show'
  paymentStatus?: string; // 'all' | 'Paid' | 'Partially Paid' | 'Unpaid' | 'Insurance' | 'Free'
  practitionerId?: string;
  modality?: 'In-Clinic' | 'Telehealth' | 'all';
  search?: string;
  limit?: number;
}

type DeskAppointmentDoc = z.infer<typeof DeskAppointmentDocSchema>;

/**
 * Retrieves all appointments scheduled for today across the clinic.
 */
export async function getTodayAppointments(
  targetDate?: string,
  extraFilters?: Partial<AppointmentFilters>
): Promise<TodayAppointmentItem[]> {
  const dateStr = targetDate || (await import('@/lib/timezone')).getClinicToday();
  return getAppointmentsList({ date: dateStr, ...extraFilters });
}

/**
 * Retrieves appointments with full search and filtering capabilities.
 */
export async function getAppointmentsList(filters?: AppointmentFilters): Promise<TodayAppointmentItem[]> {
  const listSchema = z.array(DeskAppointmentDocSchema);
  const conditions: (string | number | unknown[])[][] = [];

  if (filters?.date) {
    conditions.push(['appointment_date', '=', filters.date]);
  } else if (filters?.fromDate && filters?.toDate) {
    conditions.push(['appointment_date', 'between', [filters.fromDate, filters.toDate]]);
  } else if (filters?.fromDate) {
    conditions.push(['appointment_date', '>=', filters.fromDate]);
  }

  if (filters?.status && filters.status !== 'all') {
    if (filters.status === 'Scheduled') {
      conditions.push(['status', 'in', ['Scheduled', 'Open']]);
    } else if (filters.status === 'In Examination') {
      conditions.push(['status', '=', 'Checked In']);
      conditions.push(['custom_clinical_status', '=', 'In Examination']);
    } else if (filters.status === 'Checked In') {
      conditions.push(['status', '=', 'Checked In']);
      conditions.push(['custom_clinical_status', 'in', ['Waiting', 'Returned', null, '']]);
    } else if (filters.status === 'No-Show') {
      conditions.push(['status', '=', 'No Show']);
    } else {
      conditions.push(['status', '=', filters.status]);
    }
  }

  if (filters?.paymentStatus && filters.paymentStatus !== 'all') {
    conditions.push(['custom_payment_status', '=', filters.paymentStatus]);
  }

  if (filters?.practitionerId) {
    conditions.push(['practitioner', '=', filters.practitionerId]);
  }

  try {
    const pageSize = Math.min(
      filters?.limit || APPOINTMENTS_CONFIG.pagination.defaultDeskPageSize,
      APPOINTMENTS_CONFIG.pagination.maxPageSize
    );
    const filterQuery = conditions.length > 0 ? `filters=${encodeURIComponent(JSON.stringify(conditions))}&` : '';
    
    // Query verified supported fields from ERPNext Healthcare Patient Appointment
    // in parallel with independent metadata caches to avoid sequential waterfalls.
    const [records, customizationsMap, defaults, catalogNameByCode] = await Promise.all([
      erpnext.get<DeskAppointmentDoc[]>(
        `/api/resource/Patient Appointment?${filterQuery}fields=["name","patient","patient_name","appointment_date","appointment_time","practitioner","practitioner_name","status","notes","position_in_queue","paid_amount","billing_item","appointment_type","duration","custom_duration_minutes","custom_catalog_item_id","custom_price_snapshot","custom_fee_gross","custom_discount_amount","custom_net_amount","custom_payment_status","custom_payment_mode","ref_sales_invoice","custom_check_in_timestamp","custom_confirmation_status","custom_clinical_status","custom_examination_start_time","custom_examination_end_time"]&order_by=appointment_date desc, appointment_time asc&limit_page_length=${pageSize}`,
        listSchema,
        {
          revalidate: APPOINTMENTS_CONFIG.cache.deskRevalidateSeconds,
          tags: [APPOINTMENTS_CONFIG.cache.tag],
        }
      ),
      getDoctorCustomizationsFromCache().catch((err) => {
        console.warn('[Appointment Desk] Failed to read doctor customizations from cache:', err);
        return {};
      }),
      getClinicDefaults().catch((err) => {
        console.warn('[Appointment Desk] Failed to load clinic defaults:', err);
        return null;
      }),
      loadCatalogNameMap(),
    ]);

    let mapped = (records || []).map((rec) => {
      const doctorCustomization = rec.practitioner
        ? resolveDoctorCustomization(customizationsMap, rec.practitioner, defaults?.activePractitioners)
        : undefined;

      const serviceOverride = rec.billing_item && doctorCustomization?.service_overrides
        ? (doctorCustomization.service_overrides[rec.billing_item] || undefined)
        : undefined;

      const resolvedDuration = resolvePersistedAppointmentDuration(rec, {
        appointmentId: rec.name,
        allowLegacyNullFallback: true,
      });
      const effectiveDuration = resolvedDuration.durationMinutes;
      const serviceName = resolveAppointmentServiceLabel(rec, {
        parsedSnapshot: resolvedDuration.parsedSnapshot,
        catalogNameByCode,
      });

      const resolvedAmounts = resolvePersistedAppointmentAmounts({
        custom_fee_gross: rec.custom_fee_gross,
        custom_discount_amount: rec.custom_discount_amount,
        custom_net_amount: rec.custom_net_amount,
        parsedSnapshot: resolvedDuration.parsedSnapshot,
        custom_payment_status: rec.custom_payment_status,
        fallbackGrossFee: serviceOverride?.custom_rate_egp,
      });
      const grossFee = resolvedAmounts.grossFee;
      const discountAmount = resolvedAmounts.discountAmount;
      const netAmount = resolvedAmounts.netAmount;
      const rawStatus = (rec.custom_payment_status as FinancialPaymentStatus | null | undefined) ?? undefined;
      const paidAmount = rec.paid_amount ?? 0;
      const paymentMode = (rec.custom_payment_mode as PaymentMode | undefined) || undefined;
      const paymentStatus = reconcileAppointmentPaymentStatus({
        rawStatus,
        paidAmount,
        netAmount,
        paymentMode,
      });

      const isArrived = ['Checked In', 'In Examination', 'Closed'].includes(rec.status);
      const rawConfStatus = rec.custom_confirmation_status as ConfirmationStatus | undefined | null;
      const confirmationStatus: ConfirmationStatus =
        rawConfStatus || (paymentStatus === 'Paid' || isArrived ? 'Confirmed' : 'Unconfirmed');

      return {
        id: rec.name,
        patientId: rec.patient,
        patientName: rec.patient_name || rec.patient,
        practitionerId: rec.practitioner || undefined,
        practitionerName: rec.practitioner_name || APPOINTMENTS_CONFIG.fallbacks.practitionerNameAr,
        appointmentDate: rec.appointment_date || '',
        appointmentTime: rec.appointment_time || '',
        status: (rec.status === 'Checked In' && rec.custom_clinical_status === 'In Examination')
          ? 'In Examination'
          : (rec.status === 'No Show' ? 'No-Show' : (rec.status || APPOINTMENTS_CONFIG.defaults.initialStatus)),
        clinicalStatus: rec.custom_clinical_status ?? undefined,
        queueSequence: rec.position_in_queue ?? undefined,
        checkInTimestamp: rec.custom_check_in_timestamp ?? undefined,
        examinationStartTime: rec.custom_examination_start_time ?? undefined,
        examinationEndTime: rec.custom_examination_end_time ?? undefined,
        confirmationStatus,
        paidAmount: rec.paid_amount ?? undefined,
        billingItem: rec.billing_item ?? undefined,
        appointmentType: rec.appointment_type ?? undefined,
        serviceName,
        duration: effectiveDuration,
        notes: rec.notes || undefined,
        grossFee,
        discountAmount,
        netAmount,
        paymentStatus,
        paymentMode: (rec.custom_payment_mode as PaymentMode) || undefined,
        refSalesInvoice: rec.ref_sales_invoice || undefined,
        patientPhone: rec.custom_patient_phone || rec.patient_phone || rec.contact_mobile || undefined,
        patientEmail: undefined as string | undefined,
        patientImageUrl: rec.custom_patient_image || undefined,
        visitSubtype: rec.custom_visit_subtype || undefined,
        modality: (rec.custom_modality as 'In-Clinic' | 'Telehealth') || 'In-Clinic',
        meetingLink: rec.custom_meeting_link || undefined,
        assessmentUrl:
          rec.custom_modality === 'Telehealth'
            ? buildPersonalizedAssessmentUrl({
                appointmentId: rec.name,
                patientId: rec.patient,
                patientName: rec.patient_name || '',
                patientPhone: rec.custom_patient_phone || rec.patient_phone || rec.contact_mobile || '',
                modality: 'online-care',
              })
            : '',
        assessmentSummary: undefined as AppointmentAssessmentSummary | undefined,
        workflowSummary: undefined as AppointmentWorkflowSummary | undefined,
        hasVitals: false as boolean,
        vitalsRecordId: undefined as string | undefined,
      };
    });

    const appointmentIds = mapped.map((a) => a.id).filter(Boolean);
    if (appointmentIds.length > 0) {
      const apptVitalsListSchema = z.array(
        z.object({
          name: z.string(),
          patient: z.string().optional().nullable(),
          appointment: z.string().optional().nullable(),
          signs_date: z.string().optional().nullable(),
          weight: z.union([z.number(), z.string()]).optional().nullable(),
          height: z.union([z.number(), z.string()]).optional().nullable(),
          bmi: z.union([z.number(), z.string()]).optional().nullable(),
          upper_waist: z.union([z.number(), z.string()]).optional().nullable(),
          lower_waist: z.union([z.number(), z.string()]).optional().nullable(),
          mid_waist: z.union([z.number(), z.string()]).optional().nullable(),
          bp_systolic: z.union([z.number(), z.string()]).optional().nullable(),
          bp_diastolic: z.union([z.number(), z.string()]).optional().nullable(),
          pulse: z.union([z.number(), z.string()]).optional().nullable(),
          spo2: z.union([z.number(), z.string()]).optional().nullable(),
          respiratory_rate: z.union([z.number(), z.string()]).optional().nullable(),
          temperature: z.union([z.number(), z.string()]).optional().nullable(),
          rbs: z.union([z.number(), z.string()]).optional().nullable(),
        })
      );

      const uniquePatientIds = Array.from(
        new Set(mapped.map((a) => a.patientId).filter(Boolean))
      );

      const [summariesRes, vitalsRes, workflowSummariesRes, primaryFormDefRes, contactsRes] =
        await Promise.allSettled([
          assessmentDispatchRepository.findSummariesByAppointmentIds(appointmentIds),
          erpnext.get<z.infer<typeof apptVitalsListSchema>>(
            `/api/resource/Vital Signs?filters=[["appointment","in",${JSON.stringify(appointmentIds)}]]&fields=["name","patient","appointment","signs_date","weight","height","bmi","upper_waist","lower_waist","mid_waist","bp_systolic","bp_diastolic","pulse","spo2","respiratory_rate","temperature","rbs"]&order_by=${encodeURIComponent('creation desc')}&limit_page_length=${appointmentIds.length * CARE_CONFIG.erpnext.vitalsQueryPageMultiplier}`,
            apptVitalsListSchema,
            { revalidate: 0 }
          ),
          Promise.resolve().then(() =>
            getAppointmentWorkflowSummaries({
              tenantId: getRequiredDefaultTenantId(),
              appointmentIds,
            })
          ),
          assessmentFormCatalogRepository.findByFormId(ASSESSMENT_CONFIG.primaryFormId),
          erpnextPatientGateway.findPatientContactsByIds(uniquePatientIds),
        ]);

      if (contactsRes.status === 'fulfilled') {
        const contacts = contactsRes.value;
        for (const item of mapped) {
          const contact = contacts.get(item.patientId);
          if (!contact) continue;
          if (!item.patientPhone && contact.mobile) {
            item.patientPhone = contact.mobile;
          }
          if (!item.patientEmail && contact.email) {
            item.patientEmail = contact.email;
          }
        }
      } else {
        console.warn('[Appointment Desk] Failed to hydrate patient contacts:', contactsRes.reason);
      }

      if (summariesRes.status === 'fulfilled') {
        const summaries = summariesRes.value;
        for (const item of mapped) {
          if (summaries[item.id]) {
            item.assessmentSummary = summaries[item.id];
          }
        }
      } else {
        console.warn('[Appointment Desk] Failed to hydrate assessment summaries:', summariesRes.reason);
      }

      if (workflowSummariesRes.status === 'fulfilled') {
        const wfSummaries = workflowSummariesRes.value;
        for (const item of mapped) {
          if (wfSummaries[item.id]) {
            item.workflowSummary = wfSummaries[item.id];
          }
        }
      } else {
        console.warn('[Appointment Desk] Failed to hydrate workflow summaries:', workflowSummariesRes.reason);
      }

      if (vitalsRes.status === 'fulfilled') {
        const vitalsList = Array.isArray(vitalsRes.value) ? vitalsRes.value : [];
        const vitalsByAppt = new Map<string, z.infer<typeof apptVitalsListSchema>[number]>();
        for (const v of vitalsList) {
          if (v.appointment && !vitalsByAppt.has(v.appointment)) {
            vitalsByAppt.set(v.appointment, v);
          }
        }

        const fallbackPolicy = ASSESSMENT_CONFIG.prerequisites.vitalsFallbackPolicy;
        const fallbackPatientVitals = new Map<string, z.infer<typeof apptVitalsListSchema>>();
        if (fallbackPolicy !== 'appointment_only') {
          const missingPatientIds = Array.from(
            new Set(
              mapped
                .filter((item) => !hasCoreVitalsMeasurements(vitalsByAppt.get(item.id)))
                .map((item) => item.patientId)
                .filter(Boolean)
            )
          );
          if (missingPatientIds.length > 0) {
            try {
              const patientVitalsRows = await erpnext.get<z.infer<typeof apptVitalsListSchema>>(
                `/api/resource/Vital Signs?filters=[["patient","in",${JSON.stringify(missingPatientIds)}]]&fields=["name","patient","appointment","signs_date","weight","height","bmi","upper_waist","lower_waist","mid_waist","bp_systolic","bp_diastolic","pulse","spo2","respiratory_rate","temperature","rbs"]&order_by=${encodeURIComponent('signs_date desc,creation desc')}&limit_page_length=${missingPatientIds.length * CARE_CONFIG.erpnext.vitalsQueryPageMultiplier}`,
                apptVitalsListSchema,
                { revalidate: 0 }
              );
              for (const row of patientVitalsRows || []) {
                if (!row.patient) continue;
                const bucket = fallbackPatientVitals.get(row.patient) ?? [];
                bucket.push(row);
                fallbackPatientVitals.set(row.patient, bucket);
              }
            } catch (fallbackErr) {
              console.warn('[Appointment Desk] Patient vitals fallback lookup warning:', fallbackErr);
            }
          }
        }

        if (primaryFormDefRes.status === 'rejected') {
          console.warn(
            '[Appointment Desk] Failed to load primary assessment form definition:',
            primaryFormDefRes.reason
          );
        }
        const primaryFormDef =
          primaryFormDefRes.status === 'fulfilled' ? primaryFormDefRes.value : null;
        for (const item of mapped) {
          const itemModality = item.modality === 'Telehealth' ? 'online-care' : 'physical-clinic';
          const directVitals = vitalsByAppt.get(item.id);
          const candidateDocs = [
            ...(directVitals ? [directVitals] : []),
            ...(fallbackPatientVitals.get(item.patientId) ?? []),
          ];
          const matchedVitals = selectPrefillVitalsDoc(candidateDocs, {
            appointmentId: item.id,
            policy: fallbackPolicy,
            targetDate: item.appointmentDate,
          });
          const prefillVitals = matchedVitals ? toDeskPrefillVitals(matchedVitals) : null;
          if (matchedVitals) {
            item.hasVitals = true;
            item.vitalsRecordId = matchedVitals.name;
          } else {
            item.hasVitals = false;
          }
          const evalRes = evaluateFormPrerequisites({
            formSchema: primaryFormDef?.formSchema,
            modality: itemModality,
            prefill: {
              patientCode: item.patientId,
              appointmentId: item.id,
              patientPhone: item.patientPhone,
              patientName: item.patientName,
              vitals: prefillVitals,
            },
          });
          if (!evalRes.satisfied && evalRes.blockDispatch) {
            item.assessmentUrl = '';
          } else {
            item.assessmentUrl = buildPersonalizedAssessmentUrl({
              appointmentId: item.id,
              patientId: item.patientId,
              patientName: item.patientName,
              patientPhone: item.patientPhone || '',
              vitals: prefillVitals,
              modality: itemModality,
              baseFormUrl: primaryFormDef?.baseUrl,
              urlParamsMapping: primaryFormDef?.urlParams,
              formSchema: primaryFormDef?.formSchema,
            });
          }
        }
      } else {
        console.warn('[Appointment Desk] Failed to hydrate vitals status for appointments:', vitalsRes.reason);
      }
    }

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      mapped = mapped.filter((a) =>
        a.patientName.toLowerCase().includes(q) ||
        a.patientId.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q)
      );
    }

    return mapped;
  } catch (err) {
    assertAppointmentSchemaError(err);
    if (err instanceof ConfigurationError) {
      throw err;
    }
    console.error('[Appointment Desk] Error fetching appointments list:', err);
    throw new Error(
      `[Appointment Desk] Failed to fetch appointments list: ${err instanceof Error ? err.message : String(err)}`
    );
  }
}

/**
 * 1-Click Check-in / Status update for receptionist.
 */
export async function updateAppointmentStatus(
  appointmentId: string,
  newStatus: 'Checked In' | 'In Examination' | 'Closed' | 'Cancelled' | 'No-Show' | 'Scheduled',
  actor: { email: string; role: string },
  positionInQueue?: number,
  clinicalStatus?: string,
  options?: { readonly tenantId?: string; readonly fromStatus?: string }
): Promise<{ success: true; updatedFields: AppointmentTransitionTimestamps }> {
  try {
    const extraFields: Record<string, unknown> = {};
    const updatedFields: AppointmentTransitionTimestamps = {};
    if (positionInQueue !== undefined) {
      extraFields.position_in_queue = positionInQueue;
    }

    let erpStatus: string;
    if (newStatus === 'In Examination') {
      // ERPNext Patient Appointment standard status doesn't accept 'In Examination'.
      // Maintain standard status as 'Checked In' and record room presence in custom_clinical_status.
      const examStart = formatClinicDateTime();
      erpStatus = 'Checked In';
      extraFields.custom_clinical_status = 'In Examination';
      extraFields.custom_examination_start_time = examStart;
      updatedFields.clinicalStatus = 'In Examination';
      updatedFields.examinationStartTime = examStart;
    } else if (newStatus === 'Checked In') {
      erpStatus = 'Checked In';
      if (clinicalStatus === 'Returned') {
        extraFields.custom_clinical_status = 'Returned';
        updatedFields.clinicalStatus = 'Returned';
      } else {
        const checkIn = formatClinicDateTime();
        extraFields.custom_clinical_status = 'Waiting';
        extraFields.custom_check_in_timestamp = checkIn;
        updatedFields.clinicalStatus = 'Waiting';
        updatedFields.checkInTimestamp = checkIn;
      }
    } else if (newStatus === 'Closed') {
      const examEnd = formatClinicDateTime();
      erpStatus = 'Closed';
      extraFields.custom_clinical_status = 'Completed';
      extraFields.custom_examination_end_time = examEnd;
      updatedFields.clinicalStatus = 'Completed';
      updatedFields.examinationEndTime = examEnd;
    } else if (newStatus === 'No-Show') {
      erpStatus = 'No Show';
      extraFields.custom_clinical_status = null;
      updatedFields.clinicalStatus = null;
    } else if (newStatus === 'Cancelled') {
      erpStatus = 'Cancelled';
      extraFields.custom_clinical_status = null;
      updatedFields.clinicalStatus = null;
    } else {
      erpStatus = 'Scheduled';
      extraFields.custom_clinical_status = null;
      updatedFields.clinicalStatus = null;
    }

    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(appointmentId)}`,
      z.any(),
      { status: erpStatus, ...extraFields }
    );

    revalidateTag('doctype-appointment', { expire: 0 });

    await logAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'appointment.status_update',
      targetType: 'Patient Appointment',
      targetId: appointmentId,
      metadata: { newStatus, positionInQueue },
    });

    if (newStatus === 'Closed' && options?.fromStatus !== 'Closed') {
      const eventTenantId = options?.tenantId?.trim() || getRequiredDefaultTenantId();
      await emitExaminationCompletedEvent({
        tenantId: eventTenantId,
        appointmentId,
        examinationEndTime: updatedFields.examinationEndTime ?? null,
      });
    }

    return { success: true, updatedFields };
  } catch (err: unknown) {
    console.error(`[Appointment Desk] Failed to update status for ${appointmentId}:`, err);
    let detail = 'تعذر تحديث حالة الموعد في ERPNext.';
    if (err instanceof Error) {
      detail = err.message;
    } else if (typeof err === 'string') {
      detail = err;
    }
    throw new Error(detail);
  }
}
