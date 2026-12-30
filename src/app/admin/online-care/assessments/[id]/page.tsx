import React from 'react';
import { notFound } from 'next/navigation';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { erpnext } from '@/lib/erpnext/client';
import { requireStaff } from '@/lib/auth/guards';
import { resolveAdminLocale } from '@/lib/i18n/server-locale';
import {
  createEmptyRecommendationDispatchSummary,
  summarizeRecommendationDispatches,
} from '@/lib/assessments/recommendation-dispatch-summary';
import { resolvePatientChannelReadiness } from '@/lib/communications/channel-readiness.service';
import {
  hasPermission,
  resolveEffectivePermissions,
} from '@/modules/auth/application/permission-engine';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { resolveBilingualPatientSalutations } from '@/modules/occupations/application/salutation.service';
import { messageTemplateService } from '@/modules/communications/application/templates/message-template.service';
import { z } from 'zod';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import { assessmentFormCatalogRepository } from '@/modules/assessments/infrastructure/repositories/assessment-form-catalog.repo';
import { extractFieldIconsFromSchema } from '@/modules/assessments/domain/field-icons';
import {
  AssessmentStatusSchema,
  type AssessmentFormDefinition,
  type AssessmentVitals,
  type PatientAssessmentLedgerEntry,
} from '@/modules/assessments/domain/assessment.types';
import { AssessmentDetailView } from '@/views/admin/care/AssessmentDetailView';

interface PageProps {
  params: Promise<{
    id: string;
  }>;
}

const AssessmentDocSchema = z.object({
  name: z.string(),
  assessment_name: z.string().optional(),
  assessment_date: z.string().optional(),
  assessment_datetime: z.string().optional(),
  patient: z.string().optional().nullable(),
  customer: z.string().optional().nullable(),
  appointment: z.string().optional().nullable(),
  status: AssessmentStatusSchema.default('Submitted'),
  weight_kg: z.number().nullable().optional(),
  height_cm: z.number().nullable().optional(),
  bmi: z.number().nullable().optional(),
  age: z.number().nullable().optional(),
  gender: z.string().nullable().optional(),
  personal_history_json: z.string().optional(),
  family_history_json: z.string().optional(),
  medical_history_json: z.string().optional(),
  food_preferences_json: z.string().optional(),
  dietary_habits_json: z.string().optional(),
  obesity_activity_json: z.string().optional(),
});

