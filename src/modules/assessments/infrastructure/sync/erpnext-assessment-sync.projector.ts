import { z } from 'zod';
import { CARE_CONFIG } from '@/config/care';
import { erpnext } from '@/lib/erpnext/client';
import { getAppointmentVitalSigns } from '@/lib/erpnext/services';
import { computeClinicalMetrics } from '@/modules/clinical/formulas';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { assessmentFormCatalogRepository } from '../repositories/assessment-form-catalog.repo';
import type { IAssessmentSyncProjector } from '../../application/ports/assessment.ports';
import type {
  AssessmentSyncState,
  PatientAssessmentLedgerEntry,
  SyncTargetState,
} from '../../domain/assessment.types';

const CreateErpNextDocResponseSchema = z.object({
  name: z.string(),
});

function splitDateAndTime(submittedAt: string): { date: string; time: string } {
  const formatted = formatMariaDbDateTime(submittedAt);
  const [date, time] = formatted.split(' ');
  return {
    date: date || formatted.slice(0, 10),
    time: time || '12:00:00',
  };
}

function buildVerifiedAssessmentDescription(entry: PatientAssessmentLedgerEntry): string {
  const vitalsParts: string[] = [];
  if (entry.vitals.weightKg != null) vitalsParts.push(`Weight: ${entry.vitals.weightKg} kg`);
  if (entry.vitals.heightCm != null) vitalsParts.push(`Height: ${entry.vitals.heightCm} cm`);
  if (entry.vitals.bmi != null) vitalsParts.push(`BMI: ${entry.vitals.bmi}`);

  const flagParts: string[] = [];
  if (entry.clinicalFlags.hasChronicDiseases) flagParts.push('Chronic Diseases');
  if (entry.clinicalFlags.hasMedications) flagParts.push('Medications');
  if (entry.clinicalFlags.hasAllergies) flagParts.push('Allergies');
  if (entry.clinicalFlags.isPregnantOrLactating) flagParts.push('Pregnancy/Lactation');

  const lines = [
    `Ledger ID: ${entry.id}`,
    `Submission: ${entry.externalSubmissionId}`,
    `Status: ${entry.status}`,
    vitalsParts.length > 0 ? `Vitals: ${vitalsParts.join(' | ')}` : null,
    flagParts.length > 0 ? `Clinical Flags: ${flagParts.join(', ')}` : null,
  ].filter((line): line is string => Boolean(line));

  const complaints = entry.sections.chiefComplaints as
    | {
        items?: Array<{
          order: number;
          symptom: string;
          severity?: number | string | null;
          duration?: string | null;
          aggravatingFactors?: string | null;
          relievingFactors?: string | null;
          notes?: string | null;
        }>;
        patientGeneralRemarks?: string | null;
      }
    | undefined;

  if (complaints?.items && complaints.items.length > 0) {
    lines.push('--- Chief Complaints ---');
    for (const c of complaints.items) {
      const details: string[] = [];
      if (c.severity != null) details.push(`Severity: ${c.severity}/10`);
      if (c.duration) details.push(`Duration: ${c.duration}`);
      if (c.aggravatingFactors) details.push(`Triggers: ${c.aggravatingFactors}`);
      if (c.relievingFactors) details.push(`Relief: ${c.relievingFactors}`);
      const detailStr = details.length > 0 ? ` (${details.join(', ')})` : '';
      lines.push(`${c.order}. ${c.symptom}${detailStr}`);
    }
    if (complaints.patientGeneralRemarks) {
      lines.push(`Remarks: ${complaints.patientGeneralRemarks}`);
    }
  }

  return lines.join('\n');
}

function extractReadingsFromEntry(
  entry: PatientAssessmentLedgerEntry
): Array<{ parameter: string; reading_value: string }> {
  const readings: Array<{ parameter: string; reading_value: string }> = [];
  const internalAnswers = entry.sections.internalAnswers as Record<string, unknown> | undefined;
  if (internalAnswers && typeof internalAnswers === 'object') {
    for (const [key, val] of Object.entries(internalAnswers)) {
      if (val !== undefined && val !== null && val !== '') {
        readings.push({
          parameter: key,
          reading_value: String(val),
        });
      }
    }
  }
  return readings;
}

export class ERPNextAssessmentSyncProjector implements IAssessmentSyncProjector {
  async syncResolvedAssessment(entry: PatientAssessmentLedgerEntry): Promise<AssessmentSyncState> {
    if (!entry.patientId) {
      const reason = entry.conflictReason || 'Unresolved patient identity';
      return {
        mariadb: { status: 'synced', syncedAt: formatMariaDbDateTime(new Date()) },
        erpnext_assessment: { status: 'skipped_conflict', error: reason },
        erpnext_vitals: { status: 'skipped_conflict', error: reason },
      };
    }

    const [erpnextVitals, erpnextAssessment] = await Promise.all([
      this.syncVitalSigns(entry, entry.patientId),
      this.syncPatientAssessment(entry, entry.patientId),
    ]);

    return {
      mariadb: {
        status: 'synced',
        remoteId: entry.id,
        syncedAt: entry.syncStatus.mariadb.syncedAt ?? formatMariaDbDateTime(new Date()),
      },
      erpnext_vitals: erpnextVitals,
      erpnext_assessment: erpnextAssessment,
    };
  }

