'use client';

import React, { useState, useRef, useCallback } from 'react';
import { UploadCloud, FileText, AlertCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { AdminUiLocale } from '@/config/locale';
import { STORAGE_CONFIG } from '@/config/storage';
import { getStorageCopy, type StorageCopyLocale } from '@/copy/storage';

export interface FileDropzoneProps {
  onFileSelect?: (file: File | null) => void;
  onFilesSelect?: (files: File[]) => void;
  selectedFile?: File | null;
  multiple?: boolean;
  isUploading?: boolean;
  disabled?: boolean;
  maxSizeBytes?: number;
  allowedMimeTypes?: readonly string[];
  allowedExtensions?: readonly string[];
  subtitleOverride?: string;
  locale?: AdminUiLocale;
}

function isImageFile(file: File): boolean {
  if (file.type.startsWith('image/')) return true;
  return /\.(jpg|jpeg|png|webp)$/i.test(file.name);
}

function validateCandidateFile(
  file: File,
  maxSizeBytes: number,
  allowedMimeTypes: readonly string[],
  allowedExtensions: readonly string[],
  copy: StorageCopyLocale
): string | null {
  const effectiveMax = isImageFile(file)
    ? Math.min(maxSizeBytes, STORAGE_CONFIG.MAX_IMAGE_FILE_SIZE_BYTES)
    : maxSizeBytes;

  if (file.size === 0) return copy.errors.emptyFile;
  if (file.size > effectiveMax) {
    return copy.errors.fileTooLargeWithLimit(Math.round(effectiveMax / (1024 * 1024)));
  }

  const dotIdx = file.name.lastIndexOf('.');
  const ext = dotIdx > 0 && dotIdx < file.name.length - 1 ? file.name.slice(dotIdx).toLowerCase() : '';
  const hasKnownExt = ext.length > 0;
  const hasKnownMime = file.type.trim().length > 0;
  const isAllowedExt = hasKnownExt && allowedExtensions.includes(ext);
  const isAllowedMime = hasKnownMime && allowedMimeTypes.includes(file.type);
  const isImagesOnly = !allowedExtensions.includes('.pdf');

  if ((hasKnownExt && !isAllowedExt) || (hasKnownMime && !isAllowedMime) || (!hasKnownExt && !hasKnownMime)) {
    return isImagesOnly ? copy.errors.imageOnlyCategory : copy.errors.invalidMimeType;
  }
  return null;
}

/**
 * Reusable drag-and-drop file picker supporting single or multi-file clinical uploads.
 */
export function FileDropzone({
  onFileSelect,
  onFilesSelect,
  selectedFile = null,
  multiple = false,
  isUploading = false,
  disabled = false,
  maxSizeBytes = STORAGE_CONFIG.MAX_CLINICAL_FILE_SIZE_BYTES,
  allowedMimeTypes = STORAGE_CONFIG.ALLOWED_MIME_TYPES,
  allowedExtensions = STORAGE_CONFIG.ALLOWED_EXTENSIONS,
  subtitleOverride,
  locale = 'ar',
}: FileDropzoneProps): React.ReactElement {
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const copy = getStorageCopy(locale);

  const processSelection = useCallback(
    (incoming: FileList) => {
      setErrorMessage(null);
      const validFiles: File[] = [];
      let firstError: string | null = null;

      for (const file of Array.from(incoming)) {
        const err = validateCandidateFile(
          file,
          maxSizeBytes,
          allowedMimeTypes,
          allowedExtensions,
          copy
        );
        if (err) {
          firstError ??= `${file.name}: ${err}`;
        } else {
          validFiles.push(file);
        }
      }

      if (firstError) setErrorMessage(firstError);

      if (multiple) {
        if (validFiles.length > 0) onFilesSelect?.(validFiles);
        return;
      }

      if (validFiles[0]) {
        onFileSelect?.(validFiles[0]);
      } else if (firstError) {
        onFileSelect?.(null);
      }
    },
    [allowedExtensions, allowedMimeTypes, copy, maxSizeBytes, multiple, onFileSelect, onFilesSelect]
  );

  const handleDragOver = (e: React.DragEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isUploading) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (!disabled && !isUploading && e.dataTransfer.files?.length) {
      processSelection(e.dataTransfer.files);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>): void => {
    if (e.target.files?.length) {
      processSelection(e.target.files);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const clearSelection = (e: React.MouseEvent): void => {
    e.stopPropagation();
    setErrorMessage(null);
    onFileSelect?.(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const promptTitle = multiple ? copy.dropzoneTitleMultiple : copy.dropzoneTitle;

  return (
    <div className="space-y-2">
      <div
        onClick={() => !disabled && !isUploading && fileInputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          'relative border-2 border-dashed rounded-2xl p-6 text-center transition-all cursor-pointer select-none flex flex-col items-center justify-center gap-3',
          isDragOver
            ? 'border-emerald-500 bg-emerald-50/70 scale-[0.99]'
            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70',
          disabled && 'opacity-60 cursor-not-allowed',
          selectedFile && !multiple && 'border-emerald-500/80 bg-emerald-50/30'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple={multiple}
          accept={allowedExtensions.join(',')}
          onChange={handleFileChange}
          disabled={disabled || isUploading}
          className="hidden"
        />

        {selectedFile && !multiple ? (
          <div className="flex items-center gap-3 w-full max-w-md p-3 bg-white rounded-xl border border-emerald-200 shadow-2xs">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="text-start flex-1 min-w-0">
              <p className="font-semibold text-sm text-slate-800 truncate" title={selectedFile.name}>
                {selectedFile.name}
              </p>
              <p className="text-xs text-slate-500 font-mono">
                {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
            {!isUploading && (
              <button
                type="button"
                onClick={clearSelection}
                className="p-1 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                title={copy.clearSelection}
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center shadow-2xs">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-800">
                {isDragOver ? copy.dropzoneActive : promptTitle}
              </p>
              <p className="text-xs text-slate-500">{subtitleOverride || copy.dropzoneSubtitle}</p>
            </div>
          </>
        )}

        {isUploading && (
          <div className="w-full max-w-xs space-y-1 mt-2">
            <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-600 rounded-full animate-pulse w-3/4" />
            </div>
            <p className="text-[11px] text-emerald-700 font-medium">{copy.uploadingFile}</p>
          </div>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-2 p-3 text-xs bg-red-50 border border-red-200 rounded-xl text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}