'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Calendar,
  FileText,
  Pencil,
  Pin,
  Printer,
  Scale,
  UserCheck,
} from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getDiagnosticsCopy } from '@/copy/diagnostics';
import type { DiagnosticsCopy } from '@/copy/diagnostics.en';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import {
  groupAndSortFieldsByCategory,
  type CategorizedFieldsGroup,
} from '@/modules/service-reports/domain/metric-category.registry';
import type { PatientInBodyAssessmentRecord } from '@/modules/service-reports/domain/service-report.types';
import type { ServiceReportFieldDef } from '@/modules/service-reports/domain/service-report-template.types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { InBodyReportPrintDialog } from '@/components/diagnostics/print/InBodyReportPrintDialog';
import { BilingualFieldLabel } from './BilingualFieldLabel';
import {
  buildInBodyDisplayModel,
  formatInBodyDisplayValue,
  resolveMetricGroupCopy,
  resolveViewModalVisibility,
} from './inbody-report-display';

export interface InBodyReportViewModalProps {
  readonly assessment: PatientInBodyAssessmentRecord | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly locale?: AdminUiLocale;
  readonly patientName?: string | null;
  readonly patientCode?: string | null;
  readonly patientAge?: number | null;
  readonly patientGender?: string | null;
}

interface MetricFieldCardProps {
  readonly field: ServiceReportFieldDef;
  readonly values: Readonly<Record<string, unknown>>;
  readonly locale: AdminUiLocale;
  readonly copy: DiagnosticsCopy;
}

function MetricFieldCard({
  field,
  values,
  locale,
  copy,
}: MetricFieldCardProps): React.ReactElement {
  const bCopy = copy.patientInBody.bilingualMetrics;
  const infoCopy = copy.patientInBody.metricInterpretations;
  const bMetric = bCopy[field.key as keyof typeof bCopy];
  const primary = bMetric?.primary ?? (locale === 'ar' ? field.labelAr : field.labelEn);
  const secondary = bMetric?.secondary ?? (locale === 'ar' ? field.labelEn : field.labelAr);
  const info = infoCopy[field.key as keyof typeof infoCopy];
  const formatted = formatInBodyDisplayValue(field, values[field.key], copy);
  const isEmpty = formatted === copy.patientInBody.viewModal.notRecorded;

  return (
    <div className="rounded-lg border border-white bg-white/85 p-2.5 shadow-2xs space-y-1">
      <BilingualFieldLabel primary={primary} secondary={secondary} info={info} />
      <div className="flex items-baseline gap-1.5">
        <span
          className={`text-sm font-bold font-mono ${
            isEmpty ? 'text-stone-400' : 'text-stone-900'
          }`}
        >
          {formatted}
        </span>
        {!isEmpty && field.unit && (
          <span className="text-[11px] font-medium text-stone-500">{field.unit}</span>
        )}
      </div>
    </div>
  );
}

interface CategoryGroupCardProps {
  readonly group: CategorizedFieldsGroup;
  readonly values: Readonly<Record<string, unknown>>;
  readonly locale: AdminUiLocale;
  readonly copy: DiagnosticsCopy;
}

function CategoryGroupCard({
  group,
  values,
  locale,
  copy,
}: CategoryGroupCardProps): React.ReactElement {
  const Icon = group.style.icon;
  const { title, subtitle } = resolveMetricGroupCopy(group.category, copy.patientInBody.groups);

  return (
    <div
      className={`rounded-xl border ${group.style.cardBorder} ${group.style.cardBg} p-3.5 space-y-3 shadow-2xs`}
    >
      <div className={`flex items-center justify-between border-b ${group.style.headerBorder} pb-2`}>
        <div className="flex items-center gap-2">
          <div
            className={`flex items-center justify-center w-6 h-6 rounded-md ${group.style.iconBg} ${group.style.iconText} shrink-0`}
          >
            <Icon className="w-3.5 h-3.5" />
          </div>
          <span className={`text-xs font-bold ${group.style.titleText}`}>{title}</span>
        </div>
        <span className={`text-[10px] ${group.style.subText} font-medium`}>{subtitle}</span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
        {group.fields.map((field) => (
          <MetricFieldCard
            key={field.key}
            field={field}
            values={values}
            locale={locale}
            copy={copy}
          />
        ))}
      </div>
    </div>
  );
}

