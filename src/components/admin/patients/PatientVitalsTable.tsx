'use client';

import React, { useMemo, useState } from 'react';
import { Activity, Eye, Lock, Pencil, Plus, Scale, StickyNote, Trash2 } from 'lucide-react';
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
import { VitalSignsDetailDialog } from '@/components/admin/patients/VitalSignsDetailDialog';
import { DeleteVitalSignsDialog } from '@/components/admin/patients/DeleteVitalSignsDialog';
import {
  isHighBloodPressure,
  isLowOxygenSaturation,
} from '@/modules/care/domain/vitals-classifier';
import { mapVitalSignsDoc } from '@/modules/care/domain/vital-signs-mapper';
import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';

export interface PatientVitalsTableProps {
  readonly vitalSigns: readonly VitalSignsDoc[];
  readonly locale: AdminUiLocale;
  readonly patientId?: string;
  readonly patientName?: string;
  readonly defaultAppointmentId?: string | null;
  readonly canDelete?: boolean;
  readonly onVitalsSaved?: (record: VitalSignsRecord) => void;
  readonly onVitalsDeleted?: (vitalSignsId: string) => void;
}

/**
 * Full-CRUD vital signs, abdominal circumferences, and medical telemetry table widget
 * for a single patient's clinical dossier.
 */
