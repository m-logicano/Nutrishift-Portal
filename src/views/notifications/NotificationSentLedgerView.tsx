'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { History, Radio, ArrowRight, ExternalLink, Sparkles, Search } from 'lucide-react';
import type { BroadcastSummaryDTO } from '@/modules/notifications/domain/broadcast.types';
import { NOTIFICATIONS_COPY_AR } from '@/copy/notifications.ar';
import { Badge } from '@/components/ui/badge';

interface NotificationSentLedgerViewProps {
  initialBroadcasts: BroadcastSummaryDTO[];
}

export const NotificationSentLedgerView: React.FC<NotificationSentLedgerViewProps> = ({
  initialBroadcasts,
}) => {
  const copy = NOTIFICATIONS_COPY_AR.broadcast;
  const [broadcasts] = useState<BroadcastSummaryDTO[]>(initialBroadcasts);
  const [search, setSearch] = useState('');

  const filtered = broadcasts.filter((b) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      b.title.toLowerCase().includes(term) ||
      b.message.toLowerCase().includes(term) ||
      b.category.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6" dir="rtl">
      {/* 1. Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200/60 shadow-2xs">
            <History className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">{copy.sentLedgerTitle}</h1>
            <p className="text-xs text-slate-500">{copy.sentLedgerDesc}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/admin/notifications/broadcast"
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition flex items-center gap-1.5"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{NOTIFICATIONS_COPY_AR.hub.broadcastNav}</span>
          </Link>
          <Link
            href="/admin/notifications"
            className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition flex items-center gap-1.5"
          >
            <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
            <span>{NOTIFICATIONS_COPY_AR.hub.inboxNav}</span>
          </Link>
        </div>
      </div>

      {/* 2. Search & Controls */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث في الإشعارات المرسلة..."
            className="w-full pr-9 pl-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium">
          إجمالي الإشعارات: <span className="font-bold text-slate-900">{filtered.length}</span>
        </div>
      </div>

      {/* 3. Sent Ledger Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto border border-slate-100">
              <Sparkles className="w-6 h-6 text-slate-300" />
            </div>
            <h3 className="font-bold text-sm text-slate-800">{copy.emptySent}</h3>
            <p className="text-xs text-slate-500">
              استخدم استوديو البث لإرسال تنبيهات موجهة لمرضى العيادة ومتابعة معدل القراءة مباشرة هنا.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                <tr>
                  <th className="py-3 px-4">{copy.colTitle}</th>
                  <th className="py-3 px-4">{copy.colSender}</th>
                  <th className="py-3 px-4">{copy.colRecipients}</th>
                  <th className="py-3 px-4">{copy.colReadRate}</th>
                  <th className="py-3 px-4">{copy.colDate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-4">
                      <div className="space-y-1">
                        <div className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                          <span>{item.title}</span>
                          {item.priority === 'urgent' && (
                            <Badge variant="destructive" className="text-[10px] px-1.5 py-0 font-bold">
                              عاجل
                            </Badge>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 line-clamp-1">{item.message}</p>
                        {item.actionUrl && (
                          <div className="flex items-center gap-1 text-[10px] text-emerald-700 font-medium">
                            <ExternalLink className="w-3 h-3" />
                            <span>{item.actionUrl}</span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 font-medium text-slate-700 whitespace-nowrap">
                      {item.senderUserId}
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span className="font-bold text-slate-900">{item.totalRecipients}</span>{' '}
                      <span className="text-[11px] text-slate-400">مريض</span>
                    </td>

                    <td className="py-3.5 px-4 whitespace-nowrap min-w-[140px]">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-slate-800">{item.readRatePercentage}%</span>
                          <span className="text-slate-400">({item.readCount} مقروء)</span>
                        </div>
                        <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${
                              item.readRatePercentage >= 50
                                ? 'bg-emerald-500'
                                : item.readRatePercentage > 0
                                ? 'bg-amber-500'
                                : 'bg-slate-300'
                            }`}
                            style={{ width: `${Math.min(100, item.readRatePercentage)}%` }}
                          />
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap text-[11px]">
                      {item.createdAt}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
