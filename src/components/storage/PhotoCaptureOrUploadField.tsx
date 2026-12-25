'use client';

import React, { useState } from 'react';
import { AlertCircle, Camera, UploadCloud, X } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { STORAGE_CONFIG, type PhotoInputMode } from '@/config/storage';
import { getStorageCopy } from '@/copy/storage';
import { cn } from '@/lib/utils';
import { CameraPhotoCapture } from '@/components/storage/CameraPhotoCapture';
import { FileDropzone } from '@/components/storage/FileDropzone';
import { LocalImagePreview } from '@/components/storage/LocalImagePreview';

export interface PhotoCaptureOrUploadFieldProps {
  readonly selectedFile?: File | null;
  readonly onFileSelect?: (file: File | null) => void;
  readonly onFilesSelect?: (files: File[]) => void;
  readonly multiple?: boolean;
  readonly isUploading?: boolean;
  readonly disabled?: boolean;
  readonly initialMode?: PhotoInputMode;
  readonly remainingSlots?: number;
  readonly locale?: AdminUiLocale;
}

function SelectedPhotoThumbnail({
  file,
  alt,
  disabled,
  clearTitle,
  onClear,
}: {
  readonly file: File;
  readonly alt: string;
  readonly disabled: boolean;
  readonly clearTitle: string;
  readonly onClear: () => void;
}): React.ReactElement {
  return (
    <div className="flex items-center gap-3 p-2.5 rounded-xl border border-emerald-200 bg-emerald-50/40">
      <LocalImagePreview
        file={file}
        alt={alt}
        className="w-16 h-16 rounded-lg object-cover border border-emerald-200 shrink-0 bg-white"
      />
      <div className="flex-1 min-w-0 text-start">
        <p className="text-xs font-bold text-slate-800 truncate" title={file.name}>
          {file.name}
        </p>
        <p className="text-[11px] font-mono text-slate-500">
          {(file.size / (1024 * 1024)).toFixed(2)} MB
        </p>
      </div>
      {!disabled && (
        <button
          type="button"
          onClick={onClear}
          title={clearTitle}
          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

/**
 * Dual-mode input for image-only follow-up photos: Upload from Device or Take Photo via live camera.
 */
export function PhotoCaptureOrUploadField({
  selectedFile = null,
  onFileSelect,
  onFilesSelect,
  multiple = false,
  isUploading = false,
  disabled = false,
  initialMode = 'upload',
  remainingSlots,
  locale = 'ar',
}: PhotoCaptureOrUploadFieldProps): React.ReactElement {
  const storageCopy = getStorageCopy(locale);
  const cameraCopy = storageCopy.camera;
  const [mode, setMode] = useState<PhotoInputMode>(initialMode);

  const isBatchFull = multiple && typeof remainingSlots === 'number' && remainingSlots <= 0;
  const isInteractiveDisabled = disabled || isUploading;

  const handlePhotoCaptured = (file: File): void => {
    if (multiple) {
      onFilesSelect?.([file]);
      return;
    }
    onFileSelect?.(file);
    setMode('upload');
  };

  return (
    <div className="space-y-3">
      <div
        role="tablist"
        aria-label={cameraCopy.modeSwitcherLabel}
        className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F1F5F9] border border-slate-200"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'upload'}
          data-testid="photo-mode-upload"
          disabled={isInteractiveDisabled}
          onClick={() => setMode('upload')}
          className={cn(
            'h-9 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer',
            mode === 'upload'
              ? 'bg-[#1C3B2B] text-white shadow-2xs'
              : 'text-slate-600 hover:bg-white/70'
          )}
        >
          <UploadCloud className="w-3.5 h-3.5" />
          <span>{cameraCopy.modeUpload}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'camera'}
          data-testid="photo-mode-camera"
          disabled={isInteractiveDisabled || isBatchFull}
          onClick={() => setMode('camera')}
          className={cn(
            'h-9 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed',
            mode === 'camera'
              ? 'bg-[#1C3B2B] text-white shadow-2xs'
              : 'text-slate-600 hover:bg-white/70'
          )}
        >
          <Camera className="w-3.5 h-3.5" />
          <span>{cameraCopy.modeCamera}</span>
        </button>
      </div>

      {isBatchFull && (
        <div
          role="alert"
          className="flex items-center gap-2 p-2.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-900 text-xs font-semibold"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-600" />
          <span>{cameraCopy.batchFullHint(STORAGE_CONFIG.DEFAULTS.MAX_BATCH_UPLOAD_FILES)}</span>
        </div>
      )}

      {mode === 'camera' && !isBatchFull ? (
        <CameraPhotoCapture
          onPhotoCaptured={handlePhotoCaptured}
          disabled={isInteractiveDisabled}
          locale={locale}
        />
      ) : (
        <div className="space-y-2.5">
          {!multiple && selectedFile && selectedFile.type.startsWith('image/') && (
            <SelectedPhotoThumbnail
              file={selectedFile}
              alt={cameraCopy.selectedPreviewAlt}
              disabled={isInteractiveDisabled}
              clearTitle={storageCopy.clearSelection}
              onClear={() => onFileSelect?.(null)}
            />
          )}
          <FileDropzone
            selectedFile={selectedFile}
            onFileSelect={onFileSelect}
            onFilesSelect={onFilesSelect}
            multiple={multiple}
            isUploading={isUploading}
            disabled={isInteractiveDisabled}
            allowedMimeTypes={STORAGE_CONFIG.IMAGE_MIME_TYPES}
            allowedExtensions={STORAGE_CONFIG.IMAGE_EXTENSIONS}
            subtitleOverride={storageCopy.dropzoneImagesSubtitle}
            locale={locale}
          />
        </div>
      )}
    </div>
  );
}
