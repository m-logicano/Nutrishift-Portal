'use client';

import React, { useMemo, useState } from 'react';
import { useFieldArray, useForm, useWatch, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertCircle, CheckCircle2, ChevronDown, FileUp, Loader2, ShieldCheck } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import {
  isImageOnlyDocumentCategory,
  STORAGE_CONFIG,
  type DocumentCategory,
  type PhotoInputMode,
} from '@/config/storage';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { getStorageCopy } from '@/copy/storage';
import { cn } from '@/lib/utils';
import { FileDropzone } from '@/components/storage/FileDropzone';
import { PhotoCaptureOrUploadField } from '@/components/storage/PhotoCaptureOrUploadField';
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
import { QueuedUploadRow } from './documents/QueuedUploadRow';
import {
  buildQueuedUploadItems,
  uploadQueuedFilesBatch,
} from './documents/document-upload-batch';
import {
  buildPatientDocumentBatchUploadSchema,
  type PatientDocumentBatchUploadFormValues,
} from './documents/document-upload.schema';

export interface PatientDocumentUploadDialogProps {
  readonly patientId: string;
  readonly patientName?: string;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onSuccess?: () => void;
  readonly initialCategory?: DocumentCategory;
  readonly initialInputMode?: PhotoInputMode;
  readonly locale?: AdminUiLocale;
}

function dispatchProfileRefresh(patientId: string): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(PATIENT_PROFILE_CONFIG.events.refreshRequested, {
      detail: { patientId },
    })
  );
}

function formatMbLabel(bytes: number): string {
  if (bytes <= 0) return '';
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function StatusOptionCard({
  checked,
  title,
  description,
  onSelect,
  disabled,
}: {
  readonly checked: boolean;
  readonly title: string;
  readonly description: string;
  readonly onSelect: () => void;
  readonly disabled: boolean;
}): React.ReactElement {
  return (
    <label
      className={cn(
        'flex items-start gap-3 p-3.5 rounded-xl border text-xs cursor-pointer transition-all select-none',
        checked
          ? 'border-[#1C3B2B] bg-emerald-50/70 text-emerald-950 ring-1 ring-[#1C3B2B]/25'
          : 'border-slate-200 bg-[#F9F8F6] hover:bg-slate-100/80 text-slate-700',
        disabled && 'opacity-60 cursor-not-allowed'
      )}
    >
      <input
        type="radio"
        checked={checked}
        onChange={onSelect}
        disabled={disabled}
        className="accent-[#1C3B2B] w-4 h-4 mt-0.5 shrink-0"
      />
      <div className="space-y-0.5">
        <div className="font-bold text-slate-900">{title}</div>
        <p className="text-[11px] text-slate-500 leading-relaxed">{description}</p>
      </div>
    </label>
  );
}

/**
 * Light-clinical modal dialog for uploading and categorizing one or more patient documents in context.
 */
export function PatientDocumentUploadDialog({
  patientId,
  patientName,
  isOpen,
  onClose,
  onSuccess,
  initialCategory = STORAGE_CONFIG.DEFAULTS.CATEGORY,
  initialInputMode = 'upload',
  locale = 'ar',
}: PatientDocumentUploadDialogProps): React.ReactElement {
  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      {isOpen && (
        <PatientDocumentUploadDialogBody
          key={`${initialCategory}-${initialInputMode}`}
          patientId={patientId}
          patientName={patientName}
          onClose={onClose}
          onSuccess={onSuccess}
          initialCategory={initialCategory}
          initialInputMode={initialInputMode}
          locale={locale}
        />
      )}
    </Dialog>
  );
}

