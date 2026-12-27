import { z } from 'zod';
import { erpnext } from '@/lib/erpnext/client';
import { logAudit } from '@/lib/audit/logger';
import { computeClinicalMetrics } from '@/modules/clinical/formulas';
import { getClinicToday, formatClinicDateTime } from '@/lib/timezone';
import { CARE_CONFIG } from '@/config/care';
import { CARE_COPY } from '@/copy/care';
import { classifyVisceralRisk } from '../domain/vitals-classifier';
import {
  ERPNEXT_VERIFIED_FIELDS,
  RawCareAppointmentSchema,
  RawModalityAppointmentSchema,
  RawPatientPhoneSchema,
  RawVitalSignsSchema,
  RawAssessmentQueueSchema,
  buildErpNextListQuery,
  parseNoteMetadata,
  appendNoteMarker,
  isOnlineAppointmentRecord,
  toPositiveNumber,
  toPositiveInt,
  detectSubscriptionTier,
  mapCareSessionStatus,
  mapSessionStatusToErpNext,
} from './erpnext-care.schema';
import type {
  ICareGateway,
  CareSessionFilter,
  CareVitalsFilter,
  CareAssessmentListItem,
  StaffActor,
} from '../domain/care-gateway.interface';
import type {
  CareSession,
  OnlineCareSession,
  ClinicCareSession,
  CareModality,
  CareSessionStatus,
} from '../domain/care-session.types';
import type { CareTaskboardResponse, CareTaskItem } from '@/modules/online-care/contracts/online-care.contract';
import type { VitalSignsRecord, QuickVitalsInput } from '../domain/vitals.types';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import { assessmentDispatchRepository } from '@/modules/assessments/infrastructure/repositories/assessment-dispatch.repo';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { listOccupations } from '@/modules/occupations/application/occupation.service';
import { formatPatientSalutation } from '@/modules/occupations/domain/salutation';
import type { AssessmentStatus } from '@/modules/assessments/domain/assessment.types';

export { ERPNEXT_VERIFIED_FIELDS, isOnlineAppointmentRecord };

type RawCareApt = z.infer<typeof RawCareAppointmentSchema>;
type RawVitalsDoc = z.infer<typeof RawVitalSignsSchema>;

function mapOnlineSession(
  rec: RawCareApt,
  sessionStatus: CareSessionStatus,
  phone: string
): OnlineCareSession {
  const noteMeta = parseNoteMetadata(rec.notes);
  return {
    id: rec.name,
    patientId: rec.patient,
    patientName: rec.patient_name || rec.patient,
    patientPhone: phone,
    practitionerId: rec.practitioner || CARE_CONFIG.erpnext.unassignedPractitionerId,
    practitionerName: rec.practitioner_name || CARE_COPY.ar.online.sessions.defaultPractitioner,
    appointmentDate: rec.appointment_date,
    slotStartTime: rec.appointment_time || CARE_CONFIG.erpnext.defaultSlotStartTime,
    durationMinutes: rec.duration || CARE_CONFIG.erpnext.defaultDurationMinutes,
    status: sessionStatus,
    modality: CARE_CONFIG.modalities.online,
    meetingLink: rec.custom_meeting_link || rec.google_meet_link || noteMeta.noteMeetingLink || undefined,
    subscriptionTier: detectSubscriptionTier(rec.billing_item, rec.appointment_type),
    notes: noteMeta.cleanNotes,
  };
}