  private async syncVitalSigns(
    entry: PatientAssessmentLedgerEntry,
    patientId: string
  ): Promise<SyncTargetState> {
    if (entry.syncStatus.erpnext_vitals.status === 'synced' && entry.erpnextVitalsName) {
      return {
        status: 'synced',
        remoteId: entry.erpnextVitalsName,
        syncedAt: entry.syncStatus.erpnext_vitals.syncedAt ?? null,
      };
    }

    if (entry.modality === CARE_CONFIG.modalities.clinic) {
      return { status: 'skipped_clinic_authoritative' };
    }

    if (entry.appointmentId) {
      try {
        const existingApptVitals = await getAppointmentVitalSigns(entry.appointmentId);
        if (existingApptVitals?.name) {
          return {
            status: 'skipped_existing_vitals',
            remoteId: existingApptVitals.name,
          };
        }
      } catch (err) {
        console.warn(
          `[ERPNextAssessmentSyncProjector] Appointment vitals check warning for ${entry.appointmentId}:`,
          err
        );
      }
    }

    if (!entry.vitals.weightKg || !entry.vitals.heightCm) {
      return { status: 'skipped_no_vitals' };
    }

    const { date, time } = splitDateAndTime(entry.submittedAt);
    const computed = computeClinicalMetrics({
      weight: entry.vitals.weightKg,
      height: entry.vitals.heightCm,
    });
    const markers = CARE_CONFIG.erpnext.noteMarkers;
    const modalityMarker = `${markers.modalityPrefix}${entry.modality}]`;
    const sourceMarker = `${markers.sourcePrefix}${markers.patientAssessmentSource}]`;
    const nutritionNote = `${modalityMarker} ${sourceMarker}\nتم التوثيق تلقائياً عبر تقييم المريض الذاتي`;

    try {
      const res = await erpnext.post<z.infer<typeof CreateErpNextDocResponseSchema>>(
        '/api/resource/Vital Signs',
        CreateErpNextDocResponseSchema,
        {
          patient: patientId,
          appointment: entry.appointmentId || undefined,
          signs_date: date,
          signs_time: time,
          weight: entry.vitals.weightKg,
          height: computed.normalizedHeightM ?? entry.vitals.heightCm,
          bmi: entry.vitals.bmi ?? computed.bmi ?? undefined,
          nutrition_note: nutritionNote,
        }
      );

      return {
        status: 'synced',
        remoteId: res.name,
        syncedAt: formatMariaDbDateTime(new Date()),
      };
    } catch (err) {
      return {
        status: 'failed',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }

  private async syncPatientAssessment(
    entry: PatientAssessmentLedgerEntry,
    patientId: string
  ): Promise<SyncTargetState> {
    if (entry.syncStatus.erpnext_assessment.status === 'synced' && entry.erpnextAssessmentName) {
      return {
        status: 'synced',
        remoteId: entry.erpnextAssessmentName,
        syncedAt: entry.syncStatus.erpnext_assessment.syncedAt ?? null,
      };
    }

    const assessmentDatetime = formatMariaDbDateTime(entry.submittedAt);
    const readings = extractReadingsFromEntry(entry);

    let templateName = 'Nutrition Assessment Template';
    try {
      const formDef = await assessmentFormCatalogRepository.findByFormId(entry.formId);
      if (formDef?.erpnextTemplateName) {
        templateName = formDef.erpnextTemplateName;
      }
    } catch {
      // Fall back to seeded Nutrition Assessment Template
    }

    const postPayload: Record<string, unknown> = {
      patient: patientId,
      assessment_datetime: assessmentDatetime,
      assessment_template: templateName,
      assessment_description: buildVerifiedAssessmentDescription(entry),
    };
    if (readings.length > 0) {
      postPayload.readings = readings;
    }

    try {
      // Uses strictly verified ERPNext Patient Assessment fields (no unprovisioned custom_* fields)
      const res = await erpnext.post<z.infer<typeof CreateErpNextDocResponseSchema>>(
        '/api/resource/Patient Assessment',
        CreateErpNextDocResponseSchema,
        postPayload
      );

      return {
        status: 'synced',
        remoteId: res.name,
        syncedAt: formatMariaDbDateTime(new Date()),
      };
    } catch (err) {
      return {
        status: 'failed',
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}

export const erpnextAssessmentSyncProjector = new ERPNextAssessmentSyncProjector();
