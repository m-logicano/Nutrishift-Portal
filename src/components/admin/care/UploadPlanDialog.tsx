'use client';

import React, { useState, useTransition } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { AlertCircle, CheckCircle, FileText, Loader2, Lock, UserCheck } from 'lucide-react';
import { PatientSearchCombobox, type SelectedPatient } from '@/components/admin/PatientSearchCombobox';
import { FileDropzone } from '@/components/storage/FileDropzone';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { uploadClinicPlanAction } from '@/actions/clinic-plans';
import type { ClinicNutritionPlan } from '@/modules/care/domain/clinic-plans.types';

export interface UploadPlanDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultPatient?: {
    patientId: string;
    patientName: string;
    patientPhone?: string;
  } | null;
  taskId?: string | null;
  onSuccess?: (plan: ClinicNutritionPlan, taskId?: string) => void;
}

interface UploadPlanFormProps {
  defaultPatient?: {
    patientId: string;
    patientName: string;
    patientPhone?: string;
  } | null;
  taskId?: string | null;
  onClose: () => void;
  onSuccess?: (plan: ClinicNutritionPlan, taskId?: string) => void;
}

function UploadPlanForm({
  defaultPatient,
  taskId,
  onClose,
  onSuccess,
}: UploadPlanFormProps) {
  const { locale } = useSafeLocale();
  const careCopy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;
  const copy = careCopy.clinic.plans.uploadModal;

  const [selectedPatient, setSelectedPatient] = useState<SelectedPatient | null>(() => {
    if (defaultPatient) {
      return {
        patientId: defaultPatient.patientId,
        patientName: defaultPatient.patientName,
        email: '',
        phone: defaultPatient.patientPhone || '',
      };
    }
    return null;
  });
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [notes, setNotes] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const activePatientId = defaultPatient?.patientId || selectedPatient?.patientId || '';
  const activePatientName = defaultPatient?.patientName || selectedPatient?.patientName || '';
  const isLockedPatient = Boolean(defaultPatient?.patientId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!activePatientId) {
      setErrorMessage(copy.errors.patientRequired);
      return;
    }

    if (!selectedFile) {
      setErrorMessage(copy.errors.fileRequired);
      return;
    }

    const formData = new FormData();
    formData.append('file', selectedFile);
    formData.append('patientId', activePatientId);
    if (activePatientName) {
      formData.append('patientName', activePatientName);
    }
    if (notes.trim()) {
      formData.append('notes', notes.trim());
    }
    if (taskId) {
      formData.append('taskId', taskId);
    }

    startTransition(async () => {
      const res = await uploadClinicPlanAction(formData);

      if (res.success && res.data) {
        onSuccess?.(res.data, taskId || undefined);
        onClose();
      } else {
        setErrorMessage(res.error || copy.errors.uploadFailed);
      }
    });
  };

  return (
    <form onSubmit={handleSubmit} className="p-6 space-y-5">
      {errorMessage && (
        <div
          role="alert"
          className="p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 bg-rose-50 border border-rose-200 text-rose-800"
        >
          <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Patient Selection / Locked Card */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-slate-700 block">
          {copy.patientLabel} <span className="text-rose-500">*</span>
        </label>

        {isLockedPatient ? (
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
              <div className="min-w-0">
                <div className="font-bold text-sm text-slate-900 truncate">
                  {activePatientName}
                </div>
                <div className="text-xs text-slate-500 font-mono">
                  {activePatientId} {defaultPatient?.patientPhone ? `• ${defaultPatient.patientPhone}` : ''}
                </div>
              </div>
            </div>
            <Badge variant="outline" className="text-[10px] bg-slate-100 text-slate-600 border-slate-200 gap-1 shrink-0">
              <Lock className="w-3 h-3 text-slate-400" />
              <span>{copy.lockedPatientNotice}</span>
            </Badge>
          </div>
        ) : (
          <PatientSearchCombobox
            selectedPatient={selectedPatient}
            onSelect={(p: SelectedPatient | null) => {
              setSelectedPatient(p);
              setErrorMessage(null);
            }}
          />
        )}
      </div>

      {/* File Dropzone */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-slate-700 block">
          {copy.fileLabel} <span className="text-rose-500">*</span>
        </label>
        <FileDropzone
          onFileSelect={(file) => {
            setSelectedFile(file);
            setErrorMessage(null);
          }}
          selectedFile={selectedFile}
          disabled={isPending}
          isUploading={isPending}
        />
      </div>

      {/* Clinical Notes Textarea */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-slate-700 block">
          {copy.notesLabel}
        </label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={copy.notesPlaceholder}
          rows={3}
          maxLength={1000}
          disabled={isPending}
          className="text-xs resize-none bg-slate-50/50 focus:bg-white border-slate-200"
        />
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClose}
          disabled={isPending}
          className="text-xs text-slate-700 border-slate-200 hover:bg-slate-50"
        >
          {copy.cancelBtn}
        </Button>
        <Button
          type="submit"
          size="sm"
          disabled={isPending}
          className="text-xs font-bold bg-[#1C3B2B] hover:bg-[#142a1f] text-white gap-2 shadow-xs"
        >
          {isPending ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              <span>{copy.uploading}</span>
            </>
          ) : (
            <>
              <CheckCircle className="w-3.5 h-3.5" />
              <span>{copy.submitBtn}</span>
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export function UploadPlanDialog({
  open,
  onOpenChange,
  defaultPatient,
  taskId,
  onSuccess,
}: UploadPlanDialogProps) {
  const { locale } = useSafeLocale();
  const careCopy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;
  const copy = careCopy.clinic.plans.uploadModal;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-0 overflow-hidden bg-white border-slate-200">
        <DialogHeader className="p-6 pb-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200/60 flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-slate-900">
                {copy.title}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 mt-0.5">
                {copy.subtitle}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        {open && (
          <UploadPlanForm
            defaultPatient={defaultPatient}
            taskId={taskId}
            onClose={() => onOpenChange(false)}
            onSuccess={onSuccess}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