function safeParseJson(str?: string): Record<string, unknown> {
  if (!str) return {};
  try {
    return JSON.parse(str) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export default async function AssessmentDetailPage(props: PageProps): Promise<React.ReactElement> {
  const [staff, { locale }, { id }] = await Promise.all([
    requireStaff('admin', 'clinic_manager', 'dietitian', 'nurse', 'receptionist'),
    resolveAdminLocale(),
    props.params,
  ]);

  const effectivePerms = await resolveEffectivePermissions(
    staff.userId,
    staff.staffRole,
    false,
    staff.email
  );
  const canViewPrivateConclusions = hasPermission(effectivePerms, 'clinical:medical_records:write');
  const canEditConclusions = canViewPrivateConclusions;
  const canSendRecommendations = hasPermission(effectivePerms, 'clinical:communications:send');
  const canManageTemplates = hasPermission(effectivePerms, 'catalog:resources:manage');

  const decodedId = decodeURIComponent(id);

  let ledgerEntry: PatientAssessmentLedgerEntry | null = null;
  try {
    ledgerEntry = await assessmentLedgerRepository.findById(decodedId);
  } catch (err) {
    console.warn(`[Assessment Detail] Ledger lookup warning for ${decodedId}:`, err);
  }

  let docStatus = ledgerEntry?.status ?? 'Submitted';
  let displayTitle = ledgerEntry?.id ?? decodedId;
  let dateLabel = ledgerEntry?.submittedAt ?? '-';
  let patientId = ledgerEntry?.patientId ?? null;
  const patientName = ledgerEntry?.patientNameSubmitted ?? null;
  const patientPhone = ledgerEntry?.patientPhoneSubmitted ?? null;
  const patientEmail = ledgerEntry?.patientEmailSubmitted ?? null;
  const version = ledgerEntry?.version ?? 1;
  const conflictReason = ledgerEntry?.conflictReason ?? null;
  const staffNotes = ledgerEntry?.staffNotes ?? null;
  const rawUnmappedQuestions = ledgerEntry?.rawUnmappedQuestions ?? [];
  const syncStatus = ledgerEntry?.syncStatus ?? null;

  let formLookupKey: string | null = ledgerEntry?.formId ?? null;
  let formDef: AssessmentFormDefinition | null = null;
  if (formLookupKey) {
    formDef = await assessmentFormCatalogRepository.findByFormId(formLookupKey);
  }

  let allSectionsData: Record<string, unknown> = ledgerEntry?.sections ?? {};

  let vitals: AssessmentVitals = ledgerEntry
    ? {
        weightKg: ledgerEntry.vitals.weightKg ?? null,
        heightCm: ledgerEntry.vitals.heightCm ?? null,
        bmi: ledgerEntry.vitals.bmi ?? null,
        age: ledgerEntry.vitals.age ?? null,
        gender: ledgerEntry.vitals.gender ?? null,
        hasChronicDiseases: ledgerEntry.clinicalFlags.hasChronicDiseases,
        hasMedications: ledgerEntry.clinicalFlags.hasMedications,
        hasAllergies: ledgerEntry.clinicalFlags.hasAllergies,
        isPregnantOrLactating: ledgerEntry.clinicalFlags.isPregnantOrLactating,
      }
    : {
        weightKg: null,
        heightCm: null,
        bmi: null,
        age: null,
        gender: null,
        hasChronicDiseases: false,
        hasMedications: false,
        hasAllergies: false,
        isPregnantOrLactating: false,
      };

  if (!ledgerEntry) {
    let doc: z.infer<typeof AssessmentDocSchema>;
    try {
      doc = await erpnext.get<z.infer<typeof AssessmentDocSchema>>(
        `/api/resource/Patient Assessment/${encodeURIComponent(decodedId)}`,
        AssessmentDocSchema
      );
    } catch (err) {
      console.error(`[Assessment Detail] Failed to fetch assessment ${decodedId}:`, err);
      notFound();
    }

    docStatus = doc.status || 'Submitted';
    displayTitle = doc.name;
    dateLabel = doc.assessment_datetime || doc.assessment_date || '-';
    patientId = doc.patient ?? null;
    formLookupKey = doc.assessment_name ?? null;

    if (formLookupKey) {
      formDef = await assessmentFormCatalogRepository.findByFormId(formLookupKey);
    }

    const personalData = safeParseJson(doc.personal_history_json);
    const familyData = safeParseJson(doc.family_history_json);
    const medicalData = safeParseJson(doc.medical_history_json);
    const foodData = safeParseJson(doc.food_preferences_json);
    const habitsData = safeParseJson(doc.dietary_habits_json);
    const obesityData = safeParseJson(doc.obesity_activity_json);

    allSectionsData = {
      personalHistory: personalData,
      obesityActivity: obesityData,
      medicalHistory: medicalData,
      foodPreferences: foodData,
      dietaryHabits: habitsData,
      familyHistory: familyData,
    };

    vitals = {
      weightKg: doc.weight_kg ?? (obesityData.currentWeightKg as number) ?? null,
      heightCm: doc.height_cm ?? (obesityData.currentHeightCm as number) ?? null,
      bmi: doc.bmi ?? null,
      age: doc.age ?? (personalData.age as number) ?? null,
      gender: (doc.gender as 'Male' | 'Female') ?? null,
      hasChronicDiseases: Boolean(medicalData.chronicDiseasesChecklist || familyData.familyHasChronicDiseases),
      hasMedications: Boolean(medicalData.takingMedications),
      hasAllergies: Boolean(medicalData.hasAllergies),
      isPregnantOrLactating: Boolean(medicalData.lactationStatus),
    };
  }

  const schemaSections = formDef?.formSchema?.sections ?? [];
  const missingSchemaFormId =
    schemaSections.length === 0 ? formLookupKey || decodedId : null;

  const formTitle = formDef
    ? locale === 'en'
      ? formDef.titleEn || formDef.titleAr || formDef.formId
      : formDef.titleAr || formDef.titleEn || formDef.formId
    : formLookupKey || (locale === 'en' ? 'Clinical Assessment' : 'استمارة التقييم الإكلينيكي');

  const fieldIcons = formDef?.formSchema
    ? extractFieldIconsFromSchema(formDef.formSchema)
    : {};

  const tenantId = getRequiredDefaultTenantId();
  const [readinessRes, messageTemplates, recMessages] = await Promise.all([
    patientId
      ? resolvePatientChannelReadiness({ tenantId, patientId }).catch(() => ({
          channels: [],
          patient: null,
        }))
      : Promise.resolve({ channels: [], patient: null }),
    messageTemplateService.listTemplates(tenantId, { activeOnly: true }).catch(() => []),
    ledgerEntry
      ? communicationMessageRepo
          .findByCorrelationIds(tenantId, ASSESSMENT_CONFIG.dispatch.sourceModule, [ledgerEntry.id])
          .catch(() => [])
      : Promise.resolve([]),
  ]);

  const resolvedPatientName =
    readinessRes.patient?.patient_name || patientName || patientId || displayTitle;
  const patientGenderRaw = readinessRes.patient?.sex ?? vitals.gender ?? null;
  const salutations = await resolveBilingualPatientSalutations({
    tenantId,
    patientName: resolvedPatientName,
    occupation: readinessRes.patient?.occupation ?? null,
    gender:
      patientGenderRaw === 'Male' || patientGenderRaw === 'Female'
        ? patientGenderRaw
        : null,
  });

  const recommendationDispatch = ledgerEntry
    ? summarizeRecommendationDispatches(recMessages, ledgerEntry.publicRecommendations)
    : createEmptyRecommendationDispatchSummary();

  return (
    <AssessmentDetailView
      assessmentId={decodedId}
      displayTitle={displayTitle}
      formTitle={formTitle}
      fieldIcons={fieldIcons}
      docStatus={docStatus}
      dateLabel={dateLabel}
      patientId={patientId}
      patientName={resolvedPatientName}
      patientPhone={readinessRes.patient?.mobile || patientPhone}
      patientEmail={readinessRes.patient?.email || patientEmail}
      version={version}
      conflictReason={conflictReason}
      staffNotes={staffNotes}
      rawUnmappedQuestions={rawUnmappedQuestions}
      syncStatus={syncStatus}
      vitals={vitals}
      locale={locale}
      assessmentType={ledgerEntry?.assessmentType ?? 'intake'}
      recallScope={ledgerEntry?.recallScope ?? null}
      analysisConfig={formDef?.formSchema?.analysisConfig ?? null}
      schemaSections={schemaSections}
      allSectionsData={allSectionsData}
      missingSchemaFormId={missingSchemaFormId}
      hasLedgerEntry={Boolean(ledgerEntry)}
      privateConclusions={
        canViewPrivateConclusions ? (ledgerEntry?.privateConclusions ?? null) : null
      }
      publicRecommendations={ledgerEntry?.publicRecommendations ?? null}
      conclusionsUpdatedBy={ledgerEntry?.conclusionsUpdatedBy ?? null}
      conclusionsUpdatedAt={ledgerEntry?.conclusionsUpdatedAt ?? null}
      patientSalutation={locale === 'en' ? salutations.en : salutations.ar}
      practitionerName={staff.name || staff.email}
      communicationChannels={readinessRes.channels}
      messageTemplates={messageTemplates}
      recommendationDispatch={recommendationDispatch}
      canViewPrivateConclusions={canViewPrivateConclusions}
      canEditConclusions={canEditConclusions}
      canSendRecommendations={canSendRecommendations}
      canManageTemplates={canManageTemplates}
    />
  );
}
