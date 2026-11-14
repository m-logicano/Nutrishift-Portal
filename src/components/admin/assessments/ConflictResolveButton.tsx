'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { ConflictResolutionDialog } from './ConflictResolutionDialog';

export interface ConflictResolveButtonProps {
  readonly assessmentId: string;
  readonly conflictReason?: string | null;
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
}

export function ConflictResolveButton({
  assessmentId,
  conflictReason,
  patientName,
  patientPhone,
}: ConflictResolveButtonProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  const router = useRouter();

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs transition"
      >
        <ShieldAlert className="w-3.5 h-3.5" />
        <span>{assessmentsCopyAr.review.resolveConflictButton}</span>
      </button>

      <ConflictResolutionDialog
        isOpen={open}
        onClose={() => setOpen(false)}
        assessmentId={assessmentId}
        conflictReason={conflictReason || undefined}
        patientName={patientName || undefined}
        phone={patientPhone || undefined}
        onResolved={() => {
          setOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}
