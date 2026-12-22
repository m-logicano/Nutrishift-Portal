'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Camera, CheckCircle2, ChevronDown, FileUp, Loader2 } from 'lucide-react';
import { uploadPatientSelfServiceAction } from '@/actions/storage';
import {
  isImageFileName,
  isImageOnlyDocumentCategory,
  STORAGE_CONFIG,
  type DocumentCategory,
} from '@/config/storage';
import { getStorageCopy } from '@/copy/storage';
import { useLocale } from '@/lib/i18n/LocaleContext';
import { cn } from '@/lib/utils';
import { FileDropzone } from '@/components/storage/FileDropzone';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  PatientSelfServiceCategorySchema,
  type ClinicalDocument,
} from '@/modules/storage/domain/storage.types';

export interface PatientUploadDocumentModalProps {
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onSuccess?: () => void;
  readonly onUploaded?: (doc: ClinicalDocument) => void;
  readonly initialCategory?: DocumentCategory;
}

const PatientSelfServiceFormSchema = z.object({
  category: PatientSelfServiceCategorySchema,
  notes: z.string().trim().max(500).optional(),
});

type PatientSelfServiceFormValues = z.infer<typeof PatientSelfServiceFormSchema>;
type PatientSelfServiceCategory = z.infer<typeof PatientSelfServiceCategorySchema>;

const AUTO_CLOSE_DELAY_MS = 900;

function resolveInitialPatientCategory(
  initialCategory?: DocumentCategory
): PatientSelfServiceCategory {
  if (
    initialCategory &&
    (STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES as readonly string[]).includes(initialCategory)
  ) {
    return initialCategory as PatientSelfServiceCategory;
  }
  return STORAGE_CONFIG.DEFAULTS.PATIENT_SELF_SERVICE_CATEGORY;
}

/**
 * Light-clinical patient self-service modal for uploading lab results, reports, or follow-up photos.
 */
export function PatientUploadDocumentModal({
  isOpen,
  onClose,
  onSuccess,
  onUploaded,
  initialCategory,
}: PatientUploadDocumentModalProps): React.ReactElement {
  const resolvedDefaultCategory = resolveInitialPatientCategory(initialCategory);
  return (
    <Dialog open={isOpen} onOpenChange={(open: boolean) => !open && onClose()}>
      {isOpen && (
        <PatientUploadDocumentModalBody
          key={resolvedDefaultCategory}
          onClose={onClose}
          onSuccess={onSuccess}
          onUploaded={onUploaded}
          defaultCategory={resolvedDefaultCategory}
        />
      )}
    </Dialog>
  );
}

