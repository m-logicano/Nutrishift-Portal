'use client';

import React, { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Loader2,
  Pencil,
  Save,
  Sparkles,
  Stethoscope,
  ThumbsUp,
  X,
} from 'lucide-react';
import { ASSESSMENT_CONFIG } from '@/config/assessments';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import {
  saveAssessmentSectionAiAnalysisAction,
  saveAssessmentSectionDoctorNoteAction,
} from '@/actions/online-care';
import type {
  AiClinicalPoint,
  AssessmentVitals,
  InternalFormSection,
} from '@/modules/assessments/domain/assessment.types';
import { Badge } from '@/components/ui/badge';
import {
  extractAssessmentAiMeta,
  extractDoctorSectionNote,
  resolveSectionAiAnalysis,
} from './dynamic/resolve-section-ai-analysis';

export interface CollectiveSectionAnalysisPanelProps {
  readonly assessmentId: string;
  readonly version: number;
  readonly schemaSections: readonly InternalFormSection[];
  readonly allSectionsData: Record<string, unknown>;
  readonly vitals?: AssessmentVitals | null;
  readonly canEditDoctorNotes?: boolean;
  readonly locale?: AdminUiLocale;
}

const RISK_BADGE_CLASSES: Readonly<Record<string, string>> = {
  critical: 'bg-rose-100 text-rose-800 border-rose-200',
  high: 'bg-rose-100 text-rose-800 border-rose-200',
  moderate: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

function pointsToLines(points: readonly AiClinicalPoint[], isEn: boolean): string {
  return points
    .map((p) => (isEn ? p.textEn || p.textAr : p.textAr || p.textEn || '').trim())
    .filter(Boolean)
    .join('\n');
}

function linesToPoints(
  text: string,
  previous: readonly AiClinicalPoint[]
): AiClinicalPoint[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, idx) => ({
      textAr: line,
      fieldIds: previous[idx]?.fieldIds ?? [],
    }));
}