function PatientDocumentUploadDialogBody({
  patientId,
  patientName,
  onClose,
  onSuccess,
  initialCategory,
  initialInputMode,
  locale,
}: Omit<PatientDocumentUploadDialogProps, 'isOpen'> & {
  readonly initialCategory: DocumentCategory;
  readonly initialInputMode: PhotoInputMode;
  readonly locale: AdminUiLocale;
}): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.documents;
  const dialogCopy = copy.uploadDialog;
  const storageCopy = getStorageCopy(locale);
  const dir = locale === 'en' ? 'ltr' : 'rtl';

  const schema = useMemo(() => buildPatientDocumentBatchUploadSchema(locale), [locale]);
  const [fileMap, setFileMap] = useState<Record<string, File>>({});
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [banner, setBanner] = useState<{ type: 'error' | 'success'; message: string } | null>(null);

  const form = useForm<PatientDocumentBatchUploadFormValues>({
    resolver: zodResolver(
      schema as unknown as Parameters<typeof zodResolver>[0]
    ) as unknown as Resolver<PatientDocumentBatchUploadFormValues>,
    defaultValues: {
      defaultCategory: initialCategory,
      status: STORAGE_CONFIG.DEFAULTS.STATUS,
      items: [],
    },
  });

  const { fields, append, remove, replace } = useFieldArray({
    control: form.control,
    name: 'items',
  });

  const watchedItems = useWatch({ control: form.control, name: 'items' }) ?? [];
  const watchedStatus =
    useWatch({ control: form.control, name: 'status' }) ?? STORAGE_CONFIG.DEFAULTS.STATUS;
  const watchedDefaultCategory =
    useWatch({ control: form.control, name: 'defaultCategory' }) ?? initialCategory;
  const isImageOnlyDefault = isImageOnlyDocumentCategory(watchedDefaultCategory);
  const isSubmitting = form.formState.isSubmitting;

  const handleClose = (): void => {
    if (isSubmitting) return;
    setFileMap({});
    setItemErrors({});
    setBanner(null);
    form.reset();
    onClose();
  };

  const handleFilesSelected = (incoming: File[]): void => {
    setBanner(null);
    const maxFiles = STORAGE_CONFIG.DEFAULTS.MAX_BATCH_UPLOAD_FILES;
    const remainingSlots = Math.max(0, maxFiles - fields.length);
    if (remainingSlots === 0) {
      setBanner({ type: 'error', message: dialogCopy.validation.maxFilesExceeded(maxFiles) });
      return;
    }

    const accepted = incoming.slice(0, remainingSlots);
    const queued = buildQueuedUploadItems(accepted, fields.length, watchedDefaultCategory);
    setFileMap((prev) => {
      const next = { ...prev };
      for (const entry of queued) {
        next[entry.meta.id] = entry.file;
      }
      return next;
    });

    append(queued.map((entry) => entry.meta));
    form.clearErrors('items');
    if (incoming.length > remainingSlots) {
      setBanner({ type: 'error', message: dialogCopy.validation.maxFilesExceeded(maxFiles) });
    }
  };

  const handleRemoveItem = (index: number, itemId: string): void => {
    setFileMap((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setItemErrors((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    remove(index);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setBanner(null);
    setItemErrors({});

    const outcome = await uploadQueuedFilesBatch({
      patientId,
      items: values.items,
      fileMap,
      status: values.status,
      locale,
    });

    if (outcome.succeededCount > 0) {
      onSuccess?.();
      dispatchProfileRefresh(patientId);
    }

    if (outcome.failedItems.length === 0) {
      setFileMap({});
      form.reset();
      onClose();
      return;
    }

    const failedIds = new Set(outcome.failedItems.map((item) => item.id));
    setFileMap((prev) => {
      const next: Record<string, File> = {};
      for (const [id, file] of Object.entries(prev)) {
        if (failedIds.has(id)) next[id] = file;
      }
      return next;
    });
    replace([...outcome.failedItems]);
    setItemErrors(outcome.itemErrors);
    const firstFailedId = outcome.failedItems[0]!.id;
    const summary =
      outcome.succeededCount > 0
        ? dialogCopy.partialErrorSummary(outcome.succeededCount, outcome.failedItems.length)
        : outcome.itemErrors[firstFailedId] || storageCopy.errors.uploadFailed;
    setBanner({ type: 'error', message: summary });
  });

  const itemsListError = form.formState.errors.items?.message;

  return (
    <DialogContent
        dir={dir}
        className="max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-[24px] border border-slate-200 ring-1 ring-[#C59B48]/25 p-0 overflow-hidden shadow-xl"
      >
        <DialogHeader className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] text-white px-6 py-4 border-b border-[#C59B48]/40 text-start">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-white/10 border border-[#C59B48]/40 flex items-center justify-center text-[#E7C67A] shrink-0">
                  <FileUp className="w-4 h-4" />
                </div>
                <DialogTitle className="text-base font-extrabold text-white">
                  {dialogCopy.title}
                </DialogTitle>
              </div>
              <DialogDescription className="text-xs text-emerald-100/85">
                {dialogCopy.subtitle}
              </DialogDescription>
            </div>
            <Badge className="bg-[#C59B48]/20 text-[#E7C67A] border border-[#C59B48]/40 text-[11px] font-mono shrink-0">
              {patientName ? `${patientName} • ${patientId}` : patientId}
            </Badge>
          </div>
        </DialogHeader>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto p-6 space-y-5">
          {banner && (
            <div
              role="alert"
              className={cn(
                'p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 border',
                banner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              )}
            >
              {banner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              )}
              <span>{banner.message}</span>
            </div>
          )}

          {/* Default Category + Dropzone */}
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700">
                {dialogCopy.defaultCategoryLabel}
              </label>
              <div className="relative max-w-xs">
                <select
                  value={watchedDefaultCategory}
                  onChange={(e) =>
                    form.setValue('defaultCategory', e.target.value as DocumentCategory)
                  }
                  disabled={isSubmitting}
                  className="w-full h-10 ps-3 pe-8 rounded-xl bg-[#F9F8F6] border border-slate-200 text-slate-900 text-xs font-semibold focus:outline-none focus:border-[#1C3B2B] appearance-none cursor-pointer"
                >
                  {STORAGE_CONFIG.CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {copy.categories[cat]}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-4 h-4 text-slate-400 absolute end-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            {isImageOnlyDefault ? (
              <PhotoCaptureOrUploadField
                key={`${watchedDefaultCategory}-${initialInputMode}`}
                multiple={true}
                onFilesSelect={handleFilesSelected}
                isUploading={isSubmitting}
                disabled={isSubmitting}
                initialMode={initialInputMode}
                remainingSlots={Math.max(
                  0,
                  STORAGE_CONFIG.DEFAULTS.MAX_BATCH_UPLOAD_FILES - fields.length
                )}
                locale={locale}
              />
            ) : (
              <FileDropzone
                key={watchedDefaultCategory}
                multiple={true}
                onFilesSelect={handleFilesSelected}
                isUploading={isSubmitting}
                disabled={isSubmitting}
                allowedMimeTypes={STORAGE_CONFIG.ALLOWED_MIME_TYPES}
                allowedExtensions={STORAGE_CONFIG.ALLOWED_EXTENSIONS}
                locale={locale}
              />
            )}
            {itemsListError && (
              <p role="alert" className="text-xs font-semibold text-rose-600">
                {itemsListError}
              </p>
            )}
          </div>

          {/* Queued Files List */}
          {fields.length > 0 && (
            <div className="space-y-2.5">
              <div className="text-xs font-extrabold text-[#1C3B2B]">
                {dialogCopy.queuedFilesTitle(fields.length)}
              </div>
              <div className="space-y-2.5">
                {fields.map((field, index) => {
                  const currentItem = watchedItems[index] ?? field;
                  const titleErr = form.formState.errors.items?.[index]?.displayTitle?.message;
                  const categoryErr = form.formState.errors.items?.[index]?.category?.message;
                  return (
                    <QueuedUploadRow
                      key={field.id}
                      index={index}
                      fileSizeLabel={formatMbLabel(currentItem.fileSizeBytes)}
                      extension={currentItem.extension}
                      displayTitle={currentItem.displayTitle}
                      category={currentItem.category}
                      previewFile={fileMap[field.id]}
                      titleError={titleErr}
                      categoryError={categoryErr}
                      uploadError={itemErrors[field.id]}
                      disabled={isSubmitting}
                      locale={locale}
                      onTitleChange={(nextTitle) =>
                        form.setValue(`items.${index}.displayTitle`, nextTitle, {
                          shouldValidate: true,
                        })
                      }
                      onCategoryChange={(nextCat) =>
                        form.setValue(`items.${index}.category`, nextCat, {
                          shouldValidate: true,
                        })
                      }
                      onRemove={() => handleRemoveItem(index, field.id)}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Lifecycle Status */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700">
              {dialogCopy.statusLabel}
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <StatusOptionCard
                checked={watchedStatus === 'approved'}
                title={dialogCopy.statusApproved}
                description={dialogCopy.statusApprovedDesc}
                onSelect={() => form.setValue('status', 'approved')}
                disabled={isSubmitting}
              />
              <StatusOptionCard
                checked={watchedStatus === 'pending_review'}
                title={dialogCopy.statusPending}
                description={dialogCopy.statusPendingDesc}
                onSelect={() => form.setValue('status', 'pending_review')}
                disabled={isSubmitting}
              />
            </div>
          </div>

          <DialogFooter className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleClose}
              disabled={isSubmitting}
              className="h-9 px-4 text-xs font-semibold border-slate-200 text-slate-700"
            >
              {dialogCopy.cancelButton}
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || fields.length === 0}
              className="h-9 px-5 text-xs font-bold bg-[#1C3B2B] hover:bg-[#12251B] text-white gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{dialogCopy.submittingButton}</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#E7C67A]" />
                  <span>{dialogCopy.submitButton(fields.length || 1)}</span>
                </>
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
  );
}
