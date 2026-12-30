'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Archive,
  Copy,
  Lock,
  MessageSquareText,
  Pencil,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  archiveMessageTemplateAction,
  duplicateMessageTemplateAction,
} from '@/actions/message-templates';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MESSAGE_TEMPLATES_CONFIG,
  TEMPLATE_DIRECTIONS,
  TEMPLATE_OWNER_MODULES,
  type TemplateDirection,
  type TemplateOwnerModule,
} from '@/config/message-templates';
import { TEMPLATE_CHANNELS, type PatientCommunicationChannel } from '@/config/resources';
import { getMessageTemplatesCopy } from '@/copy/message-templates';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';

export interface MessageTemplatesCatalogViewProps {
  readonly initialTemplates: readonly MessageTemplateDTO[];
  readonly usageCounts: Readonly<Record<string, number>>;
  readonly canManage: boolean;
  readonly locale?: 'ar' | 'en';
}

export function MessageTemplatesCatalogView({
  initialTemplates,
  usageCounts,
  canManage,
  locale = 'ar',
}: MessageTemplatesCatalogViewProps): React.ReactElement {
  const isEn = locale === 'en';
  const copy = getMessageTemplatesCopy(locale);
  const router = useRouter();

  const [templates, setTemplates] = useState<readonly MessageTemplateDTO[]>(initialTemplates);
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<TemplateOwnerModule | 'all'>('all');
  const [directionFilter, setDirectionFilter] = useState<TemplateDirection | 'all'>('all');
  const [channelFilter, setChannelFilter] = useState<PatientCommunicationChannel | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'system' | 'custom'>('all');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const stats = useMemo(() => {
    const channelSet = new Set<string>();
    let systemCount = 0;
    let customCount = 0;
    for (const t of templates) {
      if (t.isSystem) systemCount++;
      else customCount++;
      for (const ch of t.supportedChannels) channelSet.add(ch);
    }
    return {
      total: templates.length,
      system: systemCount,
      custom: customCount,
      channels: channelSet.size,
    };
  }, [templates]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return templates.filter((t) => {
      if (ownerFilter !== 'all' && t.ownerModule !== ownerFilter) return false;
      if (directionFilter !== 'all' && t.direction !== directionFilter) return false;
      if (channelFilter !== 'all' && !t.supportedChannels.includes(channelFilter)) return false;
      if (typeFilter === 'system' && !t.isSystem) return false;
      if (typeFilter === 'custom' && t.isSystem) return false;
      if (!needle) return true;
      const hay = `${t.titleAr} ${t.titleEn} ${t.slug} ${t.templateKey ?? ''} ${t.bodyAr} ${t.bodyEn}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [templates, search, ownerFilter, directionFilter, channelFilter, typeFilter]);

  const handleDuplicate = async (tpl: MessageTemplateDTO): Promise<void> => {
    setFeedback(null);
    const newSlug = `${tpl.slug}-copy-v${tpl.version}-${templates.length + 1}`.slice(0, 90);
    const res = await duplicateMessageTemplateAction({
      sourceTemplateId: tpl.id,
      newSlug,
    });
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }
    setTemplates((prev) => [res.data, ...prev]);
    router.push(MESSAGE_TEMPLATES_CONFIG.routes.detail(res.data.id));
  };

  const handleArchive = async (tpl: MessageTemplateDTO): Promise<void> => {
    if (!window.confirm(copy.studio.confirmArchive)) return;
    setFeedback(null);
    const res = await archiveMessageTemplateAction(tpl.id);
    if (!res.ok) {
      setFeedback({ kind: 'err', text: res.error });
      return;
    }
    setTemplates((prev) => prev.map((t) => (t.id === res.data.id ? res.data : t)));
  };

  return (
    <div dir={isEn ? 'ltr' : 'rtl'} className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#1C3B2B] flex items-center justify-center text-[#E7C67A] shadow-sm border border-[#C59B48]/40 shrink-0">
            <MessageSquareText className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-black text-[#1C3B2B] tracking-tight">{copy.title}</h1>
              <Badge variant="gold" className="text-[11px] px-2.5 py-0.5">
                {copy.badge}
              </Badge>
            </div>
            <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">{copy.subtitle}</p>
          </div>
        </div>

        {canManage && (
          <Button asChild className="bg-[#1C3B2B] hover:bg-[#12251B] text-white text-xs font-bold shrink-0">
            <Link href={MESSAGE_TEMPLATES_CONFIG.routes.create}>
              <Plus className="w-4 h-4 me-1.5 text-[#E7C67A]" />
              <span>{copy.newBtn}</span>
            </Link>
          </Button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: copy.kpi.total, value: stats.total, tone: 'text-[#1C3B2B]' },
          { label: copy.kpi.system, value: stats.system, tone: 'text-emerald-700' },
          { label: copy.kpi.custom, value: stats.custom, tone: 'text-[#9A7428]' },
          { label: copy.kpi.channels, value: stats.channels, tone: 'text-indigo-700' },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-2xs"
          >
            <div className="text-[11px] font-bold text-slate-500">{kpi.label}</div>
            <div className={`text-2xl font-black mt-1 ${kpi.tone}`}>{kpi.value}</div>
          </div>
        ))}
      </div>

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-2.5 text-xs font-bold ${
            feedback.kind === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-rose-200 bg-rose-50 text-rose-800'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-2xs grid grid-cols-1 md:grid-cols-5 gap-2.5">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={copy.filters.searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-[#F9F8F6] ps-9 pe-3 py-2 text-xs text-slate-900 focus:border-[#1C3B2B] focus:bg-white focus:outline-none"
          />
        </div>

        <select
          value={ownerFilter}
          onChange={(e) => setOwnerFilter(e.target.value as TemplateOwnerModule | 'all')}
          className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="all">{copy.filters.allModules}</option>
          {TEMPLATE_OWNER_MODULES.map((m) => (
            <option key={m} value={m}>
              {copy.modules[m]}
            </option>
          ))}
        </select>

        <select
          value={directionFilter}
          onChange={(e) => setDirectionFilter(e.target.value as TemplateDirection | 'all')}
          className="rounded-xl border border-slate-200 bg-[#F9F8F6] px-3 py-2 text-xs font-semibold text-slate-700"
        >
          <option value="all">{copy.filters.allDirections}</option>
          {TEMPLATE_DIRECTIONS.map((d) => (
            <option key={d} value={d}>
              {copy.directions[d]}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value as PatientCommunicationChannel | 'all')}
            className="flex-1 rounded-xl border border-slate-200 bg-[#F9F8F6] px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">{copy.filters.allChannels}</option>
            {TEMPLATE_CHANNELS.map((ch) => (
              <option key={ch} value={ch}>
                {copy.channels[ch]}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'system' | 'custom')}
            className="flex-1 rounded-xl border border-slate-200 bg-[#F9F8F6] px-2.5 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="all">{copy.filters.allTypes}</option>
            <option value="system">{copy.filters.systemOnly}</option>
            <option value="custom">{copy.filters.customOnly}</option>
          </select>
        </div>
      </div>

      {/* Catalog Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-xs font-semibold text-slate-500">
          {copy.emptyTitle}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((tpl) => {
            const count = usageCounts[tpl.id] ?? (tpl.isSystem ? 1 : 0);
            const hasMeta =
              Boolean(tpl.metaTemplateName) ||
              tpl.channelOverrides.some((o) => Boolean(o.metaTemplateName));
            return (
              <article
                key={tpl.id}
                className={`rounded-2xl border bg-white p-4 shadow-2xs space-y-3 transition hover:border-[#1C3B2B]/40 ${
                  tpl.isActive ? 'border-slate-200/90' : 'border-dashed border-slate-300 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="text-sm font-extrabold text-slate-900 truncate">
                        {isEn ? tpl.titleEn : tpl.titleAr}
                      </h3>
                      {tpl.isSystem ? (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-[#1C3B2B]">
                          <Lock className="w-2.5 h-2.5" />
                          {copy.badges.systemLocked}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-[#C59B48]/40 px-1.5 py-0.5 text-[10px] font-bold text-[#8B6A24]">
                          <Sparkles className="w-2.5 h-2.5" />
                          {copy.badges.custom}
                        </span>
                      )}
                      {!tpl.isActive && (
                        <span className="rounded-md bg-slate-100 border border-slate-200 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                          {copy.badges.inactive}
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-mono text-slate-700">
                        {tpl.templateKey || tpl.slug}
                      </code>
                      <span>• {copy.modules[tpl.ownerModule]}</span>
                      <span>• {copy.directions[tpl.direction]}</span>
                      <span>• {copy.badges.version(tpl.version)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <Button asChild size="sm" variant="outline" className="h-7 px-2.5 text-[11px] font-bold">
                      <Link href={MESSAGE_TEMPLATES_CONFIG.routes.detail(tpl.id)}>
                        <Pencil className="w-3 h-3 me-1" />
                        {copy.actions.openStudio}
                      </Link>
                    </Button>
                    {canManage && (
                      <Button
                        size="sm"
                        variant="ghost"
                        title={copy.actions.duplicate}
                        onClick={() => void handleDuplicate(tpl)}
                        className="h-7 w-7 p-0 text-slate-500 hover:text-[#1C3B2B]"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </Button>
                    )}
                    {canManage && !tpl.isSystem && tpl.isActive && (
                      <Button
                        size="sm"
                        variant="ghost"
                        title={copy.actions.archive}
                        onClick={() => void handleArchive(tpl)}
                        className="h-7 w-7 p-0 text-slate-500 hover:text-rose-600"
                      >
                        <Archive className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {tpl.supportedChannels.map((ch) => (
                    <span
                      key={ch}
                      className="rounded-md bg-emerald-50/70 border border-emerald-200/80 px-2 py-0.5 text-[10px] font-bold text-[#1C3B2B]"
                    >
                      {copy.channels[ch]}
                    </span>
                  ))}
                  {hasMeta && (
                    <span className="rounded-md bg-indigo-50 border border-indigo-200 px-2 py-0.5 text-[10px] font-bold text-indigo-800">
                      {copy.badges.metaHsm}
                    </span>
                  )}
                  <span className="rounded-md bg-slate-50 border border-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                    {copy.badges.usedBy(count)}
                  </span>
                </div>

                <pre className="whitespace-pre-wrap line-clamp-3 rounded-xl bg-[#F9F8F6] border border-slate-200/70 p-3 text-xs text-slate-700 font-sans leading-relaxed">
                  {isEn ? tpl.bodyEn : tpl.bodyAr}
                </pre>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
