'use client';

import React, { useState } from 'react';
import { requestRefundAction } from '@/actions/billing';

interface InvoiceData {
  id: string;
  date: string;
  planName: string;
  amount: string;
  status: string;
  patientName?: string;
  erpCode?: string;
}

interface InvoiceReceiptModalProps {
  isOpen: boolean;
  invoice: InvoiceData | null;
  onClose: () => void;
}

export function InvoiceReceiptModal({
  isOpen,
  invoice,
  onClose,
}: InvoiceReceiptModalProps) {
  const [showRefundForm, setShowRefundForm] = useState(false);
  const [refundAmount, setRefundAmount] = useState<string>('');
  const [refundReason, setRefundReason] = useState<string>('');
  const [refundLoading, setRefundLoading] = useState(false);
  const [refundResult, setRefundResult] = useState<{ success: boolean; message: string } | null>(null);

  if (!isOpen || !invoice) return null;

  const handlePrint = () => {
    window.print();
  };

  const numericTotal = parseFloat(invoice.amount.replace(/[^0-9.]/g, '')) || 0;

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(refundAmount) || numericTotal;
    if (amt <= 0) {
      setRefundResult({ success: false, message: 'يرجى تحديد مبلغ صالح للاسترداد' });
      return;
    }

    setRefundLoading(true);
    setRefundResult(null);

    const res = await requestRefundAction(invoice.id, amt, refundReason);
    setRefundLoading(false);

    if (res.success) {
      setRefundResult({
        success: true,
        message: `تم إصدار إشعار دائن (Credit Note) برقم ${res.creditNoteId} وإيداع طلب الاسترداد في السجل المحاسبي بنجاح.`,
      });
    } else {
      setRefundResult({
        success: false,
        message: res.error || 'فشل إتمام طلب الاسترداد',
      });
    }
  };

  return (
    <div
      id="invoiceReceiptModal"
      className="gh-portal-modal-overlay"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="gh-portal-modal-card invoice-receipt-card"
        onClick={(e) => e.stopPropagation()}
        style={{ maxWidth: '720px', width: '94%', maxHeight: '90vh', overflowY: 'auto' }}
      >
        {/* Header */}
        <div
          className="modal-header"
          style={{
            borderBottom: '2px solid var(--ns-ochre)',
            paddingBottom: '12px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '22px' }}>🧾</span>
            <div>
              <h3
                className="modal-title"
                style={{ margin: 0, fontSize: '19.5px', color: 'var(--ns-forest)' }}
                data-ns-i18n="modal_receipt_title"
              >
                الفاتورة الضريبية الرسمية
              </h3>
              <span style={{ fontSize: '13px', color: 'var(--ns-text-muted)', fontWeight: 700 }}>
                عيادات نيوتري شيفت للتغذية الإكلينيكية وعلاج الجذور
              </span>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
        </div>

        {/* Invoice Body */}
        <div className="invoice-receipt-body" id="invoiceReceiptContent" style={{ padding: '15px 0' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '15px', background: '#F8FAF8', padding: '16px', borderRadius: '12px', border: '1px solid #E6EAE7' }}>
            <div>
              <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700 }}>رقم الفاتورة:</div>
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: 'var(--ns-forest)' }}>{invoice.id}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700 }}>تاريخ الإصدار:</div>
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#334155' }}>{invoice.date}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700 }}>اسم المريض:</div>
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#334155' }}>{invoice.patientName || 'المشترك'}</div>
            </div>
            <div>
              <div style={{ fontSize: '12px', color: '#64748B', fontWeight: 700 }}>رقم الملف الطبي (ERP):</div>
              <div style={{ fontSize: '14.5px', fontWeight: 800, color: '#334155' }}>{invoice.erpCode || '#NS-9842'}</div>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '15px' }}>
            <thead>
              <tr style={{ background: '#F1F5F9', borderBottom: '2px solid #CBD5E1' }}>
                <th style={{ padding: '10px 12px', textAlign: 'start', fontSize: '13px', color: '#475569' }}>البيان / الخدمة</th>
                <th style={{ padding: '10px 12px', textAlign: 'center', fontSize: '13px', color: '#475569' }}>الحالة</th>
                <th style={{ padding: '10px 12px', textAlign: 'end', fontSize: '13px', color: '#475569' }}>المبلغ الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                <td style={{ padding: '12px', fontWeight: 800, color: 'var(--ns-forest)', fontSize: '14px' }}>{invoice.planName}</td>
                <td style={{ padding: '12px', textAlign: 'center' }}>
                  <span style={{ background: '#DCFCE7', color: '#15803D', padding: '3px 10px', borderRadius: '999px', fontSize: '12px', fontWeight: 800 }}>
                    {invoice.status || 'معتمد ومسدد ✓'}
                  </span>
                </td>
                <td style={{ padding: '12px', textAlign: 'end', fontWeight: 900, fontSize: '15px', color: 'var(--ns-forest)' }}>
                  {invoice.amount}
                </td>
              </tr>
            </tbody>
          </table>

          <div style={{ background: '#FEFCE8', border: '1px solid #FEF08A', padding: '12px 16px', borderRadius: '10px', fontSize: '12.5px', color: '#854D0E', lineHeight: '1.6' }}>
            ℹ️ تم إصدار هذا الإيصال إلكترونياً من الإدارة المالية لعيادات نيوتري شيفت وهو معتمد للأغراض الضريبية والتأمينية.
          </div>

          {/* Refund Section */}
          <div style={{ marginTop: '15px', borderTop: '1px solid #E2E8F0', paddingTop: '12px' }}>
            {!showRefundForm && !refundResult && (
              <button
                type="button"
                onClick={() => {
                  setShowRefundForm(true);
                  setRefundAmount(numericTotal.toString());
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#DC2626',
                  fontSize: '12.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  textDecoration: 'underline',
                }}
              >
                ↩ طلب استرداد المبلغ (Refund Request)
              </button>
            )}

            {showRefundForm && !refundResult && (
              <form onSubmit={handleRefundSubmit} style={{ background: '#FEF2F2', border: '1px solid #FCA5A5', padding: '16px', borderRadius: '12px' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '14px', color: '#991B1B', fontWeight: 800 }}>طلب استرداد الفاتورة</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '10px', marginBottom: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: '#7F1D1D', fontWeight: 700, marginBottom: '4px' }}>
                      المبلغ المراد استرداده:
                    </label>
                    <input
                      type="number"
                      step="any"
                      max={numericTotal}
                      value={refundAmount}
                      onChange={(e) => setRefundAmount(e.target.value)}
                      style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #F87171', fontSize: '13px' }}
                      required
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', color: '#7F1D1D', fontWeight: 700, marginBottom: '4px' }}>
                      سبب الاسترداد:
                    </label>
                    <input
                      type="text"
                      value={refundReason}
                      onChange={(e) => setRefundReason(e.target.value)}
                      placeholder="مثال: عدم القدرة على استكمال المتابعة"
                      style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', border: '1px solid #F87171', fontSize: '13px' }}
                      required
                    />
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    type="submit"
                    disabled={refundLoading}
                    style={{ background: '#DC2626', color: '#FFF', border: 'none', padding: '8px 16px', borderRadius: '8px', fontSize: '13px', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {refundLoading ? 'جاري المعالجة...' : 'تأكيد طلب الاسترداد'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRefundForm(false)}
                    style={{ background: '#FFF', border: '1px solid #CBD5E1', padding: '8px 14px', borderRadius: '8px', fontSize: '12.5px', cursor: 'pointer' }}
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            )}

            {refundResult && (
              <div style={{ background: refundResult.success ? '#DCFCE7' : '#FEE2E2', border: `1px solid ${refundResult.success ? '#86EFAC' : '#FCA5A5'}`, padding: '14px 18px', borderRadius: '10px', fontSize: '13px', color: refundResult.success ? '#166534' : '#991B1B', fontWeight: 700 }}>
                {refundResult.message}
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div
          className="modal-footer"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
            paddingTop: '14px',
            borderTop: '1.5px solid #e2e8f0',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={handlePrint}
            className="gh-btn-accent"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '14px', padding: '8.5px 16px', borderRadius: '10px', border: 'none', cursor: 'pointer' }}
          >
            <span>🖨️</span> <span data-ns-i18n="btn_print_receipt">طباعة الفاتورة أو حفظ PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="gh-btn-light"
            style={{ fontSize: '13.5px', padding: '8.5px 14px', borderRadius: '10px', border: '1px solid #D8DFDA', background: '#FFFFFF', cursor: 'pointer' }}
          >
            إغلاق النافذة
          </button>
        </div>
      </div>
    </div>
  );
}
