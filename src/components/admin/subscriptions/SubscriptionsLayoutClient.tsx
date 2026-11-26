'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Clock, ShieldCheck, Sparkles } from 'lucide-react';

export interface SubscriptionsLayoutClientProps {
  pendingCount?: number;
  children: React.ReactNode;
}

export function SubscriptionsLayoutClient({
  pendingCount = 0,
  children,
}: SubscriptionsLayoutClientProps) {
  const pathname = usePathname();

  const isPendingActive = pathname === '/admin/subscriptions' || pathname.startsWith('/admin/subscriptions/pending');
  const isActiveLedgerActive = pathname.startsWith('/admin/subscriptions/active');

  return (
    <div className="space-y-6" dir="rtl">
      {/* Upper Masthead Header */}
      <header className="rounded-3xl border border-slate-200/90 bg-white shadow-xs overflow-hidden">
        <div className="p-5 sm:p-6 bg-gradient-to-l from-teal-50/40 via-white to-slate-50/60 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-800 text-white shadow-md shadow-teal-900/10">
              <Sparkles className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-slate-900">
                إدارة الاشتراكات وباقات الرعاية الطبية
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                تدقيق إيصالات السداد، تفعيل الباقات الإكلينيكية، ومتابعة مدد الصلاحية والتجديد
              </p>
            </div>
          </div>
        </div>

        {/* Sub-Nav Tabs (Nested App Router Links) */}
        <nav className="flex items-center gap-2 px-5 py-2.5 bg-slate-50/70 border-t border-slate-100 overflow-x-auto text-xs font-bold">
          <Link
            href="/admin/subscriptions/pending"
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
              isPendingActive
                ? 'bg-white text-teal-900 shadow-xs border border-slate-200/80 font-extrabold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <Clock className="w-4 h-4 text-amber-500" />
            <span>طلبات التحويل المعلقة</span>
            {pendingCount > 0 && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-100 text-amber-900 font-bold">
                {pendingCount}
              </span>
            )}
          </Link>

          <Link
            href="/admin/subscriptions/active"
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl transition-all ${
              isActiveLedgerActive
                ? 'bg-white text-teal-900 shadow-xs border border-slate-200/80 font-extrabold'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-teal-600" />
            <span>سجل المشتركين الفعال</span>
          </Link>
        </nav>
      </header>

      {/* View Content */}
      <main>{children}</main>
    </div>
  );
}