export function PatientVitalsTable({
  vitalSigns,
  locale,
  patientId,
  patientName,
  defaultAppointmentId = null,
  canDelete = false,
  onVitalsSaved,
  onVitalsDeleted,
}: PatientVitalsTableProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.vitals;
  const [isEntryDialogOpen, setIsEntryDialogOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<VitalSignsRecord | null>(null);
  const [viewingRecord, setViewingRecord] = useState<VitalSignsRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState<VitalSignsRecord | null>(null);

  const mappedRecords = useMemo(
    () =>
      vitalSigns.map((doc) =>
        mapVitalSignsDoc({
          ...doc,
          patient_name: patientName || doc.patient,
        })
      ),
    [vitalSigns, patientName]
  );

  const openCreateDialog = (): void => {
    setEditingRecord(null);
    setIsEntryDialogOpen(true);
  };

  const openEditDialog = (record: VitalSignsRecord): void => {
    setViewingRecord(null);
    setEditingRecord(record);
    setIsEntryDialogOpen(true);
  };

  const closeEntryDialog = (): void => {
    setIsEntryDialogOpen(false);
    setEditingRecord(null);
  };

  const openDeleteDialog = (record: VitalSignsRecord): void => {
    setViewingRecord(null);
    setDeletingRecord(record);
  };

  const activePatientTarget = patientId
    ? { id: patientId, name: patientName || patientId }
    : editingRecord
      ? { id: editingRecord.patientId, name: editingRecord.patientName }
      : null;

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
            <Badge
              variant="outline"
              className="text-xs font-mono font-bold bg-white text-slate-700 border-slate-200"
            >
              {copy.countBadge(mappedRecords.length)}
            </Badge>
            <Button
              type="button"
              size="sm"
              onClick={openCreateDialog}
              className="h-8 px-3.5 text-xs font-semibold bg-[#1C3B2B] hover:bg-[#152e22] text-white shadow-2xs flex items-center gap-1.5 rounded-xl cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#C59B48]" />
              <span>{copy.addVitalsBtn}</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-5">
          {mappedRecords.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-3 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
              <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
                <Activity className="w-5 h-5" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">{copy.emptyTitle}</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">{copy.emptyDescription}</p>
              <Button
                type="button"
                size="sm"
                onClick={openCreateDialog}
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
                    <TableHead className="text-start py-3 ps-4 font-extrabold text-xs text-slate-800">
                      {copy.columns.date}
                    </TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">
                      {copy.columns.weight}
                    </TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">
                      {copy.columns.height}
                    </TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">
                      {copy.columns.bmi}
                    </TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">
                      {copy.columns.waistBreakdown}
                    </TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">
                      {copy.columns.medicalVitals}
                    </TableHead>
                    <TableHead className="text-start py-3 font-extrabold text-xs text-slate-800">
                      {copy.columns.classification}
                    </TableHead>
                    <TableHead className="text-end py-3 pe-4 font-extrabold text-xs text-slate-800">
                      {copy.columns.actions}
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="divide-y divide-slate-100 font-mono">
                  {mappedRecords.map((record) => {
                    const isLocked = (record.docstatus ?? 0) !== 0;
                    const isInbodySynced = Boolean(
                      record.serviceReportId || record.source === 'inbody_scan'
                    );
                    const hasWaist =
                      record.upperWaistCm != null ||
                      record.lowerWaistCm != null ||
                      record.midWaistCm != null;
                    const hasHighBp = isHighBloodPressure(record.bpSystolic, record.bpDiastolic);
                    const hasLowSpo2 = isLowOxygenSaturation(record.spo2);
                    const hasMedical = Boolean(
                      record.bpSystolic ||
                        record.bpDiastolic ||
                        record.pulse ||
                        record.spo2 ||
                        record.respiratoryRate ||
                        record.temperature ||
                        record.rbs
                    );

                    return (
                      <TableRow
                        key={record.id}
                        className="hover:bg-emerald-50/20 cursor-pointer"
                        onClick={() => setViewingRecord(record)}
                      >
                        <TableCell className="py-3 ps-4 text-slate-700 font-semibold">
                          <div className="flex flex-col gap-1">
                            <span>{formatDateDDMMYYYY(record.recordedDate)}</span>
                            <div className="flex flex-wrap items-center gap-1 font-sans">
                              {isLocked && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 bg-amber-50 text-amber-800 border-amber-200"
                                >
                                  <Lock className="w-2.5 h-2.5 me-0.5" />
                                  {record.docstatus === 1
                                    ? copy.statusBadges.submitted
                                    : copy.statusBadges.cancelled}
                                </Badge>
                              )}
                              {isInbodySynced && (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] px-1.5 py-0 bg-emerald-50 text-emerald-700 border-emerald-200"
                                >
                                  <Scale className="w-2.5 h-2.5 me-0.5" />
                                  {copy.statusBadges.inbodySynced}
                                </Badge>
                              )}
                              {record.notes && (
                                <span
                                  className="inline-flex items-center text-[10px] text-slate-500"
                                  title={record.notes}
                                >
                                  <StickyNote className="w-3 h-3" />
                                </span>
                              )}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="py-3 text-[#1C3B2B] font-black">
                          {record.weightKg ?? '—'}
                        </TableCell>
                        <TableCell className="py-3 text-slate-700">
                          {record.heightCm ?? '—'}
                        </TableCell>
                        <TableCell className="py-3 text-teal-700 font-bold">
                          {record.bmi != null ? record.bmi.toFixed(1) : '—'}
                        </TableCell>
                        <TableCell className="py-3 text-xs text-slate-700">
                          {hasWaist ? (
                            <div className="flex flex-col gap-0.5">
                              <span className="font-semibold text-slate-800">
                                {copy.waistLabels.mid}{' '}
                                <span className="text-[#C59B48] font-bold">
                                  {record.midWaistCm ?? '—'}
                                </span>{' '}
                                {copy.cmUnit}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                {copy.waistLabels.upper} {record.upperWaistCm ?? '—'} |{' '}
                                {copy.waistLabels.lower} {record.lowerWaistCm ?? '—'} {copy.cmUnit}
                              </span>
                            </div>
                          ) : (
                            '—'
                          )}
                        </TableCell>
                        <TableCell className="py-3 text-xs">
                          {hasMedical ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {(record.bpSystolic || record.bpDiastolic) && (
                                <Badge
                                  variant="outline"
                                  className={`text-[11px] font-mono px-1.5 py-0.5 ${
                                    hasHighBp
                                      ? 'bg-red-50 text-red-700 border-red-300 font-bold'
                                      : 'bg-slate-50 text-slate-700 border-slate-300'
                                  }`}
                                >
                                  BP: {record.bpSystolic ?? '—'}/{record.bpDiastolic ?? '—'}
                                </Badge>
                              )}
                              {record.rbs != null && (
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-mono bg-amber-50 text-amber-800 border-amber-300 px-1.5 py-0.5"
                                >
                                  RBS: {record.rbs}
                                </Badge>
                              )}
                              {record.pulse != null && (
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-mono bg-rose-50 text-rose-800 border-rose-200 px-1.5 py-0.5"
                                >
                                  HR: {record.pulse}
                                </Badge>
                              )}
                              {record.spo2 != null && record.spo2 > 0 && (
                                <Badge
                                  variant="outline"
                                  className={`text-[11px] font-mono px-1.5 py-0.5 ${
                                    hasLowSpo2
                                      ? 'bg-red-50 text-red-700 border-red-300 font-bold'
                                      : 'bg-cyan-50 text-cyan-800 border-cyan-200'
                                  }`}
                                >
                                  SpO₂: {record.spo2}%
                                </Badge>
                              )}
                              {record.respiratoryRate != null && (
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-mono bg-slate-50 text-slate-700 border-slate-200 px-1.5 py-0.5"
                                >
                                  RR: {record.respiratoryRate}
                                </Badge>
                              )}
                              {record.temperature != null && (
                                <Badge
                                  variant="outline"
                                  className="text-[11px] font-mono bg-blue-50 text-blue-800 border-blue-200 px-1.5 py-0.5"
                                >
                                  {record.temperature}°C
                                </Badge>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </TableCell>
                        <TableCell className="py-3 font-sans text-slate-700 font-medium">
                          {record.bmiClassification || '—'}
                        </TableCell>
                        <TableCell
                          className="py-3 pe-4 text-end"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              aria-label={copy.actions.view}
                              title={copy.actions.view}
                              onClick={() => setViewingRecord(record)}
                              className="h-8 w-8 p-0 text-slate-600 hover:text-[#1C3B2B] hover:bg-emerald-50 rounded-lg cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              disabled={isLocked}
                              aria-label={copy.actions.edit}
                              title={isLocked ? copy.actions.lockedTooltip : copy.actions.edit}
                              onClick={() => openEditDialog(record)}
                              className="h-8 w-8 p-0 text-slate-600 hover:text-[#1C3B2B] hover:bg-amber-50 rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                            >
                              <Pencil className="w-4 h-4" />
                            </Button>
                            {canDelete && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                disabled={isLocked}
                                aria-label={copy.actions.delete}
                                title={isLocked ? copy.actions.lockedTooltip : copy.actions.delete}
                                onClick={() => openDeleteDialog(record)}
                                className="h-8 w-8 p-0 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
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

      {/* Read-only Detail Modal */}
      <VitalSignsDetailDialog
        record={viewingRecord}
        isOpen={Boolean(viewingRecord)}
        locale={locale}
        canDelete={canDelete}
        onClose={() => setViewingRecord(null)}
        onEdit={openEditDialog}
        onDelete={openDeleteDialog}
      />

      {/* Reusable Create / Edit Vitals Dialog */}
      <PatientVitalSignsDialog
        isOpen={isEntryDialogOpen}
        onClose={closeEntryDialog}
        patient={activePatientTarget}
        appointmentId={editingRecord ? editingRecord.appointmentId : defaultAppointmentId}
        initialVitals={editingRecord}
        onSaved={(savedRecord) => {
          closeEntryDialog();
          onVitalsSaved?.(savedRecord);
        }}
        locale={locale}
      />

      {/* Delete Confirmation Modal */}
      <DeleteVitalSignsDialog
        record={deletingRecord}
        isOpen={Boolean(deletingRecord)}
        locale={locale}
        onClose={() => setDeletingRecord(null)}
        onDeleted={(vitalSignsId) => {
          setDeletingRecord(null);
          onVitalsDeleted?.(vitalSignsId);
        }}
      />
    </>
  );
}
