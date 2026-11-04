'use client';

import React, { useTransition, useState, useEffect } from 'react';
import { updateAppointmentStatusAction } from '@/actions/admin';
import {
  CheckCircle2,
  Loader2,
  Clock,
  XCircle,
  UserX,
  RotateCcw,
  Stethoscope,
  AlertCircle,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Props {
  appointmentId: string;
  currentStatus: string;
  onStatusChange?: (newStatus: string) => void;
  onError?: (error: string) => void;
}

export function AppointmentStatusBtn({ appointmentId, currentStatus, onStatusChange, onError }: Props) {
  const [isPending, startTransition] = useTransition();
  // Optimistic local status state
  const [localStatus, setLocalStatus] = useState(currentStatus);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setLocalStatus(currentStatus);
    setErrorMessage(null);
  }, [currentStatus]);

  const handleStatusTransition = (targetStatus: 'Checked In' | 'In Examination' | 'Closed') => {
    const previousStatus = localStatus;
    setErrorMessage(null);

    // 1. Optimistic update
    setLocalStatus(targetStatus);
    onStatusChange?.(targetStatus);

    startTransition(async () => {
      const res = await updateAppointmentStatusAction(appointmentId, targetStatus, undefined, previousStatus);
      if (!res.success) {
        const errorText = res.error || 'فشل تحديث حالة الموعد في ERPNext.';
        // Rollback on failure (Rule §1: Fail Loud)
        setLocalStatus(previousStatus);
        onStatusChange?.(previousStatus);
        setErrorMessage(errorText);
        onError?.(errorText);
      }
    });
  };

  const renderContent = () => {
    if (localStatus === 'Closed') {
      return (
        <Badge variant="outline" className="text-xs px-3 py-1 rounded-lg border-slate-300 text-slate-600 bg-slate-50 gap-1.5 font-medium">
          <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
          <span>مكتمل</span>
        </Badge>
      );
    }

    if (localStatus === 'Cancelled') {
      return (
        <Badge variant="outline" className="text-xs px-3 py-1 rounded-lg border-red-200 text-red-600 bg-red-50/60 gap-1.5 font-medium">
          <XCircle className="w-3.5 h-3.5 text-red-500" />
          <span>ملغي</span>
        </Badge>
      );
    }

    if (localStatus === 'No-Show') {
      return (
        <Badge variant="outline" className="text-xs px-3 py-1 rounded-lg border-rose-200 text-rose-700 bg-rose-50 gap-1.5 font-medium">
          <UserX className="w-3.5 h-3.5 text-rose-500" />
          <span>غياب (لم يحضر)</span>
        </Badge>
      );
    }

    if (localStatus === 'Rescheduled') {
      return (
        <Badge variant="outline" className="text-xs px-3 py-1 rounded-lg border-indigo-200 text-indigo-700 bg-indigo-50 gap-1.5 font-medium">
          <RotateCcw className="w-3.5 h-3.5 text-indigo-500" />
          <span>معاد جدولته</span>
        </Badge>
      );
    }

    // Stage 3: Inside Examination Room -> Next action is Finish Examination (Closed)
    if (localStatus === 'In Examination') {
      return (
        <Button
          variant="secondary"
          size="sm"
          disabled={isPending}
          onClick={() => handleStatusTransition('Closed')}
          className="gap-2 text-xs h-9 px-3.5 rounded-xl border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 font-semibold transition-all cursor-pointer"
          title="إنهاء الكشف وإغلاق الموعد"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />}
          <span>إنهاء الكشف</span>
        </Button>
      );
    }

    // Stage 2: In Waiting Room (Checked In) -> Next action is Admit to Examination (In Examination)
    if (localStatus === 'Checked In') {
      return (
        <Button
          variant="secondary"
          size="sm"
          disabled={isPending}
          onClick={() => handleStatusTransition('In Examination')}
          className="gap-2 text-xs h-9 px-3.5 rounded-xl border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 font-semibold transition-all cursor-pointer"
          title="إدخال المريض إلى غرفة الكشف مع الطبيب"
        >
          {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />}
          <span>إدخال للكشف</span>
        </Button>
      );
    }

    // Stage 1: Scheduled / Open -> Next action is Reception Check-In (Checked In)
    return (
      <Button
        variant="default"
        size="sm"
        disabled={isPending}
        onClick={() => handleStatusTransition('Checked In')}
        className="gap-2 text-xs h-9 px-3.5 rounded-xl font-semibold shadow-xs transition-all cursor-pointer"
        title="تسجيل حضور المريض في صالة الانتظار"
      >
        {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
        <span>تسجيل الحضور</span>
      </Button>
    );
  };

  return (
    <div className="inline-flex flex-col items-start gap-1">
      {renderContent()}
      {errorMessage && (
        <div
          role="alert"
          className="flex items-center gap-1.5 text-[11px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2.5 py-1 rounded-lg mt-0.5 max-w-[240px] shadow-2xs animate-in fade-in slide-in-from-top-1"
        >
          <AlertCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          <span className="truncate" title={errorMessage}>
            {errorMessage}
          </span>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-800 ml-auto cursor-pointer shrink-0"
            title="إخفاء"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}
