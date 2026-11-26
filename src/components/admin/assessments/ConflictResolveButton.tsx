'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShieldAlert } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { assessmentsCopyAr } from '@/copy/assessments.ar';
import { assessmentsCopyEn } from '@/copy/assessments.en';
import { ConflictResolutionDialog } from './ConflictResolutionDialog';

export interface ConflictResolveButtonProps {
  readonly assessmentId: string;
  readonly conflictReason?: string | null;
  readonly patientName?: string | null;
  readonly patientPhone?: string | null;
  readonly locale?: AdminUiLocale;
}

export function ConflictResolveButton({
  assessmentId,
  conflictReason,
  patientName,
  patientPhone,
  locale = 'ar',
}: ConflictResolveButtonProps): React.ReactElement {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const copy = locale === 'en' ? assessmentsCopyEn : assessmentsCopyAr;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs transition shadow-2xs"
      >
        <ShieldAlert className="w-3.5 h-3.5" />
        <span>{copy.review.resolveConflictButton}</span>
      </button>

      <ConflictResolutionDialog
        isOpen={open}
        onClose={() => setOpen(false)}
        assessmentId={assessmentId}
        conflictReason={conflictReason || undefined}
        patientName={patientName || undefined}
        phone={patientPhone || undefined}
        locale={locale}
        onResolved={() => {
          setOpen(false);
          router.refresh();
        }}
      />
    </>
  );
}
