'use client';

import React, { useState } from 'react';
import { AlertTriangle, Loader2, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { WORKFLOW_API_ROUTES } from '@/config/workflows';
import { WORKFLOWS_COPY_AR } from '@/copy/workflows.ar';
import { WORKFLOWS_COPY_EN } from '@/copy/workflows.en';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';

export interface DeleteWorkflowTarget {
  readonly id: string;
  readonly name: string;
}

interface DeleteWorkflowDialogProps {
  readonly workflow: DeleteWorkflowTarget | null;
  readonly onClose: () => void;
  readonly onDeleted: (workflowId: string) => void;
}

/**
 * Confirmation modal for soft-deleting a workflow definition.
 * Surfaces HTTP 409 in-flight execution errors inline without closing the dialog.
 */
export function DeleteWorkflowDialog({
  workflow,
  onClose,
  onDeleted,
}: DeleteWorkflowDialogProps): React.ReactElement {
  const { locale } = useSafeLocale();
  const uiLocale: 'ar' | 'en' = locale === 'en' ? 'en' : 'ar';
  const copy = uiLocale === 'en' ? WORKFLOWS_COPY_EN : WORKFLOWS_COPY_AR;
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleClose = () => {
    if (isDeleting) return;
    setErrorMessage(null);
    onClose();
  };

  const handleConfirm = async () => {
    if (!workflow) return;
    setIsDeleting(true);
    setErrorMessage(null);
    try {
      const res = await fetch(WORKFLOW_API_ROUTES.definitionById(workflow.id), {
        method: 'DELETE',
      });
      const payload = (await res.json()) as { error?: string; inFlightCount?: number };
      if (!res.ok) {
        throw new Error(payload.error || copy.deleteDialog.deleteError);
      }
      setErrorMessage(null);
      onDeleted(workflow.id);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : copy.deleteDialog.deleteError);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={Boolean(workflow)} onOpenChange={(nextOpen) => (!nextOpen ? handleClose() : undefined)}>
      <DialogContent
        dir={uiLocale === 'ar' ? 'rtl' : 'ltr'}
        className="max-w-md rounded-[24px] border-rose-200/80 bg-white p-6"
      >
        <DialogHeader className={uiLocale === 'ar' ? 'sm:text-right' : 'sm:text-left'}>
          <div className="mb-1 flex items-center gap-2 text-rose-700">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50">
              <Trash2 className="h-4 w-4 text-rose-600" />
            </div>
            <DialogTitle className="text-lg font-bold text-slate-900">
              {copy.deleteDialog.title}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs leading-relaxed text-slate-600">
            {copy.deleteDialog.description}
          </DialogDescription>
        </DialogHeader>

        {workflow && (
          <div className="rounded-xl border border-[#E5E2DC] bg-[#F9F8F6] p-3 text-xs text-slate-700">
            <span className="text-slate-500">{copy.deleteDialog.confirmPrompt} </span>
            <span className="font-bold text-[#1C3B2B]">{workflow.name}</span>
          </div>
        )}

        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span>{copy.deleteDialog.warningInFlight}</span>
        </div>

        {errorMessage && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {errorMessage}
          </div>
        )}

        <DialogFooter className="gap-2 pt-1">
          <Button
            type="button"
            variant="outline"
            onClick={handleClose}
            disabled={isDeleting}
            className="border-[#D8D3C8] text-slate-700"
          >
            {copy.deleteDialog.cancelButton}
          </Button>
          <Button
            type="button"
            onClick={handleConfirm}
            disabled={isDeleting}
            className="bg-rose-600 text-white hover:bg-rose-700"
          >
            {isDeleting && <Loader2 className="me-1.5 h-3.5 w-3.5 animate-spin" />}
            {isDeleting ? copy.deleteDialog.deleting : copy.deleteDialog.confirmButton}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
