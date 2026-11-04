'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Receipt, PlusCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FinancialSubNav } from './FinancialSubNav';
import { RecordPaymentDialog } from './RecordPaymentDialog';
import { ReceiptPrintModal } from './ReceiptPrintModal';
import { IssueRefundDialog } from './IssueRefundDialog';
import type { ReceiptData, SalesInvoiceRecord } from '@/modules/admin/financial-types';

export interface FinancialLayoutClientProps {
  branchName: string;
  staffName?: string;
  children: React.ReactNode;
}

export function FinancialLayoutClient({
  branchName,
  staffName,
  children,
}: FinancialLayoutClientProps) {
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Modal dialog states
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<SalesInvoiceRecord | null>(null);

  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [selectedInvoiceForRefund, setSelectedInvoiceForRefund] = useState<SalesInvoiceRecord | null>(null);

  const handleRefresh = () => {
    setIsRefreshing(true);
    router.refresh();
    setTimeout(() => setIsRefreshing(false), 800);
  };

  const handlePaymentSuccess = (receipt: ReceiptData) => {
    setActiveReceipt(receipt);
    setReceiptModalOpen(true);
    router.refresh();
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* ── Executive Financial Header & Upper Nav Masthead ── */}
      <header className="rounded-3xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        {/* Top Shelf: Title, Branch Info & Global Actions */}
        <div className="relative overflow-hidden p-5 sm:p-6 bg-gradient-to-l from-purple-50/40 via-white to-slate-50/60 border-b border-slate-100">
          <div className="absolute -left-10 -top-10 h-36 w-36 rounded-full bg-purple-500/5 blur-2xl pointer-events-none" />
          <div className="absolute -right-10 -bottom-10 h-36 w-36 rounded-full bg-emerald-500/5 blur-2xl pointer-events-none" />

          <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-800 text-white flex items-center justify-center shadow-sm shrink-0 ring-4 ring-purple-50">
                <Receipt className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                    الشؤون المالية والخزينة
                  </h1>
                  <Badge variant="gold" className="text-[10px] px-2 py-0.5">
                    ERPNext Ledger
                  </Badge>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-1 leading-relaxed">
                  متابعة حركة الإيرادات اليومية، الفواتير، وتقفيل الخزينة والوردية لفرع{' '}
                  <strong className="text-slate-800 font-semibold">{branchName}</strong>
                </p>
              </div>
            </div>

            {/* Quick Header Actions */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleRefresh}
                disabled={isRefreshing}
                className="h-10 px-3 rounded-xl border-slate-200 text-slate-700 hover:text-slate-900 gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
                <span className="text-xs font-semibold">تحديث البيانات</span>
              </Button>

              <Button
                type="button"
                onClick={() => {
                  setSelectedInvoiceForPayment(null);
                  setPaymentDialogOpen(true);
                }}
                className="flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>تحصيل سريع / سداد</span>
              </Button>
            </div>
          </div>
        </div>

        {/* Bottom Shelf: Integrated Upper Sub-Nav Tabs */}
        <div className="px-4 sm:px-6 py-2 bg-slate-50/50">
          <FinancialSubNav />
        </div>
      </header>

      {/* ── Active Route View ── */}
      <main className="min-h-[500px]">{children}</main>

      {/* ── Global Modals & Drawers ── */}
      <RecordPaymentDialog
        open={paymentDialogOpen}
        onOpenChange={setPaymentDialogOpen}
        invoice={selectedInvoiceForPayment}
        onPaymentSuccess={handlePaymentSuccess}
      />

      <ReceiptPrintModal
        open={receiptModalOpen}
        onOpenChange={setReceiptModalOpen}
        receipt={activeReceipt}
      />

      <IssueRefundDialog
        open={refundDialogOpen}
        onOpenChange={setRefundDialogOpen}
        invoice={selectedInvoiceForRefund}
        onRefundSuccess={() => router.refresh()}
      />
    </div>
  );
}