function mapClinicSession(
  rec: RawCareApt,
  sessionStatus: CareSessionStatus,
  phone: string
): ClinicCareSession {
  const noteMeta = parseNoteMetadata(rec.notes);
  const branchName =
    rec.custom_branch || noteMeta.noteBranch || rec.company || CARE_COPY.ar.clinic.sessions.defaultBranch;
  return {
    id: rec.name,
    patientId: rec.patient,
    patientName: rec.patient_name || rec.patient,
    patientPhone: phone,
    practitionerId: rec.practitioner || CARE_CONFIG.erpnext.unassignedPractitionerId,
    practitionerName: rec.practitioner_name || CARE_COPY.ar.clinic.sessions.defaultPractitioner,
    appointmentDate: rec.appointment_date,
    slotStartTime: rec.appointment_time || CARE_CONFIG.erpnext.defaultSlotStartTime,
    durationMinutes: rec.duration || CARE_CONFIG.erpnext.defaultDurationMinutes,
    status: sessionStatus,
    modality: CARE_CONFIG.modalities.clinic,
    branchId: branchName,
    branchName,
    examinationRoom: rec.service_unit || undefined,
    queueSequence: rec.position_in_queue || undefined,
    checkInTimestamp: rec.custom_check_in_timestamp || undefined,
    notes: noteMeta.cleanNotes,
  };
}

export function mapVitalSignsDoc(r: RawVitalsDoc): VitalSignsRecord {
  const whtr = toPositiveNumber(r.waist_to_height_ratio);
  const rawHeight = toPositiveNumber(r.height);
  const heightCm =
    rawHeight !== null
      ? rawHeight <= CARE_CONFIG.vitals.heightMetersThreshold
        ? Math.round(rawHeight * 100)
        : rawHeight
      : null;

  const nutritionMeta = parseNoteMetadata(r.nutrition_note);
  const vitalMeta = parseNoteMetadata(r.vital_signs_note);

  const upper = toPositiveNumber(r.upper_waist);
  const lower = toPositiveNumber(r.lower_waist);
  const rawMid = toPositiveNumber(r.mid_waist);
  const midWaistCm =
    rawMid !== null
      ? rawMid
      : upper !== null && lower !== null
        ? Math.round(((upper + lower) / 2) * 10) / 10
        : null;

  const inbodyUrl =
    r.custom_inbody_url || nutritionMeta.noteInbodyUrl || vitalMeta.noteInbodyUrl || null;
  const noteModality = nutritionMeta.noteModality || vitalMeta.noteModality;
  const noteSource = nutritionMeta.noteSource || vitalMeta.noteSource;
  const isSelfReported = noteSource === CARE_CONFIG.erpnext.noteMarkers.patientAssessmentSource;

  const source: VitalSignsRecord['source'] =
    noteModality === CARE_CONFIG.modalities.online
      ? CARE_CONFIG.modalities.online
      : inbodyUrl && !isSelfReported
        ? 'inbody_scan'
        : CARE_CONFIG.modalities.clinic;

  const origin: VitalSignsRecord['origin'] = isSelfReported
    ? 'patient_assessment'
    : inbodyUrl
      ? 'inbody_scan'
      : 'staff';

  return {
    id: r.name,
    patientId: r.patient,
    patientName: r.patient_name || r.patient,
    appointmentId: r.appointment || null,
    recordedDate: r.signs_date,
    recordedTime: r.signs_time || undefined,
    recordedBy: r.owner || undefined,
    source,
    origin,
    isSelfReported,
    weightKg: toPositiveNumber(r.weight),
    heightCm,
    bmi: toPositiveNumber(r.bmi),
    bmiClassification: r.bmi_class,
    upperWaistCm: upper,
    lowerWaistCm: lower,
    midWaistCm,
    waistToHeightRatio: whtr,
    visceralRisk: classifyVisceralRisk(whtr),
    bpSystolic: toPositiveInt(r.bp_systolic),
    bpDiastolic: toPositiveInt(r.bp_diastolic),
    pulse: toPositiveInt(r.pulse),
    spo2: toPositiveInt(r.spo2),
    respiratoryRate: toPositiveInt(r.respiratory_rate),
    temperature: toPositiveNumber(r.temperature),
    rbs: toPositiveNumber(r.rbs),
    notes: vitalMeta.cleanNotes || nutritionMeta.cleanNotes || null,
    inbodyAttachmentUrl: inbodyUrl,
  };
}

