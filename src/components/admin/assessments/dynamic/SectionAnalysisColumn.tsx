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
import { saveAssessmentSectionDoctorNoteAction } from '@/actions/online-care';
import type {
  AiClinicalPoint,
  AssessmentAiMeta,
  DoctorSectionNoteEntry,
} from '@/modules/assessments/domain/assessment.types';
import { Badge } from '@/components/ui/badge';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import type { ResolvedSectionAiViewModel } from './resolve-section-ai-analysis';

export interface FieldRefInfo {
  readonly number: number;
  readonly label: string;
  readonly valueDisplay: string;
}

export interface SectionAnalysisColumnProps {
  readonly sectionId: string;
  readonly assessmentId?: string;
  readonly version?: number;
  readonly canEditDoctorNotes?: boolean;
  readonly aiAnalysis: ResolvedSectionAiViewModel;
  readonly initialDoctorNote: DoctorSectionNoteEntry | null;
  readonly aiMeta?: AssessmentAiMeta | null;
  readonly fieldRefMap?: Readonly<Record<string, FieldRefInfo>>;
  readonly locale?: AdminUiLocale;
}

const SEVERITY_BADGE_CLASSES: Readonly<Record<string, string>> = {
  critical: 'bg-rose-100 text-rose-800 border-rose-200',
  important: 'bg-amber-100 text-amber-800 border-amber-200',
  advisory: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  info: 'bg-sky-50 text-sky-800 border-sky-200',
  high: 'bg-rose-100 text-rose-800 border-rose-200',
  moderate: 'bg-amber-100 text-amber-800 border-amber-200',
  low: 'bg-emerald-50 text-emerald-800 border-emerald-200',
};

