'use client';

import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import './receipt-print.css';
import {
  Printer,
  Share2,
  X,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { ReceiptData } from '@/modules/admin/financial-types';
import { buildWhatsAppUrl } from '@/lib/whatsapp/url-builder';
import { fetchRenderedTemplateForAdmin } from '@/lib/templates/render-client';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  receipt: ReceiptData | null;
}

export function ReceiptPrintModal({ open, onOpenChange, receipt }: Props) {
  if (!receipt) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleWhatsAppShare = async () => {
    const rendered = await fetchRenderedTemplateForAdmin({
      keyOrId: 'billing.manual_receipt_share',
      channel: 'whatsapp',
      locale: 'ar',
      variables: {
        patientName: receipt.patientName,
        amount: String(receipt.amount),
        currency: receipt.currency,
        receiptNumber: receipt.receiptNumber,
        serviceDescription: receipt.serviceDescription ?? '',
        paymentMethod: receipt.paymentMethod ?? '',
        date: receipt.date ?? '',
        time: receipt.time ?? '',
        clinicBranch: receipt.clinicBranch ?? '',
      },
    });
    if (!rendered) {
      return;
    }
    const url = buildWhatsAppUrl(receipt.patientPhone, rendered);
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 print:hidden" />
        <Dialog.Content
          dir="rtl"
          className="fixed left-[50%] top-[50%] z-50 w-full max-w-md translate-x-[-50%] translate-y-[-50%] rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 max-h-[95vh] overflow-y-auto print:fixed print:inset-0 print:m-0 print:p-0 print:border-none print:shadow-none print:w-full print:max-w-none print:h-auto"
        >
          {/* Action buttons bar (hidden when printing) */}
          <div className="flex items-center justify-between pb-4 border-b border-slate-100 print:hidden">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              <Dialog.Title className="text-sm font-bold text-slate-900">
                إيصال سداد رسمي معتمد
              </Dialog.Title>
            </div>

            <Dialog.Close asChild>
              <button
                type="button"
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-5 h-5" />
              </button>
            </Dialog.Close>
          </div>

          {/* ── 80mm Continuous Thermal Receipt Container ── */}
          <div className="print-receipt-container my-4 p-5 rounded-xl border border-dashed border-slate-300 bg-slate-50/50 text-slate-900 font-mono text-xs space-y-3.5 print:border-none print:p-0 print:m-0 print:bg-white print:text-black">
            {/* Clinic Brand Header */}
            <div className="text-center space-y-1 pb-3 border-b border-dashed border-slate-300">
              <div className="font-extrabold text-base tracking-tight text-slate-900 font-sans">
                عيادات نيوتري شيفت التخصصية
              </div>
              <div className="text-[11px] text-slate-500 font-sans">
                NutriShift Medical & Nutrition Center
              </div>
              <div className="text-[10px] text-slate-400 font-sans mt-0.5">
                {receipt.clinicBranch}
              </div>
            </div>

            {/* Receipt Identification Metadata */}
            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">رقم الإيصال:</span>
                <span className="font-bold text-slate-900">{receipt.receiptNumber}</span>
              </div>
              {receipt.invoiceCode && (
                <div className="flex justify-between">
                  <span className="text-slate-500">رقم الفاتورة:</span>
                  <span className="font-semibold text-slate-800">{receipt.invoiceCode}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-500">التاريخ:</span>
                <span>{receipt.date}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">الوقت:</span>
                <span>{receipt.time}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">أمين الخزينة:</span>
                <span>{receipt.cashierName}</span>
              </div>
            </div>

            {/* Patient Info Strip */}
            <div className="py-2 border-y border-dashed border-slate-300 space-y-1 text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-500">اسم المريض:</span>
                <span className="font-bold text-slate-900 font-sans">{receipt.patientName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">كود المريض:</span>
                <span className="text-slate-700">{receipt.patientCode}</span>
              </div>
              {receipt.patientPhone && (
                <div className="flex justify-between">
                  <span className="text-slate-500">الهاتف:</span>
                  <span className="text-slate-700">{receipt.patientPhone}</span>
                </div>
              )}
            </div>

            {/* Service & Charge Breakdown */}
            <div className="space-y-1.5 py-1">
              <div className="flex justify-between font-semibold text-xs text-slate-800 font-sans">
                <span>{receipt.serviceDescription}</span>
                <span className="font-mono font-bold">
                  {receipt.amount} {receipt.currency}
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">طريقة الدفع:</span>
                <span className="font-semibold text-slate-800">{receipt.paymentMethod}</span>
              </div>
              {receipt.referenceNo && (
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>مرجع المعاملة:</span>
                  <span>{receipt.referenceNo}</span>
                </div>
              )}
            </div>

            {/* Total Highlight */}
            <div className="pt-2 border-t-2 border-slate-800 flex justify-between items-center text-sm font-black text-slate-950 font-mono">
              <span>الإجمالي المسدد:</span>
              <span className="text-base text-emerald-700">
                {receipt.amount} {receipt.currency}
              </span>
            </div>

            {/* Clinic Receipt Footer */}
            <div className="text-center pt-3 border-t border-dashed border-slate-300 text-[10px] text-slate-400 space-y-0.5 font-sans">
              <div>شكراً لثقتكم بعيادات نيوتري شيفت</div>
              <div>نتمنى لكم دوام الصحة والعافية</div>
              <div className="font-mono text-[9px] pt-1">NutriShift Portal System v1.0</div>
            </div>
          </div>

          {/* Action Footer Buttons (hidden when printing) */}
          <div className="flex flex-col sm:flex-row items-center gap-2 pt-2 border-t border-slate-100 print:hidden">
            <Button
              type="button"
              onClick={handlePrint}
              className="w-full sm:flex-1 h-10 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-white gap-2 shadow-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الإيصال (80mm)</span>
            </Button>

            <Button
              type="button"
              onClick={handleWhatsAppShare}
              className="w-full sm:flex-1 h-10 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white gap-2 shadow-xs cursor-pointer"
            >
              <Share2 className="w-4 h-4" />
              <span>مشاركة عبر واتساب</span>
            </Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
