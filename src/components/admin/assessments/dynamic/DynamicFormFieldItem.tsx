'use client';

import React from 'react';
import { Info } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type { InternalFormField } from '@/modules/assessments/domain/assessment.types';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/hover-card';
import { FieldIcon } from '../FieldIcon';

export interface DynamicFormFieldItemProps {
  readonly field: InternalFormField;
  readonly value: unknown;
  readonly fieldNumber?: number;
  readonly locale?: AdminUiLocale;
  readonly iconName?: string;
  readonly matchedQuestionName?: string;
}

function getScaleBadgeClass(val: number): string {
  if (val <= 3) return 'bg-emerald-50 text-emerald-800 border-emerald-200';
  if (val <= 6) return 'bg-amber-50 text-amber-800 border-amber-200';
  return 'bg-rose-50 text-rose-800 border-rose-200 font-extrabold';
}

function shouldUseMonoFont(field: InternalFormField): boolean {
  return (
    field.type === 'number' ||
    field.type === 'date' ||
    field.id === 'phone' ||
    field.id === 'code' ||
    field.prefillSource === 'patientPhone' ||
    field.prefillSource === 'patientCode'
  );
}

export function extractMultiChoiceItems(
  value: unknown,
  field: InternalFormField
): string[] | null {
  if (Array.isArray(value)) {
    const items = value.map((v) => String(v ?? '').trim()).filter(Boolean);
    return items.length > 0 ? items : null;
  }
  if (field.type === 'checkbox' && typeof value === 'string') {
    const parts = value
      .split(/[,،\n]/)
      .map((s) => s.trim())
      .filter(Boolean);
    return parts.length > 1 ? parts : null;
  }
  return null;
}

export function formatFieldDisplayValue(
  value: unknown,
  field: InternalFormField,
  locale: AdminUiLocale
): { display: string; isComplex: boolean; isEmpty: boolean } {
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;

  if (value === null || value === undefined || value === '') {
    return { display: '—', isComplex: false, isEmpty: true };
  }

  if (Array.isArray(value)) {
    if (value.length === 0) {
      return { display: '—', isComplex: false, isEmpty: true };
    }
    const joined = value.join('، ');
    return { display: joined, isComplex: joined.length > 48, isEmpty: false };
  }

  if (typeof value === 'boolean') {
    return {
      display: value ? copy.review.booleanYes : copy.review.booleanNo,
      isComplex: false,
      isEmpty: false,
    };
  }

  const str = String(value).trim();
  if (!str) {
    return { display: '—', isComplex: false, isEmpty: true };
  }
  if (field.type === 'textarea' || str.length > 60 || str.includes('\n')) {
    return { display: str, isComplex: true, isEmpty: false };
  }

  return { display: str, isComplex: false, isEmpty: false };
}

function resolveOriginalQuestion(
  field: InternalFormField,
  locale: AdminUiLocale,
  matchedQuestionName?: string
): string | null {
  const isEn = locale === 'en';
  const candidate = isEn
    ? field.originalQuestionEn || field.originalQuestionAr || matchedQuestionName || field.descriptionEn || field.descriptionAr
    : field.originalQuestionAr || field.originalQuestionEn || matchedQuestionName || field.descriptionAr || field.descriptionEn;
  const trimmed = candidate?.trim();
  return trimmed ? trimmed : null;
}

function OriginalQuestionInfoTrigger({
  question,
  heading,
}: {
  readonly question: string;
  readonly heading: string;
}): React.ReactElement {
  return (
    <HoverCard openDelay={120} closeDelay={80}>
      <HoverCardTrigger asChild>
        <button
          type="button"
          title={question}
          aria-label={question}
          className="inline-flex items-center justify-center text-slate-400 hover:text-[#1C3B2B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1C3B2B]/30 rounded-full transition-colors cursor-help shrink-0"
        >
          <Info className="w-4 h-4" />
        </button>
      </HoverCardTrigger>
      <HoverCardContent side="top" className="w-72 p-3 text-[13px] space-y-1 bg-white border-slate-200 shadow-lg">
        <div className="text-[11px] font-bold text-[#1C3B2B] uppercase tracking-wide">{heading}</div>
        <div className="text-slate-800 font-semibold leading-relaxed text-[13px]">{question}</div>
      </HoverCardContent>
    </HoverCard>
  );
}

function FieldHeaderRow({
  fieldNumber,
  effectiveIcon,
  label,
  originalQuestion,
  heading,
}: {
  readonly fieldNumber?: number;
  readonly effectiveIcon?: string;
  readonly label: string;
  readonly originalQuestion: string | null;
  readonly heading: string;
}): React.ReactElement {
  return (
    <div className="text-[13px] font-semibold text-slate-600 flex items-center gap-1.5">
      {fieldNumber !== undefined && (
        <span className="inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-md bg-white/90 border border-emerald-200/80 text-[11px] font-mono font-extrabold text-[#1C3B2B] shrink-0">
          {fieldNumber}
        </span>
      )}
      <FieldIcon name={effectiveIcon} />
      <span>{label}</span>
      {originalQuestion && (
        <OriginalQuestionInfoTrigger
          question={originalQuestion}
          heading={heading}
        />
      )}
    </div>
  );
}

