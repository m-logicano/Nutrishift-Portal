import React from 'react';
import { Receipt } from 'lucide-react';
import type { SalesInvoiceDoc } from '@/lib/erpnext/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { formatDateDDMMYYYY } from '@/lib/timezone';

export interface PatientInvoicesListProps {
  readonly invoices: readonly SalesInvoiceDoc[];
}

/**
 * Reusable ERPNext sales invoices ledger widget for a single patient.
 */
export function PatientInvoicesList({ invoices }: PatientInvoicesListProps): React.ReactElement {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between border-b border-slate-100 pb-3">
        <CardTitle className="text-base text-slate-900 flex items-center gap-2">
          <Receipt className="w-5 h-5 text-purple-600" />
          سجل الفواتير والاشتراكات في ERPNext
        </CardTitle>
        <Badge variant="outline" className="border-slate-300 text-slate-600 text-xs">
          إجمالي الفواتير: {invoices.length}
        </Badge>
      </CardHeader>

      <CardContent className="pt-4">
        {invoices.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            لا توجد فواتير مبيعات مسجلة في ERPNext لهذا العميل.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {invoices.map((inv) => (
              <div
                key={inv.name}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-slate-900">{inv.name}</span>
                    <span className="text-xs text-slate-400">({formatDateDDMMYYYY(inv.posting_date)})</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {inv.items?.map((it) => it.item_name || it.item_code).join(', ') || 'خدمة تغذية'}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="font-bold text-amber-800 font-mono">
                    {inv.grand_total} {inv.currency}
                  </span>
                  <Badge variant="secondary" className="text-slate-700">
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
