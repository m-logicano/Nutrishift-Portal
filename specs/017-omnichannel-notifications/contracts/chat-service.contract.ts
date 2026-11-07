/**
 * Contract: Interactive Two-Way Doctor-Patient Conversational Messaging
 * Feature: 017-omnichannel-notifications
 */

export interface ChatMessageItem {
  id: string;
  conversationId: string;
  sender: 'patient' | 'doctor' | 'system';
  authorName?: string;
  channel: 'whatsapp' | 'sms';
  text: string;
  status: 'queued' | 'dispatched' | 'delivered' | 'read' | 'failed';
  timestamp: string; // 'YYYY-MM-DD HH:mm:ss' Cairo time
  providerMessageId?: string | null;
}

export interface ChatConversationSummary {
  patientId: string;
  patientName: string;
  patientPhone: string;
  lastMessage: string;
  lastMessageTime: string;
  unreadCount: number;
  channel: 'whatsapp' | 'sms';
}

export interface SendChatMessageRequest {
  tenantId: string;
  patientId: string;
  destination: string;
  channel: 'whatsapp' | 'sms';
  text: string;
  authorUserId?: string | null;
}

export interface SendChatMessageResponse {
  success: boolean;
  messageId: string;
  status: string;
  sentAt: string;
}

export interface InboundChatMessageEvent {
  type: 'COMMUNICATION_INBOUND_RECEIVED';
  data: {
    id: string;
    patientId: string;
    patientName?: string;
    senderPhone: string;
    channel: 'whatsapp' | 'sms';
    body: string;
    timestamp: string;
  };
}

export interface IChatService {
  getConversations(tenantId: string): Promise<ChatConversationSummary[]>;
  getConversationThread(tenantId: string, patientId: string): Promise<ChatMessageItem[]>;
  sendMessage(request: SendChatMessageRequest): Promise<SendChatMessageResponse>;
}
