'use client';

import React, { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Activity,
  Plus,
  Search,
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useSafeLocale } from '@/lib/i18n/LocaleContext';
import { CARE_COPY } from '@/copy/care';
import { VitalsMetricsCard } from '@/components/admin/care/VitalsMetricsCard';
import { QuickVitalsEntryDrawer } from '@/components/admin/care/QuickVitalsEntryDrawer';
import type {
  VitalSignsRecord,
  VisceralRisk,
} from '@/modules/care/domain/vitals.types';

interface Props {
  initialRecords: VitalSignsRecord[];
}

type RiskFilter = 'all' | VisceralRisk;

export function VitalsLedgerView({ initialRecords }: Props) {
  const router = useRouter();
  const { locale } = useSafeLocale();
  const copy = locale === 'en' ? CARE_COPY.en : CARE_COPY.ar;

  const [records, setRecords] = useState<VitalSignsRecord[]>(initialRecords);
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [successToast, setSuccessToast] = useState<string | null>(null);

  const handleSaved = (newRecord: VitalSignsRecord) => {
    setRecords((prev) => [newRecord, ...prev]);
    setSuccessToast(copy.vitals.toasts.vitalsSavedSuccess);
    router.refresh();
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      const risk = rec.visceralRisk || 'Normal';
      if (riskFilter !== 'all' && risk !== riskFilter) return false;
      if (!q) return true;
      return (
        rec.patientName.toLowerCase().includes(q) ||
        rec.patientId.toLowerCase().includes(q)
      );
    });
  }, [records, riskFilter, searchQuery]);

  const counts = useMemo(() => {
    let normal = 0;
    let elevated = 0;
    let highRisk = 0;
    for (const r of records) {
      if (r.visceralRisk === 'High Risk') highRisk++;
      else if (r.visceralRisk === 'Elevated') elevated++;
      else normal++;
    }
    return { total: records.length, normal, elevated, highRisk };
  }, [records]);

  const riskFilterOptions: Array<{ key: RiskFilter; label: string }> = [
    { key: 'all', label: `${copy.clinic.sessions.allBranches === 'All Branches' ? 'All' : 'الكل'} (${counts.total})` },
    { key: 'Normal', label: `${copy.vitals.risks.normal} (${counts.normal})` },
    { key: 'Elevated', label: `${copy.vitals.risks.elevated} (${counts.elevated})` },
    { key: 'High Risk', label: `${copy.vitals.risks.highRisk} (${counts.highRisk})` },
  ];

  return (
    <div className="space-y-6">
      {successToast && (
        <div
          role="status"
          className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </span>
          <button
            type="button"
            onClick={() => setSuccessToast(null)}
            className="text-emerald-700 hover:text-emerald-950 font-bold px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {locale === 'en' ? 'Recorded Entries' : 'إجمالي السجلات'}
            </div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-1">
              {counts.total}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {copy.vitals.risks.normal}
            </div>
            <div className="text-2xl font-bold font-mono text-emerald-600 mt-1">
              {counts.normal}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {copy.vitals.risks.elevated}
            </div>
            <div className="text-2xl font-bold font-mono text-amber-600 mt-1">
              {counts.elevated}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500 font-medium">
              {copy.vitals.risks.highRisk}
            </div>
            <div className="text-2xl font-bold font-mono text-rose-600 mt-1">
              {counts.highRisk}
            </div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Controls Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-sm">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              locale === 'en'
                ? 'Search by patient name or ID...'
                : 'ابحث باسم المريض أو رقمه الطبي...'
            }
            className="w-full h-9 pr-9 pl-3 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {riskFilterOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setRiskFilter(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all border ${
                riskFilter === opt.key
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}

          <Button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            className="bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 font-bold text-xs h-9 px-3.5 shadow-sm"
          >
            <Plus className="w-4 h-4" />
            <span>{copy.vitals.quickEntryBtn}</span>
          </Button>
        </div>
      </div>

      {/* Ledger Feed */}
      {filteredRecords.length === 0 ? (
        <div className="p-12 text-center rounded-2xl border border-slate-200 bg-white space-y-2 shadow-sm">
          <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-500 mx-auto">
            <Activity className="w-6 h-6" />
          </div>
          <p className="text-xs font-medium text-slate-500">
            {copy.vitals.table.empty}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredRecords.map((rec) => (
            <VitalsMetricsCard key={rec.id} record={rec} />
          ))}
        </div>
      )}

      <QuickVitalsEntryDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onSaved={handleSaved}
      />
    </div>
  );
}
