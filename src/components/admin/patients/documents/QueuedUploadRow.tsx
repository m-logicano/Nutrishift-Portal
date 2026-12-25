'use client';

import React from 'react';
import { ChevronDown, FileText, Trash2 } from 'lucide-react';
import {
  isImageFileName,
  isImageOnlyDocumentCategory,
  STORAGE_CONFIG,
  type DocumentCategory,
} from '@/config/storage';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { LocalImagePreview } from '@/components/storage/LocalImagePreview';

export interface QueuedUploadRowProps {
  readonly index: number;
  readonly fileSizeLabel: string;
  readonly extension: string;
  readonly displayTitle: string;
  readonly category: DocumentCategory;
  readonly previewFile?: File;
  readonly titleError?: string;
  readonly categoryError?: string;
  readonly uploadError?: string;
  readonly disabled: boolean;
  readonly locale: AdminUiLocale;
  readonly onTitleChange: (nextTitle: string) => void;
  readonly onCategoryChange: (nextCategory: DocumentCategory) => void;
  readonly onRemove: () => void;
}

/**
 * Single queued file row allowing per-file searchable title and clinical category editing.
 */
export function QueuedUploadRow({
  fileSizeLabel,
  extension,
  displayTitle,
  category,
  previewFile,
  titleError,
  categoryError,
  uploadError,
  disabled,
  locale,
  onTitleChange,
  onCategoryChange,
  onRemove,
}: QueuedUploadRowProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.documents;
  const dialogCopy = copy.uploadDialog;
  const showImageThumb = Boolean(previewFile && isImageFileName(extension));

  return (
    <div className="p-3.5 rounded-xl bg-[#F9F8F6] border border-slate-200/90 space-y-2.5">
      <div className="flex flex-col sm:flex-row sm:items-start gap-2.5">
        {showImageThumb && previewFile && (
          <LocalImagePreview
            file={previewFile}
            alt={displayTitle || previewFile.name}
            className="w-11 h-11 rounded-lg object-cover border border-slate-200 bg-white shrink-0"
          />
        )}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <label className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#1C3B2B] shrink-0" />
              <span>{dialogCopy.fileTitleLabel}</span>
            </label>
            <span className="text-[11px] font-mono text-slate-500">
              {extension} • {fileSizeLabel}
            </span>
          </div>
          <Input
            value={displayTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder={dialogCopy.fileTitlePlaceholder}
            disabled={disabled}
            className="h-9 text-xs bg-white border-slate-200 focus:border-[#1C3B2B]"
          />
          {titleError && (
            <p role="alert" className="text-[11px] font-semibold text-rose-600">
              {titleError}
            </p>
          )}
        </div>

        <div className="sm:w-52 shrink-0 space-y-1">
          <label className="block text-[11px] font-bold text-slate-700">
            {dialogCopy.fileCategoryLabel}
          </label>
          <div className="flex items-center gap-1.5">
            <div className="relative flex-1">
              <select
                value={category}
                onChange={(e) => onCategoryChange(e.target.value as DocumentCategory)}
                disabled={disabled}
                className="w-full h-9 ps-3 pe-8 rounded-lg bg-white border border-slate-200 text-slate-900 text-xs font-semibold focus:outline-none focus:border-[#1C3B2B] appearance-none cursor-pointer"
              >
                {STORAGE_CONFIG.CATEGORIES.map((cat) => {
                  const disallowed = isImageOnlyDocumentCategory(cat) && !isImageFileName(extension);
                  return (
                    <option key={cat} value={cat} disabled={disallowed}>
                      {copy.categories[cat]}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              disabled={disabled}
              onClick={onRemove}
              title={dialogCopy.removeFileTooltip}
              className="h-9 w-9 text-slate-400 hover:text-rose-600 hover:bg-rose-50 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </div>
          {categoryError && (
            <p role="alert" className="text-[11px] font-semibold text-rose-600">
              {categoryError}
            </p>
          )}
        </div>
      </div>

      {uploadError && (
        <p role="alert" className="text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2.5 py-1.5">
          {uploadError}
        </p>
      )}
    </div>
  );
}
