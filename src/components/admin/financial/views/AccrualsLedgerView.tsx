'use client';

import React, { useState, useTransition } from 'react';
import { UserCheck, RefreshCw, Calendar, Filter, AlertCircle } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { DateInput } from '@/components/ui/date-input';
import { AccrualsOverviewCards } from '../AccrualsOverviewCards';
import { PractitionerAccrualsTable } from '../PractitionerAccrualsTable';
import { AccrualsAuditTable } from '../AccrualsAuditTable';
import { SettleAccrualsDialog } from '../SettleAccrualsDialog';
import { getAccrualsLedgerAction } from '@/actions/financial-accruals';
import type { AccrualsLedgerResult } from '@/modules/admin/financial-accruals';
import type { PractitionerAccrualSummary } from '@/modules/admin/domain/accruals/accrual-types';

export interface AccrualsLedgerViewProps {
  initialData?: AccrualsLedgerResult;
  initialFilters?: {
    startDate: string;
    endDate: string;
    practitionerId?: string;
  };
  activePractitioners?: Array<{ id: string; name: string }>;
  dict?: Record<string, string>;
}

export function AccrualsLedgerView({
  initialData,
  initialFilters,
  activePractitioners = [],
}: AccrualsLedgerViewProps) {
  const [data, setData] = useState<AccrualsLedgerResult | undefined>(initialData);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [startDate, setStartDate] = useState(initialFilters?.startDate || '');
  const [endDate, setEndDate] = useState(initialFilters?.endDate || '');
  const [practitionerId, setPractitionerId] = useState(initialFilters?.practitionerId || '');
  const [selectedSummary, setSelectedSummary] = useState<PractitionerAccrualSummary | null>(null);

  const handleRefresh = (overrideFilters?: { startDate?: string; endDate?: string; practitionerId?: string }) => {
    setError(null);
    startTransition(async () => {
      const res = await getAccrualsLedgerAction({
        startDate: overrideFilters?.startDate ?? startDate,
        endDate: overrideFilters?.endDate ?? endDate,
        practitionerId: overrideFilters?.practitionerId ?? (practitionerId || undefined),
      });

      if (res.success && res.data) {
        setData(res.data);
      } else {
        setError(res.error || 'فشل تحديث كشف المستحقات.');
      }
    });
  };

  const currentPeriod = {
    startDate: startDate || data?.metrics.period.startDate || '',
    endDate: endDate || data?.metrics.period.endDate || '',
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header & Filter Bar */}
      <Card className="border-slate-200/90 shadow-2xs">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <CardTitle className="text-base sm:text-lg font-bold text-slate-900">
                  مستحقات وعمولات الأطباء والممارسين الصحيين
                </CardTitle>
                <CardDescription className="text-xs text-slate-500 mt-0.5">
                  احتساب العمولات التلقائي ومطابقة التحصيلات النقدية وتسوية سندات الصرف في ERPNext
                </CardDescription>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => handleRefresh()}
              disabled={isPending}
              className="text-xs h-8 gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isPending ? 'animate-spin' : ''}`} />
              <span>تحديث البيانات</span>
            </Button>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          <div className="flex flex-wrap items-center gap-3 p-3 rounded-lg bg-slate-50/70 border border-slate-100 text-xs">
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-500" />
              <span className="text-slate-600 font-medium">من:</span>
              <DateInput
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-8 w-28 px-2 py-1 rounded border border-slate-200 bg-white font-mono text-[11px] pr-6"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-600 font-medium">إلى:</span>
              <DateInput
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="h-8 w-28 px-2 py-1 rounded border border-slate-200 bg-white font-mono text-[11px] pr-6"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="w-4 h-4 text-slate-500" />
              <span className="text-slate-600 font-medium">الطبيب:</span>
              <select
                value={practitionerId}
                onChange={(e) => setPractitionerId(e.target.value)}
                className="px-2 py-1 rounded border border-slate-200 bg-white text-xs"
              >
                <option value="">جميع الأطباء والممارسين</option>
                {activePractitioners.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name}
                  </option>
                ))}
              </select>
            </div>

            <Button
              size="sm"
              onClick={() => handleRefresh()}
              disabled={isPending}
              className="h-7 text-xs bg-slate-900 text-white hover:bg-slate-800"
            >
              تطبيق الفلتر
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* KPI Overview Cards */}
      {data?.metrics && <AccrualsOverviewCards metrics={data.metrics} />}

      {/* Practitioner Summary Table */}
      <PractitionerAccrualsTable
        summaries={data?.summaries || []}
        onSettle={(summary) => setSelectedSummary(summary)}
      />

      {/* Transaction Audit Ledger Table */}
      <AccrualsAuditTable
        lineItems={data?.lineItems || []}
        isLoading={isPending}
      />

      {/* Settlement Payout Modal */}
      <SettleAccrualsDialog
        isOpen={selectedSummary !== null}
        onClose={() => setSelectedSummary(null)}
        summary={selectedSummary}
        period={currentPeriod}
        onSuccess={() => {
          setSelectedSummary(null);
          handleRefresh();
        }}
      />
    </div>
  );
}
