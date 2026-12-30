'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Lock,
  MessageSquareText,
  Save,
  Sparkles,
} from 'lucide-react';
import {
  confirmAssessmentRecommendationsManualSendAction,
  saveAssessmentConclusionsAction,
  sendAssessmentRecommendationsAction,
} from '@/actions/assessment-recommendations';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type { ChannelReadinessDTO } from '@/lib/communications/channel-readiness.service';
import {
  AssessmentConclusionsFormSchema,
  type AssessmentConclusionsFormValues,
  type RecommendationDispatchSummary,
} from '@/modules/assessments/domain/assessment.types';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import { PatientMessageDispatchControl } from '@/components/communications/PatientMessageDispatchControl';
import type { PatientMessageDispatchPayload } from '@/components/communications/PatientMessagePreviewModal';
import { Button } from '@/components/ui/button';
import { extractAssessmentAiMeta } from './dynamic/resolve-section-ai-analysis';

export interface AssessmentConclusionsPanelProps {
  readonly assessmentId: string;
  readonly formTitle: string;
  readonly dateLabel: string;
  readonly docStatus: string;
  readonly version: number;
  readonly hasLedgerEntry: boolean;
  readonly patientId: string | null;
  readonly patientName: string;
  readonly patientSalutation: string;
  readonly practitionerName: string;
  readonly initialPrivateConclusions: string | null;
  readonly initialPublicRecommendations: string | null;
  readonly conclusionsUpdatedBy: string | null;
  readonly conclusionsUpdatedAt: string | null;
  readonly allSectionsData?: Record<string, unknown>;
  readonly channels: readonly ChannelReadinessDTO[];
  readonly templates: readonly MessageTemplateDTO[];
  readonly dispatchSummary: RecommendationDispatchSummary;
  readonly canViewPrivateConclusions: boolean;
  readonly canEditConclusions: boolean;
  readonly canSendRecommendations: boolean;
  readonly canManageTemplates: boolean;
  readonly locale?: AdminUiLocale;
}

function extractAiSuggestedActionLines(
  allSectionsData: Record<string, unknown> | undefined,
  isEn: boolean
): string[] {
  if (!allSectionsData) return [];
  const seen = new Set<string>();
  const lines: string[] = [];

  const pushUnique = (raw: string | undefined): void => {
    const clean = (raw ?? '').trim();
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    lines.push(`• ${clean}`);
  };

  const aiMeta = extractAssessmentAiMeta(allSectionsData);
  for (const action of aiMeta?.priorityActions ?? []) {
    pushUnique(action);
  }

  const sectionMap = allSectionsData.sectionAiAnalysis;
  if (sectionMap && typeof sectionMap === 'object' && !Array.isArray(sectionMap)) {
    for (const rawEntry of Object.values(sectionMap as Record<string, unknown>)) {
      if (!rawEntry || typeof rawEntry !== 'object') continue;
      const entry = rawEntry as {
        suggestedActions?: Array<{ textAr?: string; textEn?: string }>;
      };
      for (const pt of entry.suggestedActions ?? []) {
        pushUnique(isEn ? pt.textEn || pt.textAr : pt.textAr || pt.textEn);
      }
    }
  }

  return lines;
}

