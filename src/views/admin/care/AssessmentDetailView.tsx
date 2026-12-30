'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, ArrowLeft, Calendar, ExternalLink, User, FileText, ShieldAlert, AlertTriangle } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { AssessmentClinicalAlerts } from '@/components/admin/assessments/AssessmentClinicalAlerts';
import { AssessmentConclusionsPanel } from '@/components/admin/assessments/AssessmentConclusionsPanel';
import { AssessmentReviewActionsBar } from '@/components/admin/assessments/AssessmentReviewActionsBar';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import { AssessmentSyncStatusCard } from '@/components/admin/assessments/AssessmentSyncStatusCard';
import { AssessmentUnmappedAnswersCard } from '@/components/admin/assessments/AssessmentUnmappedAnswersCard';
import {
  DynamicFormSchemaRenderer,
  extractAssessmentAiMeta,
  filterRemainingUnmappedQuestions,
} from '@/components/admin/assessments/dynamic';
import { ClinicalTriageSummaryCard } from '@/components/admin/assessments/ClinicalTriageSummaryCard';
import { FoodRecallTelemetryBanner } from '@/components/admin/assessments/FoodRecallTelemetryBanner';
import { resolveAnalysisUiConfig } from '@/modules/assessments/application/resolve-analysis-config';
import type { ChannelReadinessDTO } from '@/lib/communications/channel-readiness.service';
import type {
  AssessmentSyncState,
  AssessmentType,
  AssessmentVitals,
  FormAnalysisConfig,
  InternalFormSection,
  RawUnmappedQuestion,
  RecommendationDispatchSummary,
} from '@/modules/assessments/domain/assessment.types';
import type { FoodRecallScope, UnifiedFoodRecallAnalysis } from '@/modules/assessments/domain/food-recall.types';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';

export interface AssessmentDetailViewProps {
  readonly assessmentId: string;
  readonly displayTitle: string;
  readonly formTitle: string;
  readonly docStatus: string;
  readonly dateLabel: string;
  readonly patientId: string | null;
  readonly patientName: string | null;
  readonly patientPhone: string | null;
  readonly patientEmail?: string | null;
  readonly version: number;
  readonly conflictReason: string | null;
  readonly warnings?: readonly string[];
  readonly staffNotes: string | null;
  readonly rawUnmappedQuestions: readonly RawUnmappedQuestion[];
  readonly syncStatus: AssessmentSyncState | null;
  readonly vitals: AssessmentVitals;
  readonly fieldIcons?: Record<string, string>;
  readonly locale?: AdminUiLocale;
  readonly assessmentType?: AssessmentType;
  readonly recallScope?: FoodRecallScope | null;
  readonly analysisConfig?: FormAnalysisConfig | null;
  readonly schemaSections?: readonly InternalFormSection[];
  readonly allSectionsData?: Record<string, unknown>;
  readonly missingSchemaFormId?: string | null;
  readonly hasLedgerEntry?: boolean;
  readonly privateConclusions?: string | null;
  readonly publicRecommendations?: string | null;
  readonly conclusionsUpdatedBy?: string | null;
  readonly conclusionsUpdatedAt?: string | null;
  readonly patientSalutation?: string | null;
  readonly practitionerName?: string | null;
  readonly communicationChannels?: readonly ChannelReadinessDTO[];
  readonly messageTemplates?: readonly MessageTemplateDTO[];
  readonly recommendationDispatch?: RecommendationDispatchSummary | null;
  readonly canViewPrivateConclusions?: boolean;
  readonly canEditConclusions?: boolean;
  readonly canSendRecommendations?: boolean;
  readonly canManageTemplates?: boolean;
}

const STATUS_BADGES: Readonly<Record<string, string>> = {
  Sent_Awaiting: 'bg-purple-50 text-purple-700 border-purple-200',
  Submitted: 'bg-sky-50 text-sky-700 border-sky-200',
  In_Review: 'bg-amber-50 text-amber-800 border-amber-200',
  Conflict: 'bg-rose-50 text-rose-700 border-rose-200',
  Approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Archived: 'bg-slate-100 text-slate-600 border-slate-200',
};

