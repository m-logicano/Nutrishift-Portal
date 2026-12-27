'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  Search,
  RefreshCw,
  ShieldCheck,
  AlertCircle,
  Loader2,
  PlusCircle,
  Clock,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  listActiveSubscriptionsAction,
  type ActiveSubscriptionRow,
} from '@/actions/subscriptions';
import { SubscriptionStatusBadge } from '@/components/subscriptions/SubscriptionStatusBadge';
import { SubscriptionCountdownPill } from '@/components/subscriptions/SubscriptionCountdownPill';
import { PatientProfileLink } from '@/components/admin/PatientProfileLink';
import { ActivateSubscriptionModal } from './ActivateSubscriptionModal';
import { SUBSCRIPTIONS_COPY_AR } from '@/copy/subscriptions.ar';
import { formatDateDDMMYYYY } from '@/lib/timezone';

export function ActiveSubscriptionsLedgerView() {
  const [subscribers, setSubscribers] = useState<ActiveSubscriptionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  // Activate / Renew Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState<{
    id: string;
    name: string;
  } | null>(null);

  const fetchSubscribers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await listActiveSubscriptionsAction({
        search: search.trim() || undefined,
        status: statusFilter,
        page: 0,
        pageSize: 50,
      });

      if (!res.success) {
        setError(res.error || 'فشل تحميل سجل الاشتراكات.');
      } else {
        setSubscribers(res.subscribers || []);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ في تحميل الاشتراكات.');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    let cancelled = false;
    listActiveSubscriptionsAction({
      status: statusFilter,
      page: 0,
      pageSize: 50,
    })
      .then((res) => {
        if (cancelled) return;
        if (!res.success) {
          setError(res.error || 'فشل تحميل سجل الاشتراكات.');
        } else {
          setError(null);
          setSubscribers(res.subscribers || []);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'حدث خطأ في تحميل الاشتراكات.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchSubscribers();
  };

  const handleOpenRenew = (sub: ActiveSubscriptionRow) => {
    setSelectedPatient({ id: sub.patientId, name: sub.patientName });
    setModalOpen(true);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header Shelf */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-white border border-slate-200/90 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-700 border border-teal-200">
              <ShieldCheck className="w-4 h-4" />
            </span>
            <h2 className="text-base font-extrabold text-slate-900">
              {SUBSCRIPTIONS_COPY_AR.admin.activeLedgerTitle}
            </h2>
          </div>
          <p className="text-xs text-slate-500">
            {SUBSCRIPTIONS_COPY_AR.admin.activeLedgerSubtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setSelectedPatient(null);
              setModalOpen(true);
            }}
            className="bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs gap-1.5 shadow-xs"
          >
            <PlusCircle className="w-3.5 h-3.5" />
            <span>تفعيل اشتراك يدوي</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={fetchSubscribers}
            disabled={loading}
            className="text-xs gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>تحديث</span>
          </Button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="p-4 rounded-3xl bg-white border border-slate-200/90 shadow-xs space-y-3">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              placeholder="البحث بالاسم، كود المريض، أو رقم الهاتف..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-3 pr-10 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <Button type="submit" size="sm" className="bg-slate-900 hover:bg-slate-800 text-white text-xs px-4">
            بحث
          </Button>
        </form>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1 text-xs">
          <span className="text-slate-400 text-[11px] font-bold ml-2">الحالة:</span>
          {[
            { id: 'all', label: 'الكل' },
            { id: 'active', label: 'نشط' },
            { id: 'expiring_soon', label: 'قريب الانتهاء (≤ 7 أيام)' },
            { id: 'expired', label: 'منتهي' },
            { id: 'vip', label: 'باقة VIP' },
            { id: 'intensive', label: 'باقة مكثفة' },
            { id: 'starter', label: 'باقة ستارتر' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStatusFilter(f.id)}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all ${
                statusFilter === f.id
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Error Alert */}
      {error && (
        <div className="flex items-center gap-2 rounded-2xl bg-rose-50 p-4 text-xs font-medium text-rose-800 border border-rose-200">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Subscribers Table */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-slate-200 text-slate-400 gap-3">
          <Loader2 className="w-6 h-6 animate-spin text-teal-600" />
          <span className="text-xs font-bold">جاري تحميل سجل المشتركين...</span>
        </div>
      ) : subscribers.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 bg-white rounded-3xl border border-slate-200/90 text-center space-y-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-50 text-slate-400 border border-slate-200">
            <Clock className="w-6 h-6 text-slate-400" />
          </div>
          <h3 className="text-sm font-bold text-slate-800">لا توجد اشتراكات مطابقة للبحث أو التصفية</h3>
          <p className="text-xs text-slate-500 max-w-md">
            يمكنك تفعيل اشتراك لمراجع جديد أو تعديل معايير البحث والفلترة.
          </p>
        </div>
      ) : (
        <div className="rounded-3xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50/80 text-slate-500 border-b border-slate-100 font-bold">
                <tr>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.patientName}</th>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.plan}</th>
                  <th className="px-5 py-3.5">المهلة المتبقية</th>
                  <th className="px-5 py-3.5">{SUBSCRIPTIONS_COPY_AR.admin.expiresAt}</th>
                  <th className="px-5 py-3.5 text-center">{SUBSCRIPTIONS_COPY_AR.admin.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {subscribers.map((sub) => (
                  <tr key={sub.patientId} className="hover:bg-slate-50/60 transition-colors">
                    {/* Patient Contact */}
                    <td className="px-5 py-4">
                      <div className="space-y-0.5">
                        <PatientProfileLink
                          patientId={sub.patientId}
                          patientName={sub.patientName}
                          patientPhone={sub.mobile}
                          showIcon
                          className="font-bold text-slate-900 hover:text-teal-700"
                        />
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 font-mono">
                          <span>{sub.patientId}</span>
                          {sub.mobile && (
                            <>
                              <span>•</span>
                              <span dir="ltr">{sub.mobile}</span>
                            </>
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Tier Badge */}
                    <td className="px-5 py-4">
                      <SubscriptionStatusBadge
                        tier={sub.tier}
                        status={sub.status}
                        daysRemaining={sub.daysRemaining ?? undefined}
                        isExpiringSoon={sub.isExpiringSoon}
                        locale="ar"
                        size="sm"
                      />
                    </td>

                    {/* Expiration Countdown Pill */}
                    <td className="px-5 py-4">
                      <SubscriptionCountdownPill
                        daysRemaining={sub.daysRemaining ?? 0}
                        status={sub.status}
                        locale="ar"
                      />
                    </td>

                    {/* Expiration Date */}
                    <td className="px-5 py-4 font-mono text-slate-700 text-[11px]">
                      {sub.expiresAt ? formatDateDDMMYYYY(sub.expiresAt) : 'غير محدد'}
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4">
                      <div className="flex items-center justify-center gap-2">
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleOpenRenew(sub)}
                          className="bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold h-8 px-2.5"
                        >
                          تجديد / تمديد
                        </Button>
                        <PatientProfileLink
                          patientId={sub.patientId}
                          patientName={sub.patientName}
                          patientPhone={sub.mobile}
                          className="px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 text-[11px] font-bold transition-colors no-underline hover:no-underline"
                        >
                          الملف الطبي
                        </PatientProfileLink>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Activation / Renewal Modal */}
      <ActivateSubscriptionModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        patientId={selectedPatient?.id}
        patientName={selectedPatient?.name}
        onActivated={fetchSubscribers}
      />
    </div>
  );
}