function deriveAssessmentDate(rec: z.infer<typeof RawAssessmentQueueSchema>): string | undefined {
  return (
    rec.assessment_date ||
    rec.submission_date?.split('T')[0] ||
    rec.assessment_datetime?.split(' ')[0]?.split('T')[0] ||
    rec.creation?.split(' ')[0] ||
    undefined
  );
}

export class ERPNextCareGateway implements ICareGateway {
  private async fetchPatientPhoneMap(patientIds: string[]): Promise<Map<string, string>> {
    const map = new Map<string, string>();
    if (patientIds.length === 0) return map;

    const endpoint = buildErpNextListQuery('Patient', {
      fields: ERPNEXT_VERIFIED_FIELDS.patientPhone,
      filters: [['name', 'in', patientIds]],
      limit: patientIds.length,
    });

    const rows = await erpnext.get<Array<z.infer<typeof RawPatientPhoneSchema>>>(
      endpoint,
      z.array(RawPatientPhoneSchema),
      { revalidate: CARE_CONFIG.cache.revalidateSeconds, tags: [CARE_CONFIG.cache.tag] }
    );

    for (const row of rows || []) {
      const phone = row.mobile?.trim() || row.phone?.trim();
      if (phone) map.set(row.name, phone);
    }
    return map;
  }

  /**
   * Fetches sessions by modality using only verified ERPNext fields.
   */
  async getSessions(filter: CareSessionFilter): Promise<CareSession[]> {
    const targetDate = filter.date || getClinicToday();
    const conditions: unknown[] = [['appointment_date', '=', targetDate]];
    if (filter.practitionerId) {
      conditions.push(['practitioner', '=', filter.practitionerId]);
    }

    const endpoint = buildErpNextListQuery('Patient Appointment', {
      fields: ERPNEXT_VERIFIED_FIELDS.patientAppointment,
      filters: conditions,
      orderBy: 'appointment_date desc, appointment_time asc',
      limit: CARE_CONFIG.pagination.maxPageSize,
    });

    const records = await erpnext.get<RawCareApt[]>(endpoint, z.array(RawCareAppointmentSchema), {
      revalidate: CARE_CONFIG.cache.revalidateSeconds,
      tags: [CARE_CONFIG.cache.tag],
    });

    const isOnlineRequested = filter.modality === CARE_CONFIG.modalities.online;
    const filtered = (records || []).filter((rec) => {
      if (isOnlineRequested !== isOnlineAppointmentRecord(rec)) return false;
      const sessionStatus = mapCareSessionStatus(rec.status, rec.custom_clinical_status);
      if (filter.status && filter.status !== 'all' && sessionStatus !== filter.status) return false;
      if (!isOnlineRequested && filter.branchId && filter.branchId !== 'all') {
        const branch =
          rec.custom_branch ||
          parseNoteMetadata(rec.notes).noteBranch ||
          rec.company ||
          CARE_COPY.ar.clinic.sessions.defaultBranch;
        if (branch !== filter.branchId) return false;
      }
      return true;
    });

    const missingPhoneIds = Array.from(
      new Set(
        filtered
          .filter((r) => !(r.custom_patient_phone || r.patient_phone || r.contact_mobile))
          .map((r) => r.patient)
          .filter(Boolean)
      )
    );
    const phoneMap = await this.fetchPatientPhoneMap(missingPhoneIds);

    return filtered.map((rec) => {
      const sessionStatus = mapCareSessionStatus(rec.status, rec.custom_clinical_status);
      const phone =
        rec.custom_patient_phone ||
        rec.patient_phone ||
        rec.contact_mobile ||
        phoneMap.get(rec.patient) ||
        CARE_CONFIG.erpnext.placeholderPhone;
      return isOnlineRequested
        ? mapOnlineSession(rec, sessionStatus, phone)
        : mapClinicSession(rec, sessionStatus, phone);
    });
  }