function FieldReferenceChip({
  refInfo,
  valueLabel,
}: {
  readonly refInfo: FieldRefInfo;
  readonly valueLabel: string;
}): React.ReactElement {
  return (
    <HoverCard openDelay={120} closeDelay={80}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          aria-label={`${refInfo.number}: ${refInfo.label}`}
          className="inline-flex items-center justify-center min-w-3.5 h-3.5 px-0.5 rounded-[3px] bg-emerald-50 hover:bg-[#1C3B2B] text-[#1C3B2B] hover:text-white border border-emerald-200/90 text-[9px] font-mono font-bold leading-none transition-colors cursor-help align-super"
        >
          {refInfo.number}
        </button>
      </HoverCardTrigger>
      <HoverCardContent side="top" className="w-72 p-3 text-[13px] space-y-1.5 bg-white border-slate-200 shadow-lg">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#1C3B2B]">
          <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded bg-emerald-50 border border-emerald-200 font-mono">
            #{refInfo.number}
          </span>
          <span className="truncate">{refInfo.label}</span>
        </div>
        <div className="text-[11px] font-semibold text-slate-400">{valueLabel}</div>
        <div className="text-slate-900 font-bold leading-relaxed text-[13px] break-words">
          {refInfo.valueDisplay}
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

function ClinicalPointsBlock({
  title,
  icon,
  headerClass,
  points,
  dotClass,
  textClass,
  isEn,
  fieldRefMap,
  refValueLabel,
}: {
  readonly title: string;
  readonly icon: React.ReactNode;
  readonly headerClass: string;
  readonly points: readonly AiClinicalPoint[];
  readonly dotClass: string;
  readonly textClass: string;
  readonly isEn: boolean;
  readonly fieldRefMap?: Readonly<Record<string, FieldRefInfo>>;
  readonly refValueLabel: string;
}): React.ReactElement | null {
  if (points.length === 0) return null;

  return (
    <div className="space-y-2">
      <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-extrabold ${headerClass}`}>
        {icon}
        <span>{title}</span>
      </div>
      <ul className="space-y-1.5">
        {points.map((pt, idx) => {
          const text = isEn ? pt.textEn || pt.textAr : pt.textAr || pt.textEn || '';
          const resolvedRefs = pt.fieldIds
            .map((fid) => fieldRefMap?.[fid])
            .filter((r): r is FieldRefInfo => Boolean(r));

          return (
            <li key={`${idx}-${text.slice(0, 24)}`} className={`flex items-start gap-1.5 text-[13px] leading-relaxed ${textClass}`}>
              <span className={`mt-2 w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
              <div className="min-w-0 flex-1">
                <span>{text}</span>
                {resolvedRefs.length > 0 && (
                  <span className="inline-flex flex-wrap items-center gap-0.5 ms-1 align-super">
                    {resolvedRefs.map((refInfo) => (
                      <FieldReferenceChip
                        key={refInfo.number}
                        refInfo={refInfo}
                        valueLabel={refValueLabel}
                      />
                    ))}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function AiAnalysisUpperBlock({
  aiAnalysis,
  aiMeta,
  fieldRefMap,
  locale,
}: {
  readonly aiAnalysis: ResolvedSectionAiViewModel;
  readonly aiMeta?: AssessmentAiMeta | null;
  readonly fieldRefMap?: Readonly<Record<string, FieldRefInfo>>;
  readonly locale: AdminUiLocale;
}): React.ReactElement {
  const isEn = locale === 'en';
  const copy = (isEn ? assessmentsCopyEn : assessmentsCopyAr).review;
  const stored = aiAnalysis.storedAnalysis;
  const rules = aiAnalysis.ruleActions;
  const summaryText = isEn ? stored?.summaryEn || stored?.summaryAr : stored?.summaryAr || stored?.summaryEn;
  const pros = stored?.pros ?? [];
  const cons = stored?.cons ?? [];
  const suggestedActions = stored?.suggestedActions ?? [];
  const hasStructuredPoints = pros.length > 0 || cons.length > 0 || suggestedActions.length > 0;
  const hasStoredContent =
    Boolean(summaryText) ||
    hasStructuredPoints ||
    (stored?.highlights.length ?? 0) > 0 ||
    (stored?.recommendations.length ?? 0) > 0;
  const hasAnyFindings = hasStoredContent || rules.length > 0;

  return (
    <div className="flex flex-col" data-testid="section-ai-analysis">
      <div className="mt-[2px] w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-none border-y border-amber-200/90 border-s-4 border-s-[#C59B48] bg-gradient-to-l from-amber-50/90 via-amber-50/35 to-white">
        <div className="flex items-center gap-2 min-w-0">
          <Sparkles className="w-3.5 h-3.5 text-[#C59B48] shrink-0" />
          <h4 className="text-[11px] font-extrabold tracking-tight text-[#1C3B2B] whitespace-normal leading-tight">
            {copy.aiAnalysisTitle}
          </h4>
        </div>
        {stored?.riskLevel && (
          <Badge
            variant="outline"
            className={`text-[11px] font-bold px-2 py-0.5 shadow-2xs shrink-0 ${
              SEVERITY_BADGE_CLASSES[stored.riskLevel] || 'bg-slate-100 text-slate-700'
            }`}
          >
            {copy.aiRiskLevels[stored.riskLevel]}
          </Badge>
        )}
      </div>

      <div className="p-4 space-y-3">
        {!hasStructuredPoints && summaryText && (
          <p className="text-[13px] leading-relaxed text-slate-800 font-semibold bg-[#F9F8F6] border border-slate-200/80 rounded-xl p-3">
            {summaryText}
          </p>
        )}

        <ClinicalPointsBlock
          title={copy.aiProsLabel}
          icon={<ThumbsUp className="w-3 h-3 text-emerald-700 shrink-0" />}
          headerClass="bg-emerald-50 border-emerald-200/90 text-emerald-900"
          points={pros}
          dotClass="bg-emerald-600"
          textClass="text-emerald-950 font-medium"
          isEn={isEn}
          fieldRefMap={fieldRefMap}
          refValueLabel={copy.aiRefFieldValueLabel}
        />

        <ClinicalPointsBlock
          title={copy.aiConsLabel}
          icon={<AlertTriangle className="w-3 h-3 text-amber-700 shrink-0" />}
          headerClass="bg-amber-50 border-amber-200/90 text-amber-950"
          points={cons}
          dotClass="bg-amber-600"
          textClass="text-slate-800 font-medium"
          isEn={isEn}
          fieldRefMap={fieldRefMap}
          refValueLabel={copy.aiRefFieldValueLabel}
        />

        <ClinicalPointsBlock
          title={copy.aiSuggestedActionsLabel}
          icon={<ClipboardCheck className="w-3 h-3 text-[#1C3B2B] shrink-0" />}
          headerClass="bg-[#1C3B2B]/8 border-[#1C3B2B]/25 text-[#1C3B2B]"
          points={suggestedActions}
          dotClass="bg-[#1C3B2B]"
          textClass="text-[#1C3B2B] font-semibold"
          isEn={isEn}
          fieldRefMap={fieldRefMap}
          refValueLabel={copy.aiRefFieldValueLabel}
        />

        {!hasStructuredPoints && stored && stored.highlights.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-600">{copy.aiHighlightsLabel}</div>
            <ul className="space-y-1">
              {stored.highlights.map((item) => (
                <li key={item} className="flex items-start gap-1.5 text-[13px] text-slate-700">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#C59B48] shrink-0" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {!hasStructuredPoints && stored && stored.recommendations.length > 0 && (
          <div className="space-y-1">
            <div className="text-xs font-bold text-slate-600">{copy.aiRecommendationsLabel}</div>
            <ul className="space-y-1">
              {stored.recommendations.map((rec) => (
                <li key={rec} className="flex items-start gap-1.5 text-[13px] font-medium text-[#1C3B2B]">
                  <span className="mt-2 w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                  <span>{rec}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {rules.length > 0 && (
          <div className="space-y-2">
            {rules.map((act) => {
              const sevClass = SEVERITY_BADGE_CLASSES[act.severity] || SEVERITY_BADGE_CLASSES.advisory;
              return (
                <div
                  key={act.ruleId}
                  className="rounded-xl bg-amber-50/40 border border-amber-200/80 p-2.5 space-y-1"
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-[13px] font-extrabold text-slate-900">
                      {isEn ? act.titleEn : act.titleAr}
                    </span>
                    <span className={`text-[11px] font-bold px-1.5 py-0.5 rounded border shrink-0 ${sevClass}`}>
                      {act.severity}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-700">
                    {isEn ? act.descriptionEn : act.descriptionAr}
                  </p>
                </div>
              );
            })}
          </div>
        )}

        {!hasAnyFindings && (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3 text-center space-y-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 mx-auto" />
            <p className="text-xs font-medium text-slate-500">{copy.aiNoFindings}</p>
          </div>
        )}

        {aiMeta?.googleDocUrl && (
          <a
            href={aiMeta.googleDocUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C3B2B] hover:underline pt-0.5"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#C59B48]" />
            <span>{copy.aiViewGoogleDoc}</span>
          </a>
        )}
      </div>
    </div>
  );
}

export function SectionAnalysisColumn({
  sectionId,
  assessmentId,
  version,
  canEditDoctorNotes = true,
  aiAnalysis,
  initialDoctorNote,
  aiMeta,
  fieldRefMap,
  locale = 'ar',
}: SectionAnalysisColumnProps): React.ReactElement {
  const router = useRouter();
  const isEn = locale === 'en';
  const copy = (isEn ? assessmentsCopyEn : assessmentsCopyAr).review;

  const [optimisticEntry, setOptimisticEntry] = useState<DoctorSectionNoteEntry | null>(null);
  const [draft, setDraft] = useState<string>(initialDoctorNote?.note ?? '');
  const [isEditing, setIsEditing] = useState(false);

  const savedEntry =
    optimisticEntry &&
    (!initialDoctorNote || optimisticEntry.updatedAt >= initialDoctorNote.updatedAt)
      ? optimisticEntry
      : initialDoctorNote;
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [isPending, startTransition] = useTransition();

  const canInlineSave = Boolean(canEditDoctorNotes && assessmentId && version);

  const handleSave = () => {
    if (!assessmentId || !version) return;
    setErrorMsg(null);
    setSavedNotice(false);
    startTransition(async () => {
      const res = await saveAssessmentSectionDoctorNoteAction({
        assessmentId,
        expectedVersion: version,
        sectionId,
        note: draft,
      });

      if (!res.success || !res.noteEntry) {
        setErrorMsg(res.error || copy.doctorSaveFailed);
        return;
      }

      setOptimisticEntry(res.noteEntry);
      setIsEditing(false);
      setSavedNotice(true);
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col">
      <AiAnalysisUpperBlock
        aiAnalysis={aiAnalysis}
        aiMeta={aiMeta}
        fieldRefMap={fieldRefMap}
        locale={locale}
      />

      <div className="flex flex-col" data-testid="section-doctor-analysis">
        <div className="w-full flex items-center justify-between gap-2 px-4 py-2.5 rounded-none border-y border-emerald-200/90 border-s-4 border-s-[#1C3B2B] bg-gradient-to-l from-emerald-50/90 via-emerald-50/35 to-white">
          <div className="flex items-center gap-2 min-w-0">
            <Stethoscope className="w-3.5 h-3.5 text-[#1C3B2B] shrink-0" />
            <h4 className="text-[11px] font-extrabold tracking-tight text-[#1C3B2B] truncate">
              {copy.doctorAnalysisTitle}
            </h4>
          </div>
          {canInlineSave && !isEditing && (
            <button
              type="button"
              onClick={() => {
                setDraft(savedEntry?.note ?? '');
                setErrorMsg(null);
                setSavedNotice(false);
                setIsEditing(true);
              }}
              title={copy.doctorEditBtn}
              aria-label={copy.doctorEditBtn}
              className="inline-flex items-center justify-center w-7 h-7 text-[#1C3B2B] hover:text-white bg-white hover:bg-[#1C3B2B] border border-emerald-200/90 shadow-2xs rounded-lg transition-colors cursor-pointer shrink-0"
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="p-4 space-y-3">
          {isEditing ? (
            <div className="space-y-2">
              <textarea
                rows={4}
                value={draft}
                maxLength={ASSESSMENT_CONFIG.aiWebhook.maxDoctorSectionNoteLength}
                onChange={(e) => setDraft(e.target.value)}
                placeholder={copy.doctorAnalysisPlaceholder}
                className="w-full rounded-xl bg-white border border-slate-300 px-3 py-2.5 text-[13px] md:text-[15px] text-slate-900 placeholder:text-slate-400 leading-relaxed focus:outline-none focus:border-[#1C3B2B] focus:ring-1 focus:ring-[#1C3B2B] resize-y"
              />
              {errorMsg && (
                <p className="text-xs font-semibold text-rose-600">{errorMsg}</p>
              )}
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => {
                    setIsEditing(false);
                    setDraft(savedEntry?.note ?? '');
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[13px] font-bold text-slate-600 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>{copy.doctorCancelBtn}</span>
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleSave}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1C3B2B] hover:bg-[#12251B] text-white text-[13px] font-extrabold transition cursor-pointer disabled:opacity-50"
                >
                  {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
                  <span>{isPending ? copy.doctorSavingBtn : copy.doctorSaveBtn}</span>
                </button>
              </div>
            </div>
          ) : savedEntry?.note ? (
            <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 p-3 space-y-1.5">
              <p className="text-[13px] md:text-[15px] font-semibold text-slate-900 leading-relaxed whitespace-pre-wrap break-words">
                {savedEntry.note}
              </p>
              {savedEntry.updatedBy && (
                <div className="text-[11px] text-slate-500 font-medium">
                  {copy.doctorLastUpdatedBy(savedEntry.updatedBy, savedEntry.updatedAt.slice(0, 10))}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50/70 border border-dashed border-slate-200 px-3 py-3 text-[13px] text-slate-400 italic">
              {copy.doctorAnalysisEmpty}
            </div>
          )}

          {savedNotice && (
            <p className="text-xs font-bold text-emerald-700 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>{copy.doctorSavedToast}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
