'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RefreshCw } from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { Button } from '@/components/ui/button';

export interface PatientProfileRefreshButtonProps {
  readonly patientId: string;
  readonly locale?: AdminUiLocale;
}

interface SyncStateEventDetail {
  readonly patientId: string;
  readonly isSyncing: boolean;
}

/**
 * Compact header-bar button triggering both Next.js RSC refresh (header/profile)
 * and PatientProfileWorkspace background section re-hydration.
 */
export function PatientProfileRefreshButton({
  patientId,
  locale = 'ar',
}: PatientProfileRefreshButtonProps): React.ReactElement {
  const router = useRouter();
  const [isSyncing, setIsSyncing] = useState(false);
  const navCopy = getPatientProfileCopy(locale).navigation;

  useEffect(() => {
    const handleSyncState = (event: Event): void => {
      const detail = (event as CustomEvent<SyncStateEventDetail>).detail;
      if (detail && detail.patientId === patientId) {
        setIsSyncing(detail.isSyncing);
      }
    };

    window.addEventListener(PATIENT_PROFILE_CONFIG.events.syncStateChanged, handleSyncState);
    return () => {
      window.removeEventListener(PATIENT_PROFILE_CONFIG.events.syncStateChanged, handleSyncState);
    };
  }, [patientId]);

  const handleClick = (): void => {
    setIsSyncing(true);
    router.refresh();
    window.dispatchEvent(
      new CustomEvent(PATIENT_PROFILE_CONFIG.events.refreshRequested, {
        detail: { patientId },
      })
    );
  };

  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={isSyncing}
      onClick={handleClick}
      title={navCopy.refreshData}
      className="h-9 px-3 rounded-xl bg-white border-slate-200/90 text-slate-700 hover:bg-emerald-50 hover:text-[#1C3B2B] hover:border-emerald-200 text-xs font-bold gap-1.5 shrink-0 cursor-pointer shadow-2xs"
    >
      <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-emerald-700' : ''}`} />
      <span>{isSyncing ? navCopy.refreshingData : navCopy.refreshData}</span>
    </Button>
  );
}
