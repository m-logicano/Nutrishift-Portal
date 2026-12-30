'use client';

import React, { useState } from 'react';
import { Activity, Plus } from 'lucide-react';
import type { VitalSignsDoc } from '@/lib/erpnext/types';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { PatientVitalSignsDialog } from '@/components/admin/care/PatientVitalSignsDialog';
import { isLowOxygenSaturation } from '@/modules/care/domain/vitals-classifier';
import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';

export interface PatientVitalsTableProps {
  readonly vitalSigns: readonly VitalSignsDoc[];
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly patientName?: string;
  readonly defaultAppointmentId?: string | null;
  readonly onVitalsSaved?: (record: VitalSignsRecord) => void;
}

/**
 * Reusable vital signs, abdominal circumferences, and medical telemetry table widget.
 */
export function PatientVitalsTable({
  vitalSigns,
  locale,
  patientId,
  patientName,
  defaultAppointmentId = null,
  onVitalsSaved,
}: PatientVitalsTableProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.vitals;
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  return (
    <>
      <Card className="bg-white rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
        <CardHeader className="flex flex-row items-center justify-between py-4 px-6 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-teal-50 border border-teal-100 flex items-center justify-center text-teal-700 shrink-0">
              <Activity className="w-4 h-4" />
            </div>
            <CardTitle className="text-sm font-extrabold text-slate-900">{copy.title}</CardTitle>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="text-xs font-mono font-bold bg-white text-slate-700 border-slate-200">
              {copy.countBadge(vitalSigns.length)}
            </Badge>
            <Button
              type="button"
              size="sm"
              onClick={() => setIsAddDialogOpen(true)}
              className="h-8 px-3.5 text-xs font-semibold bg-[#1C3B2B] hover:bg-[#152e22] text-white shadow-2xs flex items-center gap-1.5 rounded-xl cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#C59B48]" />
              <span>{copy.addVitalsBtn}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-5">
          {vitalSigns.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
                <Activity className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">{copy.emptyTitle}</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">{copy.emptyDescription}</p>
              <Button
                type="button"
                size="sm"
                onClick={() => setIsAddDialogOpen(true)}
                className="h-8 px-4 text-xs font-semibold bg-[#1C3B2B] hover:bg-[#152e22] text-white shadow-2xs inline-flex items-center gap-1.5 rounded-xl cursor-pointer mt-2"
              >
                <Plus className="w-3.5 h-3.5 text-[#C59B48]" />
                <span>{copy.emptyCta}</span>
              </Button>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200/80">
              <Table>
                <TableHeader className="bg-slate-50/90">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="text-start py-3 ps-4 font-extrabold text-xs text-slate-800">{copy.columns.date}</TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">{copy.columns.weight}</TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">{copy.columns.height}</TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">{copy.columns.bmi}</TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">{copy.columns.waistBreakdown}</TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">{copy.columns.medicalVitals}</TableHead>
                    <TableHead className="text-start py-3 pe-4 font-extrabold text-xs text-slate-800">{copy.columns.classification}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 font-mono">
                  {vitalSigns.map((v) => {
                    const hasUpper = v.upper_waist != null && String(v.upper_waist).trim() !== '';
                    const hasLower = v.lower_waist != null && String(v.lower_waist).trim() !== '';
                    const hasMid = v.mid_waist != null && String(v.mid_waist).trim() !== '';

                    const sbp = v.bp_systolic ? Number(v.bp_systolic) : null;
                    const dbp = v.bp_diastolic ? Number(v.bp_diastolic) : null;
                    const isHypertension = Boolean((sbp && sbp >= 140) || (dbp && dbp >= 90));

                    const spo2Num =
                      v.spo2 != null && String(v.spo2).trim() !== ''
                        ? Number(v.spo2)
                        : null;
                    const isLowSpo2 = isLowOxygenSaturation(spo2Num);
                    const hasMedical =
                      sbp || dbp || v.pulse || v.spo2 || v.respiratory_rate || v.temperature || v.rbs;

                    return (
                      <TableRow key={v.name} className="hover:bg-emerald-50/20">
                        <TableCell className="py-3 ps-4 text-slate-700 font-semibold">{formatDateDDMMYYYY(v.signs_date)}</TableCell>
                        <TableCell className="py-3 text-[#1C3B2B] font-black">{v.weight || '—'}</TableCell>
                        <TableCell className="py-3 text-slate-700">{v.height || '—'}</TableCell>
                        <TableCell className="py-3 text-teal-700 font-bold">{v.bmi ? v.bmi.toFixed(1) : '—'}</TableCell>
                        <TableCell className="py-3 text-xs text-slate-700">
                          {hasUpper || hasLower || hasMid ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold text-slate-800">
                                {locale === 'en' ? 'Mid: ' : 'متوسط: '}
                                <span className="text-[#C59B48] font-bold">{v.mid_waist || '—'}</span> {copy.cmUnit}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {locale === 'en' ? 'U: ' : 'علوي: '}{v.upper_waist || '—'} | {locale === 'en' ? 'L: ' : 'سفلي: '}{v.lower_waist || '—'} {copy.cmUnit}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell className="py-3 text-xs">
                          {hasMedical ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(sbp || dbp) && (
                                <Badge
                                  variant="outline"
                                  className={`text-[11px] font-mono px-1.5 py-0.5 ${
                                    isHypertension
                                      ? 'bg-red-50 text-red-700 border-red-300 font-bold'
                                      : 'bg-slate-50 text-slate-700 border-slate-300'
                                  }`}
                                >
                                  BP: {sbp || '—'}/{dbp || '—'}
                                </Badge>
                              )}
                              {v.rbs && (
                                <Badge variant="outline" className="text-[11px] font-mono bg-amber-50 text-amber-800 border-amber-300 px-1.5 py-0.5">
                                  RBS: {v.rbs}
                                </Badge>
                              )}
                              {v.pulse && (
                                <Badge variant="outline" className="text-[11px] font-mono bg-rose-50 text-rose-800 border-rose-200 px-1.5 py-0.5">
                                  HR: {v.pulse}
                                </Badge>
                              )}
                              {spo2Num !== null && Number.isFinite(spo2Num) && spo2Num > 0 && (
                                <Badge
                                  variant="outline"
                                  className={`text-[11px] font-mono px-1.5 py-0.5 ${
                                    isLowSpo2
                                      ? 'bg-red-50 text-red-700 border-red-300 font-bold'
                                      : 'bg-cyan-50 text-cyan-800 border-cyan-200'
                                  }`}
                                >
                                  SpO₂: {Math.round(spo2Num)}%
                                </Badge>
                              )}
                              {v.respiratory_rate && (
                                <Badge variant="outline" className="text-[11px] font-mono bg-slate-50 text-slate-700 border-slate-200 px-1.5 py-0.5">
                                  RR: {v.respiratory_rate}
                                </Badge>
                              )}
                              {v.temperature && (
                                <Badge variant="outline" className="text-[11px] font-mono bg-blue-50 text-blue-800 border-blue-200 px-1.5 py-0.5">
                                  {v.temperature}°C
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3 pe-4 font-sans text-slate-700 font-medium">
                          {v.bmi_class || v.body_mass_classification || '—'}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Embedded Reusable Add Vitals Dialog */}
      <PatientVitalSignsDialog
        isOpen={isAddDialogOpen}
        onClose={() => setIsAddDialogOpen(false)}
        patient={patientId ? { id: patientId, name: patientName || patientId } : null}
        appointmentId={defaultAppointmentId}
        onSaved={(record) => {
          setIsAddDialogOpen(false);
          onVitalsSaved?.(record);
        }}
        locale={locale}
      />
    </>
  );
}
