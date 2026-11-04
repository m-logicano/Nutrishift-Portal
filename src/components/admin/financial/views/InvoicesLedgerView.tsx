'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { SalesInvoicesTable } from '../SalesInvoicesTable';
import { FinancialOverviewCards } from '../FinancialOverviewCards';
import { RecordPaymentDialog } from '../RecordPaymentDialog';
import { ReceiptPrintModal } from '../ReceiptPrintModal';
import { IssueRefundDialog } from '../IssueRefundDialog';
import {
  type SalesInvoiceRecord,
  type FinancialOverviewMetrics,
  type ReceiptData,
  compileReceiptData,
} from '@/modules/admin/financial-types';

export interface InvoicesLedgerViewProps {
  invoices: SalesInvoiceRecord[];
  metrics: FinancialOverviewMetrics;
  staffRole?: string;
  branchName?: string;
  onRecordPayment?: (invoice: SalesInvoiceRecord) => void;
  onPrintReceipt?: (invoice: SalesInvoiceRecord) => void;
  onIssueRefund?: (invoice: SalesInvoiceRecord) => void;
}

export function InvoicesLedgerView({
  invoices,
  metrics,
  staffRole,
  branchName = 'NutriShift Main Clinic',
  onRecordPayment,
  onPrintReceipt,
  onIssueRefund,
}: InvoicesLedgerViewProps) {
  const router = useRouter();

  // Internal modal states
  const [internalPaymentOpen, setInternalPaymentOpen] = useState(false);
  const [selectedInvoiceForPayment, setSelectedInvoiceForPayment] = useState<SalesInvoiceRecord | null>(null);

  const [internalReceiptOpen, setInternalReceiptOpen] = useState(false);
  const [activeReceipt, setActiveReceipt] = useState<ReceiptData | null>(null);

  const [internalRefundOpen, setInternalRefundOpen] = useState(false);
  const [selectedInvoiceForRefund, setSelectedInvoiceForRefund] = useState<SalesInvoiceRecord | null>(null);

  const handleRecordPayment = (invoice: SalesInvoiceRecord) => {
    if (onRecordPayment) {
      onRecordPayment(invoice);
    } else {
      setSelectedInvoiceForPayment(invoice);
      setInternalPaymentOpen(true);
    }
  };

  const handlePrintReceipt = (invoice: SalesInvoiceRecord) => {
    if (onPrintReceipt) {
      onPrintReceipt(invoice);
    } else {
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
        cashierName: staffRole || 'طاقم العيادة',
        clinicBranch: branchName,
      });
      setActiveReceipt(receipt);
      setInternalReceiptOpen(true);
    }
  };

  const handleIssueRefund = (invoice: SalesInvoiceRecord) => {
    if (onIssueRefund) {
      onIssueRefund(invoice);
    } else {
      setSelectedInvoiceForRefund(invoice);
      setInternalRefundOpen(true);
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* ── KPI Metric Cards Strip (Only for Invoices / Revenue Ledger) ── */}
      <FinancialOverviewCards metrics={metrics} />

      {/* ── Invoices Data Table ── */}
      <SalesInvoicesTable
        invoices={invoices}
        staffRole={staffRole}
        onRecordPayment={handleRecordPayment}
        onPrintReceipt={handlePrintReceipt}
        onIssueRefund={handleIssueRefund}
      />

      {/* Modals */}
      <RecordPaymentDialog
        open={internalPaymentOpen}
        onOpenChange={setInternalPaymentOpen}
        invoice={selectedInvoiceForPayment}
        onPaymentSuccess={(receipt) => {
          setActiveReceipt(receipt);
          setInternalReceiptOpen(true);
          router.refresh();
        }}
      />

      <ReceiptPrintModal
        open={internalReceiptOpen}
        onOpenChange={setInternalReceiptOpen}
        receipt={activeReceipt}
      />

      <IssueRefundDialog
        open={internalRefundOpen}
        onOpenChange={setInternalRefundOpen}
        invoice={selectedInvoiceForRefund}
        onRefundSuccess={() => router.refresh()}
      />
    </div>
  );
}
