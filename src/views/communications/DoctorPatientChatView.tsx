'use client';

import React, { useState, useEffect } from 'react';
import { MessageSquareText } from 'lucide-react';
import { ChatConversationList } from '@/components/communications/ChatConversationList';
import { ChatMessageThread } from '@/components/communications/ChatMessageThread';
import { getConversationThreadAction, sendChatMessageAction } from '@/actions/communications';
import type {
  ChatConversationSummary,
  ChatMessageItem,
  InboundChatMessageEvent,
} from '../../../specs/017-omnichannel-notifications/contracts/chat-service.contract';

interface DoctorPatientChatViewProps {
  tenantId: string;
  initialConversations: ChatConversationSummary[];
}

export const DoctorPatientChatView: React.FC<DoctorPatientChatViewProps> = ({
  tenantId,
  initialConversations,
}) => {
  const [conversations, setConversations] = useState<ChatConversationSummary[]>(initialConversations);
  const [activePatientId, setActivePatientId] = useState<string | null>(
    initialConversations[0]?.patientId || null
  );
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSending, setIsSending] = useState(false);

  const activeConversation = conversations.find((c) => c.patientId === activePatientId) || null;

  // Load message thread when active patient changes
  useEffect(() => {
    let isCancelled = false;

    if (!activePatientId) {
      return;
    }

    void getConversationThreadAction(tenantId, activePatientId)
      .then((thread) => {
        if (!isCancelled) {
          setMessages(thread);
        }
      })
      .catch((err) => {
        if (!isCancelled) {
          console.error('[DoctorPatientChatView] Failed to load message thread:', err);
        }
      });

    return () => {
      isCancelled = true;
    };
  }, [tenantId, activePatientId]);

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

  const handleSendMessage = async (text: string, channel: 'whatsapp' | 'sms') => {
    if (!activeConversation) return;

    setIsSending(true);
    try {
      const res = await sendChatMessageAction({
        tenantId,
        patientId: activeConversation.patientId,
        destination: activeConversation.patientPhone,
        channel,
        text,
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
    } catch (err) {
      console.error('[DoctorPatientChatView] Failed to dispatch chat message:', err);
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
          onSendMessage={handleSendMessage}
          isSending={isSending}
        />
      </div>
    </div>
  );
};
