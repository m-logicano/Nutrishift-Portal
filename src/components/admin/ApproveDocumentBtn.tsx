'use client';

import React, { useState, useTransition } from 'react';
import { Check, Loader2, X } from 'lucide-react';
import { updateDocumentStatusAction } from '@/actions/storage';
import type { AdminUiLocale } from '@/config/locale';
import { getStorageCopy } from '@/copy/storage';
import { Button } from '@/components/ui/button';

export interface ApproveDocumentBtnProps {
  readonly documentId: string;
  readonly patientId: string;
  readonly locale?: AdminUiLocale;
  readonly onDecision?: (status: 'approved' | 'rejected') => void;
}

export function ApproveDocumentBtn({
  documentId,
  patientId,
  locale = 'ar',
  onDecision,
}: ApproveDocumentBtnProps): React.ReactElement {
  const [isPending, startTransition] = useTransition();
  const [doneStatus, setDoneStatus] = useState<'approved' | 'rejected' | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const copy = getStorageCopy(locale);

  if (doneStatus === 'approved') {
    return (
      <span className="text-xs text-emerald-700 font-semibold">{copy.approvedBadgeLabel}</span>
    );
  }
  if (doneStatus === 'rejected') {
    return <span className="text-xs text-red-700 font-semibold">{copy.rejectedBadgeLabel}</span>;
  }

  const handleDecision = (nextStatus: 'approved' | 'rejected'): void => {
    setErrorMessage(null);
    startTransition(async () => {
      const res = await updateDocumentStatusAction(documentId, patientId, nextStatus);
      if (res.success) {
        setDoneStatus(nextStatus);
        onDecision?.(nextStatus);
        return;
      }
      setErrorMessage(res.error || copy.errors.statusUpdateFailed);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex items-center gap-1.5">
        <Button
          variant="default"
          size="sm"
          disabled={isPending}
          onClick={() => handleDecision('approved')}
          className="gap-1 text-xs h-7 px-2 font-medium shadow-xs"
          title={copy.actionApproveTitle}
        >
          {isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
          <span>{copy.actionApprove}</span>
        </Button>

        <Button
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => handleDecision('rejected')}
          className="gap-1 text-xs h-7 px-2 font-medium border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
          title={copy.actionRejectTitle}
        >
          <X className="w-3 h-3" />
          <span>{copy.actionReject}</span>
        </Button>
      </div>
      {errorMessage && (
        <span className="text-[11px] text-red-600 font-medium" role="alert">
          {errorMessage}
        </span>
      )}
    </div>
  );
}
