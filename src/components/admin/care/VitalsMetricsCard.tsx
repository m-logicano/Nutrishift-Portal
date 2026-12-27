'use client';

import React from 'react';
import {
  Activity,
  HeartPulse,
  Ruler,
  Scale,
  ExternalLink,
  CalendarClock,
  User,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import { isHighBloodPressure } from '@/modules/care/domain/vitals-classifier';
import type {
  VitalSignsRecord,
  VisceralRisk,
} from '@/modules/care/domain/vitals.types';

interface Props {
  record: VitalSignsRecord;
}

const RISK_STYLES: Record<VisceralRisk, string> = {
  Normal: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Elevated: 'bg-amber-50 text-amber-800 border-amber-200 font-semibold',
  'High Risk': 'bg-rose-50 text-rose-700 border-rose-200 font-bold',
};

export function VitalsMetricsCard({ record }: Props) {
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;

  const risk: VisceralRisk = record.visceralRisk || 'Normal';
  const riskLabelMap: Record<VisceralRisk, string> = {
    Normal: copy.vitals.risks.normal,
    Elevated: copy.vitals.risks.elevated,
    'High Risk': copy.vitals.risks.highRisk,
  };

  const highBp = isHighBloodPressure(record.bpSystolic, record.bpDiastolic);
  const waistDisplay = record.lowerWaistCm ?? record.upperWaistCm;

  return (
    <Card className="rounded-xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow">
      <CardContent className="p-4 space-y-3">
        {/* Header: Patient Link & Risk Pill */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <PatientProfileLink
              patientId={record.patientId}
              patientName={record.patientName}
              patientPhone={record.patientPhone}
              className="font-bold text-sm text-slate-900 hover:text-emerald-700 truncate block transition-colors"
            />
            <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono mt-0.5 flex-wrap">
              <span className="inline-flex items-center gap-1">
                <CalendarClock className="w-3 h-3 text-slate-400" />
                <span>
                  {record.recordedDate}
                  {record.recordedTime ? ` ${record.recordedTime}` : ''}
                </span>
              </span>
              {record.recordedBy && (
                <span className="inline-flex items-center gap-1 font-sans">
                  <User className="w-3 h-3 text-slate-400" />
                  <span>{record.recordedBy}</span>
                </span>
              )}
            </div>
          </div>

          <Badge
            variant="outline"
            className={cn('text-[11px] shrink-0 border', RISK_STYLES[risk])}
          >
            {riskLabelMap[risk]}
          </Badge>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <div className="text-[10px] text-slate-500 flex items-center gap-1">
              <Scale className="w-3 h-3 text-slate-400" />
              <span>{copy.vitals.table.weight}</span>
            </div>
            <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
              {record.weightKg ?? '—'}
            </div>
          </div>

          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <div className="text-[10px] text-slate-500 flex items-center gap-1">
              <Activity className="w-3 h-3 text-emerald-600" />
              <span>{copy.vitals.table.bmi}</span>
            </div>
            <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
              {record.bmi ?? '—'}
            </div>
            {record.bmiClassification && (
              <div className="text-[10px] text-slate-500 truncate">
                {record.bmiClassification}
              </div>
            )}
          </div>

          <div className="p-2 rounded-lg bg-slate-50 border border-slate-100">
            <div className="text-[10px] text-slate-500 flex items-center gap-1">
              <Ruler className="w-3 h-3 text-amber-600" />
              <span>{copy.vitals.table.whtr}</span>
            </div>
            <div className="text-sm font-bold font-mono text-slate-900 mt-0.5">
              {record.waistToHeightRatio ?? '—'}
            </div>
            {waistDisplay && (
              <div className="text-[10px] text-slate-500 font-mono">
                {copy.vitals.table.waist}: {waistDisplay}
              </div>
            )}
          </div>

          <div
            className={cn(
              'p-2 rounded-lg border',
              highBp
                ? 'bg-rose-50/70 border-rose-200'
                : 'bg-slate-50 border-slate-100'
            )}
          >
            <div className="text-[10px] text-slate-500 flex items-center gap-1">
              <HeartPulse
                className={cn(
                  'w-3 h-3',
                  highBp ? 'text-rose-600' : 'text-slate-400'
                )}
              />
              <span>{copy.vitals.table.bp}</span>
            </div>
            <div
              className={cn(
                'text-sm font-bold font-mono mt-0.5',
                highBp ? 'text-rose-700' : 'text-slate-900'
              )}
            >
              {record.bpSystolic && record.bpDiastolic
                ? `${record.bpSystolic}/${record.bpDiastolic}`
                : '—'}
            </div>
          </div>
        </div>

        {/* Footer: Notes & InBody Link */}
        {(record.notes || record.inbodyAttachmentUrl) && (
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-xs">
            <p className="text-slate-600 truncate">
              {record.notes || ''}
            </p>
            {record.inbodyAttachmentUrl && (
              <a
                href={record.inbodyAttachmentUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 font-semibold text-[11px] shrink-0 transition-colors"
              >
                <span>{copy.vitals.table.inbodyReport}</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
