'use client';

import React from 'react';
import { ChevronDown, Download, Eye, FileImage, FileText, Loader2, Tag } from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import type { AdminUiLocale } from '@/config/locale';
import {
  STORAGE_CONFIG,
  type DocumentCategory,
  type DocumentLifecycleStatus,
} from '@/config/storage';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { cn } from '@/lib/utils';
import { ApproveDocumentBtn } from '@/components/admin/ApproveDocumentBtn';
import type { PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  formatFileSizeLabel,
  resolveDocumentCategoryBucket,
  resolveDocumentLifecycleStatus,
} from './document-view-helpers';

export interface PatientDocumentCardProps {
  readonly file: ClinicalFile;
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly isUpdatingCategory: boolean;
  readonly onCategoryChange: (file: ClinicalFile, nextCategory: DocumentCategory) => void;
  readonly onPreview: (doc: PreviewableDocument) => void;
  readonly onApprovedOrRejected?: () => void;
}

const STATUS_BADGE_STYLES: Record<DocumentLifecycleStatus, string> = {
  approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending_review: 'bg-amber-50 text-amber-800 border-amber-200',
  rejected: 'bg-rose-50 text-rose-700 border-rose-200',
  archived: 'bg-slate-100 text-slate-600 border-slate-200',
};

function isImageFileName(fileName: string): boolean {
  return /\.(jpg|jpeg|png|webp)$/i.test(fileName);
}

/**
 * Single clinical document card displaying metadata, lifecycle status, inline categorization, preview, and download.
 */
export function PatientDocumentCard({
  file,
  locale,
  patientId,
  isUpdatingCategory,
  onCategoryChange,
  onPreview,
  onApprovedOrRejected,
}: PatientDocumentCardProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.documents;
  const bucket = resolveDocumentCategoryBucket(file.file_category);
  const status = resolveDocumentLifecycleStatus(file.custom_document_status);
  const sizeLabel = formatFileSizeLabel(file.file_size);
  const categoryDisplay =
    bucket === 'uncategorized'
      ? file.file_category?.trim() || copy.uncategorizedCategory
      : copy.categories[bucket];

  const selectValue = bucket === 'uncategorized' ? '' : bucket;
  const isImg = isImageFileName(file.file_name);

  return (
    <div className="p-4 rounded-xl bg-[#F9F8F6] hover:bg-white border border-slate-200/85 hover:border-[#1C3B2B]/35 transition-all space-y-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-white border border-slate-200/80 flex items-center justify-center text-[#1C3B2B] shrink-0 mt-0.5">
            {isImg ? <FileImage className="w-4 h-4 text-amber-700" /> : <FileText className="w-4 h-4" />}
          </div>
          <div className="min-w-0 space-y-1">
            <div className="font-bold text-sm text-slate-900 truncate" title={file.file_name}>
              {file.file_name}
            </div>
            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
              <Badge variant="outline" className={cn('text-[10px] font-bold', STATUS_BADGE_STYLES[status])}>
                {copy.statuses[status]}
              </Badge>
              {file.creation && (
                <span className="font-mono">{formatDateDDMMYYYY(file.creation)}</span>
              )}
              {sizeLabel && <span className="font-mono text-slate-400">• {sizeLabel}</span>}
              {file.owner && (
                <span className="truncate max-w-[180px]" title={file.owner}>
                  • {copy.uploaderLabel}: {file.owner}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={() =>
              onPreview({
                id: file.name,
                fileName: file.file_name,
                fileCategory: bucket === 'uncategorized' ? file.file_category ?? undefined : bucket,
              })
            }
            className="h-8 w-8 bg-white border border-slate-200 hover:bg-[#1C3B2B] hover:text-white hover:border-[#1C3B2B] transition"
            title={copy.previewTooltip}
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>

          <Button
            variant="secondary"
            size="icon"
            asChild
            className="h-8 w-8 bg-white border border-slate-200 hover:bg-[#1C3B2B] hover:text-white hover:border-[#1C3B2B] transition"
            title={copy.downloadTooltip}
          >
            <a
              href={`${DIAGNOSTICS_CONFIG.routes.storageFileProxy(file.name)}?action=download`}
              download={file.file_name}
            >
              <Download className="w-3.5 h-3.5" />
            </a>
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/70">
        {patientId ? (
          <div className="flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-[#C59B48] shrink-0" />
            <span className="text-[11px] font-semibold text-slate-600">
              {copy.changeCategoryLabel}:
            </span>
            <div className="relative">
              <select
                value={selectValue}
                disabled={isUpdatingCategory}
                aria-label={`${copy.changeCategoryLabel}: ${file.file_name}`}
                onChange={(e) => {
                  const next = e.target.value as DocumentCategory;
                  if (next) onCategoryChange(file, next);
                }}
                className="h-7 ps-2.5 pe-7 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#1C3B2B] appearance-none cursor-pointer disabled:opacity-60"
              >
                {bucket === 'uncategorized' && (
                  <option value="" disabled>
                    {categoryDisplay}
                  </option>
                )}
                {STORAGE_CONFIG.CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {copy.categories[cat]}
                  </option>
                ))}
              </select>
              {isUpdatingCategory ? (
                <Loader2 className="w-3 h-3 animate-spin text-[#1C3B2B] absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              ) : (
                <ChevronDown className="w-3 h-3 text-slate-400 absolute end-2 top-1/2 -translate-y-1/2 pointer-events-none" />
              )}
            </div>
          </div>
        ) : (
          <Badge variant="gold" className="text-[10px]">
            {categoryDisplay}
          </Badge>
        )}

        {patientId && status === 'pending_review' && (
          <ApproveDocumentBtn
            documentId={file.name}
            patientId={patientId}
            locale={locale}
            onDecision={() => onApprovedOrRejected?.()}
          />
        )}
      </div>
    </div>
  );
}