export function DynamicFormFieldItem({
  field,
  value,
  fieldNumber,
  locale = 'ar',
  iconName,
  matchedQuestionName,
}: DynamicFormFieldItemProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = isEn ? assessmentsCopyEn : assessmentsCopyAr;
  const label = isEn ? field.labelEn || field.labelAr : field.labelAr || field.labelEn;
  const effectiveIcon = iconName || field.icon;
  const multiChoiceItems = extractMultiChoiceItems(value, field);
  const { display, isComplex, isEmpty } = formatFieldDisplayValue(value, field, locale);
  const isMono = !isEmpty && shouldUseMonoFont(field);
  const originalQuestion = resolveOriginalQuestion(field, locale, matchedQuestionName);

  // 1. Multi-choice / Checkbox arrays (2+ items) rendered as crisp bullet points (max 2 per line)
  if (multiChoiceItems && multiChoiceItems.length > 1) {
    return (
      <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 px-4 py-3 space-y-2 col-span-1 sm:col-span-2">
        <FieldHeaderRow
          fieldNumber={fieldNumber}
          effectiveIcon={effectiveIcon}
          label={label}
          originalQuestion={originalQuestion}
          heading={copy.review.originalQuestionLabel}
        />
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-0.5">
          {multiChoiceItems.map((choice) => (
            <li
              key={choice}
              className="flex items-start gap-2 rounded-lg bg-emerald-50/50 border border-emerald-200/70 px-2.5 py-1.5 text-[15px] font-bold text-slate-900 leading-snug"
            >
              <span
                aria-hidden="true"
                className="mt-2 w-1.5 h-1.5 rounded-full bg-[#1C3B2B] shrink-0"
              />
              <span className="break-words">{choice}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  // 2. Scale Type (e.g. pain/severity 1-10)
  if (field.type === 'scale' && typeof value === 'number' && !isNaN(value)) {
    const scaleBadge = getScaleBadgeClass(value);
    return (
      <div className="rounded-xl bg-[#F9F8F6] border border-slate-200/80 px-4 py-3 flex items-center justify-between gap-2">
        <FieldHeaderRow
          fieldNumber={fieldNumber}
          effectiveIcon={effectiveIcon}
          label={label}
          originalQuestion={originalQuestion}
          heading={copy.review.originalQuestionLabel}
        />
        <span className={`px-2.5 py-1 rounded-lg text-[15px] font-extrabold border ${scaleBadge}`}>
          {value} / 10
        </span>
      </div>
    );
  }

  // 3. Textarea / Multi-line or lengthy content
  if (isComplex || field.type === 'textarea') {
    return (
      <div
        className={`rounded-xl px-4 py-3 space-y-1.5 col-span-1 sm:col-span-2 border ${
          isEmpty ? 'bg-slate-50/50 border-slate-100' : 'bg-[#F9F8F6] border-slate-200/80'
        }`}
      >
        <FieldHeaderRow
          fieldNumber={fieldNumber}
          effectiveIcon={effectiveIcon}
          label={label}
          originalQuestion={originalQuestion}
          heading={copy.review.originalQuestionLabel}
        />
        <div
          className={`text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
            isEmpty
              ? 'text-slate-400 italic font-medium'
              : 'rounded-lg bg-emerald-50/50 border border-emerald-200/70 px-3 py-2 text-slate-900 font-bold'
          }`}
        >
          {display}
        </div>
      </div>
    );
  }

  // 4. Standard Field (DossierFieldRow-style stacked hierarchy)
  return (
    <div
      className={`rounded-xl px-4 py-3 space-y-1.5 border ${
        isEmpty ? 'bg-slate-50/50 border-slate-100' : 'bg-[#F9F8F6] border-slate-200/80'
      }`}
    >
      <FieldHeaderRow
        fieldNumber={fieldNumber}
        effectiveIcon={effectiveIcon}
        label={label}
        originalQuestion={originalQuestion}
        heading={copy.review.originalQuestionLabel}
      />
      <div>
        <span
          className={`inline-block text-[15px] break-words leading-snug ${
            isEmpty
              ? 'font-medium text-slate-400 italic'
              : `rounded-lg bg-emerald-50/50 border border-emerald-200/70 px-2.5 py-1 font-bold text-slate-900 ${
                  isMono ? 'font-mono' : ''
                }`
          }`}
        >
          {display}
        </span>
      </div>
    </div>
  );
}
