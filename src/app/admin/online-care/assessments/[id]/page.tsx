import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { erpnext } from '@/lib/erpnext/client';
import { requireStaff } from '@/lib/auth/guards';
import { z } from 'zod';
import { ArrowRight, Calendar, User, FileText, ShieldAlert, CheckCircle2, HelpCircle } from 'lucide-react';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { AssessmentClinicalAlerts } from '@/components/admin/assessments/AssessmentClinicalAlerts';
import { AssessmentReviewActionsBar } from '@/components/admin/assessments/AssessmentReviewActionsBar';
import {
  PersonalHistoryCard,
  FamilyHistoryCard,
  MedicalHistoryCard,
  FoodPreferencesCard,
  DietaryHabitsCard,
  ObesityActivityCard,
} from '@/components/admin/assessments/sections';
import { assessmentLedgerRepository } from '@/modules/assessments/infrastructure/repositories/assessment-ledger.repo';
import {
  AssessmentStatusSchema,
  type AssessmentSyncState,
  type AssessmentVitals,
  type PatientAssessmentLedgerEntry,
  type RawUnmappedQuestion,
} from '@/modules/assessments/domain/assessment.types';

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

function asSectionRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function SyncStatusPanel({ syncStatus }: { syncStatus: AssessmentSyncState }) {
  const targets: Array<{ key: keyof AssessmentSyncState; label: string }> = [
    { key: 'mariadb', label: assessmentsCopyAr.review.syncTargets.mariadb },
    { key: 'erpnext_vitals', label: assessmentsCopyAr.review.syncTargets.erpnext_vitals },
    { key: 'erpnext_assessment', label: assessmentsCopyAr.review.syncTargets.erpnext_assessment },
  ];

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5">
      <h2 className="text-xs font-bold text-slate-300">{assessmentsCopyAr.review.syncTitle}</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {targets.map(({ key, label }) => {
          const targetState = syncStatus[key];
          const isOk = targetState.status === 'synced';
          const badgeClass = isOk
            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            : targetState.status === 'failed'
            ? 'border-rose-500/30 bg-rose-500/10 text-rose-300'
            : 'border-amber-500/30 bg-amber-500/10 text-amber-300';

          return (
            <div key={key} className={`rounded-xl border px-3 py-2 text-xs ${badgeClass}`}>
              <div className="flex items-center justify-between gap-2 font-bold">
                <span>{label}</span>
                {isOk ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                )}
              </div>
              <div className="text-[11px] opacity-90 mt-1">
                {assessmentsCopyAr.review.syncStates[targetState.status]}
                {targetState.remoteId ? ` (${targetState.remoteId})` : ''}
              </div>
              {targetState.error && (
                <div className="text-[10px] opacity-80 mt-0.5 truncate" title={targetState.error}>
                  {targetState.error}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function UnmappedAnswersPanel({ questions }: { questions: RawUnmappedQuestion[] }) {
  if (questions.length === 0) return null;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 space-y-3">
      <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
        <HelpCircle className="w-4 h-4 text-amber-400" />
        <h2>{assessmentsCopyAr.sections.rawUnmapped}</h2>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
        {questions.map((q) => (
          <div
            key={`${q.id}-${q.name}`}
            className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1"
          >
            <div className="text-slate-400 font-semibold">{q.name}</div>
            <div className="text-slate-100 font-medium break-words">
              {typeof q.value === 'object' ? JSON.stringify(q.value) : String(q.value)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default async function AssessmentDetailPage(props: PageProps) {
  await requireStaff('admin', 'dietitian', 'receptionist');
  const { id } = await props.params;
  const decodedId = decodeURIComponent(id);

  let ledgerEntry: PatientAssessmentLedgerEntry | null = null;
  try {
    ledgerEntry = await assessmentLedgerRepository.findById(decodedId);
  } catch (err) {
    console.warn(`[Assessment Detail] Ledger lookup warning for ${decodedId}:`, err);
  }

  let docStatus = ledgerEntry?.status ?? 'Submitted';
  let displayTitle = ledgerEntry?.id ?? decodedId;
  let formTitle = ledgerEntry?.formId ?? 'استمارة التقييم';
  let dateLabel = ledgerEntry?.submittedAt ?? '-';
  let patientId = ledgerEntry?.patientId ?? null;
  const patientName = ledgerEntry?.patientNameSubmitted ?? null;
  const patientPhone = ledgerEntry?.patientPhoneSubmitted ?? null;
  const version = ledgerEntry?.version ?? 1;
  const conflictReason = ledgerEntry?.conflictReason ?? null;
  const staffNotes = ledgerEntry?.staffNotes ?? null;
  const rawUnmappedQuestions = ledgerEntry?.rawUnmappedQuestions ?? [];
  const syncStatus = ledgerEntry?.syncStatus ?? null;

  let personalData = asSectionRecord(ledgerEntry?.sections.personalHistory);
  let familyData = asSectionRecord(ledgerEntry?.sections.familyHistory);
  let medicalData = asSectionRecord(ledgerEntry?.sections.medicalHistory);
  let foodData = asSectionRecord(ledgerEntry?.sections.foodPreferences);
  let habitsData = asSectionRecord(ledgerEntry?.sections.dietaryHabits);
  let obesityData = asSectionRecord(ledgerEntry?.sections.obesityActivity);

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
    formTitle = doc.assessment_name || 'استمارة التقييم';
    dateLabel = doc.assessment_datetime || doc.assessment_date || '-';
    patientId = doc.patient ?? null;

    personalData = safeParseJson(doc.personal_history_json);
    familyData = safeParseJson(doc.family_history_json);
    medicalData = safeParseJson(doc.medical_history_json);
    foodData = safeParseJson(doc.food_preferences_json);
    habitsData = safeParseJson(doc.dietary_habits_json);
    obesityData = safeParseJson(doc.obesity_activity_json);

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

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 p-6 md:p-10 font-sans" dir="rtl">
      <div className="max-w-6xl mx-auto mb-8 space-y-5">
        <Link
          href="/admin/online-care/assessments"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition"
        >
          <ArrowRight className="w-4 h-4" />
          <span>العودة لقائمة مراجعة التقييمات</span>
        </Link>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
          <div>
            <div className="flex flex-wrap items-center gap-3 mb-2">
              <h1 className="text-xl md:text-2xl font-black text-white font-mono">
                {displayTitle}
              </h1>
              <span
                className={`text-xs px-3 py-1 rounded-full font-bold border ${
                  docStatus === 'Submitted'
                    ? 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                    : docStatus === 'Conflict'
                    ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                    : docStatus === 'In_Review'
                    ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                    : 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                }`}
              >
                {docStatus}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="flex items-center gap-1">
                <FileText className="w-3.5 h-3.5 text-slate-500" />
                {formTitle}
              </span>
              <span className="flex items-center gap-1 font-mono">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                {dateLabel}
              </span>
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-slate-500" />
                المريض:{' '}
                {patientId ? (
                  <Link
                    href={`/admin/patients/${encodeURIComponent(patientId)}/assessments`}
                    className="text-emerald-400 hover:underline font-semibold"
                  >
                    {patientName || patientId} ({patientId})
                  </Link>
                ) : (
                  <span className="text-rose-400 font-semibold">
                    {patientName ? `${patientName} — غير مرتبط (تعارض)` : 'غير مرتبط (تعارض)'}
                  </span>
                )}
              </span>
            </div>
          </div>
        </div>

        {(docStatus === 'Conflict' || !patientId) && (
          <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-xs text-rose-200 space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-400" />
              <span>{assessmentsCopyAr.review.resolveConflictPrompt}</span>
            </div>
            {conflictReason && (
              <div className="text-rose-300 font-mono">Reason: {conflictReason}</div>
            )}
          </div>
        )}

        <AssessmentClinicalAlerts vitals={vitals} />

        {syncStatus && <SyncStatusPanel syncStatus={syncStatus} />}

        <AssessmentReviewActionsBar
          assessmentId={displayTitle}
          status={docStatus}
          version={version}
          patientId={patientId}
          patientName={patientName}
          patientPhone={patientPhone}
          conflictReason={conflictReason}
          initialStaffNotes={staffNotes}
        />
      </div>

      <div className="max-w-6xl mx-auto space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <PersonalHistoryCard data={personalData} />
          <ObesityActivityCard data={obesityData} />
          <MedicalHistoryCard data={medicalData} />
          <FoodPreferencesCard data={foodData} />
          <DietaryHabitsCard data={habitsData} />
          <FamilyHistoryCard data={familyData} />
        </div>

        <UnmappedAnswersPanel questions={rawUnmappedQuestions} />
      </div>
    </div>
  );
}