function generateIdempotencyNonce(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `nonce_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function AssessmentConclusionsPanel({
  assessmentId,
  formTitle,
  dateLabel,
  docStatus,
  version,
  hasLedgerEntry,
  patientId,
  patientName,
  patientSalutation,
  practitionerName,
  initialPrivateConclusions,
  initialPublicRecommendations,
  conclusionsUpdatedBy,
  conclusionsUpdatedAt,
  allSectionsData,
  channels,
  templates,
  dispatchSummary,
  canViewPrivateConclusions,
  canEditConclusions,
  canSendRecommendations,
  canManageTemplates,
  locale = 'ar',
}: AssessmentConclusionsPanelProps): React.ReactElement {
  const router = useRouter();
  const isEn = locale === 'en';
  const copy = (isEn ? assessmentsCopyEn : assessmentsCopyAr).conclusions;

  const isArchived = docStatus === 'Archived';
  const isConflict = docStatus === 'Conflict' || !patientId;
  const isEditable = hasLedgerEntry && canEditConclusions && !isArchived;

  const [localVersion, setLocalVersion] = useState<number>(version);
  const effectiveVersion = Math.max(version, localVersion);
  const [lastUpdatedMeta, setLastUpdatedMeta] = useState<{
    readonly by: string | null;
    readonly at: string | null;
  }>({ by: conclusionsUpdatedBy, at: conclusionsUpdatedAt });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const form = useForm<AssessmentConclusionsFormValues>({
    resolver: zodResolver(AssessmentConclusionsFormSchema),
    mode: 'onTouched',
    defaultValues: {
      privateConclusions: initialPrivateConclusions ?? '',
      publicRecommendations: initialPublicRecommendations ?? '',
    },
  });

  const watchedPrivate = useWatch({ control: form.control, name: 'privateConclusions' }) ?? '';
  const watchedPublic = useWatch({ control: form.control, name: 'publicRecommendations' }) ?? '';

  const aiSuggestedLines = useMemo(
    () => extractAiSuggestedActionLines(allSectionsData, isEn),
    [allSectionsData, isEn]
  );

  const templateVariables = useMemo<Readonly<Record<string, string>>>(
    () => ({
      salutation: patientSalutation || patientName,
      patientName,
      formTitle,
      recommendations: watchedPublic.trim(),
      practitionerName,
      assessmentDate: dateLabel,
    }),
    [patientSalutation, patientName, formTitle, watchedPublic, practitionerName, dateLabel]
  );

  const persistValues = async (values: AssessmentConclusionsFormValues): Promise<boolean> => {
    if (!isEditable) return true;
    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      const res = await saveAssessmentConclusionsAction({
        assessmentId,
        expectedVersion: effectiveVersion,
        privateConclusions: canViewPrivateConclusions ? values.privateConclusions : undefined,
        publicRecommendations: values.publicRecommendations,
      });

      if (!res.success) {
        setSaveError(res.error || copy.saveFailed);
        return false;
      }

      if (res.version) {
        setLocalVersion(res.version);
      }
      setLastUpdatedMeta({
        by: res.updatedBy ?? lastUpdatedMeta.by,
        at: res.updatedAt ?? lastUpdatedMeta.at,
      });
      form.reset(values);
      setSaveSuccess(copy.savedToast);
      router.refresh();
      return true;
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : copy.saveFailed);
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const handleSubmit = form.handleSubmit(async (values) => {
    await persistValues(values);
  });

  const handleInsertFromAi = (): void => {
    if (!isEditable || aiSuggestedLines.length === 0) return;
    const block = aiSuggestedLines.join('\n');
    const existing = watchedPublic.trim();
    const nextValue = existing ? `${existing}\n\n${block}` : block;
    form.setValue('publicRecommendations', nextValue, {
      shouldDirty: true,
      shouldValidate: true,
    });
  };

  const handleBeforeOpenPreview = async (): Promise<boolean> => {
    if (!form.formState.isDirty || !isEditable) return true;
    const valid = await form.trigger();
    if (!valid) return false;
    const ok = await persistValues(form.getValues());
    if (!ok) {
      setSaveError((prev) => prev || copy.autoSaveBeforeSendError);
    }
    return ok;
  };

  const handleAutoSend = async (
    payload: PatientMessageDispatchPayload
  ): Promise<{ readonly success: boolean; readonly error?: string }> => {
    const res = await sendAssessmentRecommendationsAction({
      assessmentId,
      channel: payload.channel,
      subject: payload.subject,
      body: payload.body,
      templateId: payload.templateId,
      templateSlug: payload.templateSlug,
      idempotencyNonce: generateIdempotencyNonce(),
      locale,
    });
    return { success: res.success, error: res.error };
  };

  const handleManualConfirm = async (
    payload: Omit<PatientMessageDispatchPayload, 'channel' | 'subject'>
  ): Promise<{ readonly success: boolean; readonly error?: string }> => {
    const res = await confirmAssessmentRecommendationsManualSendAction({
      assessmentId,
      body: payload.body,
      templateId: payload.templateId,
      templateSlug: payload.templateSlug,
      locale,
    });
    return { success: res.success, error: res.error };
  };

  const sendDisabledReason = !hasLedgerEntry
    ? copy.legacyErpReadOnlyNotice
    : isConflict
      ? copy.unlinkedSendDisabledHint
      : !watchedPublic.trim()
        ? copy.emptyPublicDisabledHint
        : null;

  return (
    <section
      data-testid="assessment-conclusions-panel"
      className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/80 bg-gradient-to-l from-[#1C3B2B]/6 via-[#F9F8F6] to-white">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#1C3B2B] text-[#E7C67A] flex items-center justify-center shrink-0 shadow-2xs">
            <ClipboardCheck className="w-4.5 h-4.5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm md:text-base font-black text-[#1C3B2B] leading-tight">
              {copy.sectionTitle}
            </h2>
            <p className="text-xs text-slate-600">{copy.sectionSubtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {form.formState.isDirty && (
            <span className="px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-bold">
              {copy.unsavedChangesBadge}
            </span>
          )}
          {lastUpdatedMeta.by && lastUpdatedMeta.at && (
            <span className="text-[11px] font-medium text-slate-500">
              {copy.lastUpdatedBy(lastUpdatedMeta.by, lastUpdatedMeta.at)}
            </span>
          )}
        </div>
      </div>

      {/* Contextual Notices */}
      <div className="p-5 space-y-4">
        {!hasLedgerEntry && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
            <span>{copy.legacyErpReadOnlyNotice}</span>
          </div>
        )}
        {hasLedgerEntry && isArchived && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
            {copy.archivedReadOnlyNotice}
          </div>
        )}
        {hasLedgerEntry && !isArchived && !canEditConclusions && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
            {copy.noEditPermissionNotice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div
            className={`grid grid-cols-1 gap-4 ${
              canViewPrivateConclusions ? 'lg:grid-cols-2' : ''
            }`}
          >
            {/* Private Conclusions (Staff Only) */}
            {canViewPrivateConclusions && (
              <div className="rounded-2xl border border-amber-200/90 bg-amber-50/25 p-4 space-y-2.5 flex flex-col">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor="assessment-private-conclusions"
                    className="flex items-center gap-2 text-sm font-extrabold text-amber-950"
                  >
                    <Lock className="w-4 h-4 text-amber-700 shrink-0" />
                    <span>{copy.privateTitle}</span>
                  </label>
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100/90 border border-amber-300/80 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                    <Lock className="w-2.5 h-2.5" />
                    <span>{copy.privateBadge}</span>
                  </span>
                </div>

                <p className="text-[11px] text-slate-600 leading-relaxed">
                  {copy.privateDescription}
                </p>

                <textarea
                  id="assessment-private-conclusions"
                  rows={6}
                  disabled={!isEditable}
                  maxLength={ASSESSMENT_CONFIG.recommendations.maxPrivateConclusionsLength}
                  placeholder={copy.privatePlaceholder}
                  defaultValue={initialPrivateConclusions ?? ''}
                  {...form.register('privateConclusions')}
                  className="flex-1 w-full rounded-xl border border-amber-200/90 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 resize-y"
                />

                <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                  <span className="text-rose-600 font-sans font-semibold">
                    {form.formState.errors.privateConclusions?.message ?? ''}
                  </span>
                  <span>
                    {watchedPrivate.length} /{' '}
                    {ASSESSMENT_CONFIG.recommendations.maxPrivateConclusionsLength}
                  </span>
                </div>
              </div>
            )}

            {/* Public Recommendations (Patient-Facing) */}
            <div className="rounded-2xl border border-emerald-200/90 bg-emerald-50/20 p-4 space-y-2.5 flex flex-col">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="assessment-public-recommendations"
                  className="flex items-center gap-2 text-sm font-extrabold text-[#1C3B2B]"
                >
                  <MessageSquareText className="w-4 h-4 text-[#1C3B2B] shrink-0" />
                  <span>{copy.publicTitle}</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100/90 border border-emerald-300/80 px-2.5 py-0.5 text-[10px] font-extrabold text-[#1C3B2B]">
                    <span>{copy.publicBadge}</span>
                  </span>
                  {isEditable && aiSuggestedLines.length > 0 && (
                    <button
                      type="button"
                      onClick={handleInsertFromAi}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#C59B48]/60 bg-white px-2 py-0.5 text-[10px] font-bold text-[#1C3B2B] hover:bg-amber-50 transition cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3 text-[#C59B48]" />
                      <span>{copy.insertFromAiBtn}</span>
                    </button>
                  )}
                </div>
              </div>

              <p className="text-[11px] text-slate-600 leading-relaxed">
                {copy.publicDescription}
              </p>

              <textarea
                id="assessment-public-recommendations"
                rows={6}
                disabled={!isEditable}
                maxLength={ASSESSMENT_CONFIG.recommendations.maxPublicRecommendationsLength}
                placeholder={copy.publicPlaceholder}
                defaultValue={initialPublicRecommendations ?? ''}
                {...form.register('publicRecommendations')}
                className="flex-1 w-full rounded-xl border border-emerald-200/90 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] focus:outline-none disabled:bg-slate-50 disabled:text-slate-600 resize-y"
              />

              <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                <span className="text-rose-600 font-sans font-semibold">
                  {form.formState.errors.publicRecommendations?.message ?? ''}
                </span>
                <span>
                  {watchedPublic.length} /{' '}
                  {ASSESSMENT_CONFIG.recommendations.maxPublicRecommendationsLength}
                </span>
              </div>
            </div>
          </div>

          {saveError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-bold text-rose-800 flex items-center gap-2"
            >
              <AlertTriangle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{saveError}</span>
            </div>
          )}

          {saveSuccess && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{saveSuccess}</span>
            </div>
          )}

          {isEditable && (
            <div className="flex items-center justify-end">
              <Button
                type="submit"
                disabled={isSaving || !form.formState.isDirty}
                className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-extrabold cursor-pointer disabled:opacity-50"
              >
                {isSaving ? (
                  <Loader2 className="h-3.5 w-3.5 me-1.5 animate-spin" />
                ) : (
                  <Save className="h-3.5 w-3.5 me-1.5 text-[#E7C67A]" />
                )}
                <span>{isSaving ? copy.savingBtn : copy.saveBtn}</span>
              </Button>
            </div>
          )}
        </form>

        {/* Canonical Communication Center Dispatch & Live Delivery Tracking */}
        <div className="pt-2 border-t border-slate-100">
          <PatientMessageDispatchControl
            patientName={patientName}
            channels={channels}
            templates={templates}
            defaultTemplateSlug={ASSESSMENT_CONFIG.recommendations.defaultTemplateSlug}
            templateVariables={templateVariables}
            fallbackBody={watchedPublic.trim()}
            dispatchSummary={dispatchSummary}
            canSend={canSendRecommendations}
            canManageTemplates={canManageTemplates}
            sendDisabled={Boolean(sendDisabledReason)}
            sendDisabledReason={sendDisabledReason}
            onBeforeOpen={handleBeforeOpenPreview}
            onAutoSend={handleAutoSend}
            onManualWhatsAppConfirm={handleManualConfirm}
            onDispatched={() => router.refresh()}
            locale={locale}
          />
        </div>
      </div>
    </section>
  );
}
