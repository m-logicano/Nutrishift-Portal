'use client';

import React, { useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { PortalTranslations } from '@/lib/i18n/dictionaries';
import { formatDateDDMMYYYY } from '@/lib/timezone';
import { SUBSCRIPTION_CONFIG } from '@/config/subscriptions';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { SUBSCRIPTIONS_COPY_EN } from '@/copy/subscriptions.en';
import type { SubscriptionTelemetry } from '@/modules/subscriptions/domain/subscription.types';
import { PatientSubscriptionCard } from '@/components/portal/PatientSubscriptionCard';
import { MarketingRedirectBanner } from '@/components/subscriptions/MarketingRedirectBanner';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import { SubscriptionCountdownPill } from '@/components/subscriptions/SubscriptionCountdownPill';
import type { InvoiceRecord } from '@/components/portal/UnifiedPortalApp';

interface PortalSubscriptionSectionProps {
  telemetry: SubscriptionTelemetry;
  isCustomerUser: boolean;
  erpCode: string;
  invoices: InvoiceRecord[];
  locale: 'ar' | 'en';
  t: PortalTranslations;
  onPreviewInvoice: (invoice: InvoiceRecord) => void;
}

export function PortalSubscriptionSection({
  telemetry,
  isCustomerUser,
  erpCode,
  invoices,
  locale,
  t,
  onPreviewInvoice,
}: PortalSubscriptionSectionProps) {
  const [financialSubTab, setFinancialSubTab] = useState<'subscriptions' | 'receipts'>('subscriptions');
  const isEn = locale === 'en';
  const copy = isEn ? SUBSCRIPTIONS_COPY_EN : SUBSCRIPTIONS_COPY_AR;
  const hasNonFreeSubscription =
    telemetry.tier !== 'free' || telemetry.status === 'pending_review';
  const websitePackagesUrl = `${SUBSCRIPTION_CONFIG.businessWebsiteUrl}${SUBSCRIPTION_CONFIG.packagesPath}?utm_source=portal&utm_medium=subscription_card`;

  return (
    <div
      data-testid="section-subscription-packages"
      className="gh-portal-table-card space-y-6"
      style={{ padding: '24px' }}
    >
      {/* Section 2 Header */}
      <div className="border-b border-[#E6EAE7] pb-4">
        <h3 className="text-lg font-extrabold text-[#1C3B2B] m-0">
          {t.packagesTab.subscriptionSectionTitle}
        </h3>
        <p className="text-sm text-[#56685E] mt-1 m-0">
          {t.packagesTab.subscriptionSectionDesc}
        </p>
      </div>

      {/* Sub-segmented Financial Tabs: Subscriptions vs Receipts */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          data-testid="tab-financial-subscriptions"
          onClick={() => setFinancialSubTab('subscriptions')}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            financialSubTab === 'subscriptions'
              ? 'bg-[#1C3B2B] text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          {t.packagesTab.subscriptionsTabTitle}
        </button>
        <button
          type="button"
          data-testid="tab-financial-receipts"
          onClick={() => setFinancialSubTab('receipts')}
          className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer ${
            financialSubTab === 'receipts'
              ? 'bg-[#1C3B2B] text-white shadow-xs'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          {t.packagesTab.receiptsTabTitle}
        </button>
      </div>

      {financialSubTab === 'subscriptions' && (
        <div className="space-y-6">
          {/* Free Tier Info Banner when user has no active/pending paid subscription */}
          {!hasNonFreeSubscription && (
            <div
              data-testid="free-tier-subscription-card"
              className="p-6 rounded-2xl bg-[#F9F8F6] border border-[#E6EAE7] space-y-3"
            >
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-slate-200/80 text-slate-700">
                  {t.packagesTab.freeTierBadge}
                </span>
                <span className="text-xs text-slate-500 font-bold font-mono">
                  {erpCode}
                </span>
              </div>
              <h4 className="text-base font-bold text-[#1C3B2B] m-0">{t.packagesTab.freeTierTitle}</h4>
              <p className="text-xs text-[#56685E] leading-relaxed m-0">{t.packagesTab.freeTierDesc}</p>
            </div>
          )}

          {/* Clinical Patient Subscription Telemetry Card */}
          {!isCustomerUser && hasNonFreeSubscription && (
            <PatientSubscriptionCard telemetry={telemetry} locale={locale} />
          )}

          {/* Customer-Safe Subscription Card (no clinical/AI quota telemetry) */}
          {isCustomerUser && hasNonFreeSubscription && (
            <div
              data-testid="customer-subscription-summary-card"
              className="rounded-2xl border border-[#E6EAE7] bg-white p-6 shadow-xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <SubscriptionStatusBadge
                    tier={telemetry.tier}
                    status={telemetry.status}
                    daysRemaining={telemetry.daysRemaining}
                    isExpiringSoon={telemetry.isExpiringSoon}
                    locale={locale}
                    size="md"
                  />
                  <h4 className="font-extrabold text-[#1C3B2B] text-base m-0">
                    {isEn ? telemetry.tierNameEn : telemetry.tierNameAr}
                  </h4>
                </div>
                <SubscriptionCountdownPill
                  daysRemaining={telemetry.daysRemaining}
                  status={telemetry.status}
                  locale={locale}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-[#56685E]">
                <span className="font-mono font-bold">{erpCode}</span>
                <a
                  href={websitePackagesUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 font-bold text-[#1C3B2B] hover:text-[#9A7B38] transition-colors"
                >
                  <span>{copy.telemetry.viewAllPackages}</span>
                  <ArrowUpRight className="w-3.5 h-3.5 rtl:rotate-180" />
                </a>
              </div>
            </div>
          )}

          {/* Marketing Packages Decoupled Banner (SSOT: Nutrishift-Business-Website) */}
          <div id="packagesBannerContainer" className="pt-2">
            <MarketingRedirectBanner locale={locale} />
          </div>
        </div>
      )}

      {financialSubTab === 'receipts' && (
        <div>
          <div className="table-header-wrap" style={{ alignItems: 'flex-start' }}>
            <div>
              <h4 className="card-subtitle" data-ns-i18n="invoices_card_title" style={{ margin: '0 0 6px 0' }}>
                {t.packagesTab.invoicesTitle}
              </h4>
              <p style={{ color: 'var(--ns-text-muted)', fontSize: '13.5px', margin: 0 }} data-ns-i18n="invoices_card_desc">
                {t.packagesTab.invoicesDesc}
              </p>
            </div>
            <span className="enc-status-indicator" style={{ fontSize: '13px', fontWeight: 700, color: '#166534', background: '#DCFCE7', padding: '6px 14px', borderRadius: '999px', border: '1px solid #86EFAC', whiteSpace: 'nowrap' }}>
              {t.packagesTab.invoicesSyncBadge}
            </span>
          </div>

          <div id="erp-invoices-list" style={{ padding: '10px 0' }}>
            {invoices.length > 0 ? (
              <div className="table-scroll">
                <table className="gh-table">
                  <thead>
                    <tr>
                      <th>{isEn ? 'Invoice #' : 'رقم الفاتورة'}</th>
                      <th>{isEn ? 'Issued Date' : 'تاريخ الإصدار'}</th>
                      <th>{isEn ? 'Service / Package' : 'الخدمة / الباقة'}</th>
                      <th>{isEn ? 'Total' : 'الإجمالي'}</th>
                      <th>{isEn ? 'Status' : 'الحالة'}</th>
                      <th>{isEn ? 'Action' : 'الإجراء'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv, idx) => (
                      <tr key={idx}>
                        <td><strong>{inv.id}</strong></td>
                        <td>{formatDateDDMMYYYY(inv.date)}</td>
                        <td>{inv.planName}</td>
                        <td><strong>{inv.amount}</strong></td>
                        <td>
                          <span style={{ background: '#DCFCE7', color: '#166534', padding: '2px 8px', borderRadius: '6px', fontSize: '12px', fontWeight: 800 }}>
                            {inv.status}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => onPreviewInvoice(inv)}
                            className="gh-btn-accent-sm"
                          >
                            {isEn ? 'Preview 📄' : 'معاينة 📄'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="ns-invoices-empty-card">
                <div className="ns-empty-icon">🧾</div>
                <h4 className="ns-empty-title">
                  {isEn ? 'No invoices or receipts recorded yet' : 'لا توجد فواتير أو اشتراكات مسجلة حالياً'}
                </h4>
                <p className="ns-empty-desc">
                  {isEn
                    ? 'When you subscribe to a clinical care package or renew your plan, your tax invoices and official receipts will appear here for viewing and printing.'
                    : 'عند اشتراكك في إحدى باقات الرعاية الإكلينيكية أو تجديد خطتك، ستظهر هنا جميع فواتيرك الضريبية وإيصالات السداد المعتمدة الصادرة باسمك فور اعتمادها من العيادة مع إمكانية طباعتها وحفظها.'}
                </p>
                <button
                  type="button"
                  onClick={() => setFinancialSubTab('subscriptions')}
                  className="gh-btn-accent-sm"
                >
                  {isEn ? 'View Subscription & Packages ↓' : 'استعراض باقات الرعاية المتاحة ↓'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