interface ModalMetaBarProps {
  readonly assessment: PatientInBodyAssessmentRecord;
  readonly copy: DiagnosticsCopy;
}

function ModalMetaBar({ assessment, copy }: ModalMetaBarProps): React.ReactElement {
  const vCopy = copy.patientInBody.viewModal;
  const verifiedByDisplay = assessment.verifiedBy.trim() || vCopy.notRecorded;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-stone-200 bg-[#F9F8F6] p-3 text-xs">
      <div className="flex items-center gap-2 min-w-0">
        <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] text-stone-500">{vCopy.assessedAtLabel}</div>
          <div className="font-mono font-semibold text-stone-900 truncate">
            {formatDateDDMMYYYY(assessment.assessedAt)}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 min-w-0">
        <Scale className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] text-stone-500">{vCopy.captureMethodLabel}</div>
          <div className="font-semibold text-stone-900 truncate">
            {copy.captureMethods[assessment.captureMethod]}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 min-w-0">
        <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
        <div className="min-w-0">
          <div className="text-[10px] text-stone-500">{vCopy.verifiedByLabel}</div>
          <div className="font-semibold text-stone-900 truncate">{verifiedByDisplay}</div>
        </div>
      </div>
    </div>
  );
}

interface ModalHeaderBannerProps {
  readonly assessment: PatientInBodyAssessmentRecord;
  readonly templateTitle: string;
  readonly copy: DiagnosticsCopy;
  readonly patientName?: string | null;
  readonly patientCode?: string | null;
}

function ModalHeaderBanner({
  assessment,
  templateTitle,
  copy,
  patientName,
  patientCode,
}: ModalHeaderBannerProps): React.ReactElement {
  const vCopy = copy.patientInBody.viewModal;

  return (
    <DialogHeader className="text-start sm:text-start bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] text-white px-6 py-4 border-b border-[#C59B48]/40 shrink-0">
      <div className="flex flex-wrap items-center justify-between gap-2 pe-10">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="bg-[#C59B48] text-[#12251B] border-none text-[10px] font-bold">
              {assessment.deviceModel}
            </Badge>
            {assessment.isPinned && (
              <Badge className="bg-emerald-100 text-emerald-900 border-emerald-200 text-[10px] gap-1">
                <Pin className="w-2.5 h-2.5" />
                <span>{copy.patientInBody.pinning.pinnedBadge}</span>
              </Badge>
            )}
          </div>
          <DialogTitle className="text-base font-extrabold text-white">{vCopy.title}</DialogTitle>
          <DialogDescription className="text-xs text-emerald-100/90">
            {templateTitle}
            {patientName ? ` • ${patientName}` : ''}
            {patientCode ? ` (${patientCode})` : ''}
          </DialogDescription>
        </div>
      </div>
    </DialogHeader>
  );
}

interface ModalFooterBarProps {
  readonly copy: DiagnosticsCopy['patientInBody']['viewModal'];
  readonly editHref: string;
  readonly sourceDocHref: string | null;
  readonly onClose: () => void;
  readonly onOpenPrint: () => void;
}

