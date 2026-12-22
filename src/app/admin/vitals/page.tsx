import React, { Suspense } from 'react';
import { Activity, AlertCircle } from 'lucide-react';
import { requireStaff } from '@/lib/auth/guards';
import { STAFF_ROLE_GROUPS } from '@/config/permissions';
import { getVitalsLedgerAction } from '@/actions/care';
import { Badge } from '@/components/ui/badge';
import { VitalsLedgerView } from '@/components/admin/care/VitalsLedgerView';
import { CARE_COPY } from '@/copy/care';
import type { VisceralRisk } from '@/modules/care/domain/vitals.types';

interface PageProps {
  searchParams: Promise<{
    patientId?: string;
    risk?: string;
  }>;
}

const VALID_RISKS: VisceralRisk[] = ['Normal', 'Elevated', 'High Risk'];

async function VitalsLedgerStream({
  patientId,
  risk,
}: {
  patientId?: string;
  risk?: string;
}) {
  const visceralRisk = VALID_RISKS.includes(risk as VisceralRisk)
    ? (risk as VisceralRisk)
    : undefined;

  const res = await getVitalsLedgerAction({
    patientId,
    visceralRisk,
  });

  if (!res.success || !res.data) {
    return (
      <div
        role="alert"
        className="flex items-start gap-3 p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-sm"
      >
        <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-rose-600" />
        <div>
          <div className="font-bold">{CARE_COPY.ar.errors.fetchFailed}</div>
          <div className="text-xs text-rose-700 mt-0.5">
            {res.error || CARE_COPY.ar.errors.fetchFailed}
          </div>
        </div>
      </div>
    );
  }

  return <VitalsLedgerView initialRecords={res.data} />;
}

export default async function AdminVitalsPage(props: PageProps) {
  await requireStaff(...STAFF_ROLE_GROUPS.clinicalTeam);
  const { patientId, risk } = await props.searchParams;
  const copy = CARE_COPY.ar.vitals;

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-center gap-2.5">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 shadow-sm border border-emerald-200">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                {copy.title}
              </h1>
              <Badge
                variant="outline"
                className="text-[11px] px-2 py-0.5 border-emerald-300 text-emerald-800 bg-emerald-50 font-semibold"
              >
                {copy.badge}
              </Badge>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{copy.subtitle}</p>
          </div>
        </div>
      </div>

      {/* Ledger Content */}
      <Suspense
        fallback={
          <div className="space-y-4">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="h-20 rounded-xl border border-slate-200 bg-slate-100 animate-pulse"
                />
              ))}
            </div>
            <div className="h-48 rounded-xl border border-slate-200 bg-slate-100 animate-pulse" />
          </div>
        }
      >
        <VitalsLedgerStream patientId={patientId} risk={risk} />
      </Suspense>
    </div>
  );
}