export function CollectiveSectionAnalysisPanel({
  assessmentId,
  version,
  schemaSections,
  allSectionsData,
  vitals,
  canEditDoctorNotes = true,
  locale = 'ar',
}: CollectiveSectionAnalysisPanelProps): React.ReactElement {
  const router = useRouter();
  const isEn = locale === 'en';
  const copy = (isEn ? assessmentsCopyEn : assessmentsCopyAr).review;
  const aiMeta = extractAssessmentAiMeta(allSectionsData);

  // Doctor note editing state
  const [editingDoctorSectionId, setEditingDoctorSectionId] = useState<string | null>(null);
  const [doctorDraft, setDoctorDraft] = useState('');
  const [doctorErrorMsg, setDoctorErrorMsg] = useState<string | null>(null);
  const [savedDoctorSectionId, setSavedDoctorSectionId] = useState<string | null>(null);

  // AI analysis editing state
  const [editingAiSectionId, setEditingAiSectionId] = useState<string | null>(null);
  const [aiSummaryDraft, setAiSummaryDraft] = useState('');
  const [aiProsDraft, setAiProsDraft] = useState('');
  const [aiConsDraft, setAiConsDraft] = useState('');
  const [aiActionsDraft, setAiActionsDraft] = useState('');
  const [aiErrorMsg, setAiErrorMsg] = useState<string | null>(null);
  const [savedAiSectionId, setSavedAiSectionId] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();

  const resolvedSections = schemaSections.map((sec) => {
    const secTitle = isEn ? sec.titleEn || sec.titleAr : sec.titleAr || sec.titleEn;
    const aiAnalysis = resolveSectionAiAnalysis(sec.id, sec.fields, allSectionsData, vitals);
    const doctorNote = extractDoctorSectionNote(sec.id, allSectionsData);
    return {
      section: sec,
      secTitle,
      aiAnalysis,
      doctorNote,
    };
  });
  const validationDefects = aiMeta?.validationDefects ?? [];

  const handleSaveDoctorNote = (sectionId: string) => {
    setDoctorErrorMsg(null);
    setSavedDoctorSectionId(null);
    startTransition(async () => {
      const res = await saveAssessmentSectionDoctorNoteAction({
        assessmentId,
        expectedVersion: version,
        sectionId,
        note: doctorDraft,
      });

      if (!res.success || !res.noteEntry) {
        setDoctorErrorMsg(res.error || copy.doctorSaveFailed);
        return;
      }

      setEditingDoctorSectionId(null);
      setSavedDoctorSectionId(sectionId);
      router.refresh();
    });
  };

  const handleSaveAiAnalysis = (sectionId: string) => {
    const target = resolvedSections.find((s) => s.section.id === sectionId);
    const stored = target?.aiAnalysis.storedAnalysis;

    setAiErrorMsg(null);
    setSavedAiSectionId(null);
    startTransition(async () => {
      const res = await saveAssessmentSectionAiAnalysisAction({
        assessmentId,
        expectedVersion: version,
        sectionId,
        summaryAr: aiSummaryDraft,
        riskLevel: stored?.riskLevel,
        pros: linesToPoints(aiProsDraft, stored?.pros ?? []),
        cons: linesToPoints(aiConsDraft, stored?.cons ?? []),
        suggestedActions: linesToPoints(aiActionsDraft, stored?.suggestedActions ?? []),
      });

      if (!res.success || !res.analysisEntry) {
        setAiErrorMsg(res.error || copy.aiSaveFailed);
        return;
      }

      setEditingAiSectionId(null);
      setSavedAiSectionId(sectionId);
      router.refresh();
    });
  };

  return (
    <div className="w-full space-y-3">
      {validationDefects.length > 0 && (
        <div
          data-testid="ai-validation-defects-banner"
          className="rounded-xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-sm text-amber-950 space-y-1.5"
        >
          <div className="flex items-center gap-2 font-extrabold text-amber-900">
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
            <span>{copy.aiValidationDefectsTitle}</span>
          </div>
          <p className="text-xs font-medium text-amber-900">{copy.aiValidationDefectsHint}</p>
          <ul className="list-disc ps-5 space-y-0.5 text-xs font-mono text-amber-900">
            {validationDefects.map((defect, idx) => (
              <li key={`${defect.code}-${defect.sectionId}-${defect.fieldId ?? idx}`}>
                [{defect.code}] {defect.sectionId}
                {defect.fieldId ? `.${defect.fieldId}` : ''}: {defect.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div
        data-testid="collective-analysis-panel"
        className="w-full rounded-2xl border border-slate-200/90 bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-2"
      >
        {/* Column 1: Collective AI Analysis across all sections */}
        <div className="flex flex-col min-w-0">
          <div className="w-full flex items-center justify-between gap-2 px-4 py-2.5 border-b border-amber-200/90 border-s-4 border-s-[#C59B48] bg-gradient-to-l from-amber-50/90 via-amber-50/35 to-white">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-[#C59B48] shrink-0" />
              <h4 className="text-sm font-extrabold text-[#1C3B2B] whitespace-normal leading-tight">
                {copy.aiAnalysisTitle}
              </h4>
            </div>
            {aiMeta?.googleDocUrl && (
              <a
                href={aiMeta.googleDocUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#1C3B2B] hover:underline shrink-0"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#C59B48]" />
                <span>{copy.aiViewGoogleDoc}</span>
              </a>
            )}
          </div>

          <div className="p-4 space-y-3 flex-1">
            {resolvedSections.map(({ section, secTitle, aiAnalysis }) => {
            const stored = aiAnalysis.storedAnalysis;
            const pros = stored?.pros ?? [];
            const cons = stored?.cons ?? [];
            const suggestedActions = stored?.suggestedActions ?? [];
            const hasStructured = pros.length > 0 || cons.length > 0 || suggestedActions.length > 0;
            const summaryText = isEn
              ? stored?.summaryEn || stored?.summaryAr
              : stored?.summaryAr || stored?.summaryEn;
            const hasAny =
              hasStructured ||
              Boolean(summaryText) ||
              (stored?.highlights.length ?? 0) > 0 ||
              (stored?.recommendations.length ?? 0) > 0 ||
              aiAnalysis.ruleActions.length > 0;
            const isEditingThis = editingAiSectionId === section.id;

            return (
              <div
                key={section.id}
                className="rounded-xl border border-slate-200/80 bg-[#F9F8F6] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm font-extrabold text-[#1C3B2B]">{secTitle}</span>
                    {stored?.riskLevel && (
                      <Badge
                        variant="outline"
                        className={`text-xs font-bold px-2 py-0 shadow-2xs shrink-0 ${
                          RISK_BADGE_CLASSES[stored.riskLevel] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {copy.aiRiskLevels[stored.riskLevel]}
                      </Badge>
                    )}
                  </div>
                  {canEditDoctorNotes && !isEditingThis && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAiSectionId(section.id);
                        setAiSummaryDraft(summaryText ?? '');
                        setAiProsDraft(pointsToLines(pros, isEn));
                        setAiConsDraft(pointsToLines(cons, isEn));
                        setAiActionsDraft(pointsToLines(suggestedActions, isEn));
                        setAiErrorMsg(null);
                        setSavedAiSectionId(null);
                      }}
                      title={`${copy.aiEditBtn}: ${secTitle}`}
                      aria-label={`${copy.aiEditBtn}: ${secTitle}`}
                      className="inline-flex items-center justify-center w-6 h-6 text-[#1C3B2B] hover:text-white bg-white hover:bg-[#1C3B2B] border border-amber-200/90 shadow-2xs rounded-md transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {isEditingThis ? (
                  <div className="space-y-2.5 pt-1">
                    <div className="space-y-1">
                      <label className="text-xs font-bold text-slate-600">{copy.aiSummaryPlaceholder}</label>
                      <input
                        type="text"
                        value={aiSummaryDraft}
                        onChange={(e) => setAiSummaryDraft(e.target.value)}
                        placeholder={copy.aiSummaryPlaceholder}
                        className="w-full rounded-lg bg-white border border-slate-300 px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B]"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-xs font-extrabold text-emerald-800">{copy.aiProsLabel}</label>
                        <textarea
                          rows={2}
                          value={aiProsDraft}
                          onChange={(e) => setAiProsDraft(e.target.value)}
                          placeholder={copy.aiLinesPlaceholder}
                          className="w-full rounded-lg bg-white border border-emerald-200 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1C3B2B] resize-y"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-extrabold text-amber-800">{copy.aiConsLabel}</label>
                        <textarea
                          rows={2}
                          value={aiConsDraft}
                          onChange={(e) => setAiConsDraft(e.target.value)}
                          placeholder={copy.aiLinesPlaceholder}
                          className="w-full rounded-lg bg-white border border-amber-200 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1C3B2B] resize-y"
                        />
                      </div>
                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-xs font-extrabold text-[#1C3B2B]">{copy.aiSuggestedActionsLabel}</label>
                        <textarea
                          rows={2}
                          value={aiActionsDraft}
                          onChange={(e) => setAiActionsDraft(e.target.value)}
                          placeholder={copy.aiLinesPlaceholder}
                          className="w-full rounded-lg bg-white border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#1C3B2B] resize-y"
                        />
                      </div>
                    </div>
                    {aiErrorMsg && <p className="text-xs font-semibold text-rose-600">{aiErrorMsg}</p>}
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setEditingAiSectionId(null);
                          setAiErrorMsg(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-600 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{copy.doctorCancelBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleSaveAiAnalysis(section.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-extrabold transition cursor-pointer disabled:opacity-50"
                      >
                        {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>{isPending ? copy.doctorSavingBtn : copy.aiSaveBtn}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {!hasAny && (
                      <p className="text-sm text-slate-400 italic">{copy.aiNoFindings}</p>
                    )}

                    {!hasStructured && summaryText && (
                      <p className="text-sm text-slate-700 font-medium leading-relaxed">{summaryText}</p>
                    )}

                    {hasStructured && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {pros.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-emerald-50 border border-emerald-200/90 text-xs font-extrabold text-emerald-900">
                              <ThumbsUp className="w-3 h-3 text-emerald-700" />
                              <span>{copy.aiProsLabel}</span>
                            </span>
                            <ul className="space-y-1">
                              {pros.map((pt, i) => (
                                <li key={i} className="flex items-start gap-1.5 text-sm text-emerald-950 font-medium leading-relaxed">
                                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                                  <span>{isEn ? pt.textEn || pt.textAr : pt.textAr}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {cons.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-amber-50 border border-amber-200/90 text-xs font-extrabold text-amber-950">
                              <AlertTriangle className="w-3 h-3 text-amber-700" />
                              <span>{copy.aiConsLabel}</span>
                            </span>
                            <ul className="space-y-1">
                              {cons.map((pt, i) => (
                                <li key={i} className="flex items-start gap-1.5 text-sm text-slate-800 font-medium leading-relaxed">
                                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-amber-600 shrink-0" />
                                  <span>{isEn ? pt.textEn || pt.textAr : pt.textAr}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {suggestedActions.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-[#1C3B2B]/8 border border-[#1C3B2B]/25 text-xs font-extrabold text-[#1C3B2B]">
                              <ClipboardCheck className="w-3 h-3 text-[#1C3B2B]" />
                              <span>{copy.aiSuggestedActionsLabel}</span>
                            </span>
                            <ul className="space-y-1">
                              {suggestedActions.map((pt, i) => (
                                <li key={i} className="flex items-start gap-1.5 text-sm text-[#1C3B2B] font-semibold leading-relaxed">
                                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#1C3B2B] shrink-0" />
                                  <span>{isEn ? pt.textEn || pt.textAr : pt.textAr}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}

                    {!hasStructured && (stored?.highlights.length ?? 0) > 0 && (
                      <ul className="space-y-1">
                        {stored?.highlights.map((h) => (
                          <li key={h} className="flex items-start gap-1.5 text-sm text-slate-700">
                            <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#C59B48] shrink-0" />
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {aiAnalysis.ruleActions.length > 0 && (
                      <div className="space-y-1 pt-0.5">
                        {aiAnalysis.ruleActions.map((act) => (
                          <div key={act.ruleId} className="text-sm font-bold text-amber-900 bg-amber-50/70 border border-amber-200/70 rounded-lg px-2.5 py-1.5">
                            {isEn ? act.titleEn : act.titleAr}
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}

                {savedAiSectionId === section.id && (
                  <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{copy.aiSavedToast}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Column 2: Collective Doctor Analysis across all sections (single CRUD source of truth) */}
      <div className="flex flex-col min-w-0 border-t lg:border-t-0 lg:border-s border-slate-200/90">
        <div className="w-full flex items-center justify-between gap-2 px-4 py-2.5 border-b border-emerald-200/90 border-s-4 border-s-[#1C3B2B] bg-gradient-to-l from-emerald-50/90 via-emerald-50/35 to-white">
          <div className="flex items-center gap-2 min-w-0">
            <Stethoscope className="w-4 h-4 text-[#1C3B2B] shrink-0" />
            <h4 className="text-sm font-extrabold text-[#1C3B2B] whitespace-normal leading-tight">
              {copy.doctorAnalysisTitle}
            </h4>
          </div>
        </div>

        <div className="p-4 space-y-2.5 flex-1">
          {resolvedSections.map(({ section, secTitle, doctorNote }) => {
            const isEditingThis = editingDoctorSectionId === section.id;

            return (
              <div
                key={section.id}
                className="rounded-xl border border-slate-200/80 bg-[#F9F8F6] p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-[#1C3B2B]">{secTitle}</span>
                  {canEditDoctorNotes && !isEditingThis && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDoctorSectionId(section.id);
                        setDoctorDraft(doctorNote?.note ?? '');
                        setDoctorErrorMsg(null);
                        setSavedDoctorSectionId(null);
                      }}
                      title={`${copy.doctorEditBtn}: ${secTitle}`}
                      aria-label={`${copy.doctorEditBtn}: ${secTitle}`}
                      className="inline-flex items-center justify-center w-6 h-6 text-[#1C3B2B] hover:text-white bg-white hover:bg-[#1C3B2B] border border-emerald-200/90 shadow-2xs rounded-md transition-colors cursor-pointer shrink-0"
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {isEditingThis ? (
                  <div className="space-y-2 pt-1">
                    <textarea
                      rows={3}
                      value={doctorDraft}
                      maxLength={ASSESSMENT_CONFIG.aiWebhook.maxDoctorSectionNoteLength}
                      onChange={(e) => setDoctorDraft(e.target.value)}
                      placeholder={copy.doctorAnalysisPlaceholder}
                      className="w-full rounded-lg bg-white border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 leading-relaxed focus:outline-none focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] resize-y"
                    />
                    {doctorErrorMsg && <p className="text-xs font-semibold text-rose-600">{doctorErrorMsg}</p>}
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => {
                          setEditingDoctorSectionId(null);
                          setDoctorErrorMsg(null);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-xs font-bold text-slate-600 transition cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>{copy.doctorCancelBtn}</span>
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleSaveDoctorNote(section.id)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-md bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-extrabold transition cursor-pointer disabled:opacity-50"
                      >
                        {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                        <span>{isPending ? copy.doctorSavingBtn : copy.doctorSaveBtn}</span>
                      </button>
                    </div>
                  </div>
                ) : doctorNote?.note ? (
                  <p className="text-sm font-semibold text-slate-800 leading-relaxed whitespace-pre-wrap break-words">
                    {doctorNote.note}
                  </p>
                ) : (
                  <p className="text-sm text-slate-400 italic">{copy.doctorAnalysisEmpty}</p>
                )}

                {savedDoctorSectionId === section.id && (
                  <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{copy.doctorSavedToast}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </div>
    </div>
  );
}
