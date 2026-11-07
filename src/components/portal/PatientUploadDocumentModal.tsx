'use client';

import React, { useState, useTransition } from 'react';
import { uploadPatientSelfServiceAction } from '@/actions/storage';
import { FileUp, CheckCircle, AlertCircle, Loader2, ChevronDown } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { FileDropzone } from '@/components/storage/FileDropzone';
import { STORAGE_COPY } from '@/copy/storage';
import { DocumentCategory } from '@/modules/storage/domain/storage.types';

interface PatientUploadDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const PATIENT_ALLOWED_CATEGORIES: DocumentCategory[] = [
  'Lab Test / InBody',
  'Prescription',
  'General Document',
];

export function PatientUploadDocumentModal({
  isOpen,
  onClose,
  onSuccess,
}: PatientUploadDocumentModalProps) {
  const [isPending, startTransition] = useTransition();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [category, setCategory] = useState<DocumentCategory>('Lab Test / InBody');
  const [notes, setNotes] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) return;

    setFeedback(null);
    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('category', category);
    if (notes.trim()) {
      formData.append('notes', notes.trim());
    }

    startTransition(async () => {
      const res = await uploadPatientSelfServiceAction(formData);
      if (res.success) {
        setFeedback({
          type: 'success',
          message: 'تم إرسال الفحص بنجاح وسيتم تدقيقه من قبل الفريق الطبي.',
        });
        setSelectedFile(null);
        setNotes('');
        if (onSuccess) {
          onSuccess();
        }
        setTimeout(() => {
          onClose();
          setFeedback(null);
        }, 1500);
      } else {
        setFeedback({
          type: 'error',
          message: res.error || STORAGE_COPY.ar.errors.uploadFailed,
        });
      }
    });
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open: boolean) => !open && onClose()}>
      <DialogContent className="sm:max-w-md bg-white rounded-2xl p-6 space-y-4">
        <DialogHeader className="text-right">
          <DialogTitle className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <FileUp className="w-5 h-5 text-amber-600" />
            <span>{STORAGE_COPY.ar.patientUploadTitle}</span>
          </DialogTitle>
          <DialogDescription className="text-xs text-slate-500 leading-relaxed">
            {STORAGE_COPY.ar.patientUploadSubtitle}
          </DialogDescription>
        </DialogHeader>

        {feedback && (
          <div
            className={`p-3 rounded-xl text-xs flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                : 'bg-red-50 border border-red-200 text-red-800'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle className="w-4 h-4 shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5 text-right">
            <label className="block text-xs font-semibold text-slate-700">
              {STORAGE_COPY.ar.categoryLabel}
            </label>
            <div className="relative">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                className="w-full h-10 pr-3 pl-8 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-600 appearance-none font-sans"
              >
                {PATIENT_ALLOWED_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {STORAGE_COPY.ar.categories[cat] || cat}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-slate-400 absolute left-3 top-3 pointer-events-none" />
            </div>
          </div>

          <div className="space-y-1.5 text-right">
            <label className="block text-xs font-semibold text-slate-700">
              الملف (PDF أو صورة) *
            </label>
            <FileDropzone
              selectedFile={selectedFile}
              onFileSelect={setSelectedFile}
              isUploading={isPending}
              disabled={isPending}
            />
          </div>

          <div className="space-y-1.5 text-right">
            <label className="block text-xs font-semibold text-slate-700">
              {STORAGE_COPY.ar.notesLabel}
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={STORAGE_COPY.ar.notesPlaceholder}
              rows={2}
              className="w-full p-2.5 rounded-xl bg-white border border-slate-300 text-xs text-slate-900 focus:outline-none focus:border-emerald-600 font-sans resize-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={isPending}
              className="text-xs h-9"
            >
              إلغاء
            </Button>
            <Button
              type="submit"
              variant="default"
              disabled={isPending || !selectedFile}
              className="text-xs h-9 font-bold gap-2"
            >
              {isPending ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{STORAGE_COPY.ar.uploadingButton}</span>
                </>
              ) : (
                <span>{STORAGE_COPY.ar.patientUploadButton}</span>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
