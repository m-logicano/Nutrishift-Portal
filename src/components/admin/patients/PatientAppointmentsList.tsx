'use client';

import React, { useState } from 'react';
import { CalendarDays, Clock, Stethoscope } from 'lucide-react';
import type { AppointmentDoc } from '@/lib/erpnext/types';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import type { PatientProfileCopy } from '@/copy/patient-profile.en';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatTime12h } from '@/lib/formatters/time';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { AppointmentDataDropdown } from '@/components/admin/appointments/AppointmentDataDropdown';
import {
  PatientWorkflowsModal,
  type PatientWorkflowsModalTarget,
} from '@/components/workflows/PatientWorkflowsModal';
import type { AppointmentWorkflowSummary } from '@/lib/workflows/patient-workflows.service';
import { PatientInBodyCaptureModal } from '@/components/admin/patients/inbody/PatientInBodyCaptureModal';
import { AppointmentAssessmentsModal } from '@/components/assessments/AppointmentAssessmentsModal';
import { AppointmentVitalsModal } from '@/components/vitals/AppointmentVitalsModal';
import type { AppointmentVitalsModalTarget } from '../../../../specs/092-patient-vitals-modal/contracts/appointment-vitals.contract';
import type {
  AppointmentAssessmentDispatch,
  AppointmentAssessmentSummary,
} from '@/modules/assessments/domain/assessment.types';

export interface PatientAppointmentsListProps {
  readonly appointments: readonly AppointmentDoc[];
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly patientName?: string;
  readonly patientPhone?: string;
  readonly dispatchesByAppointment?: Readonly<Record<string, AppointmentAssessmentDispatch>>;
  readonly summariesByAppointment?: Readonly<Record<string, AppointmentAssessmentSummary>>;
  readonly workflowSummariesByAppointment?: Readonly<Record<string, AppointmentWorkflowSummary>>;
}

function renderStatusBadge(
  status: string,
  statuses: PatientProfileCopy['appointments']['statuses']
): React.ReactElement {
  const stylesMap = PATIENT_PROFILE_CONFIG.appointmentStatusStyles as Readonly<Record<string, string>>;
  const toneClass = stylesMap[status] ?? PATIENT_PROFILE_CONFIG.defaultBadgeStyle;
  const label = statuses[status] ?? status;

  return (
    <Badge variant="outline" className={`text-xs font-bold px-2.5 py-0.5 ${toneClass}`}>
      {label}
    </Badge>
  );
}

/**
 * Upgraded patient appointments & visits timeline widget with clinical assessment triggers.
 */