function PatientUploadDocumentModalBody({
  onClose,
  onSuccess,
  onUploaded,
  defaultCategory,
}: Omit<PatientUploadDocumentModalProps, 'isOpen' | 'initialCategory'> & {
  readonly defaultCategory: PatientSelfServiceCategory;
}): React.ReactElement {
  const { locale } = useLocale();
  const uiLocale = locale === 'en' ? 'en' : 'ar';
  const dir = uiLocale === 'en' ? 'ltr' : 'rtl';
  const copy = useMemo(() => getStorageCopy(uiLocale), [uiLocale]);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  useEffect(() => {
    if (feedback?.type !== 'success') return;
    const timer = setTimeout(() => {
      onClose();
    }, AUTO_CLOSE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [feedback?.type, onClose]);

  const form = useForm<PatientSelfServiceFormValues>({
    resolver: zodResolver(PatientSelfServiceFormSchema),
    defaultValues: {
      category: defaultCategory,
      notes: '',
    },
  });

  const watchedCategory =
    useWatch({ control: form.control, name: 'category' }) ?? defaultCategory;
  const isImageOnly = isImageOnlyDocumentCategory(watchedCategory);
  const isSubmitting = form.formState.isSubmitting;

  const handleClose = (): void => {
    if (isSubmitting) return;
    onClose();
  };

  const handleCategoryChange = (nextCategory: PatientSelfServiceCategory): void => {
    form.setValue('category', nextCategory, { shouldValidate: true });
    setFileError(null);
    if (
      isImageOnlyDocumentCategory(nextCategory) &&
      selectedFile &&
      !isImageFileName(selectedFile.name)
    ) {
      setSelectedFile(null);
      setFileError(copy.errors.imageOnlyCategory);
    }
  };

  const handleFileSelect = (file: File | null): void => {
    setFileError(null);
    setFeedback(null);
    if (file && isImageOnly && !isImageFileName(file.name)) {
      setSelectedFile(null);
      setFileError(copy.errors.imageOnlyCategory);
      return;
    }
    setSelectedFile(file);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setFeedback(null);
    if (!selectedFile) {
      setFileError(copy.errors.noFileSelected);
      return;
    }
    if (isImageOnlyDocumentCategory(values.category) && !isImageFileName(selectedFile.name)) {
      setFileError(copy.errors.imageOnlyCategory);
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('category', values.category);
    if (values.notes?.trim()) {
      formData.append('notes', values.notes.trim());
    }

    try {
      const res = await uploadPatientSelfServiceAction(formData);
      if (!res.success) {
        setFeedback({ type: 'error', message: res.error || copy.errors.uploadFailed });
        return;
      }

      setFeedback({ type: 'success', message: copy.patientUploadSuccess });
      setSelectedFile(null);
      form.reset({ category: values.category, notes: '' });
      if (res.data && typeof res.data === 'object') {
        onUploaded?.(res.data as ClinicalDocument);
      } else {
        onSuccess?.();
      }
    } catch (err: unknown) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : copy.errors.uploadFailed,
      });
    }
  });

  const modalTitle = isImageOnly ? copy.patientUploadPhotoTitle : copy.patientUploadTitle;
  const modalSubtitle = isImageOnly ? copy.patientUploadPhotoSubtitle : copy.patientUploadSubtitle;

  return (
    <DialogContent
      dir={dir}
      className="sm:max-w-lg bg-white rounded-[24px] border border-slate-200 ring-1 ring-[#C59B48]/25 p-0 overflow-hidden shadow-xl"
    >
      <DialogHeader className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] text-white px-6 py-4 border-b border-[#C59B48]/40 text-start">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white/10 border border-[#C59B48]/40 flex items-center justify-center text-[#E7C67A] shrink-0">
            {isImageOnly ? <Camera className="w-4 h-4" /> : <FileUp className="w-4 h-4" />}
          </div>
          <div>
            <DialogTitle className="text-base font-extrabold text-white">{modalTitle}</DialogTitle>
            <DialogDescription className="text-xs text-emerald-100/85 mt-0.5 leading-relaxed">
              {modalSubtitle}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <form onSubmit={onSubmit} className="p-6 space-y-4">
        {feedback && (
          <div
            role="alert"
            className={cn(
              'p-3 rounded-xl text-xs font-semibold flex items-center gap-2 border',
              feedback.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <div className="space-y-1.5 text-start">
          <label className="block text-xs font-bold text-slate-700">{copy.categoryLabel}</label>
          <div className="relative">
            <select
              value={watchedCategory}
              disabled={isSubmitting}
              onChange={(e) => handleCategoryChange(e.target.value as PatientSelfServiceCategory)}
              className="w-full h-10 ps-3 pe-8 rounded-xl bg-[#F9F8F6] border border-slate-200/90 text-xs font-semibold text-slate-900 focus:bg-white focus:outline-none focus:border-[#1C3B2B] appearance-none cursor-pointer"
            >
              {STORAGE_CONFIG.PATIENT_SELF_SERVICE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {copy.categories[cat]}
                </option>
              ))}
            </select>
            <ChevronDown className="w-4 h-4 text-slate-400 absolute end-3 top-3 pointer-events-none" />
          </div>
        </div>

        <div className="space-y-1.5 text-start">
          <label className="block text-xs font-bold text-slate-700">
            {isImageOnly ? copy.patientUploadImageLabel : copy.patientUploadFileLabel}
          </label>
          <FileDropzone
            key={watchedCategory}
            selectedFile={selectedFile}
            onFileSelect={handleFileSelect}
            isUploading={isSubmitting}
            disabled={isSubmitting}
            allowedMimeTypes={
              isImageOnly ? STORAGE_CONFIG.IMAGE_MIME_TYPES : STORAGE_CONFIG.ALLOWED_MIME_TYPES
            }
            allowedExtensions={
              isImageOnly ? STORAGE_CONFIG.IMAGE_EXTENSIONS : STORAGE_CONFIG.ALLOWED_EXTENSIONS
            }
            subtitleOverride={isImageOnly ? copy.dropzoneImagesSubtitle : undefined}
            locale={uiLocale}
          />
          {fileError && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {fileError}
            </p>
          )}
        </div>

        <div className="space-y-1.5 text-start">
          <label className="block text-xs font-bold text-slate-700">{copy.notesLabel}</label>
          <textarea
            {...form.register('notes')}
            placeholder={copy.notesPlaceholder}
            rows={2}
            disabled={isSubmitting}
            className="w-full p-2.5 rounded-xl bg-[#F9F8F6] border border-slate-200/90 text-xs text-slate-900 focus:bg-white focus:outline-none focus:border-[#1C3B2B] resize-none"
          />
          {form.formState.errors.notes?.message && (
            <p role="alert" className="text-xs font-semibold text-rose-600">
              {form.formState.errors.notes.message}
            </p>
          )}
        </div>

        <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isSubmitting}
            className="text-xs h-9 px-4 border-slate-200 text-slate-700"
          >
            {copy.patientCancelButton}
          </Button>
          <Button
            type="submit"
            disabled={isSubmitting || !selectedFile}
            className="text-xs h-9 px-5 font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-2"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{copy.uploadingButton}</span>
              </>
            ) : (
              <span>{copy.patientUploadButton}</span>
            )}
          </Button>
        </div>
      </form>
    </DialogContent>
  );
}
