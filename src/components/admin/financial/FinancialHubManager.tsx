'use client';

import React, { useState } from 'react';
import {
  Receipt,
  Wallet,
  CalendarCheck2,
  PlusCircle,
  Building2,
  RotateCcw,
  RefreshCw,
  Printer,
  CreditCard,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { FinancialOverviewCards } from './FinancialOverviewCards';
import { SalesInvoicesTable } from './SalesInvoicesTable';
import { RecordPaymentDialog } from './RecordPaymentDialog';
import { DailyShiftCloseoutView } from './DailyShiftCloseoutView';
import { ReceiptPrintModal } from './ReceiptPrintModal';
import { IssueRefundDialog } from './IssueRefundDialog';
import { getFinancialOverviewAction, getSalesInvoicesListAction, getDailyShiftSummaryAction } from '@/actions/admin';
import type {
  FinancialOverviewMetrics,
  SalesInvoiceRecord,
  ShiftCloseoutSummary,
  ReceiptData,
} from '@/modules/admin/financial-types';
import { compileReceiptData } from '@/modules/admin/financial';

interface Props {
  initialMetrics: FinancialOverviewMetrics;
  initialInvoices: SalesInvoiceRecord[];
  initialShiftSummary: ShiftCloseoutSummary;
  clinicBranches: string[];
  defaultBranch: string;
  staffRole?: string;
  staffName?: string;
  staffEmail?: string;
}

export function FinancialHubManager({
  initialMetrics,
  initialInvoices,
  initialShiftSummary,
  clinicBranches,
  defaultBranch,
  staffRole = 'receptionist',
  staffName = 'عضو الاستقبال',
}: Props) {
  const [activeTab, setActiveTab] = useState<'invoices' | 'closeout'>('invoices');
  const [selectedBranch, setSelectedBranch] = useState(defaultBranch);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // State for data
  const [metrics, setMetrics] = useState<FinancialOverviewMetrics>(initialMetrics);
  const [invoices, setInvoices] = useState<SalesInvoiceRecord[]>(initialInvoices);
  const [shiftSummary, setShiftSummary] = useState<ShiftCloseoutSummary>(initialShiftSummary);

  // Modal dialog states
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<SalesInvoiceRecord | null>(null);

  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  const [refundDialogOpen, setRefundDialogOpen] = useState(false);
  const [selectedInvoiceForRefund, setSelectedInvoiceForRefund] = useState<SalesInvoiceRecord | null>(null);

  const refreshFinancialData = async () => {
    setIsRefreshing(true);
    try {
      const [overviewRes, invoicesRes, shiftRes] = await Promise.all([
        getFinancialOverviewAction({ branch: selectedBranch }),
        getSalesInvoicesListAction(),
        getDailyShiftSummaryAction({ branch: selectedBranch }),
      ]);

      if (overviewRes.success && overviewRes.metrics) {
        setMetrics(overviewRes.metrics);
      }
      if (invoicesRes.success && invoicesRes.invoices) {
        setInvoices(invoicesRes.invoices);
      }
      if (shiftRes.success && shiftRes.summary) {
        setShiftSummary(shiftRes.summary);
      }
    } catch (err) {
      console.error('[FinancialHubManager] Failed to refresh data:', err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleOpenPayment = (invoice?: SalesInvoiceRecord) => {
    setSelectedInvoiceForPayment(invoice || null);
    setPaymentDialogOpen(true);
  };

  const handlePaymentSuccess = (receipt: ReceiptData) => {
    setActiveReceipt(receipt);
    setReceiptModalOpen(true);
    refreshFinancialData();
  };

  const handlePrintReceipt = (invoice: SalesInvoiceRecord) => {
    const receipt = compileReceiptData({
      receiptNumber: `RCPT-${invoice.name}`,
      invoiceCode: invoice.name,
      patientName: invoice.patient_name || invoice.customer_name || invoice.customer,
      patientCode: invoice.patient || invoice.customer,
      serviceDescription: `سداد فاتورة ${invoice.name}`,
      amount: invoice.grand_total,
      currency: invoice.currency || 'EGP',
      paymentMethod: invoice.status === 'Paid' ? 'مسددة' : 'قيد السداد',
      referenceNo: invoice.name,
      cashierName: staffName,
      clinicBranch: selectedBranch,
    });
    setActiveReceipt(receipt);
    setReceiptModalOpen(true);
  };

  const handleOpenRefund = (invoice: SalesInvoiceRecord) => {
    setSelectedInvoiceForRefund(invoice);
    setRefundDialogOpen(true);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* ── Executive Financial Header ── */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200/90 bg-gradient-to-l from-purple-50/40 via-white to-slate-50/60 p-5 sm:p-6 shadow-xs">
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
                <strong className="text-slate-800 font-semibold">{selectedBranch}</strong>
              </p>
            </div>
          </div>

          {/* Quick Header Actions */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={refreshFinancialData}
              disabled={isRefreshing}
              className="h-10 px-3 rounded-xl border-slate-200 text-slate-700 hover:text-slate-900 gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              <span className="text-xs font-semibold">تحديث البيانات</span>
            </Button>

            <Button
              type="button"
              onClick={() => handleOpenPayment()}
              className="flex items-center gap-2 h-10 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>تحصيل سريع / سداد</span>
            </Button>
          </div>
        </div>
      </div>

      {/* ── KPI Metric Cards Strip ── */}
      <FinancialOverviewCards metrics={metrics} />

      {/* ── View Switcher Tabs ── */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center bg-slate-100/90 p-1 rounded-2xl border border-slate-200/90 shadow-2xs">
          <button
            type="button"
            onClick={() => setActiveTab('invoices')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'invoices'
                ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/60'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Receipt className={`w-4 h-4 ${activeTab === 'invoices' ? 'text-purple-600' : 'text-slate-400'}`} />
            <span>سجل الفواتير والمقبوضات</span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-100 text-purple-800">
              {invoices.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('closeout')}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === 'closeout'
                ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/60'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Wallet className={`w-4 h-4 ${activeTab === 'closeout' ? 'text-emerald-600' : 'text-slate-400'}`} />
            <span>الخزينة وتقفيل الوردية</span>
            {shiftSummary.isClosed ? (
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800 font-bold">
                مقفلة
              </span>
            ) : (
              <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-bold">
                نشطة
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ── Active Tab Content ── */}
      {activeTab === 'invoices' ? (
        <SalesInvoicesTable
          invoices={invoices}
          staffRole={staffRole}
          onRecordPayment={handleOpenPayment}
          onPrintReceipt={handlePrintReceipt}
          onIssueRefund={handleOpenRefund}
        />
      ) : (
        <DailyShiftCloseoutView
          summary={shiftSummary}
          staffName={staffName}
          onCloseoutSuccess={refreshFinancialData}
        />
      )}

      {/* ── Modals & Drawers ── */}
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
        onRefundSuccess={refreshFinancialData}
      />
    </div>
  );
}
