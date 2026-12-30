'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Megaphone, Plus, MessageSquare, Smartphone, Mail, Sparkles, Filter } from 'lucide-react';
import { CampaignComposerModal } from '@/components/communications/CampaignComposerModal';
import { Badge } from '@/components/ui/badge';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import type { CommunicationCampaignEntity } from '@/server/db/schema';

interface CampaignsLedgerViewProps {
  tenantId: string;
  initialCampaigns: CommunicationCampaignEntity[];
  messageTemplates?: readonly MessageTemplateDTO[];
}

export const CampaignsLedgerView: React.FC<CampaignsLedgerViewProps> = ({
  tenantId,
  initialCampaigns,
  messageTemplates = [],
}) => {
  const router = useRouter();
  const [campaigns] = useState<CommunicationCampaignEntity[]>(initialCampaigns);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [filterChannel, setFilterChannel] = useState<string>('all');

  const filtered = campaigns.filter((c) => {
    if (filterChannel !== 'all' && c.channel !== filterChannel) return false;
    return true;
  });

  const getChannelBadge = (ch: string) => {
    switch (ch) {
      case 'whatsapp':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
            <MessageSquare className="w-3 h-3 text-emerald-600" />
            واتساب
          </span>
        );
      case 'sms':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
            <Smartphone className="w-3 h-3 text-blue-600" />
            رسائل SMS
          </span>
        );
      case 'email':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
            <Mail className="w-3 h-3 text-amber-600" />
            بريد إلكتروني
          </span>
        );
      default:
        return <span>{ch}</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return <Badge variant="default" className="text-[10px] bg-emerald-100 text-emerald-900 border-emerald-300">مكتملة</Badge>;
      case 'processing':
        return <Badge variant="secondary" className="text-[10px] bg-blue-100 text-blue-900 border-blue-300 animate-pulse">جاري الإرسال</Badge>;
      case 'scheduled':
        return <Badge variant="outline" className="text-[10px] bg-amber-50 text-amber-900 border-amber-300">مجدولة</Badge>;
      default:
        return <Badge variant="destructive" className="text-[10px]">فشلت</Badge>;
    }
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0 border border-blue-200/60 shadow-2xs">
            <Megaphone className="w-5 h-5 text-blue-600" />
          </div>
          <div>
            <h1 className="text-base font-bold text-slate-900">الحملات والرسائل الجماعية الموجهة</h1>
            <p className="text-xs text-slate-500">
              إدارة حملات التوعية الغذائية والتسويق الإكلينيكي عبر واتساب والرسائل القصيرة والبريد
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm transition flex items-center gap-1.5 w-fit"
        >
          <Plus className="w-4 h-4" />
          <span>إنشاء حملة جديدة</span>
        </button>
      </div>

      {/* Filter Bar */}
      <div className="bg-white px-4 py-3 rounded-2xl border border-slate-200 shadow-2xs flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-slate-400 font-medium ml-1 flex items-center gap-1">
            <Filter className="w-3 h-3" />
            <span>القناة:</span>
          </span>
          {(['all', 'whatsapp', 'sms', 'email'] as const).map((ch) => (
            <button
              key={ch}
              type="button"
              onClick={() => setFilterChannel(ch)}
              className={`px-3 py-1 text-xs font-medium rounded-lg border transition ${
                filterChannel === ch
                  ? 'bg-slate-900 text-white border-slate-900 shadow-2xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {ch === 'all'
                ? 'الكل'
                : ch === 'whatsapp'
                ? 'واتساب'
                : ch === 'sms'
                ? 'SMS'
                : 'بريد'}
            </button>
          ))}
        </div>

        <div className="text-xs text-slate-500 font-medium">
          إجمالي الحملات: <span className="font-bold text-slate-900">{filtered.length}</span>
        </div>
      </div>

      {/* Campaigns Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-slate-50 text-slate-400 flex items-center justify-center mx-auto border border-slate-100">
              <Sparkles className="w-6 h-6 text-slate-300" />
            </div>
            <h3 className="font-bold text-sm text-slate-800">لا توجد حملات مسجلة حالياً</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              اضغط على زر &quot;إنشاء حملة جديدة&quot; لبدء إرسال رسائل جماعية موجهة لمرضى العيادة.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                <tr>
                  <th className="py-3 px-4">اسم الحملة</th>
                  <th className="py-3 px-4">القناة</th>
                  <th className="py-3 px-4">الحالة</th>
                  <th className="py-3 px-4">المستهدفين</th>
                  <th className="py-3 px-4">تم الإرسال</th>
                  <th className="py-3 px-4">فشل</th>
                  <th className="py-3 px-4">تاريخ الجدولة</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{c.name}</td>
                    <td className="py-3.5 px-4">{getChannelBadge(c.channel)}</td>
                    <td className="py-3.5 px-4">{getStatusBadge(c.status)}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-800">{c.total_recipients}</td>
                    <td className="py-3.5 px-4 text-emerald-700 font-bold">{c.sent_count}</td>
                    <td className="py-3.5 px-4 text-red-600 font-bold">{c.failed_count}</td>
                    <td className="py-3.5 px-4 text-slate-500 text-[11px]">{c.created_at}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <CampaignComposerModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        tenantId={tenantId}
        unifiedTemplates={messageTemplates}
        onCreated={() => {
          setIsModalOpen(false);
          router.refresh();
        }}
      />
    </div>
  );
};
