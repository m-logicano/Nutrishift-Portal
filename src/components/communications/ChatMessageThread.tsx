'use client';

import React, { useState } from 'react';
import { Send, Check, CheckCheck, AlertCircle, MessageSquare, Smartphone, Clock } from 'lucide-react';
import type {
  ChatConversationSummary,
  ChatMessageItem,
} from '../../../specs/017-omnichannel-notifications/contracts/chat-service.contract';

interface ChatMessageThreadProps {
  conversation: ChatConversationSummary | null;
  messages: ChatMessageItem[];
  onSendMessage: (text: string, channel: 'whatsapp' | 'sms') => Promise<void>;
  isSending: boolean;
}

export const ChatMessageThread: React.FC<ChatMessageThreadProps> = ({
  conversation,
  messages,
  onSendMessage,
  isSending,
}) => {
  const [inputText, setInputText] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-muted-foreground bg-background/50">
        <MessageSquare className="w-12 h-12 mb-3 text-muted-foreground/40" />
        <h4 className="font-semibold text-sm mb-1">اختر محادثة للبدء</h4>
        <p className="text-xs max-w-sm">
          حدد محادثة من القائمة للتواصل المباشر مع المريض عبر واتساب أو الرسائل القصيرة.
        </p>
      </div>
    );
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || isSending) return;

    const text = inputText.trim();
    setInputText('');
    await onSendMessage(text, channel);
  };

  const renderStatusIcon = (status: ChatMessageItem['status']) => {
    switch (status) {
      case 'read':
        return <CheckCheck className="w-3.5 h-3.5 text-blue-500" />;
      case 'delivered':
        return <CheckCheck className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'dispatched':
        return <Check className="w-3.5 h-3.5 text-muted-foreground" />;
      case 'failed':
        return <AlertCircle className="w-3.5 h-3.5 text-red-500" />;
      default:
        return <Clock className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-background">
      {/* Header */}
      <div className="p-3.5 border-b border-border flex items-center justify-between bg-card/60">
        <div>
          <h3 className="font-bold text-sm text-foreground">{conversation.patientName}</h3>
          <p className="text-xs text-muted-foreground">{conversation.patientPhone}</p>
        </div>

        <div className="flex items-center gap-1.5 p-1 rounded-lg border border-border bg-background text-xs">
          <button
            type="button"
            onClick={() => setChannel('whatsapp')}
            className={`px-2 py-1 rounded-md flex items-center gap-1 transition-colors ${
              channel === 'whatsapp'
                ? 'bg-emerald-500/10 text-emerald-600 font-bold dark:text-emerald-400'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span>واتساب</span>
          </button>
          <button
            type="button"
            onClick={() => setChannel('sms')}
            className={`px-2 py-1 rounded-md flex items-center gap-1 transition-colors ${
              channel === 'sms'
                ? 'bg-primary/10 text-primary font-bold'
                : 'text-muted-foreground hover:bg-muted'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>SMS</span>
          </button>
        </div>
      </div>

      {/* Messages Feed */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {messages.map((msg) => {
          const isMe = msg.sender === 'doctor';

          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[70%] rounded-2xl px-4 py-2.5 text-xs font-medium shadow-xs ${
                  isMe
                    ? 'bg-primary text-primary-foreground rounded-br-xs'
                    : 'bg-muted/80 text-foreground rounded-bl-xs border border-border'
                }`}
              >
                <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>

                <div
                  className={`flex items-center justify-end gap-1 mt-1 text-[10px] ${
                    isMe ? 'text-primary-foreground/75' : 'text-muted-foreground'
                  }`}
                >
                  <span>{msg.timestamp.slice(11, 16)}</span>
                  {isMe && renderStatusIcon(msg.status)}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Composer Input Bar */}
      <form onSubmit={handleSend} className="p-3 border-t border-border flex items-center gap-2 bg-card/40">
        <input
          type="text"
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={`اكتب ردك عبر ${channel === 'whatsapp' ? 'واتساب' : 'SMS'}...`}
          className="flex-1 px-3.5 py-2 rounded-xl border border-border bg-background text-xs font-medium focus:outline-none focus:ring-1 focus:ring-primary"
        />

        <button
          type="submit"
          disabled={!inputText.trim() || isSending}
          className="px-4 py-2 rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 disabled:opacity-50 flex items-center gap-1.5 text-xs font-semibold shrink-0 shadow-sm transition-opacity"
        >
          <Send className="w-3.5 h-3.5" />
          <span>{isSending ? 'جاري الإرسال...' : 'إرسال'}</span>
        </button>
      </form>
    </div>
  );
};
