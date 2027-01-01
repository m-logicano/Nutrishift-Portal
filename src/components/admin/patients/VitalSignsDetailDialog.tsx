'use client';

import React from 'react';
import {
  Activity,
  AlertTriangle,
  Calendar,
  ExternalLink,
  HeartPulse,
  Lock,
  Pencil,
  Ruler,
  Scale,
  Trash2,
} from 'lucide-react';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import {
  isHighBloodPressure,
  isLowOxygenSaturation,
} from '@/modules/care/domain/vitals-classifier';
import type { VitalSignsRecord } from '@/modules/care/domain/vitals.types';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export interface VitalSignsDetailDialogProps {
  readonly record: VitalSignsRecord | null;
  readonly isOpen: boolean;
  readonly locale: AdminUiLocale;
  readonly canDelete: boolean;
  readonly onClose: () => void;
  readonly onEdit: (record: VitalSignsRecord) => void;
  readonly onDelete: (record: VitalSignsRecord) => void;
}

interface MetricTileProps {
  readonly label: string;
  readonly value: string;
  readonly highlightClass?: string;
}

function MetricTile({
  label,
  value,
  highlightClass = 'text-slate-900',
}: MetricTileProps): React.ReactElement {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-[#F9F8F6] p-3">
      <div className="text-[11px] font-semibold text-slate-500">{label}</div>
      <div className={`mt-1 font-mono text-sm font-extrabold ${highlightClass}`}>{value}</div>
    </div>
  );
}

/**
 * Light clinical read-only modal presenting the full contents of a Vital Signs record
 * with quick actions to edit or delete draft records.
 */