export function PatientAppointmentsList({
  appointments,
  locale,
  patientId,
  patientName,
  summariesByAppointment,
  workflowSummariesByAppointment,
}: PatientAppointmentsListProps): React.ReactElement {
  const [selectedApptId, setSelectedApptId] = useState<string | null>(null);
  const [selectedWorkflowsTarget, setSelectedWorkflowsTarget] =
    useState<PatientWorkflowsModalTarget | null>(null);
  const [selectedVitalsTarget, setSelectedVitalsTarget] = useState<AppointmentVitalsModalTarget | null>(null);
  const [selectedInBodyTarget, setSelectedInBodyTarget] = useState<{
    patientId: string;
    appointmentId: string;
  } | null>(null);
  const [vitalsReturnTarget, setVitalsReturnTarget] = useState<AppointmentVitalsModalTarget | null>(null);
  const copy = getPatientProfileCopy(locale).appointments;

  const emitProfileRefresh = (targetPatientId?: string): void => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(PATIENT_PROFILE_CONFIG.events.refreshRequested, {
          detail: { patientId: targetPatientId || patientId },
        })
      );
    }
  };

  return (
    <Card className="bg-white rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between py-4 px-6 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-[#1C3B2B] shrink-0">
            <CalendarDays className="w-4 h-4" />
          </div>
          <CardTitle className="text-sm font-extrabold text-slate-900">{copy.title}</CardTitle>
        </div>
        <Badge variant="outline" className="font-mono font-bold text-xs bg-white text-slate-700 border-slate-200">
          {copy.countBadge(appointments.length)}
        </Badge>
      </CardHeader>

      <CardContent className="p-5">
        {appointments.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2.5 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
            <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
              <CalendarDays className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">{copy.emptyTitle}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
              {copy.emptyDescription}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {appointments.map((appt) => {
              const visitDate = appt.appointment_date || appt.encounter_date;
              const visitTime = appt.appointment_time || appt.encounter_time;
              return (
                <div
                  key={appt.name}
                  className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl border border-slate-200/80 bg-white hover:border-emerald-300/80 hover:bg-emerald-50/20 transition-all gap-4"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    <div className="px-2.5 py-2 rounded-xl bg-[#F9F8F6] border border-slate-200/80 text-center shrink-0 min-w-[82px]">
                      <div className="text-[11px] font-mono font-black text-[#1C3B2B]">
                        {formatDateDDMMYYYY(visitDate)}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-700 mt-0.5 flex items-center justify-center gap-1">
                        <Clock className="w-3 h-3 shrink-0" />
                        <span>{formatTime12h(visitTime, { locale })}</span>
                      </div>
                    </div>

                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900">
                          {appt.appointment_type || copy.defaultType}
                        </span>
                        <span className="text-[11px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded border border-slate-200">
                          {appt.name}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                          <Stethoscope className="w-3.5 h-3.5 text-emerald-600" />
                          <span>{appt.practitioner_name || copy.defaultPractitioner}</span>
                        </span>
                        {appt.notes && (
                          <span className="text-slate-500 truncate max-w-md">• {appt.notes}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <AppointmentDataDropdown
                      appointmentId={appt.name}
                      patientId={patientId || appt.patient}
                      patientName={patientName || appt.patient_name || appt.patient}
                      appointmentDate={appt.appointment_date || ''}
                      doctorName={appt.practitioner_name || undefined}
                      assessmentSummary={summariesByAppointment?.[appt.name]}
                      workflowSummary={workflowSummariesByAppointment?.[appt.name]}
                      onOpenVitals={() =>
                        setSelectedVitalsTarget({
                          appointmentId: appt.name,
                          patientId: patientId || appt.patient,
                          patientName: patientName || appt.patient_name || appt.patient,
                          appointmentDate: appt.appointment_date || '',
                          doctorName: appt.practitioner_name || undefined,
                        })
                      }
                      onOpenInBody={() =>
                        setSelectedInBodyTarget({
                          patientId: patientId || appt.patient,
                          appointmentId: appt.name,
                        })
                      }
                      onOpenAssessments={() => setSelectedApptId(appt.name)}
                      onOpenWorkflows={() =>
                        setSelectedWorkflowsTarget({
                          appointmentId: appt.name,
                          patientId: patientId || appt.patient,
                          patientName: patientName || appt.patient_name || appt.patient,
                        })
                      }
                      locale={locale}
                    />
                    {renderStatusBadge(appt.status, copy.statuses)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>

      {selectedApptId && (
        <AppointmentAssessmentsModal
          appointmentId={selectedApptId}
          isOpen={Boolean(selectedApptId)}
          onClose={() => setSelectedApptId(null)}
          onSummaryUpdated={() => emitProfileRefresh()}
          locale={locale}
        />
      )}

      {selectedWorkflowsTarget && (
        <PatientWorkflowsModal
          target={selectedWorkflowsTarget}
          isOpen={Boolean(selectedWorkflowsTarget)}
          onClose={() => setSelectedWorkflowsTarget(null)}
          locale={locale}
        />
      )}

      {selectedVitalsTarget && (
        <AppointmentVitalsModal
          target={selectedVitalsTarget}
          isOpen={Boolean(selectedVitalsTarget)}
          onClose={() => setSelectedVitalsTarget(null)}
          onVitalsUpdated={() => emitProfileRefresh(selectedVitalsTarget.patientId)}
          locale={locale}
          onOpenInBody={() => {
            setVitalsReturnTarget(selectedVitalsTarget);
            setSelectedInBodyTarget({
              patientId: selectedVitalsTarget.patientId,
              appointmentId: selectedVitalsTarget.appointmentId,
            });
            setSelectedVitalsTarget(null);
          }}
        />
      )}

      {selectedInBodyTarget && (
        <PatientInBodyCaptureModal
          patientId={selectedInBodyTarget.patientId}
          appointmentId={selectedInBodyTarget.appointmentId}
          isOpen={Boolean(selectedInBodyTarget)}
          onClose={() => {
            setSelectedInBodyTarget(null);
            setVitalsReturnTarget(null);
          }}
          onSuccess={() => {
            emitProfileRefresh(selectedInBodyTarget.patientId);
            if (vitalsReturnTarget) {
              const target = vitalsReturnTarget;
              setSelectedInBodyTarget(null);
              setVitalsReturnTarget(null);
              setSelectedVitalsTarget(target);
            }
          }}
          onBack={
            vitalsReturnTarget
              ? () => {
                  const target = vitalsReturnTarget;
                  setSelectedInBodyTarget(null);
                  setVitalsReturnTarget(null);
                  setSelectedVitalsTarget(target);
                }
              : undefined
          }
          backLabel={locale === 'en' ? 'Back to Appointment Vitals' : 'رجوع لقياسات الموعد'}
          locale={locale}
        />
      )}
    </Card>
  );
}
