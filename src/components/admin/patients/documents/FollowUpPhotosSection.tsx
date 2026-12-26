'use client';

import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Camera,
  ChevronDown,
  Download,
  Eye,
  ImageOff,
  Loader2,
  Tag,
} from 'lucide-react';
import { DIAGNOSTICS_CONFIG } from '@/config/diagnostics';
import type { AdminUiLocale } from '@/config/locale';
import {
  isImageFileName,
  isImageOnlyDocumentCategory,
  STORAGE_CONFIG,
  type DocumentCategory,
} from '@/config/storage';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { ClinicalFile } from '@/lib/erpnext/types';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { cn } from '@/lib/utils';
import { ApproveDocumentBtn } from '@/components/admin/ApproveDocumentBtn';
import type { PreviewableDocument } from '@/components/admin/DocumentPreviewDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  compareCreationDates,
  DOCUMENT_SOURCE_BADGE_STYLES,
  DOCUMENT_STATUS_BADGE_STYLES,
  formatFileSizeLabel,
  resolveDocumentLifecycleStatus,
  resolveDocumentSource,
  type DocumentSortOrder,
  type DocumentStatusFilter,
} from './document-view-helpers';

export interface FollowUpPhotosSectionProps {
  readonly photos: readonly ClinicalFile[];
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly updatingFileId: string | null;
  readonly onUploadPhoto: () => void;
  readonly onTakePhoto?: () => void;
  readonly onCategoryChange: (file: ClinicalFile, nextCategory: DocumentCategory) => void;
  readonly onPreview: (doc: PreviewableDocument) => void;
  readonly onApprovedOrRejected?: () => void;
}

