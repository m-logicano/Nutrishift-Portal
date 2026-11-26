'use client';

import React, { useState, useTransition } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, AlertCircle, Loader2, Sparkles } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import type { AssessmentProfileDiffPreview } from '@/modules/assessments/application/get-assessment-profile-diff.action';

interface AssessmentProfileDiffDialogProps {
  isOpen: boolean;
  onClose: () => void;
  diffPreview: AssessmentProfileDiffPreview | null;
  onApproveSuccess: () => void;
  onApproveAction: (input: {
    assessmentId: string;
    patientId: string;
    expectedVersion: number;
    staffNotes?: string;
  }) => Promise<{ success: boolean; error?: string }>;
  locale?: AdminUiLocale;
}

export function AssessmentProfileDiffDialog({
  isOpen,
  onClose,
  diffPreview,
  onApproveSuccess,
  onApproveAction,
  locale = 'ar',
}: AssessmentProfileDiffDialogProps) {
  const copy = (locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr).profileDiff;
  const isAr = locale !== 'en';

  const [isPending, startTransition] = useTransition();
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!diffPreview) return null;

  const handleApprove = () => {
    setErrorMessage(null);
    startTransition(async () => {
      try {
        const res = await onApproveAction({
          assessmentId: diffPreview.assessmentId,
          patientId: diffPreview.patientId,
          expectedVersion: diffPreview.currentVersion,
        });

        if (res.success) {
          onApproveSuccess();
          onClose();
        } else {
          setErrorMessage(res.error || copy.syncError);
        }
      } catch (err: unknown) {
        setErrorMessage(err instanceof Error ? err.message : copy.syncError);
      }
    });
  };

  const renderValue = (val: unknown) => {
    if (val === undefined || val === null || val === '') {
      return <span className="text-muted-foreground italic text-xs">{copy.emptyValue}</span>;
    }
    if (Array.isArray(val)) {
      return (
        <div className="flex flex-wrap gap-1">
          {val.map((item, idx) => (
            <Badge key={idx} variant="secondary" className="text-xs font-normal">
              {String(item)}
            </Badge>
          ))}
        </div>
      );
    }
    if (typeof val === 'boolean') {
      return (
        <Badge variant={val ? 'default' : 'outline'} className="text-xs">
          {val ? (isAr ? 'نعم' : 'Yes') : (isAr ? 'لا' : 'No')}
        </Badge>
      );
    }
    return <span className="text-sm font-medium">{String(val)}</span>;
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !isPending && !open && onClose()}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col p-6 overflow-hidden">
        <DialogHeader className="space-y-1">
          <div className="flex items-center justify-between">
            <DialogTitle className="text-lg font-bold flex items-center gap-2 text-[#1C3B2B] dark:text-emerald-400">
              <Sparkles className="w-5 h-5 text-[#C59B48]" />
              {copy.dialogTitle}
            </DialogTitle>
            <Badge variant="outline" className="text-xs px-2.5 py-0.5">
              {copy.changedFieldsCount.replace('{count}', String(diffPreview.totalChangedFields))}
            </Badge>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {copy.dialogDescription} • <span className="font-semibold">{diffPreview.patientName}</span> ({diffPreview.patientId})
          </DialogDescription>
        </DialogHeader>

        {errorMessage && (
          <div className="p-3 my-2 rounded-md bg-destructive/10 text-destructive text-sm flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto my-3 border rounded-lg divide-y">
          {diffPreview.diffs.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm">
              {copy.noChanges}
            </div>
          ) : (
            diffPreview.diffs.map((diff) => (
              <div
                key={diff.fieldKey}
                className={`p-3 text-sm flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                  diff.hasChanged
                    ? 'bg-emerald-50/60 dark:bg-emerald-950/20'
                    : 'bg-background'
                }`}
              >
                <div className="md:w-1/3">
                  <div className="font-semibold text-xs md:text-sm text-foreground">
                    {isAr ? diff.labelAr : diff.labelEn}
                  </div>
                  <div className="text-[11px] text-muted-foreground uppercase tracking-wider">
                    {diff.section}
                  </div>
                </div>

                <div className="flex-1 grid grid-cols-2 gap-3 items-center">
                  <div className="p-2 rounded bg-muted/40 border border-muted/80 text-xs">
                    <div className="text-[10px] text-muted-foreground mb-0.5 font-medium">
                      {copy.currentValue}
                    </div>
                    {renderValue(diff.currentValue)}
                  </div>

                  <div className="p-2 rounded bg-emerald-100/70 dark:bg-emerald-900/30 border border-emerald-300/60 dark:border-emerald-700/60 text-xs">
                    <div className="text-[10px] text-emerald-800 dark:text-emerald-300 mb-0.5 font-medium flex items-center gap-1">
                      {copy.proposedValue}
                      {diff.hasChanged && <span className="text-[9px] bg-emerald-600 text-white rounded px-1">NEW</span>}
                    </div>
                    {renderValue(diff.proposedValue)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <DialogFooter className="flex items-center justify-end gap-2 pt-2 border-t">
          <Button variant="outline" onClick={onClose} disabled={isPending}>
            {copy.cancelBtn}
          </Button>
          <Button
            onClick={handleApprove}
            disabled={isPending}
            className="bg-[#1C3B2B] hover:bg-[#152e22] text-white flex items-center gap-2"
          >
            {isPending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                {copy.approvingBtn}
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                {copy.approveAndSyncBtn}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
