'use client';

import React from 'react';
import { CareSessionCard } from '@/components/admin/care/CareSessionCard';
import type {
  OnlineCareSession,
  CareSessionStatus,
} from '@/modules/care/domain/care-session.types';

interface Props {
  session: OnlineCareSession;
  onUpdateStatus?: (appointmentId: string, status: CareSessionStatus) => void;
}

export function OnlineCareSessionCard({ session, onUpdateStatus }: Props) {
  return (
    <CareSessionCard
      session={session}
      onUpdateStatus={(id, status) => onUpdateStatus?.(id, status)}
    />
  );
}