export function VitalSignsDetailDialog({
  record,
  isOpen,
  locale,
  canDelete,
  onClose,
  onEdit,
  onDelete,
}: VitalSignsDetailDialogProps): React.ReactElement | null {
  if (!record) return null;

  const vitalsCopy = getPatientProfileCopy(locale).subRoutes.vitals;
  const copy = vitalsCopy.detailDialog;
  const dir = locale === 'en' ? 'ltr' : 'rtl';
  const isLocked = (record.docstatus ?? 0) !== 0;
  const hasHighBp = isHighBloodPressure(record.bpSystolic, record.bpDiastolic);
  const hasLowSpo2 = isLowOxygenSaturation(record.spo2);
  const isInbodySynced = Boolean(record.serviceReportId || record.source === 'inbody_scan');
  const cmUnit = vitalsCopy.cmUnit;
  const kgUnit = locale === 'en' ? 'kg' : 'كجم';

  const docStatusLabel =
    record.docstatus === 1
      ? vitalsCopy.statusBadges.submitted
      : record.docstatus === 2
        ? vitalsCopy.statusBadges.cancelled
        : vitalsCopy.statusBadges.draft;

  const bpDisplay =
    record.bpSystolic || record.bpDiastolic
      ? `${record.bpSystolic ?? '—'}/${record.bpDiastolic ?? '—'} mmHg`
      : '—';

  const riskBadgeClass =
    record.visceralRisk === 'High Risk'
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : record.visceralRisk === 'Elevated'
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-emerald-50 text-emerald-700 border-emerald-200';

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        dir={dir}
        className="max-w-3xl w-full max-h-[90vh] overflow-y-auto p-0 bg-white border border-slate-200 rounded-[24px] ring-1 ring-[#C59B48]/25 shadow-2xl"
      >
        {/* Clinical Forest Green Header */}
        <div className="bg-gradient-to-l from-[#163022] via-[#1C3B2B] to-[#27503B] px-6 py-5 rounded-t-[24px] border-b border-[#C59B48]/40 text-white">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-[#E7C67A] shrink-0">
                <HeartPulse className="w-5 h-5" />
              </div>
              <div>
                <DialogTitle className="text-lg font-extrabold text-white">{copy.title}</DialogTitle>
                <DialogDescription className="text-xs text-emerald-100/90 mt-0.5">
                  {copy.subtitle}
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant="outline"
                className={`text-[11px] font-bold border ${
                  isLocked
                    ? 'bg-amber-100 text-amber-900 border-amber-300'
                    : 'bg-white/15 text-[#E7C67A] border-[#C59B48]/40'
                }`}
              >
                {isLocked && <Lock className="w-3 h-3 me-1" />}
                {docStatusLabel}
              </Badge>
              <Badge
                variant="outline"
                className="font-mono text-[11px] bg-white/10 text-white border-white/20"
              >
                {record.id}
              </Badge>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {isInbodySynced && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{copy.inbodySyncNotice}</span>
            </div>
          )}

          {isLocked && (
            <div className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-700">
              <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
              <span>{vitalsCopy.actions.lockedTooltip}</span>
            </div>
          )}

          {/* Metadata Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl border border-slate-200/80 bg-white p-3">
              <div className="text-[11px] font-semibold text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-[#C59B48]" />
                <span>{copy.recordedAtLabel}</span>
              </div>
              <div className="mt-1 font-mono font-bold text-slate-900">
                {formatDateDDMMYYYY(record.recordedDate)}
                {record.recordedTime ? ` • ${record.recordedTime.slice(0, 5)}` : ''}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-3">
              <div className="text-[11px] font-semibold text-slate-500">{copy.appointmentLabel}</div>
              <div className="mt-1 font-mono font-bold text-slate-800 truncate">
                {record.appointmentId || copy.noAppointment}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200/80 bg-white p-3">
              <div className="text-[11px] font-semibold text-slate-500">{copy.sourceLabel}</div>
              <div className="mt-1 font-bold text-[#1C3B2B]">
                {copy.sourceLabels[record.source]}
                {record.recordedBy ? (
                  <span className="block text-[11px] font-normal text-slate-500 truncate mt-0.5">
                    {copy.recordedByLabel}: {record.recordedBy}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Section 1: Anthropometrics */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold text-[#1C3B2B] flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-[#C59B48]" />
              <span>{copy.sectionAnthropometrics}</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricTile
                label={copy.weightLabel}
                value={record.weightKg != null ? `${record.weightKg} ${kgUnit}` : '—'}
                highlightClass="text-[#1C3B2B]"
              />
              <MetricTile
                label={copy.heightLabel}
                value={record.heightCm != null ? `${record.heightCm} ${cmUnit}` : '—'}
              />
              <MetricTile
                label={copy.bmiLabel}
                value={record.bmi != null ? record.bmi.toFixed(1) : '—'}
                highlightClass="text-teal-700"
              />
              <MetricTile
                label={vitalsCopy.columns.classification}
                value={record.bmiClassification || '—'}
              />
            </div>
          </div>

          {/* Section 2: Waist Breakdown & Visceral Risk */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-extrabold text-[#1C3B2B] flex items-center gap-1.5">
                <Ruler className="w-4 h-4 text-[#C59B48]" />
                <span>{copy.sectionWaist}</span>
              </h4>
              {record.waistToHeightRatio != null && record.visceralRisk && (
                <Badge variant="outline" className={`text-[11px] font-bold ${riskBadgeClass}`}>
                  {copy.visceralRiskLabel}: {copy.riskLabels[record.visceralRisk]}
                </Badge>
              )}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <MetricTile
                label={copy.upperWaistLabel}
                value={record.upperWaistCm != null ? `${record.upperWaistCm} ${cmUnit}` : '—'}
              />
              <MetricTile
                label={copy.midWaistLabel}
                value={record.midWaistCm != null ? `${record.midWaistCm} ${cmUnit}` : '—'}
                highlightClass="text-[#C59B48]"
              />
              <MetricTile
                label={copy.lowerWaistLabel}
                value={record.lowerWaistCm != null ? `${record.lowerWaistCm} ${cmUnit}` : '—'}
              />
              <MetricTile
                label={copy.whtrLabel}
                value={record.waistToHeightRatio != null ? record.waistToHeightRatio.toFixed(2) : '—'}
              />
            </div>
          </div>

          {/* Section 3: Medical Telemetry */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold text-[#1C3B2B] flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-[#C59B48]" />
              <span>{copy.sectionMedical}</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <MetricTile
                label={copy.bpLabel}
                value={bpDisplay}
                highlightClass={hasHighBp ? 'text-rose-700' : 'text-slate-900'}
              />
              <MetricTile
                label={copy.pulseLabel}
                value={record.pulse != null ? `${record.pulse} bpm` : '—'}
              />
              <MetricTile
                label={copy.spo2Label}
                value={record.spo2 != null ? `${record.spo2}%` : '—'}
                highlightClass={hasLowSpo2 ? 'text-rose-700' : 'text-cyan-800'}
              />
              <MetricTile
                label={copy.rbsLabel}
                value={record.rbs != null ? `${record.rbs} mg/dL` : '—'}
              />
              <MetricTile
                label={copy.respiratoryRateLabel}
                value={record.respiratoryRate != null ? `${record.respiratoryRate} /min` : '—'}
              />
              <MetricTile
                label={copy.temperatureLabel}
                value={record.temperature != null ? `${record.temperature} °C` : '—'}
              />
            </div>
          </div>

          {/* Section 4: Notes & InBody Link */}
          <div className="space-y-2.5">
            <h4 className="text-xs font-extrabold text-[#1C3B2B]">{copy.sectionNotes}</h4>
            <div className="rounded-xl border border-slate-200/80 bg-[#F9F8F6] p-3.5 text-xs text-slate-700 whitespace-pre-wrap">
              {record.notes || copy.noNotes}
            </div>
            {record.inbodyAttachmentUrl && (
              <a
                href={record.inbodyAttachmentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C3B2B] hover:text-[#C59B48] transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{copy.openInbodyLink}</span>
              </a>
            )}
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4 border-t border-slate-200 bg-[#F9F8F6] rounded-b-[24px]">
          <div className="flex items-center gap-2">
            {canDelete && !isLocked && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onDelete(record)}
                className="border-rose-200 text-rose-700 hover:bg-rose-50 hover:text-rose-800 text-xs font-bold rounded-xl cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 me-1.5" />
                <span>{copy.deleteBtn}</span>
              </Button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="border-slate-300 text-slate-700 hover:bg-white text-xs font-semibold rounded-xl cursor-pointer"
            >
              {copy.closeBtn}
            </Button>
            {!isLocked && (
              <Button
                type="button"
                size="sm"
                onClick={() => onEdit(record)}
                className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold rounded-xl cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5 me-1.5 text-[#E7C67A]" />
                <span>{copy.editBtn}</span>
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
