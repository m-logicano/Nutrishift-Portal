'use client';

import React, { useState, useTransition } from 'react';
import { updateDocumentStatusAction } from '@/actions/storage';
import { Check, Loader2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  documentId: string;
  patientId: string;
}

export function ApproveDocumentBtn({ documentId, patientId }: Props) {
  const [isPending, startTransition] = useTransition();
  const [doneStatus, setDoneStatus] = useState<'approved' | 'rejected' | null>(null);

  if (doneStatus === 'approved') {
    return <span className="text-xs text-emerald-700 font-semibold">✓ تم الاعتماد</span>;
  }
  if (doneStatus === 'rejected') {
    return <span className="text-xs text-red-700 font-semibold">✗ تم الرفض</span>;
  }

  return (
    <div className="flex items-center gap-1.5">
      <Button
        variant="default"
        size="sm"
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            const res = await updateDocumentStatusAction(documentId, patientId, 'approved');
            if (res.success) {
              setDoneStatus('approved');
            }
          });
        }}
        className="gap-1 text-xs h-7 px-2 font-medium shadow-xs"
        title="اعتماد المستند وإشعار المريض"
      >
        {isPending ? (
          <Loader2 className="w-3 h-3 animate-spin" />
        ) : (
          <Check className="w-3 h-3" />
        )}
        <span>اعتماد</span>
      </Button>

      <Button
        variant="outline"
        size="sm"
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            const res = await updateDocumentStatusAction(documentId, patientId, 'rejected');
            if (res.success) {
              setDoneStatus('rejected');
            }
          });
        }}
        className="gap-1 text-xs h-7 px-2 font-medium border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
        title="رفض المستند"
      >
        <X className="w-3 h-3" />
        <span>رفض</span>
      </Button>
    </div>
  );
}
