'use client';

import React, { useState, useEffect } from 'react';
import { MessageSquareText } from 'lucide-react';
import { COMMUNICATION_CONFIG } from '@/config/communications';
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
  InboundChatMessageEvent,
} from '@/modules/communications/domain/contracts/chat-service';

interface DoctorPatientChatViewProps {
  tenantId: string;
  initialConversations: ChatConversationSummary[];
  templates?: readonly MessageTemplateDTO[];
  locale?: 'ar' | 'en';
}

export const DoctorPatientChatView: React.FC<DoctorPatientChatViewProps> = ({
  tenantId,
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
        });
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as { ok?: boolean; messages?: ChatMessageItem[] };
        if (!controller.signal.aborted && data.ok && Array.isArray(data.messages)) {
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

  // Connect to SSE live feed for incoming patient replies
  useEffect(() => {
    const sseUrl = `/api/notifications/stream?userId=${encodeURIComponent(tenantId)}`;
    const eventSource = new EventSource(sseUrl);

    eventSource.addEventListener('COMMUNICATION_INBOUND_RECEIVED', (e: MessageEvent) => {
      try {
        const payload = JSON.parse(e.data) as InboundChatMessageEvent['data'];

        // 1. If currently viewing this patient thread, append message
        if (payload.patientId === activePatientId) {
          const newMsg: ChatMessageItem = {
            id: payload.id,
            conversationId: payload.patientId,
            sender: 'patient',
            channel: payload.channel,
            text: payload.body,
            status: 'delivered',
            timestamp: payload.timestamp,
          };
          setMessages((prev) => [...prev, newMsg]);
        }

        // 2. Update conversation list preview & unread indicator
        setConversations((prev) => {
          const exists = prev.some((c) => c.patientId === payload.patientId);
          if (exists) {
            return prev.map((c) => {
              if (c.patientId === payload.patientId) {
                return {
                  ...c,
                  lastMessage: payload.body,
                  lastMessageTime: payload.timestamp,
                  unreadCount: c.patientId === activePatientId ? 0 : c.unreadCount + 1,
                };
              }
              return c;
            });
          }

          // New conversation
          const newConv: ChatConversationSummary = {
            patientId: payload.patientId,
            patientName: payload.patientName || payload.senderPhone,
            patientPhone: payload.senderPhone,
            lastMessage: payload.body,
            lastMessageTime: payload.timestamp,
            unreadCount: 1,
            channel: payload.channel,
          };
          return [newConv, ...prev];
        });
      } catch (err) {
        console.error('[DoctorPatientChatView] Error handling SSE incoming message:', err);
      }
    });

    return () => {
      eventSource.close();
    };
  }, [tenantId, activePatientId]);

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
