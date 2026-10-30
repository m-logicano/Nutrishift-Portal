'use client';

import React, { useTransition } from 'react';
import { updateAppointmentStatusAction } from '@/actions/admin';
import { CheckCircle2, Loader2, Clock, XCircle, UserX, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Props {
  appointmentId: string;
  currentStatus: string;
}

export function AppointmentStatusBtn({ appointmentId, currentStatus }: Props) {
  const [isPending, startTransition] = useTransition();

  if (currentStatus === 'Closed') {
    return (
      <Badge variant="outline" className="text-xs border-slate-300 text-slate-500 bg-slate-50 gap-1">
        <CheckCircle2 className="w-3 h-3 text-slate-400" />
        <span>مكتمل</span>
      </Badge>
    );
  }

  if (currentStatus === 'Cancelled') {
    return (
      <Badge variant="outline" className="text-xs border-red-200 text-red-600 bg-red-50/60 gap-1">
        <XCircle className="w-3 h-3 text-red-500" />
        <span>ملغي</span>
      </Badge>
    );
  }

  if (currentStatus === 'No-Show') {
    return (
      <Badge variant="outline" className="text-xs border-rose-200 text-rose-700 bg-rose-50 gap-1">
        <UserX className="w-3 h-3 text-rose-500" />
        <span>غياب (لم يحضر)</span>
      </Badge>
    );
  }

  if (currentStatus === 'Rescheduled') {
    return (
      <Badge variant="outline" className="text-xs border-indigo-200 text-indigo-700 bg-indigo-50 gap-1">
        <RotateCcw className="w-3 h-3 text-indigo-500" />
        <span>معاد جدولته</span>
      </Badge>
    );
  }

  if (currentStatus === 'Checked In') {
    return (
      <Button
        variant="secondary"
        size="sm"
        disabled={isPending}
        onClick={() => {
          startTransition(async () => {
            await updateAppointmentStatusAction(appointmentId, 'Closed');
          });
        }}
        className="gap-1.5 text-xs h-8 border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
      >
        {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
        <span>تم الحضور (إنهاء)</span>
      </Button>
    );
  }

  return (
    <Button
      variant="default"
      size="sm"
      disabled={isPending}
      onClick={() => {
        startTransition(async () => {
          await updateAppointmentStatusAction(appointmentId, 'Checked In');
        });
      }}
      className="gap-1.5 text-xs h-8 font-medium"
    >
      {isPending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Clock className="w-3.5 h-3.5" />}
      <span>تسجيل الحضور</span>
    </Button>
  );
}
