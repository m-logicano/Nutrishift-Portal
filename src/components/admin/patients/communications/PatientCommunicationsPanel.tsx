'use client';

import React, { useCallback, useState } from 'react';
import { CheckCircle2, RefreshCw, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { NOTIFICATION_CONFIG } from '@/config/notifications';
import { RESOURCE_CONFIG } from '@/config/resources';
import { getResourcesCopy } from '@/copy/resources';
import {
  PollingStopError,
  useVisibilityPolling,
} from '@/hooks/useVisibilityPolling';
import type {
  ChannelReadinessDTO,
  PatientCommunicationsSectionData,
  PatientCommunicationsUpdatesData,
} from '@/lib/communications/patient-communications.service';
import { mergeTimelineMessages } from './merge-timeline';
import { PatientAutomationsPane } from './PatientAutomationsPane';
import { PatientMessageComposer } from './PatientMessageComposer';
import { PatientMessageTimeline } from './PatientMessageTimeline';

export interface PatientCommunicationsPanelProps {
  readonly patientId: string;
  readonly patientName: string;
  readonly initialData: PatientCommunicationsSectionData;
  readonly locale?: 'ar' | 'en';
}

function getUnavailableText(
  reason: ChannelReadinessDTO['unavailableReason'],
  copy: ReturnType<typeof getResourcesCopy>
): string {
  switch (reason) {
    case 'no_phone':
      return copy.patientComms.noPhone;
    case 'synthetic_email':
      return copy.patientComms.syntheticEmail;
    case 'no_email':
      return copy.patientComms.noEmail;
    case 'telegram_unlinked':
      return copy.patientComms.telegramUnlinked;
    default:
      return copy.patientComms.channelUnavailable;
  }
}

export function PatientCommunicationsPanel({
  patientId,
  patientName,
  initialData,
  locale = 'ar',
}: PatientCommunicationsPanelProps): React.ReactElement {
  const copy = getResourcesCopy(locale);
  const [data, setData] = useState<PatientCommunicationsSectionData>(initialData);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [highlightedInstanceId, setHighlightedInstanceId] = useState<string | null>(null);

  const refreshSection = useCallback(async (): Promise<void> => {
    setIsRefreshing(true);
    try {
      const res = await fetch(RESOURCE_CONFIG.api.patientCommunications(patientId), {
        cache: 'no-store',
      });
      if (res.ok) {
        const next = (await res.json()) as PatientCommunicationsSectionData;
        setData(next);
      }
    } finally {
      setIsRefreshing(false);
    }
  }, [patientId]);

  const handleLoadMore = async (): Promise<void> => {
    if (!data.nextCursor) return;
    setIsLoadingMore(true);
    try {
      const res = await fetch(
        RESOURCE_CONFIG.api.patientCommunications(patientId, data.nextCursor),
        { cache: 'no-store' }
      );
      if (res.ok) {
        const older = (await res.json()) as PatientCommunicationsSectionData;
        setData((prev) => ({
          ...prev,
          messages: [...older.messages, ...prev.messages],
          nextCursor: older.nextCursor,
        }));
      }
    } finally {
      setIsLoadingMore(false);
    }
  };

  const pollUpdates = useCallback(
    async (signal: AbortSignal): Promise<void> => {
      const res = await fetch(
        RESOURCE_CONFIG.api.patientCommunications(patientId, undefined, { updatesOnly: true }),
        { signal, cache: 'no-store' }
      );
      if (res.status === 401 || res.status === 403) {
        throw new PollingStopError(
          `Unauthorized patient communications poll (${res.status})`,
          res.status
        );
      }
      if (!res.ok) {
        throw new Error(`Patient communications updates HTTP ${res.status}`);
      }
      const updates = (await res.json()) as PatientCommunicationsUpdatesData;
      if (signal.aborted) return;
      setData((prev) => ({
        ...prev,
        messages: mergeTimelineMessages(prev.messages, updates.messages),
        workflowRuns: updates.workflowRuns,
      }));
    },
    [patientId]
  );

  useVisibilityPolling({
    enabled: Boolean(patientId),
    intervalMs: NOTIFICATION_CONFIG.polling.patientCommsIntervalMs,
    maxBackoffMs: NOTIFICATION_CONFIG.polling.maxBackoffMs,
    jitterRatio: NOTIFICATION_CONFIG.polling.jitterRatio,
    immediate: false,
    label: 'PatientCommunicationsPanel',
    onPoll: pollUpdates,
  });

  return (
    <div className="space-y-4">
      {/* Channel Readiness Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white px-4 py-3 shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-extrabold text-[#1C3B2B]">
            {copy.patientComms.channelsTitle}:
          </span>
          {data.channels.map((ch) => (
            <span
              key={ch.channel}
              title={ch.ready ? ch.destination ?? copy.patientComms.inAppReady : getUnavailableText(ch.unavailableReason, copy)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold ${
                ch.ready
                  ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                  : 'bg-slate-50 text-slate-500 border-slate-200'
              }`}
            >
              {ch.ready ? (
                <CheckCircle2 className="h-3 w-3 text-emerald-600" />
              ) : (
                <XCircle className="h-3 w-3 text-slate-400" />
              )}
              <span>{copy.patientComms.channels[ch.channel]}</span>
            </span>
          ))}
        </div>

        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={isRefreshing}
          onClick={() => void refreshSection()}
          className="text-xs font-bold"
        >
          <RefreshCw className={`h-3.5 w-3.5 me-1.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          {locale === 'en' ? 'Refresh' : 'تحديث'}
        </Button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="rounded-2xl border border-slate-200/90 bg-white shadow-2xs flex flex-col overflow-hidden">
          <PatientMessageTimeline
            messages={data.messages}
            nextCursor={data.nextCursor}
            isLoadingMore={isLoadingMore}
            onLoadMore={() => void handleLoadMore()}
            onInspectWorkflow={(instanceId) => setHighlightedInstanceId(instanceId)}
            locale={locale}
          />
          <PatientMessageComposer
            patientId={patientId}
            channels={data.channels}
            canSendDirect={data.canSendDirect}
            onMessageSent={() => void refreshSection()}
            locale={locale}
          />
        </div>

        <PatientAutomationsPane
          patientId={patientId}
          patientName={patientName}
          manualWorkflows={data.manualWorkflows}
          workflowRuns={data.workflowRuns}
          canTriggerWorkflows={data.canTriggerWorkflows}
          highlightedInstanceId={highlightedInstanceId}
          onWorkflowTriggered={() => void refreshSection()}
          locale={locale}
        />
      </div>
    </div>
  );
}
