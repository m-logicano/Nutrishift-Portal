'use client';

import React, { useTransition } from 'react';
import { approveDocumentAction } from '@/actions/admin';
import { Check, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface Props {
  documentId: string;
  patientId: string;
}

export function ApproveDocumentBtn({ documentId, patientId }: Props) {
  const [isPending, startTransition] = useTransition();

  return (
    <Button
      variant="default"
      size="sm"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          await approveDocumentAction(documentId, patientId);
        });
      }}
      className="w-full gap-1.5 text-xs h-8 font-medium shadow-xs"
    >
      {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
      <span>اعتماد وإشعار المريض</span>
    </Button>
  );
}
