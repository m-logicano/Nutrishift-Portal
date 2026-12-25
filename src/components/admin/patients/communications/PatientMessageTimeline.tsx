'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCheck,
  Clock,
  ExternalLink,
  GitFork,
  Loader2,
  Paperclip,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getResourcesCopy } from '@/copy/resources';
import type {
  PatientTimelineMessageDTO,
  PatientTimelineOrigin,
} from '@/lib/communications/patient-communications.service';

export interface PatientMessageTimelineProps {
  readonly messages: readonly PatientTimelineMessageDTO[];
  readonly nextCursor: string | null;
  readonly isLoadingMore: boolean;
  readonly onLoadMore: () => void;
  readonly onInspectWorkflow?: (instanceId: string) => void;
  readonly locale?: 'ar' | 'en';
}

type OriginFilter = 'all' | 'direct' | 'automated' | 'inbound';

function renderStatusIcon(status: PatientTimelineMessageDTO['status']): React.ReactElement {
  switch (status) {
    case 'read':
      return <CheckCheck className="h-3 w-3 text-sky-600" />;
    case 'delivered':
      return <CheckCheck className="h-3 w-3 text-emerald-600" />;
    case 'dispatched':
      return <Check className="h-3 w-3 text-slate-500" />;
    case 'queued':
      return <Clock className="h-3 w-3 text-amber-600" />;
    case 'failed':
    case 'bounced':
      return <AlertCircle className="h-3 w-3 text-rose-600" />;
  }
}

function getOriginBadgeClass(origin: PatientTimelineOrigin): string {
  switch (origin) {
    case 'automated':
      return 'bg-purple-50 text-purple-800 border-purple-200';
    case 'inbound':
      return 'bg-sky-50 text-sky-800 border-sky-200';
    case 'assessment':
      return 'bg-indigo-50 text-indigo-800 border-indigo-200';
    case 'notification':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'direct':
      return 'bg-emerald-50 text-[#1C3B2B] border-emerald-200';
  }
}

export function PatientMessageTimeline({
  messages,
  nextCursor,
  isLoadingMore,
  onLoadMore,
  onInspectWorkflow,
  locale = 'ar',
}: PatientMessageTimelineProps): React.ReactElement {
  const copy = getResourcesCopy(locale);
  const [filter, setFilter] = useState<OriginFilter>('all');

  const filtered = useMemo(() => {
    if (filter === 'all') return messages;
    if (filter === 'direct') return messages.filter((m) => m.origin === 'direct');
    if (filter === 'automated') {
      return messages.filter(
        (m) => m.origin === 'automated' || m.origin === 'assessment' || m.origin === 'notification'
      );
    }
    return messages.filter((m) => m.origin === 'inbound');
  }, [messages, filter]);

  const filterKeys: readonly OriginFilter[] = ['all', 'direct', 'automated', 'inbound'];

  return (
    <div className="flex flex-col flex-1 min-h-0">
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200/80 px-4 py-2.5 bg-[#F9F8F6]/70">
        {filterKeys.map((fk) => (
          <button
            key={fk}
            type="button"
            onClick={() => setFilter(fk)}
            className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
              filter === fk
                ? 'bg-[#1C3B2B] text-[#E7C67A]'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {copy.patientComms.filters[fk]}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[260px] max-h-[460px]">
        {nextCursor && (
          <div className="flex justify-center">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isLoadingMore}
              onClick={onLoadMore}
              className="text-[11px] font-bold"
            >
              {isLoadingMore && <Loader2 className="h-3 w-3 me-1.5 animate-spin" />}
              {isLoadingMore ? copy.patientComms.loadingMore : copy.patientComms.loadMore}
            </Button>
          </div>
        )}

        {filtered.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-500">
            {copy.patientComms.timelineEmpty}
          </p>
        ) : (
          filtered.map((msg) => {
            const isInbound = msg.direction === 'inbound';
            return (
              <div
                key={msg.id}
                className={`flex ${isInbound ? 'justify-start' : 'justify-end'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl border p-3 shadow-2xs space-y-1.5 ${
                    isInbound
                      ? 'bg-slate-50 border-slate-200 text-slate-900'
                      : 'bg-emerald-50/60 border-emerald-200/80 text-slate-900'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className={`rounded border px-1.5 py-0.5 font-bold ${getOriginBadgeClass(msg.origin)}`}>
                      {copy.patientComms.origins[msg.origin]}
                    </span>
                    <span className="rounded bg-white px-1.5 py-0.5 font-semibold text-slate-600 border border-slate-200">
                      {copy.patientComms.channels[msg.channel]}
                    </span>
                    <span className="text-slate-400 font-mono">{msg.timestamp}</span>
                    {!isInbound && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                        {renderStatusIcon(msg.status)}
                        {copy.patientComms.statuses[msg.status]}
                      </span>
                    )}
                  </div>

                  {msg.subject && (
                    <div className="text-xs font-extrabold text-[#1C3B2B]">{msg.subject}</div>
                  )}

                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800">
                    {msg.body}
                  </p>

                  {msg.resourceTitle && (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#C59B48]/35 bg-white px-2.5 py-1.5 text-[11px]">
                      <Paperclip className="h-3.5 w-3.5 text-[#C59B48]" />
                      <span className="font-bold text-[#1C3B2B]">{msg.resourceTitle}</span>
                      {msg.matchedVariantKey && (
                        <span className="rounded bg-amber-50 px-1.5 py-0.5 text-[10px] text-[#8B6A24]">
                          {msg.matchedVariantKey}
                        </span>
                      )}
                      {msg.resourceUrl && (
                        <a
                          href={msg.resourceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-0.5 text-emerald-700 hover:underline font-semibold"
                        >
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}

                  {msg.workflowInstanceId && onInspectWorkflow && (
                    <button
                      type="button"
                      onClick={() => onInspectWorkflow(msg.workflowInstanceId!)}
                      className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-700 hover:underline cursor-pointer"
                    >
                      <GitFork className="h-3 w-3" />
                      {copy.patientComms.viewWorkflowTrace}
                    </button>
                  )}

                  {msg.errorMessage && (
                    <div className="rounded-lg bg-rose-50 border border-rose-200 px-2 py-1 text-[10px] text-rose-700">
                      {msg.errorMessage}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
