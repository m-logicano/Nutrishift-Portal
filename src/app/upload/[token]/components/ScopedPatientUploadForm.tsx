'use client';

import React, { useState } from 'react';
import { CheckCircle2, FileUp, Loader2, ShieldCheck, X } from 'lucide-react';
import { INVESTIGATIONS_CONFIG } from '@/config/investigations';
import { LOCALE_CONFIG, type AdminUiLocale } from '@/config/locale';
import { getInvestigationsCopy } from '@/copy/investigations';
import { Button } from '@/components/ui/button';

interface ScopedPatientUploadFormProps {
  readonly rawToken: string;
  readonly locale: AdminUiLocale;
  readonly initialRemainingUploads: number;
}

export function ScopedPatientUploadForm({
  rawToken,
  locale,
  initialRemainingUploads,
}: ScopedPatientUploadFormProps): React.ReactElement {
  const copy = getInvestigationsCopy(locale);
  const [files, setFiles] = useState<File[]>([]);
  const [remaining, setRemaining] = useState(initialRemainingUploads);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [uploadedCount, setUploadedCount] = useState<number | null>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>): void => {
    const selected = Array.from(event.target.files ?? []);
    setErrorMsg(null);
    setFiles((prev) =>
      [...prev, ...selected].slice(0, INVESTIGATIONS_CONFIG.upload.maxFilesPerUploadBatch)
    );
  };

  const removeFile = (index: number): void => {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (event: React.FormEvent): Promise<void> => {
    event.preventDefault();
    if (files.length === 0 || submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      const formData = new FormData();
      for (const file of files) {
        formData.append('files', file);
      }
      const response = await fetch(INVESTIGATIONS_CONFIG.api.publicUpload(rawToken), {
        method: 'POST',
        body: formData,
      });
      const body = (await response.json()) as {
        error?: string;
        code?: string;
        remainingUploads?: number;
      };
      if (!response.ok) {
        if (response.status === 409) {
          setErrorMsg(copy.uploadPortal.duplicateError);
        } else if (response.status === 429) {
          setErrorMsg(copy.uploadPortal.rateLimitError);
        } else {
          setErrorMsg(body.error ?? copy.errors.invalidInput);
        }
        return;
      }
      if (typeof body.remainingUploads === 'number') {
        setRemaining(body.remainingUploads);
      }
      setUploadedCount(files.length);
      setFiles([]);
    } catch {
      setErrorMsg(copy.errors.invalidInput);
    } finally {
      setSubmitting(false);
    }
  };

  if (uploadedCount !== null) {
    return (
      <div
        dir={LOCALE_CONFIG.dirByUiLocale[locale]}
        className="rounded-2xl border border-[#1C3B2B]/20 bg-[#1C3B2B]/5 p-6 text-center space-y-3"
      >
        <CheckCircle2 className="w-10 h-10 text-[#1C3B2B] mx-auto" />
        <h2 className="text-base font-bold text-[#1C3B2B]">{copy.uploadPortal.uploadSuccessTitle}</h2>
        <p className="text-xs text-slate-600">{copy.uploadPortal.uploadSuccessDesc}</p>
        <p className="text-[11px] text-slate-500">
          {copy.uploadPortal.remainingUploadsLabel}: {remaining}
        </p>
        {remaining > 0 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setUploadedCount(null)}
            className="border-[#1C3B2B]/30 text-[#1C3B2B]"
          >
            {copy.uploadPortal.dropzoneTitle}
          </Button>
        )}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} dir={LOCALE_CONFIG.dirByUiLocale[locale]} className="space-y-4">
      {errorMsg && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {errorMsg}
        </div>
      )}

      <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#C59B48]/60 bg-slate-50/70 p-6 cursor-pointer hover:border-[#1C3B2B] transition">
        <FileUp className="w-8 h-8 text-[#1C3B2B]" />
        <span className="text-sm font-semibold text-[#1C3B2B]">{copy.uploadPortal.dropzoneTitle}</span>
        <span className="text-xs text-slate-500">{copy.uploadPortal.dropzoneHint}</span>
        <input
          type="file"
          multiple
          accept="application/pdf,image/png,image/jpeg,image/webp"
          onChange={handleFileChange}
          className="sr-only"
        />
      </label>

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file, idx) => (
            <li
              key={`${file.name}-${idx}`}
              className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"
            >
              <span className="truncate font-medium text-slate-800">{file.name}</span>
              <button
                type="button"
                onClick={() => removeFile(idx)}
                className="text-slate-400 hover:text-red-600 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <Button
        type="submit"
        disabled={files.length === 0 || submitting}
        className="w-full bg-[#1C3B2B] text-white hover:bg-[#163022]"
      >
        {submitting ? (
          <>
            <Loader2 className="w-4 h-4 me-2 animate-spin" />
            {copy.uploadPortal.uploadingLabel}
          </>
        ) : (
          <>
            <ShieldCheck className="w-4 h-4 me-2 text-[#C59B48]" />
            {copy.uploadPortal.submitUploadBtn}
          </>
        )}
      </Button>
    </form>
  );
}
