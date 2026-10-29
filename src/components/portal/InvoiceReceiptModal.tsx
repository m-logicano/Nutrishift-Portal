'use client';

import React from 'react';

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
  if (!isOpen || !invoice) return null;

  const handlePrint = () => {
    window.print();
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
            paddingBottom: '1.2rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <span style={{ fontSize: '2.2rem' }}>🧾</span>
            <div>
              <h3
                className="modal-title"
                style={{ margin: 0, fontSize: '1.95rem', color: 'var(--ns-forest)' }}
                data-ns-i18n="modal_receipt_title"
              >
                الفاتورة الضريبية الرسمية
              </h3>
              <span style={{ fontSize: '1.3rem', color: 'var(--ns-text-muted)', fontWeight: 700 }}>
                عيادات نيوتري شيفت للتغذية الإكلينيكية وعلاج الجذور
              </span>
            </div>
          </div>
          <button type="button" className="modal-close-btn" onClick={onClose} aria-label="إغلاق">
            ✕
          </button>
        </div>

        {/* Invoice Body */}
        <div className="invoice-receipt-body" id="invoiceReceiptContent" style={{ padding: '1.5rem 0' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem', background: '#F8FAF8', padding: '16px', borderRadius: '12px', border: '1px solid #E6EAE7' }}>
            <div>
              <div style={{ fontSize: '1.2rem', color: '#64748B', fontWeight: 700 }}>رقم الفاتورة:</div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: 'var(--ns-forest)' }}>{invoice.id}</div>
            </div>
            <div>
              <div style={{ fontSize: '1.2rem', color: '#64748B', fontWeight: 700 }}>تاريخ الإصدار:</div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#334155' }}>{invoice.date}</div>
            </div>
            <div>
              <div style={{ fontSize: '1.2rem', color: '#64748B', fontWeight: 700 }}>اسم المريض:</div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#334155' }}>{invoice.patientName || 'المشترك'}</div>
            </div>
            <div>
              <div style={{ fontSize: '1.2rem', color: '#64748B', fontWeight: 700 }}>رقم الملف الطبي (ERP):</div>
              <div style={{ fontSize: '1.45rem', fontWeight: 800, color: '#334155' }}>{invoice.erpCode || '#NS-9842'}</div>
            </div>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: '1.5rem' }}>
            <thead>
              <tr style={{ background: '#F1F5F9', borderBottom: '2px solid #CBD5E1' }}>
                <th style={{ padding: '10px 12px', textAlign: 'start', fontSize: '1.3rem', color: '#475569' }}>البيان / الخدمة</th>
                <th style={{ padding: '10px 12px', textAlign: 'center', fontSize: '1.3rem', color: '#475569' }}>الحالة</th>
                <th style={{ padding: '10px 12px', textAlign: 'end', fontSize: '1.3rem', color: '#475569' }}>المبلغ الإجمالي</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ borderBottom: '1px solid #E2E8F0' }}>
                <td style={{ padding: '12px', fontWeight: 800, color: 'var(--ns-forest)', fontSize: '1.4rem' }}>{invoice.planName}</td>
                <td style={{ padding: '12px', textAlign: 'center' }}>
                  <span style={{ background: '#DCFCE7', color: '#15803D', padding: '3px 10px', borderRadius: '999px', fontSize: '1.2rem', fontWeight: 800 }}>
                    {invoice.status || 'معتمد ومسدد ✓'}
                  </span>
                </td>
                <td style={{ padding: '12px', textAlign: 'end', fontWeight: 900, fontSize: '1.5rem', color: 'var(--ns-forest)' }}>
                  {invoice.amount}
                </td>
              </tr>
            </tbody>
          </table>

          <div style={{ background: '#FEFCE8', border: '1px solid #FEF08A', padding: '12px 16px', borderRadius: '10px', fontSize: '1.25rem', color: '#854D0E', lineHeight: '1.6' }}>
            ℹ️ تم إصدار هذا الإيصال إلكترونياً من الإدارة المالية لعيادات نيوتري شيفت وهو معتمد للأغراض الضريبية والتأمينية.
          </div>
        </div>

        {/* Footer */}
        <div
          className="modal-footer"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '1rem',
            paddingTop: '1.4rem',
            borderTop: '1.5px solid #e2e8f0',
            flexWrap: 'wrap',
          }}
        >
          <button
            type="button"
            onClick={handlePrint}
            className="gh-btn-accent"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', fontSize: '1.4rem', padding: '0.85rem 1.6rem', borderRadius: '10px', border: 'none', cursor: 'pointer' }}
          >
            <span>🖨️</span> <span data-ns-i18n="btn_print_receipt">طباعة الفاتورة أو حفظ PDF</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="gh-btn-light"
            style={{ fontSize: '1.35rem', padding: '0.85rem 1.4rem', borderRadius: '10px', border: '1px solid #D8DFDA', background: '#FFFFFF', cursor: 'pointer' }}
          >
            إغلاق النافذة
          </button>
        </div>
      </div>
    </div>
  );
}