  /**
   * Updates appointment status with loud audit logging.
   */
  async updateSessionStatus(
    sessionId: string,
    newStatus: CareSessionStatus,
    actor: StaffActor,
    tenantId?: string
  ): Promise<void> {
    const { erpStatus, clinicalStatus } = mapSessionStatusToErpNext(newStatus);

    await erpnext.put(
      `/api/resource/Patient Appointment/${encodeURIComponent(sessionId)}`,
      z.unknown(),
      { status: erpStatus, custom_clinical_status: clinicalStatus }
    );

    await logAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'UPDATE_CARE_SESSION_STATUS',
      targetId: sessionId,
      targetType: 'Patient Appointment',
      metadata: { newStatus, erpStatus, clinicalStatus, updatedBy: actor.name },
    });

    if (newStatus === 'completed') {
      const { getRequiredDefaultTenantId } = await import('@/config/communications');
      const { emitExaminationCompletedEvent } = await import(
        '@/modules/appointments/application/emit-examination-completed.service'
      );
      await emitExaminationCompletedEvent({
        tenantId: tenantId?.trim() || getRequiredDefaultTenantId(),
        appointmentId: sessionId,
      });
    }
  }

  private async getModalityCohort() {
    const endpoint = buildErpNextListQuery('Patient Appointment', {
      fields: ERPNEXT_VERIFIED_FIELDS.patientAppointmentModality,
      orderBy: 'appointment_date desc',
      limit: CARE_CONFIG.pagination.maxPageSize,
    });
    const appointments = await erpnext.get<Array<z.infer<typeof RawModalityAppointmentSchema>>>(
      endpoint,
      z.array(RawModalityAppointmentSchema),
      { revalidate: CARE_CONFIG.cache.revalidateSeconds, tags: [CARE_CONFIG.cache.tag] }
    );

    const onlineAppointmentIds = new Set<string>();
    const clinicAppointmentIds = new Set<string>();
    const onlinePatientIds = new Set<string>();
    const clinicPatientIds = new Set<string>();

    for (const apt of appointments || []) {
      if (isOnlineAppointmentRecord(apt)) {
        onlineAppointmentIds.add(apt.name);
        if (apt.patient) onlinePatientIds.add(apt.patient);
      } else {
        clinicAppointmentIds.add(apt.name);
        if (apt.patient) clinicPatientIds.add(apt.patient);
      }
    }

    return { onlineAppointmentIds, clinicAppointmentIds, onlinePatientIds, clinicPatientIds };
  }

  private matchesModalityCohort(
    modality: CareModality,
    appointmentId: string | null | undefined,
    patientId: string | null | undefined,
    cohort: Awaited<ReturnType<ERPNextCareGateway['getModalityCohort']>>
  ): boolean {
    if (appointmentId && cohort.onlineAppointmentIds.has(appointmentId)) {
      return modality === CARE_CONFIG.modalities.online;
    }
    if (appointmentId && cohort.clinicAppointmentIds.has(appointmentId)) {
      return modality === CARE_CONFIG.modalities.clinic;
    }
    if (modality === CARE_CONFIG.modalities.clinic) {
      return Boolean(patientId && cohort.clinicPatientIds.has(patientId));
    }
    if (!patientId) return true;
    return cohort.onlinePatientIds.has(patientId) || !cohort.clinicPatientIds.has(patientId);
  }

  /**
   * Retrieves patient assessments filtered by modality without unpermitted query filters.
   */
  async getFilteredAssessments(
    modality: CareModality,
    status?: string
  ): Promise<CareAssessmentListItem[]> {
    const endpoint = buildErpNextListQuery('Patient Assessment', {
      fields: ERPNEXT_VERIFIED_FIELDS.patientAssessment,
      orderBy: 'creation desc',
      limit: CARE_CONFIG.pagination.maxPageSize,
    });

    const isAwaitingStatus = status === 'Sent_Awaiting';
    const isAllStatus = !status || status === 'all';
    const shouldFetchAwaiting = isAllStatus || isAwaitingStatus;
    const shouldFetchSubmitted = isAllStatus || !isAwaitingStatus;

    const ledgerStatusFilter =
      status && status !== 'all' && !isAwaitingStatus ? (status as AssessmentStatus) : 'all';

    const [records, cohort, ledgerRows, awaitingDispatches, catalogForms] = await Promise.all([
      shouldFetchSubmitted
        ? erpnext.get<Array<z.infer<typeof RawAssessmentQueueSchema>>>(
            endpoint,
            z.array(RawAssessmentQueueSchema)
          )
        : Promise.resolve([]),
      this.getModalityCohort(),
      shouldFetchSubmitted
        ? assessmentLedgerRepository.listQueue({
            modality,
            status: ledgerStatusFilter,
          })
        : Promise.resolve([]),
      shouldFetchAwaiting
        ? assessmentDispatchRepository.listAwaitingDispatches({ limit: 150 })
        : Promise.resolve([]),
      assessmentFormCatalogRepository.listAll().catch(() => []),
    ]);

    const formTitleMap = new Map<string, string>();
    const formCatalogMap = new Map(
      (catalogForms || []).map((f) => {
        const preferredTitle = f.titleAr || f.titleEn || f.erpnextTemplateName || f.formId;
        formTitleMap.set(f.formId, preferredTitle);
        return [f.formId, f] as const;
      })
    );

    const matchingAwaiting = (awaitingDispatches || []).filter((d) =>
      this.matchesModalityCohort(modality, d.appointmentId, d.patientId, cohort)
    );

    const patientMetaMap = new Map<string, { sex: string | null; occupation: string | null }>();
    let occupationCatalog: Awaited<ReturnType<typeof listOccupations>> = [];
    if (matchingAwaiting.length > 0) {
      const uniquePatientIds = Array.from(
        new Set(matchingAwaiting.map((d) => d.patientId).filter(Boolean))
      );
      const [patientRows, loadedOccupations] = await Promise.all([
        uniquePatientIds.length > 0
          ? erpnext
              .get(
                `/api/resource/Patient?filters=${encodeURIComponent(JSON.stringify([['name', 'in', uniquePatientIds]]))}&fields=${encodeURIComponent(JSON.stringify(['name', 'sex', 'occupation']))}&limit_page_length=${uniquePatientIds.length}`,
                z.array(
                  z.object({
                    name: z.string(),
                    sex: z.string().nullable().optional(),
                    occupation: z.string().nullable().optional(),
                  })
                )
              )
              .catch(() => [])
          : Promise.resolve([]),
        listOccupations(getRequiredDefaultTenantId()).catch(() => []),
      ]);
      occupationCatalog = loadedOccupations;
      for (const row of patientRows) {
        patientMetaMap.set(row.name, {
          sex: row.sex ?? null,
          occupation: row.occupation ?? null,
        });
      }
    }

    const awaitingItems: CareAssessmentListItem[] = matchingAwaiting.map((d) => {
      const formDef = formCatalogMap.get(d.formId);
      const meta = patientMetaMap.get(d.patientId);
      const normalizedGender =
        meta?.sex === 'Female' || meta?.sex === 'Male' || meta?.sex === 'Other'
          ? meta.sex
          : null;
      const preferredTitle =
        formDef?.titleAr || formDef?.titleEn || formDef?.erpnextTemplateName || d.formId;

      return {
        name: d.id,
        id: d.id,
        assessment_name: preferredTitle,
        assessment_date: d.createdAt.split(' ')[0],
        patient: d.patientId,
        patientName: d.patientName,
        patientPhone: d.patientPhone || undefined,
        customer: null,
        appointment: d.appointmentId,
        status: 'Sent_Awaiting',
        weight_kg: null,
        height_cm: null,
        bmi: null,
        isDispatchedAwaiting: true,
        dispatchStatus: d.dispatchStatus,
        assessmentUrl: d.assessmentUrl,
        formId: d.formId,
        formTitleAr: formDef?.titleAr ?? null,
        formTitleEn: formDef?.titleEn ?? null,
        dispatchMessageAr: formDef?.dispatchMessageAr ?? null,
        dispatchMessageEn: formDef?.dispatchMessageEn ?? null,
        patientSalutationAr: formatPatientSalutation({
          patientName: d.patientName,
          occupation: meta?.occupation,
          gender: normalizedGender,
          locale: 'ar',
          catalog: occupationCatalog,
        }).displayName,
        patientSalutationEn: formatPatientSalutation({
          patientName: d.patientName,
          occupation: meta?.occupation,
          gender: normalizedGender,
          locale: 'en',
          catalog: occupationCatalog,
        }).displayName,
      };
    });

    if (isAwaitingStatus) {
      return awaitingItems;
    }

    const coveredErpNames = new Set<string>();
    const ledgerItems: CareAssessmentListItem[] = ledgerRows
      .filter((entry) => {
        if (entry.modality !== 'unassigned') {
          return entry.modality === modality;
        }
        if (!entry.patientId) {
          return !status || status === 'all' || status === entry.status;
        }
        return this.matchesModalityCohort(modality, entry.appointmentId, entry.patientId, cohort);
      })
      .map((entry) => {
        if (entry.erpnextAssessmentName) {
          coveredErpNames.add(entry.erpnextAssessmentName);
        }
        return {
          name: entry.id,
          id: entry.id,
          assessment_name: formTitleMap.get(entry.formId) || entry.formId,
          assessment_date: entry.submittedAt.split(' ')[0],
          patient: entry.patientId,
          patientName: entry.patientNameSubmitted,
          patientPhone: entry.patientPhoneSubmitted,
          customer: null,
          appointment: entry.appointmentId,
          status: entry.status,
          weight_kg: entry.vitals.weightKg ?? null,
          height_cm: entry.vitals.heightCm ?? null,
          bmi: entry.vitals.bmi ?? null,
          conflictReason: entry.conflictReason,
          warnings: entry.warnings,
          clinicalFlags: entry.clinicalFlags,
          version: entry.version,
          reviewedBy: entry.reviewedBy,
          reviewedAt: entry.reviewedAt ? entry.reviewedAt.split(' ')[0] : undefined,
        };
      });

    const erpItems: CareAssessmentListItem[] = (records || [])
      .filter((r) => !coveredErpNames.has(r.name))
      .filter((r) => this.matchesModalityCohort(modality, r.appointment, r.patient, cohort))
      .filter((r) => !status || status === 'all' || (r.status || 'Submitted') === status)
      .map((r) => ({
        name: r.name,
        assessment_name:
          r.assessment_name || r.assessment_template || r.assessment_description || undefined,
        assessment_date: deriveAssessmentDate(r),
        patient: r.patient || null,
        customer: r.customer || null,
        appointment: r.appointment || null,
        status: r.status || 'Submitted',
        weight_kg: r.weight_kg ?? null,
        height_cm: r.height_cm ?? null,
        bmi: r.bmi ?? null,
      }));

    return [...awaitingItems, ...ledgerItems, ...erpItems];
  }

  /**
   * Retrieves modality-filtered Care Taskboard items without querying unpermitted fields.
   */
  async getCareTaskboard(modality: CareModality): Promise<CareTaskboardResponse> {
    if (modality === CARE_CONFIG.modalities.clinic) {
      // Clinic Care manages intake assessments separately under /admin/clinic-care/assessments.
      // The clinic plans board strictly tracks clinic nutrition plan deliveries.
      return {
        pendingAssessments: [],
        mealPlansDue: [],
        weeklyCheckinsDue: [],
      };
    }

    const endpoint = buildErpNextListQuery('Patient Assessment', {
      fields: ERPNEXT_VERIFIED_FIELDS.patientAssessment,
      orderBy: 'creation desc',
      limit: CARE_CONFIG.pagination.maxPageSize,
    });

    const [records, cohort, ledgerRows] = await Promise.all([
      erpnext.get<Array<z.infer<typeof RawAssessmentQueueSchema>>>(
        endpoint,
        z.array(RawAssessmentQueueSchema)
      ),
      this.getModalityCohort(),
      assessmentLedgerRepository.listQueue({ modality, status: 'all' }),
    ]);

    const today = getClinicToday();
    const pendingStatuses = new Set(['Submitted', 'In Review', 'In_Review', 'Conflict']);
    const coveredErpNames = new Set<string>();

    const ledgerTasks: CareTaskItem[] = ledgerRows
      .filter((entry) => pendingStatuses.has(entry.status))
      .filter((entry) =>
        entry.modality !== 'unassigned'
          ? entry.modality === modality
          : !entry.patientId ||
            this.matchesModalityCohort(modality, entry.appointmentId, entry.patientId, cohort)
      )
      .map((entry) => {
        if (entry.erpnextAssessmentName) {
          coveredErpNames.add(entry.erpnextAssessmentName);
        }
        return {
          taskId: entry.id,
          patientId: entry.patientId || entry.id,
          patientName: entry.patientNameSubmitted || entry.patientId || entry.id,
          patientPhone: entry.patientPhoneSubmitted || CARE_CONFIG.erpnext.placeholderPhone,
          tier: 'comprehensive',
          taskType: 'new_assessment_audit',
          dueDate: entry.submittedAt.split(' ')[0] || today,
          priority: entry.status === 'Conflict' ? 'urgent' : 'high',
          status: entry.status === 'In_Review' ? 'in_progress' : 'pending',
        };
      });

    const erpTasks: CareTaskItem[] = (records || [])
      .filter((rec) => !coveredErpNames.has(rec.name))
      .filter((rec) => !rec.status || pendingStatuses.has(rec.status))
      .filter((rec) => this.matchesModalityCohort(modality, rec.appointment, rec.patient, cohort))
      .map((rec) => ({
        taskId: rec.name,
        patientId: rec.patient || rec.name,
        patientName: rec.patient_name || rec.patient || rec.name,
        patientPhone: rec.mobile_no || CARE_CONFIG.erpnext.placeholderPhone,
        tier: 'comprehensive',
        taskType: 'new_assessment_audit',
        dueDate: deriveAssessmentDate(rec) || today,
        priority: 'high',
        status: rec.status === 'In Review' || rec.status === 'In_Review' ? 'in_progress' : 'pending',
      }));

    return {
      pendingAssessments: [...ledgerTasks, ...erpTasks],
      mealPlansDue: [],
      weeklyCheckinsDue: [],
    };
  }

  /**
   * Retrieves cross-facility Vitals Ledger using only verified Vital Signs fields.
   */
  async getVitalsLedger(filter: CareVitalsFilter): Promise<VitalSignsRecord[]> {
    const conditions: unknown[] = [];
    if (filter.patientId) conditions.push(['patient', '=', filter.patientId]);
    if (filter.fromDate && filter.toDate) {
      conditions.push(['signs_date', 'between', [filter.fromDate, filter.toDate]]);
    } else if (filter.fromDate) {
      conditions.push(['signs_date', '>=', filter.fromDate]);
    }

    const limit = Math.min(
      filter.limit || CARE_CONFIG.pagination.defaultPageSize,
      CARE_CONFIG.pagination.maxPageSize
    );
    const endpoint = buildErpNextListQuery('Vital Signs', {
      fields: ERPNEXT_VERIFIED_FIELDS.vitalSigns,
      filters: conditions,
      orderBy: 'signs_date desc,creation desc',
      limit,
    });

    const records = await erpnext.get<RawVitalsDoc[]>(endpoint, z.array(RawVitalSignsSchema), {
      revalidate: CARE_CONFIG.cache.revalidateSeconds,
      tags: [CARE_CONFIG.cache.tag, 'doctype-vital_signs'],
    });

    const mapped = (records || []).map(mapVitalSignsDoc);
    if (filter.visceralRisk && filter.visceralRisk !== 'all') {
      return mapped.filter((rec) => rec.visceralRisk === filter.visceralRisk);
    }
    return mapped;
  }

  /**
   * Records quick vitals with automatic metric computation using real ERPNext fields.
   */
  async recordQuickVitals(input: QuickVitalsInput, actor: StaffActor): Promise<VitalSignsRecord> {
    const [today, now] = formatClinicDateTime().split(' ');
    const computed = computeClinicalMetrics({
      weight: input.weightKg,
      height: input.heightCm,
      upperWaist: input.upperWaistCm,
      lowerWaist: input.lowerWaistCm,
      midWaist: input.midWaistCm,
    });

    const waistSummary = `خصر علوي: ${input.upperWaistCm || '-'} | متوسط: ${computed.midWaist || '-'} | سفلي: ${input.lowerWaistCm || '-'} سم`;
    const vitalsSummary = `ضغط: ${input.bpSystolic || '-'}/${input.bpDiastolic || '-'} | نبض: ${input.pulse || '-'} | سكر: ${input.rbs || '-'} | حرارة: ${input.temperature || '-'}`;
    const clinicalNote =
      input.notes?.trim() ||
      `${waistSummary} | ${vitalsSummary} | تصنيف: ${computed.bmiClass}`;
    const nutritionNote = appendNoteMarker(
      clinicalNote,
      CARE_CONFIG.erpnext.noteMarkers.inbodyPrefix,
      input.inbodyFileUrl
    );

    const payload = {
      patient: input.patientId,
      appointment: input.appointmentId || null,
      signs_date: today,
      signs_time: now,
      weight: computed.weight,
      height: computed.normalizedHeightM,
      bmi: computed.bmi,
      upper_waist: input.upperWaistCm || null,
      lower_waist: input.lowerWaistCm || null,
      mid_waist: computed.midWaist || null,
      waist_to_height_ratio: computed.whtr,
      bmi_class: computed.bmiClass || null,
      body_mass_classification: computed.bodyMassClass || null,
      bp_systolic: input.bpSystolic !== undefined ? String(input.bpSystolic) : null,
      bp_diastolic: input.bpDiastolic !== undefined ? String(input.bpDiastolic) : null,
      pulse: input.pulse !== undefined ? String(input.pulse) : null,
      spo2: input.spo2 !== undefined ? input.spo2 : null,
      respiratory_rate: input.respiratoryRate !== undefined ? String(input.respiratoryRate) : null,
      temperature: input.temperature !== undefined ? String(input.temperature) : null,
      rbs: input.rbs !== undefined ? Number(input.rbs) : null,
      vital_signs_note: clinicalNote,
      nutrition_note: nutritionNote || clinicalNote,
    };

    const created = await erpnext.post<{ name: string }>(
      '/api/resource/Vital Signs',
      z.object({ name: z.string() }),
      payload
    );

    await logAudit({
      actor: actor.email,
      actorRole: actor.role,
      action: 'RECORD_VITAL_SIGNS',
      targetId: created.name,
      targetType: 'Vital Signs',
      metadata: { patientId: input.patientId, weight: input.weightKg, bmi: computed.bmi, recordedBy: actor.name },
    });

    return {
      id: created.name,
      patientId: input.patientId,
      patientName: input.patientId,
      appointmentId: input.appointmentId || null,
      recordedDate: today,
      recordedTime: now,
      recordedBy: actor.email,
      source: CARE_CONFIG.modalities.clinic,
      weightKg: computed.weight,
      heightCm: input.heightCm,
      bmi: computed.bmi,
      bmiClassification: computed.bmiClass,
      upperWaistCm: input.upperWaistCm || null,
      lowerWaistCm: input.lowerWaistCm || null,
      midWaistCm: computed.midWaist || null,
      waistToHeightRatio: computed.whtr,
      visceralRisk: classifyVisceralRisk(computed.whtr),
      bpSystolic: input.bpSystolic || null,
      bpDiastolic: input.bpDiastolic || null,
      pulse: input.pulse || null,
      spo2: input.spo2 || null,
      respiratoryRate: input.respiratoryRate || null,
      temperature: input.temperature || null,
      rbs: input.rbs || null,
      notes: clinicalNote,
      inbodyAttachmentUrl: input.inbodyFileUrl || null,
    };
  }
}

export const careGateway = new ERPNextCareGateway();