export function AssessmentDetailView({
  assessmentId,
  displayTitle,
  formTitle,
  docStatus,
  dateLabel,
  patientId,
  patientName,
  patientPhone,
  patientEmail,
  version,
  conflictReason,
  warnings = [],
  staffNotes,
  rawUnmappedQuestions,
  syncStatus,
  vitals,
  fieldIcons,
  locale = 'ar',
  assessmentType = 'intake',
  recallScope,
  analysisConfig = null,
  schemaSections = [],
  allSectionsData = {},
  missingSchemaFormId,
  hasLedgerEntry = true,
  privateConclusions = null,
  publicRecommendations = null,
  conclusionsUpdatedBy = null,
  conclusionsUpdatedAt = null,
  patientSalutation = null,
  practitionerName = null,
  communicationChannels = [],
  messageTemplates = [],
  recommendationDispatch = null,
  canViewPrivateConclusions = true,
  canEditConclusions = false,
  canSendRecommendations = false,
  canManageTemplates = false,
}: AssessmentDetailViewProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = isEn ? assessmentsCopyEn : assessmentsCopyAr;
  const isConflict = docStatus === 'Conflict' || !patientId;
  const uiConfig = resolveAnalysisUiConfig(analysisConfig);

  const showFoodRecallTelemetry = analysisConfig
    ? uiConfig.telemetryBanner === 'food_recall_macros'
    : assessmentType === 'food_recall' || Boolean(allSectionsData?.foodRecallAnalysis);

  const foodRecallAnalysis = allSectionsData?.foodRecallAnalysis as UnifiedFoodRecallAnalysis | undefined;
  const aiMeta = extractAssessmentAiMeta(allSectionsData);
  const canEditDoctorNotes = docStatus !== 'Archived';
  const remainingUnmappedQuestions = filterRemainingUnmappedQuestions(
    schemaSections,
    allSectionsData,
    rawUnmappedQuestions,
    {
      vitals,
      submittedIdentity: { patientName, patientPhone, patientEmail },
    }
  );

  return (
    <div className="w-full space-y-6 pb-12 font-sans" dir={isEn ? 'ltr' : 'rtl'}>
      {/* Top Breadcrumb Back Navigation */}
      <div className="flex items-center justify-between">
        <Link
          href="/admin/online-care/assessments"
          className="inline-flex items-center gap-2 text-sm font-bold text-slate-600 hover:text-[#1C3B2B] transition-colors py-1"
        >
          {isEn ? <ArrowLeft className="w-4.5 h-4.5" /> : <ArrowRight className="w-4.5 h-4.5" />}
          <span>{copy.review.backToList}</span>
        </Link>
      </div>

      {/* Main Clinical Dossier Header Card */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-4 md:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3.5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 md:w-11 md:h-11 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-[#1C3B2B] shadow-2xs shrink-0">
                  <FileText className="w-5 h-5 md:w-6 md:h-6 text-[#1C3B2B]" />
                </div>
                <div className="flex flex-wrap items-baseline gap-2.5">
                  <h1 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight">
                    {formTitle}
                  </h1>
                  <span className="font-mono text-xs md:text-sm font-semibold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-lg border border-slate-200">
                    #{displayTitle}
                  </span>
                </div>
              </div>

              <span
                className={`text-xs md:text-sm px-3.5 py-1 rounded-xl font-bold border shadow-2xs ${
                  STATUS_BADGES[docStatus] || 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {copy.queue.filters[
                  docStatus === 'Sent_Awaiting'
                    ? 'sentAwaiting'
                    : docStatus === 'Submitted'
                    ? 'submitted'
                    : docStatus === 'In_Review'
                    ? 'inReview'
                    : docStatus === 'Conflict'
                    ? 'conflict'
                    : docStatus === 'Approved'
                    ? 'approved'
                    : 'archived'
                ] || docStatus}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs md:text-sm text-slate-700">
              <span className="inline-flex items-center gap-1.5 bg-[#F9F8F6] border border-slate-200/80 px-3 py-1.5 rounded-xl font-mono font-medium">
                <Calendar className="w-4 h-4 text-slate-500" />
                <span>{dateLabel}</span>
              </span>

              <span className="inline-flex items-center gap-1.5 bg-[#F9F8F6] border border-slate-200/80 px-3 py-1.5 rounded-xl font-medium">
                <User className="w-4 h-4 text-slate-500" />
                <span>{copy.review.patientLabel}</span>
                {patientId ? (
                  <PatientProfileLink
                    patientId={patientId}
                    patientName={`${patientName || patientId} (${patientId})`}
                    patientPhone={patientPhone}
                    patientEmail={patientEmail}
                    className="text-[#1C3B2B] hover:underline font-bold"
                  />
                ) : (
                  <span className="text-rose-700 font-bold">
                    {patientName ? copy.review.unlinkedWithCustomer(patientName) : copy.review.unlinkedPatient}
                  </span>
                )}
              </span>

              {aiMeta?.googleDocUrl && (
                <a
                  href={aiMeta.googleDocUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[#1C3B2B] px-3 py-1.5 rounded-xl font-bold transition"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-[#C59B48]" />
                  <span>{copy.review.aiViewGoogleDoc}</span>
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Identity Conflict Alert Banner */}
        {isConflict && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-5 text-sm text-rose-900 space-y-2">
            <div className="font-bold flex items-center gap-2 text-base">
              <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
              <span>{copy.review.resolveConflictPrompt}</span>
            </div>
            {conflictReason && (
              <div className="text-rose-700 font-mono text-sm">
                {copy.review.conflictReasonPrefix} {conflictReason}
              </div>
            )}
            {warnings.length > 0 && (
              <ul className="list-disc list-inside text-xs text-rose-800 space-y-1 pt-1">
                {warnings.map((warning, idx) => (
                  <li key={`${idx}-${warning.slice(0, 24)}`}>{warning}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Clinical Alert Flags */}
        <AssessmentClinicalAlerts vitals={vitals} locale={locale} />

        {/* Integration Sync State */}
        {syncStatus && <AssessmentSyncStatusCard syncStatus={syncStatus} locale={locale} />}

        {/* Review Actions Bar */}
        <AssessmentReviewActionsBar
          assessmentId={assessmentId}
          status={docStatus}
          version={version}
          patientId={patientId}
          patientName={patientName}
          patientPhone={patientPhone}
          conflictReason={conflictReason}
          initialStaffNotes={staffNotes}
          analysisConfig={analysisConfig}
          schemaSections={schemaSections}
          allSectionsData={allSectionsData}
          vitals={vitals}
          canEditDoctorNotes={canEditDoctorNotes}
          locale={locale}
        />
      </div>

      {/* Config-Driven Clinical Triage, KPIs, Red Flags & Priority Actions */}
      <ClinicalTriageSummaryCard
        aiMeta={aiMeta}
        panels={uiConfig.panels}
        locale={locale}
      />

      {/* Private Conclusions & Public Recommendations (with Communication Center Dispatch) */}
      {recommendationDispatch && (
        <AssessmentConclusionsPanel
          assessmentId={assessmentId}
          formTitle={formTitle}
          dateLabel={dateLabel}
          docStatus={docStatus}
          version={version}
          hasLedgerEntry={hasLedgerEntry}
          patientId={patientId}
          patientName={patientName || patientId || displayTitle}
          patientSalutation={patientSalutation || patientName || patientId || ''}
          practitionerName={practitionerName || ''}
          initialPrivateConclusions={canViewPrivateConclusions ? privateConclusions : null}
          initialPublicRecommendations={publicRecommendations}
          conclusionsUpdatedBy={conclusionsUpdatedBy}
          conclusionsUpdatedAt={conclusionsUpdatedAt}
          allSectionsData={allSectionsData}
          channels={communicationChannels}
          templates={messageTemplates}
          dispatchSummary={recommendationDispatch}
          canViewPrivateConclusions={canViewPrivateConclusions}
          canEditConclusions={canEditConclusions}
          canSendRecommendations={canSendRecommendations}
          canManageTemplates={canManageTemplates}
          locale={locale}
        />
      )}

      {/* Config-Driven Telemetry Overlay (e.g. Food Recall Macros) */}
      {showFoodRecallTelemetry && foodRecallAnalysis && (
        <FoodRecallTelemetryBanner
          analysis={foodRecallAnalysis}
          scope={recallScope}
          locale={locale}
        />
      )}

      {/* Fail-Loud Notice when DB formSchema is missing */}
      {missingSchemaFormId && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-4 text-xs md:text-sm text-amber-900 flex items-center gap-3"
        >
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          <span className="font-semibold">{copy.review.missingSchemaNotice(missingSchemaFormId)}</span>
        </div>
      )}

      {/* Categorized DB Schema Section Cards Grid (plus any uncovered recorded sections) */}
      <DynamicFormSchemaRenderer
        sections={schemaSections}
        analysisConfig={analysisConfig}
        allSectionsData={allSectionsData}
        rawUnmappedQuestions={rawUnmappedQuestions}
        vitals={vitals}
        submittedIdentity={{ patientName, patientPhone, patientEmail }}
        locale={locale}
        fieldIcons={fieldIcons}
        assessmentId={assessmentId}
        version={version}
        canEditDoctorNotes={canEditDoctorNotes}
      />

      {/* Unmapped Custom Questions */}
      <AssessmentUnmappedAnswersCard questions={remainingUnmappedQuestions} locale={locale} />
    </div>
  );
}
