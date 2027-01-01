'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { MessageSquareText } from 'lucide-react';
import { COMMUNICATION_CONFIG } from '@/config/communications';
import { NOTIFICATION_CONFIG } from '@/config/notifications';
import {
  PollingStopError,
  useVisibilityPolling,
} from '@/hooks/useVisibilityPolling';
import { ChatConversationList } from '@/components/communications/ChatConversationList';
import {
  ChatMessageThread,
  type ChatTemplateProvenance,
} from '@/components/communications/ChatMessageThread';
import { sendChatMessageAction } from '@/actions/communications';
import type { MessageTemplateDTO } from '@/modules/communications/domain/templates/message-template.types';
import type {
  ChatConversationSummary,
  ChatMessageItem,
} from '@/modules/communications/domain/contracts/chat-service';

interface DoctorPatientChatViewProps {
  tenantId: string;
  initialConversations: ChatConversationSummary[];
  templates?: readonly MessageTemplateDTO[];
  locale?: 'ar' | 'en';
}

function mergeConversationSummaries(
  prev: readonly ChatConversationSummary[],
  incoming: readonly ChatConversationSummary[]
): ChatConversationSummary[] {
  const prevById = new Map(prev.map((conv) => [conv.patientId, conv]));
  return incoming.map((item) => {
    const existing = prevById.get(item.patientId);
    if (!existing) return item;
    const hasEnrichedName = existing.patientName && existing.patientName !== existing.patientId;
    return {
      ...item,
      patientName: hasEnrichedName ? existing.patientName : item.patientName,
    };
  });
}

export const DoctorPatientChatView: React.FC<DoctorPatientChatViewProps> = ({
  initialConversations,
  templates = [],
  locale = 'ar',
}) => {
  const [conversations, setConversations] = useState<ChatConversationSummary[]>(initialConversations);
  const [activePatientId, setActivePatientId] = useState<string | null>(
    initialConversations[0]?.patientId || null
  );
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSending, setIsSending] = useState(false);

  const activePatientIdRef = useRef<string | null>(activePatientId);
  useEffect(() => {
    activePatientIdRef.current = activePatientId;
  }, [activePatientId]);

  const activeConversation = conversations.find((c) => c.patientId === activePatientId) || null;

  // Load message thread via HTTP GET Route Handler (Rule #15 — never call Server Actions in useEffect)
  useEffect(() => {
    if (!activePatientId) {
      return;
    }

    const controller = new AbortController();

    async function loadThread(patientId: string): Promise<void> {
      try {
        const res = await fetch(COMMUNICATION_CONFIG.api.chatThread(patientId), {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { ok?: boolean; messages?: ChatMessageItem[] };
        if (
          !controller.signal.aborted &&
          activePatientIdRef.current === patientId &&
          data.ok &&
          Array.isArray(data.messages)
        ) {
          setMessages(data.messages);
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        console.error('[DoctorPatientChatView] Failed to load message thread:', err);
      }
    }

    void loadThread(activePatientId);

    return () => {
      controller.abort();
    };
  }, [activePatientId]);

  const pollChat = useCallback(async (signal: AbortSignal): Promise<void> => {
    const polledPatientId = activePatientIdRef.current;

    const convRes = await fetch(COMMUNICATION_CONFIG.api.chatConversations, {
      signal,
      cache: 'no-store',
    });
    if (convRes.status === 401 || convRes.status === 403) {
      throw new PollingStopError(`Chat conversations unauthorized (${convRes.status})`, convRes.status);
    }
    if (!convRes.ok) {
      throw new Error(`Chat conversations HTTP ${convRes.status}`);
    }
    const convPayload = (await convRes.json()) as {
      ok?: boolean;
      conversations?: ChatConversationSummary[];
    };
    if (!signal.aborted && convPayload.ok && Array.isArray(convPayload.conversations)) {
      setConversations((prev) => mergeConversationSummaries(prev, convPayload.conversations ?? []));
    }

    if (!polledPatientId || signal.aborted) {
      return;
    }

    const threadRes = await fetch(COMMUNICATION_CONFIG.api.chatThread(polledPatientId), {
      signal,
      cache: 'no-store',
    });
    if (threadRes.status === 401 || threadRes.status === 403) {
      throw new PollingStopError(`Chat thread unauthorized (${threadRes.status})`, threadRes.status);
    }
    if (!threadRes.ok) {
      throw new Error(`Chat thread HTTP ${threadRes.status}`);
    }
    const threadPayload = (await threadRes.json()) as {
      ok?: boolean;
      messages?: ChatMessageItem[];
    };
    if (
      !signal.aborted &&
      activePatientIdRef.current === polledPatientId &&
      threadPayload.ok &&
      Array.isArray(threadPayload.messages)
    ) {
      setMessages(threadPayload.messages);
    }
  }, []);

  useVisibilityPolling({
    enabled: true,
    intervalMs: NOTIFICATION_CONFIG.polling.chatIntervalMs,
    maxBackoffMs: NOTIFICATION_CONFIG.polling.maxBackoffMs,
    jitterRatio: NOTIFICATION_CONFIG.polling.jitterRatio,
    immediate: false,
    label: 'DoctorPatientChatView',
    onPoll: pollChat,
  });

  const handleSendMessage = async (
    text: string,
    channel: 'whatsapp' | 'sms',
    template?: ChatTemplateProvenance | null
  ): Promise<{ readonly ok: boolean; readonly error?: string }> => {
    if (!activeConversation) return { ok: false, error: 'No active conversation' };

    setIsSending(true);
    try {
      const res = await sendChatMessageAction({
        patientId: activeConversation.patientId,
        destination: activeConversation.patientPhone,
        channel,
        text,
        sourceTemplateId: template?.id ?? null,
        sourceTemplateKey: template?.templateKey ?? null,
        sourceTemplateVersion: template?.version ?? null,
      });

      const newMsg: ChatMessageItem = {
        id: res.messageId,
        conversationId: activeConversation.patientId,
        sender: 'doctor',
        channel,
        text,
        status: 'dispatched',
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
      };

      setMessages((prev) => [...prev, newMsg]);

      // Update conversation last message preview
      setConversations((prev) =>
        prev.map((c) =>
          c.patientId === activeConversation.patientId
            ? { ...c, lastMessage: text, lastMessageTime: newMsg.timestamp }
            : c
        )
      );
      return { ok: true };
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Failed to send message';
      console.error('[DoctorPatientChatView] Failed to dispatch chat message:', err);
      return { ok: false, error: errMsg };
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="flex flex-col h-[calc(100vh-5rem)] border border-border rounded-2xl overflow-hidden bg-card shadow-sm">
      <div className="px-5 py-3 border-b border-border flex items-center justify-between bg-card/80">
        <div className="flex items-center gap-2">
          <MessageSquareText className="w-5 h-5 text-primary" />
          <h2 className="text-base font-bold text-foreground">
            محادثات المرضى المباشرة (WhatsApp & SMS)
          </h2>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <ChatConversationList
          conversations={conversations}
          activePatientId={activePatientId}
          onSelectConversation={setActivePatientId}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />

        <ChatMessageThread
          conversation={activeConversation}
          messages={messages}
          templates={templates}
          locale={locale}
          onSendMessage={handleSendMessage}
          isSending={isSending}
        />
      </div>
    </div>
  );
};
