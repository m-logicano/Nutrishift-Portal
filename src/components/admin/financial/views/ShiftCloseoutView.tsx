'use client';

import React from 'react';
import { DailyShiftCloseoutView } from '../DailyShiftCloseoutView';
import type { ShiftCloseoutSummary } from '@/modules/admin/financial-types';

export interface ShiftCloseoutViewProps {
  summary: ShiftCloseoutSummary;
  staffName?: string;
  branchName?: string;
  onCloseoutSuccess?: () => void;
}

export function ShiftCloseoutView({
  summary,
  staffName,
  onCloseoutSuccess = () => {},
}: ShiftCloseoutViewProps) {
  return (
    <div className="space-y-4" dir="rtl">
      <DailyShiftCloseoutView
        summary={summary}
        staffName={staffName}
        onCloseoutSuccess={onCloseoutSuccess}
      />
    </div>
  );
}