function FollowUpPhotoCard({
  file,
  locale,
  patientId,
  isUpdatingCategory,
  onCategoryChange,
  onPreview,
  onApprovedOrRejected,
}: {
  readonly file: ClinicalFile;
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly isUpdatingCategory: boolean;
  readonly onCategoryChange: (file: ClinicalFile, nextCategory: DocumentCategory) => void;
  readonly onPreview: (doc: PreviewableDocument) => void;
  readonly onApprovedOrRejected?: () => void;
}): React.ReactElement {
  const [thumbFailed, setThumbFailed] = useState(false);
  const copy = getPatientProfileCopy(locale).subRoutes.documents;
  const status = resolveDocumentLifecycleStatus(file.custom_document_status);
  const source = resolveDocumentSource(file.custom_document_source);
  const uploader = file.custom_uploaded_by?.trim() || file.owner;
  const sizeLabel = formatFileSizeLabel(file.file_size);
  const viewUrl = `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(file.name)}?action=view`;
  const downloadUrl = `${DIAGNOSTICS_CONFIG.routes.storageFileProxy(file.name)}?action=download`;
  const isImg = isImageFileName(file.file_name);

  const openPreview = (): void => {
    onPreview({
      id: file.name,
      fileName: file.file_name,
      fileCategory: 'Follow-up Personal Photos',
      mimeType: 'image/jpeg',
    });
  };

  return (
    <div className="rounded-xl bg-[#F9F8F6] hover:bg-white border border-slate-200/85 hover:border-[#1C3B2B]/35 transition-all overflow-hidden flex flex-col">
      <div className="relative aspect-[4/3] bg-slate-100 border-b border-slate-200/70 overflow-hidden group">
        {thumbFailed ? (
          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 text-slate-400 p-4 text-center">
            <ImageOff className="w-6 h-6" />
            <span className="text-[11px] font-medium">{copy.followUpPhotos.thumbnailError}</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={openPreview}
            className="w-full h-full block cursor-pointer focus:outline-none"
            title={copy.previewTooltip}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={viewUrl}
              alt={file.file_name}
              loading="lazy"
              onError={() => setThumbFailed(true)}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </button>
        )}

        <div className="absolute top-2.5 start-2.5">
          <Badge
            variant="outline"
            className={cn(
              'text-[10px] font-bold shadow-2xs backdrop-blur-xs bg-white/90',
              DOCUMENT_STATUS_BADGE_STYLES[status]
            )}
          >
            {copy.statuses[status]}
          </Badge>
        </div>

        <div className="absolute top-2.5 end-2.5 flex items-center gap-1">
          <Button
            type="button"
            variant="secondary"
            size="icon"
            onClick={openPreview}
            className="h-7 w-7 bg-white/95 border border-slate-200 hover:bg-[#1C3B2B] hover:text-white hover:border-[#1C3B2B] shadow-2xs"
            title={copy.previewTooltip}
          >
            <Eye className="w-3.5 h-3.5" />
          </Button>
          <Button
            variant="secondary"
            size="icon"
            asChild
            className="h-7 w-7 bg-white/95 border border-slate-200 hover:bg-[#1C3B2B] hover:text-white hover:border-[#1C3B2B] shadow-2xs"
            title={copy.downloadTooltip}
          >
            <a href={downloadUrl} download={file.file_name}>
              <Download className="w-3.5 h-3.5" />
            </a>
          </Button>
        </div>
      </div>

      <div className="p-3.5 space-y-2.5 flex-1 flex flex-col justify-between">
        <div className="space-y-1">
          <div className="font-bold text-xs text-slate-900 truncate" title={file.file_name}>
            {file.file_name}
          </div>
          <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5">
            {source && (
              <Badge
                variant="outline"
                className={cn('text-[10px] font-bold', DOCUMENT_SOURCE_BADGE_STYLES[source])}
              >
                {copy.sources[source]}
              </Badge>
            )}
            {file.creation && <span className="font-mono">{formatDateDDMMYYYY(file.creation)}</span>}
            {sizeLabel && <span className="font-mono text-slate-400">• {sizeLabel}</span>}
            {uploader && (
              <span className="truncate max-w-[160px]" title={uploader}>
                • {copy.uploaderLabel}: {uploader}
              </span>
            )}
          </div>
          {file.custom_upload_notes && (
            <p className="text-[11px] text-slate-600 line-clamp-2">{file.custom_upload_notes}</p>
          )}
        </div>

        <div className="space-y-2 pt-2 border-t border-slate-200/70">
          {patientId && (
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-semibold text-slate-600 flex items-center gap-1">
                <Tag className="w-3 h-3 text-[#C59B48]" />
                <span>{copy.changeCategoryLabel}:</span>
              </span>
              <div className="relative">
                <select
                  value="Follow-up Personal Photos"
                  disabled={isUpdatingCategory}
                  aria-label={`${copy.changeCategoryLabel}: ${file.file_name}`}
                  onChange={(e) => {
                    const next = e.target.value as DocumentCategory;
                    if (next) onCategoryChange(file, next);
                  }}
                  className="h-7 ps-2 pe-6 rounded-lg bg-white border border-slate-200 text-[11px] font-bold text-slate-800 focus:outline-none focus:border-[#1C3B2B] appearance-none cursor-pointer disabled:opacity-60"
                >
                  {STORAGE_CONFIG.CATEGORIES.map((cat) => {
                    const disallowed = isImageOnlyDocumentCategory(cat) && !isImg;
                    return (
                      <option key={cat} value={cat} disabled={disallowed}>
                        {copy.categories[cat]}
                      </option>
                    );
                  })}
                </select>
                {isUpdatingCategory ? (
                  <Loader2 className="w-3 h-3 animate-spin text-[#1C3B2B] absolute end-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                ) : (
                  <ChevronDown className="w-3 h-3 text-slate-400 absolute end-1.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                )}
              </div>
            </div>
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
    </div>
  );
}

/**
 * Dedicated gallery section for patient Follow-up Personal Photos (صور شخصية للمتابعة).
 */
export function FollowUpPhotosSection({
  photos,
  locale,
  patientId,
  updatingFileId,
  onUploadPhoto,
  onTakePhoto,
  onCategoryChange,
  onPreview,
  onApprovedOrRejected,
}: FollowUpPhotosSectionProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.documents;
  const photoCopy = copy.followUpPhotos;
  const [statusFilter, setStatusFilter] = useState<DocumentStatusFilter>('all');
  const [sortOrder, setSortOrder] = useState<DocumentSortOrder>('newest');

  const visiblePhotos = useMemo(() => {
    const filtered =
      statusFilter === 'all'
        ? photos
        : photos.filter((f) => resolveDocumentLifecycleStatus(f.custom_document_status) === statusFilter);
    return [...filtered].sort((a, b) => compareCreationDates(a.creation, b.creation, sortOrder));
  }, [photos, sortOrder, statusFilter]);

  return (
    <Card className="bg-white rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-4 px-6 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-200/80 flex items-center justify-center text-[#1C3B2B] shrink-0">
            <Camera className="w-4 h-4" />
          </div>
          <div>
            <CardTitle className="text-sm font-extrabold text-slate-900">{photoCopy.title}</CardTitle>
            <p className="text-[11px] text-slate-500 mt-0.5">{photoCopy.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-end sm:self-center">
          {patientId && onTakePhoto && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onTakePhoto}
              className="h-8 px-3 gap-1.5 text-xs font-bold border-[#1C3B2B] text-[#1C3B2B] hover:bg-emerald-50 rounded-xl cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{photoCopy.takePhotoButton}</span>
            </Button>
          )}
          {patientId && (
            <Button
              type="button"
              size="sm"
              onClick={onUploadPhoto}
              className="h-8 px-3.5 gap-1.5 text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white rounded-xl cursor-pointer shadow-2xs"
            >
              <Camera className="w-3.5 h-3.5 text-[#E7C67A]" />
              <span>{photoCopy.uploadButton}</span>
            </Button>
          )}
          <Badge variant="gold" className="text-xs font-mono font-bold">
            {photoCopy.countBadge(photos.length)}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="p-5 space-y-4">
        {photos.length === 0 ? (
          <div className="py-10 px-4 text-center space-y-3 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
            <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
              <Camera className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">{photoCopy.emptyTitle}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">{photoCopy.emptyDescription}</p>
            {patientId && (
              <Button
                type="button"
                size="sm"
                onClick={onUploadPhoto}
                className="h-8 px-4 text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white inline-flex items-center gap-1.5 rounded-xl cursor-pointer mt-1"
              >
                <Camera className="w-3.5 h-3.5 text-[#E7C67A]" />
                <span>{photoCopy.emptyCta}</span>
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F9F8F6] px-3.5 py-2.5 rounded-xl border border-slate-200/80">
              <span className="text-[11px] font-semibold text-slate-600">{photoCopy.imageOnlyHint}</span>
              <div className="flex items-center gap-2">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as DocumentStatusFilter)}
                  aria-label={copy.allStatuses}
                  className="h-8 px-2.5 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#1C3B2B] cursor-pointer"
                >
                  <option value="all">{copy.allStatuses}</option>
                  {STORAGE_CONFIG.LIFECYCLE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {copy.statuses[st]}
                    </option>
                  ))}
                </select>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSortOrder((prev) => (prev === 'newest' ? 'oldest' : 'newest'))}
                  className="h-8 px-2.5 text-xs font-semibold bg-white border-slate-200 text-slate-700 hover:text-[#1C3B2B] gap-1.5"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#C59B48]" />
                  <span>{sortOrder === 'newest' ? copy.sortNewest : copy.sortOldest}</span>
                </Button>
              </div>
            </div>

            {visiblePhotos.length === 0 ? (
              <div className="py-8 px-4 text-center space-y-2 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
                <h3 className="text-sm font-bold text-slate-800">{copy.noFilterResultsTitle}</h3>
                <p className="text-xs text-slate-500">{copy.noFilterResultsDescription}</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {visiblePhotos.map((file) => (
                  <FollowUpPhotoCard
                    key={file.name}
                    file={file}
                    locale={locale}
                    patientId={patientId}
                    isUpdatingCategory={updatingFileId === file.name}
                    onCategoryChange={onCategoryChange}
                    onPreview={onPreview}
                    onApprovedOrRejected={onApprovedOrRejected}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
