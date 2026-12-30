'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { History, Search, ArrowRight, AlertCircle, CheckCircle2, Clock } from 'lucide-react';
import type { CommunicationMessageEntity } from '@/server/db/schema';

interface CommunicationLogsViewProps {
  initialLogs: CommunicationMessageEntity[];
}

export const CommunicationLogsView: React.FC<CommunicationLogsViewProps> = ({
  initialLogs,
}) => {
  const [logs] = useState<CommunicationMessageEntity[]>(initialLogs);
  const [search, setSearch] = useState('');

  const filtered = logs.filter((l) => {
    if (!search.trim()) return true;
    const term = search.toLowerCase();
    return (
      l.destination.toLowerCase().includes(term) ||
      l.recipient_id.toLowerCase().includes(term) ||
      l.channel.toLowerCase().includes(term) ||
      (l.error_message && l.error_message.toLowerCase().includes(term))
    );
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'delivered':
      case 'read':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
            تم التسليم
          </span>
        );
      case 'dispatched':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
            <Clock className="w-3 h-3 text-blue-600" />
            مرسلة
          </span>
        );
      case 'queued':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
            في قائمة الانتظار
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-800 bg-red-50 px-2 py-0.5 rounded-full border border-red-200">
            <AlertCircle className="w-3 h-3 text-red-600" />
            فشلت
          </span>
        );
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-slate-50 text-slate-700 flex items-center justify-center shrink-0 border border-slate-200 shadow-2xs">
            <History className="w-5 h-5 text-slate-600" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">سجل الرسائل والتسليم الإكلينيكي (Audit Logs)</h1>
            <p className="text-xs text-slate-500">
              سجل تدقيق كامل لكافة الرسائل الصادرة عبر واتساب والرسائل القصيرة والبريد وحالات تسليم المشغلين
            </p>
          </div>
        </div>

        <Link
          href="/admin/communications/chat"
          className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 transition flex items-center gap-1.5 w-fit"
        >
          <ArrowRight className="w-3.5 h-3.5 text-slate-500" />
          <span>المحادثات المباشرة</span>
        </Link>
      </div>

      {/* Search Bar */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute right-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الهاتف أو المعرّف..."
            className="w-full pr-9 pl-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium">
          إجمالي السجلات: <span className="font-bold text-slate-900">{filtered.length}</span>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center text-slate-500 text-xs">
            لا توجد سجلات رسائل تطابق البحث.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                <tr>
                  <th className="py-3 px-4">المستلم / الوجهة</th>
                  <th className="py-3 px-4">القناة</th>
                  <th className="py-3 px-4">المصدر / القالب</th>
                  <th className="py-3 px-4">حالة التسليم</th>
                  <th className="py-3 px-4">ملاحظات / الخطأ</th>
                  <th className="py-3 px-4">التاريخ والوقت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">{log.destination}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{log.recipient_id}</div>
                    </td>
                    <td className="py-3 px-4 uppercase text-[10px] font-bold text-slate-600">{log.channel}</td>
                    <td className="py-3 px-4">
                      <div className="text-slate-600">{log.source_module}</div>
                      {(log.template_key || log.template_id) && (
                        <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-mono text-[#1C3B2B]">
                          <span>{log.template_key || log.template_id}</span>
                          {log.template_version && <span>v{log.template_version}</span>}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4">{getStatusBadge(log.status)}</td>
                    <td className="py-3 px-4 text-[11px] text-red-600 font-mono max-w-xs truncate">
                      {log.error_message || '—'}
                    </td>
                    <td className="py-3 px-4 text-slate-500 text-[11px] whitespace-nowrap">
                      {log.dispatched_at || log.created_at}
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
