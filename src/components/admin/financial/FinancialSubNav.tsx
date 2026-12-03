'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Receipt,
  Wallet,
  RotateCcw,
  CalendarCheck2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export interface FinancialSubNavProps {
  invoicesCount?: number;
  paymentsCount?: number;
  refundsCount?: number;
  insuranceCount?: number;
  isShiftClosed?: boolean;
}

export function FinancialSubNav({
  invoicesCount = 0,
  paymentsCount,
  refundsCount,
  insuranceCount,
  isShiftClosed = false,
}: FinancialSubNavProps) {
  const pathname = usePathname();

  const links = [
    {
      href: '/admin/financial/invoices',
      label: 'سجل الفواتير والمقبوضات',
      icon: Receipt,
      activeColor: 'text-purple-600 border-purple-600 bg-purple-50/40',
      badge: invoicesCount > 0 ? (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-100 text-purple-800">
          {invoicesCount}
        </span>
      ) : null,
    },
    {
      href: '/admin/financial/payments',
      label: 'سجل المقبوضات والمدفوعات',
      icon: Wallet,
      activeColor: 'text-emerald-600 border-emerald-600 bg-emerald-50/40',
      badge: paymentsCount !== undefined && paymentsCount > 0 ? (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-100 text-emerald-800">
          {paymentsCount}
        </span>
      ) : null,
    },
    {
      href: '/admin/financial/refunds',
      label: 'المرتجعات والإشعارات',
      icon: RotateCcw,
      activeColor: 'text-rose-600 border-rose-600 bg-rose-50/40',
      badge: refundsCount !== undefined && refundsCount > 0 ? (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-rose-100 text-rose-800">
          {refundsCount}
        </span>
      ) : null,
    },
    {
      href: '/admin/financial/closeout',
      label: 'الخزينة وتقفيل الوردية',
      icon: CalendarCheck2,
      activeColor: 'text-blue-600 border-blue-600 bg-blue-50/40',
      badge: isShiftClosed ? (
        <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-100 text-emerald-800 font-bold">
          مقفلة
        </span>
      ) : (
        <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-bold">
          جارية
        </span>
      ),
    },
    {
      href: '/admin/financial/insurance',
      label: 'فواتير التأمين الطبي',
      icon: ShieldCheck,
      activeColor: 'text-indigo-600 border-indigo-600 bg-indigo-50/40',
      badge: insuranceCount !== undefined && insuranceCount > 0 ? (
        <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-indigo-100 text-indigo-800">
          {insuranceCount}
        </span>
      ) : null,
    },
    {
      href: '/admin/financial/accruals',
      label: 'مستحقات الأطباء',
      icon: UserCheck,
      activeColor: 'text-amber-600 border-amber-600 bg-amber-50/40',
      badge: (
        <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-100 text-amber-800 font-bold">
          قريباً
        </span>
      ),
    },
  ];

  return (
    <nav
      className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-0.5"
      aria-label="أقسام الشؤون المالية"
      dir="rtl"
    >
      {links.map((link) => {
        const isActive = pathname === link.href || (link.href !== '/admin/financial' && pathname.startsWith(link.href));
        const Icon = link.icon;

        return (
          <Link
            key={link.href}
            href={link.href}
            prefetch={false}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 border ${
              isActive
                ? `${link.activeColor} bg-white shadow-2xs`
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
            }`}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{link.label}</span>
            {link.badge}
          </Link>
        );
      })}
    </nav>
  );
}
