import React from 'react';
import { Receipt } from 'lucide-react';
import type { SalesInvoiceDoc } from '@/lib/erpnext/types';
import { PATIENT_PROFILE_CONFIG } from '@/config/patient-profile';
import type { AdminUiLocale } from '@/config/locale';
import { getPatientProfileCopy } from '@/copy/patient-profile';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDateDDMMYYYY } from '@/lib/timezone';

export interface PatientInvoicesListProps {
  readonly invoices: readonly SalesInvoiceDoc[];
  readonly locale: AdminUiLocale;
}

function getInvoiceStatusClass(status: string): string {
  const map = PATIENT_PROFILE_CONFIG.invoiceStatusStyles as Readonly<Record<string, string>>;
  return map[status] ?? PATIENT_PROFILE_CONFIG.defaultBadgeStyle;
}

/**
 * Reusable ERPNext sales invoices ledger widget for a single patient.
 */
export function PatientInvoicesList({
  invoices,
  locale,
}: PatientInvoicesListProps): React.ReactElement {
  const copy = getPatientProfileCopy(locale).subRoutes.invoices;

  return (
    <Card className="bg-white rounded-2xl border-slate-200/90 shadow-2xs overflow-hidden">
      <CardHeader className="flex flex-row items-center justify-between py-4 px-6 border-b border-slate-100 bg-slate-50/50">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-700 shrink-0">
            <Receipt className="w-4 h-4" />
          </div>
          <CardTitle className="text-sm font-extrabold text-slate-900">{copy.title}</CardTitle>
        </div>
        <Badge variant="outline" className="text-xs font-mono font-bold bg-white text-slate-700 border-slate-200">
          {copy.countBadge(invoices.length)}
        </Badge>
      </CardHeader>

      <CardContent className="p-5">
        {invoices.length === 0 ? (
          <div className="py-12 px-4 text-center space-y-2 rounded-xl bg-[#F9F8F6] border border-dashed border-slate-200">
            <div className="w-11 h-11 rounded-2xl bg-white border border-slate-200 flex items-center justify-center text-slate-400 mx-auto shadow-2xs">
              <Receipt className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-bold text-slate-800">{copy.emptyTitle}</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">{copy.emptyDescription}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {invoices.map((inv) => (
              <div
                key={inv.name}
                className="p-4 rounded-xl border border-slate-200/80 hover:border-purple-200 hover:bg-purple-50/15 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-extrabold text-sm text-slate-900">{inv.name}</span>
                    <span className="text-xs font-mono text-slate-500">
                      • {formatDateDDMMYYYY(inv.posting_date)}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 truncate">
                    {inv.items?.map((it) => it.item_name || it.item_code).join(', ') || copy.defaultItem}
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-black text-sm text-[#1C3B2B] font-mono">
                    {inv.grand_total} {inv.currency}
                  </span>
                  <Badge variant="outline" className={`text-xs font-bold ${getInvoiceStatusClass(inv.status)}`}>
                    {inv.status}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
