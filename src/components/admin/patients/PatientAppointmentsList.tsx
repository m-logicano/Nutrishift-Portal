'use client';

import React, { useState } from 'react';
import { CalendarDays, Clock } from 'lucide-react';
import type { AppointmentDoc } from '@/lib/erpnext/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatTime12h } from '@/lib/formatters/time';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { AppointmentAssessmentsTrigger } from '@/components/assessments/AppointmentAssessmentsTrigger';
import { AppointmentAssessmentsModal } from '@/components/assessments/AppointmentAssessmentsModal';
import type {
  AppointmentAssessmentDispatch,
  AppointmentAssessmentSummary,
} from '@/modules/assessments/domain/assessment.types';

const APPOINTMENT_STATUS_STYLES: Readonly<Record<string, { label: string; className: string }>> = {
  Scheduled: {
    label: 'مجدول',
    className: 'text-xs bg-blue-50 text-blue-700 border-blue-200',
  },
  'Checked In': {
    label: 'تم الحضور',
    className: 'text-xs bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  Closed: {
    label: 'مكتمل',
    className: 'text-xs bg-slate-100 text-slate-600 border-slate-200',
  },
  Cancelled: {
    label: 'ملغي',
    className: 'text-xs bg-red-50 text-red-600 border-red-200',
  },
  'No-Show': {
    label: 'غياب (No-Show)',
    className: 'text-xs bg-rose-50 text-rose-700 border-rose-200',
  },
  Rescheduled: {
    label: 'معاد جدولته',
    className: 'text-xs bg-indigo-50 text-indigo-700 border-indigo-200',
  },
};

export interface PatientAppointmentsListProps {
  readonly appointments: readonly AppointmentDoc[];
  readonly patientId?: string;
  readonly patientName?: string;
  readonly patientPhone?: string;
  readonly dispatchesByAppointment?: Readonly<Record<string, AppointmentAssessmentDispatch>>;
  readonly summariesByAppointment?: Readonly<Record<string, AppointmentAssessmentSummary>>;
}

function renderStatusBadge(status: string): React.ReactElement {
  const style = APPOINTMENT_STATUS_STYLES[status];
  if (style) {
    return (
      <Badge variant="outline" className={style.className}>
        {style.label}
      </Badge>
    );
  }
  return (
    <Badge variant="outline" className="text-xs bg-slate-50 text-slate-700 border-slate-200">
      {status}
    </Badge>
  );
}

export function PatientAppointmentsList({
  appointments,
  summariesByAppointment,
}: PatientAppointmentsListProps): React.ReactElement {
  const [selectedApptId, setSelectedApptId] = useState<string | null>(null);

  return (
    <Card className="rounded-2xl border-slate-200/80 shadow-xs">
      <CardHeader className="flex flex-row items-center justify-between py-4 px-6 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <CalendarDays className="w-5 h-5 text-emerald-600" />
          <CardTitle className="text-base font-bold text-slate-900">سجل المواعيد والزيارات</CardTitle>
        </div>
        <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 px-2.5 py-0.5 rounded-full">
          {appointments.length} موعد
        </span>
      </CardHeader>
      <CardContent className="p-6">
        {appointments.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-sm">لا توجد مواعيد مسجلة لهذا المريض حتى الآن.</div>
        ) : (
          <div className="space-y-3">
            {appointments.map((appt) => (
              <div
                key={appt.name}
                className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-slate-100 hover:border-slate-200 hover:bg-slate-50/50 transition-all gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-slate-900">
                      {appt.appointment_type || 'كشف عيادة'}
                    </span>
                    <span className="text-xs font-mono text-slate-400">({appt.name})</span>
                    <span className="text-xs text-slate-500 font-medium">
                      • {formatDateDDMMYYYY(appt.appointment_date)}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1 text-emerald-700 font-medium">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                      {formatTime12h(appt.appointment_time || appt.encounter_time, { locale: 'ar' })}
                    </span>
                    <span>•</span>
                    <span>{appt.practitioner_name || 'طبيب استشاري'}</span>
                    {appt.notes && <span>• {appt.notes}</span>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <AppointmentAssessmentsTrigger
                    appointmentId={appt.name}
                    summary={summariesByAppointment?.[appt.name]}
                    onClick={() => setSelectedApptId(appt.name)}
                    locale="ar"
                  />
                  {renderStatusBadge(appt.status)}
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      {selectedApptId && (
        <AppointmentAssessmentsModal
          appointmentId={selectedApptId}
          isOpen={Boolean(selectedApptId)}
          onClose={() => setSelectedApptId(null)}
          locale="ar"
        />
      )}
    </Card>
  );
}