function ModalFooterBar({
  copy,
  editHref,
  sourceDocHref,
  onClose,
  onOpenPrint,
}: ModalFooterBarProps): React.ReactElement {
  return (
    <DialogFooter className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5 border-t border-stone-200 bg-[#F9F8F6] shrink-0">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          className="text-xs font-semibold"
        >
          {copy.closeButton}
        </Button>
        {sourceDocHref && (
          <a
            href={sourceDocHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 transition"
          >
            <FileText className="w-3.5 h-3.5 text-emerald-700" />
            <span>{copy.openSourceDocument}</span>
          </a>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onOpenPrint}
          className="bg-white border-[#1C3B2B]/30 text-[#1C3B2B] hover:bg-emerald-50 gap-1.5 text-xs font-semibold cursor-pointer"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>{copy.printReportButton}</span>
        </Button>
        <Link
          href={editHref}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C3B2B] hover:bg-[#12251B] px-3.5 py-2 text-xs font-bold text-white shadow-xs transition"
        >
          <Pencil className="w-3.5 h-3.5 text-[#E7C67A]" />
          <span>{copy.editReportButton}</span>
        </Link>
      </div>
    </DialogFooter>
  );
}

/**
 * Read-only categorized clinical view modal for a verified PatientInBodyAssessmentRecord.
 * Mutually excludes its Print Dialog portal so `window.print()` never renders a leftover backdrop.
 */
export function InBodyReportViewModal({
  assessment,
  isOpen,
  onClose,
  locale = 'ar',
  patientName,
  patientCode,
  patientAge,
  patientGender,
}: InBodyReportViewModalProps): React.ReactElement | null {
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const { showViewDialog, showPrintDialog } = resolveViewModalVisibility({ isOpen, isPrintOpen });

  if (!isOpen || !assessment) {
    return null;
  }

  function handleClose(): void {
    setIsPrintOpen(false);
    onClose();
  }

  const copy = getDiagnosticsCopy(locale);
  const vCopy = copy.patientInBody.viewModal;
  const displayModel = buildInBodyDisplayModel(assessment, locale);
  const clinicalGroups = groupAndSortFieldsByCategory(displayModel.fields).filter(
    (g) => g.category !== 'notes_metadata'
  );
  const editHref = DIAGNOSTICS_CONFIG.routes.adminReportReview(assessment.serviceReportId);
  const sourceDocHref = assessment.documentId
    ? `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(assessment.documentId)}?action=view`
    : null;

  return (
    <>
      <Dialog open={showViewDialog} onOpenChange={(open) => !open && handleClose()}>
        <DialogContent
          dir={LOCALE_CONFIG.dirByUiLocale[locale]}
          className="sm:max-w-4xl max-h-[90vh] flex flex-col bg-white text-stone-900 rounded-[24px] ring-1 ring-[#C59B48]/25 border-stone-200 p-0 overflow-hidden shadow-2xl [&>button]:end-4 [&>button]:left-auto [&>button]:text-emerald-100 [&>button]:hover:text-white [&>button]:hover:bg-white/10"
        >
          <ModalHeaderBanner
            assessment={assessment}
            templateTitle={displayModel.templateTitle}
            copy={copy}
            patientName={patientName}
            patientCode={patientCode}
          />

          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            <ModalMetaBar assessment={assessment} copy={copy} />

            {clinicalGroups.map((group) => (
              <CategoryGroupCard
                key={group.category}
                group={group}
                values={displayModel.values}
                locale={locale}
                copy={copy}
              />
            ))}

            {displayModel.notes && (
              <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 space-y-1">
                <div className="text-xs font-bold text-stone-800">{vCopy.clinicalNotesLabel}</div>
                <p className="text-xs text-stone-700 leading-relaxed whitespace-pre-wrap">
                  {displayModel.notes}
                </p>
              </div>
            )}
          </div>

          <ModalFooterBar
            copy={vCopy}
            editHref={editHref}
            sourceDocHref={sourceDocHref}
            onClose={handleClose}
            onOpenPrint={() => setIsPrintOpen(true)}
          />
        </DialogContent>
      </Dialog>

      <InBodyReportPrintDialog
        isOpen={showPrintDialog}
        onClose={() => setIsPrintOpen(false)}
        templateTitle={displayModel.templateTitle}
        fields={displayModel.fields}
        values={displayModel.values}
        assessedAt={assessment.assessedAt}
        patientName={patientName || assessment.patientId}
        patientCode={patientCode || assessment.patientId}
        patientAge={patientAge}
        patientGender={patientGender}
        verifiedBy={assessment.verifiedBy}
        locale={locale}
      />
    </>
  );
}
