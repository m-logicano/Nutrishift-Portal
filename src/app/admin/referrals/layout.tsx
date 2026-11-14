'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ArrowUpRight,
  Inbox,
  Building2,
  TrendingUp,
  Share2,
} from 'lucide-react';
import { REFERRALS_COPY_AR } from '@/copy/referrals.ar';

interface ReferralsLayoutProps {
  children: React.ReactNode;
}

export default function ReferralsLayout({ children }: ReferralsLayoutProps) {
  const pathname = usePathname();

  const navLinks = [
    {
      href: '/admin/referrals/outbound',
      label: REFERRALS_COPY_AR.nav.outbound,
      icon: ArrowUpRight,
    },
    {
      href: '/admin/referrals/inbound',
      label: REFERRALS_COPY_AR.nav.inbound,
      icon: Inbox,
    },
    {
      href: '/admin/referrals/directory',
      label: REFERRALS_COPY_AR.nav.directory,
      icon: Building2,
    },
    {
      href: '/admin/referrals/analytics',
      label: REFERRALS_COPY_AR.nav.analytics,
      icon: TrendingUp,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Secondary Sub-nav for Referral Center */}
      <div className="bg-white border-b border-slate-200 -mx-6 -mt-6 px-6 pt-5 pb-0 shadow-xs mb-6">
        <div className="flex items-center justify-between pb-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center font-bold">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">{REFERRALS_COPY_AR.hubTitle}</h2>
              <p className="text-xs text-slate-500">{REFERRALS_COPY_AR.hubSubtitle}</p>
            </div>
          </div>
        </div>

        {/* Tab links using actual nested routes */}
        <div className="flex gap-1 overflow-x-auto border-t border-slate-100 pt-1">
          {navLinks.map((tab) => {
            const Icon = tab.icon;
            const isActive = pathname === tab.href || pathname.startsWith(`${tab.href}/`);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold border-b-2 transition-all whitespace-nowrap ${
                  isActive
                    ? 'border-indigo-600 text-indigo-600 font-bold bg-indigo-50/40 rounded-t-lg'
                    : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? 'text-indigo-600' : 'text-slate-400'}`} />
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>

      <div>{children}</div>
    </div>
  );
}
