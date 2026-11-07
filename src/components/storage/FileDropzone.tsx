'use client';

import React, { useState, useRef, useCallback } from 'react';
import { UploadCloud, FileText, AlertCircle, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STORAGE_CONFIG } from '@/config/storage';
import { STORAGE_COPY } from '@/copy/storage';

interface FileDropzoneProps {
  onFileSelect: (file: File | null) => void;
  selectedFile: File | null;
  isUploading?: boolean;
  disabled?: boolean;
  maxSizeBytes?: number;
}

export function FileDropzone({
  onFileSelect,
  selectedFile,
  isUploading = false,
  disabled = false,
  maxSizeBytes = STORAGE_CONFIG.MAX_CLINICAL_FILE_SIZE_BYTES,
}: FileDropzoneProps) {
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const validateAndSelect = useCallback(
    (file: File) => {
      setErrorMessage(null);

      // Validate size
      if (file.size > maxSizeBytes) {
        setErrorMessage(STORAGE_COPY.ar.errors.fileTooLarge);
        onFileSelect(null);
        return;
      }

      // Validate extension & MIME
      const ext = `.${file.name.split('.').pop()?.toLowerCase()}`;
      const isAllowedExt = (STORAGE_CONFIG.ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
      const isAllowedMime = (STORAGE_CONFIG.ALLOWED_MIME_TYPES as readonly string[]).includes(file.type);

      if (!isAllowedExt && !isAllowedMime) {
        setErrorMessage(STORAGE_COPY.ar.errors.invalidMimeType);
        onFileSelect(null);
        return;
      }

      onFileSelect(file);
    },
    [maxSizeBytes, onFileSelect]
  );

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled && !isUploading) {
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (disabled || isUploading) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSelect(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      validateAndSelect(e.target.files[0]);
    }
  };

  const clearSelection = (e: React.MouseEvent) => {
    e.stopPropagation();
    setErrorMessage(null);
    onFileSelect(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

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
          selectedFile && 'border-emerald-500/80 bg-emerald-50/30'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept={STORAGE_CONFIG.ALLOWED_EXTENSIONS.join(',')}
          onChange={handleFileChange}
          disabled={disabled || isUploading}
          className="hidden"
        />

        {selectedFile ? (
          <div className="flex items-center gap-3 w-full max-w-md p-3 bg-white rounded-xl border border-emerald-200 shadow-2xs">
            <div className="w-10 h-10 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div className="text-right flex-1 min-w-0">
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
                title="إلغاء الاختيار"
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
                {isDragOver ? STORAGE_COPY.ar.dropzoneActive : STORAGE_COPY.ar.dropzoneTitle}
              </p>
              <p className="text-xs text-slate-500">
                {STORAGE_COPY.ar.dropzoneSubtitle}
              </p>
            </div>
          </>
        )}

        {isUploading && (
          <div className="w-full max-w-xs space-y-1 mt-2">
            <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-600 rounded-full animate-pulse w-3/4" />
            </div>
            <p className="text-[11px] text-emerald-700 font-medium">
              {STORAGE_COPY.ar.uploadingFile}
            </p>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 p-3 text-xs bg-red-50 border border-red-200 rounded-xl text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}
    </div>
  );
}
