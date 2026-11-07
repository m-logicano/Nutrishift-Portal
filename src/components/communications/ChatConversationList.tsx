'use client';

import React from 'react';
import { MessageSquare, Smartphone, Search, User } from 'lucide-react';
import type { ChatConversationSummary } from '../../../specs/017-omnichannel-notifications/contracts/chat-service.contract';

interface ChatConversationListProps {
  conversations: ChatConversationSummary[];
  activePatientId: string | null;
  onSelectConversation: (patientId: string) => void;
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const ChatConversationList: React.FC<ChatConversationListProps> = ({
  conversations,
  activePatientId,
  onSelectConversation,
  searchQuery,
  onSearchChange,
}) => {
  const filtered = conversations.filter(
    (c) =>
      c.patientName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.patientPhone.includes(searchQuery)
  );

  return (
    <div className="w-80 border-r border-border flex flex-col h-full bg-card/40">
      <div className="p-3 border-b border-border">
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="البحث باسم المريض أو الهاتف..."
            className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-border bg-background text-xs font-medium placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-border/50">
        {filtered.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            لا توجد محادثات نشطة
          </div>
        ) : (
          filtered.map((conv) => {
            const isSelected = conv.patientId === activePatientId;
            const ChannelIcon = conv.channel === 'whatsapp' ? MessageSquare : Smartphone;

            return (
              <button
                key={conv.patientId}
                type="button"
                onClick={() => onSelectConversation(conv.patientId)}
                className={`w-full p-3.5 text-right flex items-start gap-3 transition-colors ${
                  isSelected ? 'bg-primary/10 border-r-2 border-primary' : 'hover:bg-muted/40'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-primary/15 text-primary flex items-center justify-center font-bold text-sm shrink-0">
                  <User className="w-5 h-5" />
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <span className="font-semibold text-xs text-foreground truncate">
                      {conv.patientName}
                    </span>
                    <span className="text-[10px] text-muted-foreground shrink-0">
                      {conv.lastMessageTime.slice(11, 16)}
                    </span>
                  </div>

                  <p className="text-xs text-muted-foreground truncate mb-1">
                    {conv.lastMessage}
                  </p>

                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <ChannelIcon className="w-3 h-3 text-primary" />
                      <span>{conv.patientPhone}</span>
                    </div>

                    {conv.unreadCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
};
