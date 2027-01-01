import { COMMUNICATION_CONFIG } from '@/config/communications';
import type {
  ChatConversationSummary,
  ChatMessageItem,
} from '../domain/contracts/chat-service';
import { communicationMessageRepo } from '../infrastructure/communication-message.repo';

/**
 * Pure server read service for two-way doctor-patient chat threads and conversation lists.
 * Kept free of `'use server'` so HTTP GET Route Handlers and Server Components can call it
 * cleanly without triggering Next.js Server Action mutation revalidation loops (Rule #15).
 */
export async function listChatConversations(
  tenantId: string
): Promise<ChatConversationSummary[]> {
  const allMessages = await communicationMessageRepo.findRecentChatMessagesByTenant(
    tenantId,
    COMMUNICATION_CONFIG.polling.recentMessagesLimit
  );
  const conversationsMap = new Map<string, ChatConversationSummary>();

  for (const msg of allMessages) {
    if (msg.channel !== 'whatsapp' && msg.channel !== 'sms') continue;
    const key = msg.recipient_id || msg.destination;
    const isIncoming = msg.direction === 'inbound';
    const previewText = msg.body || msg.subject || 'رسالة صادرة';
    const messageTime = msg.dispatched_at || msg.created_at;

    const existing = conversationsMap.get(key);
    if (!existing) {
      conversationsMap.set(key, {
        patientId: key,
        patientName: key,
        patientPhone: msg.destination,
        lastMessage: previewText,
        lastMessageTime: messageTime,
        unreadCount: isIncoming && msg.status !== 'read' ? 1 : 0,
        channel: msg.channel === 'sms' ? 'sms' : 'whatsapp',
      });
    } else {
      if (messageTime.localeCompare(existing.lastMessageTime) > 0) {
        existing.lastMessage = previewText;
        existing.lastMessageTime = messageTime;
      }
      if (isIncoming && msg.status !== 'read') {
        existing.unreadCount++;
      }
    }
  }

  return Array.from(conversationsMap.values()).sort((a, b) =>
    b.lastMessageTime.localeCompare(a.lastMessageTime)
  );
}

/**
 * Retrieves chronological chat messages for a specific patient within a tenant.
 */
export async function getConversationThread(
  tenantId: string,
  patientId: string
): Promise<ChatMessageItem[]> {
  const records = await communicationMessageRepo.findByRecipient(patientId);

  const items: ChatMessageItem[] = records
    .filter((rec) => rec.tenant_id === tenantId)
    .map((rec) => {
      const isPatient = rec.direction === 'inbound';
      const bodyText = rec.body || 'رسالة صادرة من العيادة';

      return {
        id: rec.id,
        conversationId: patientId,
        sender: isPatient ? 'patient' : 'doctor',
        channel: rec.channel === 'sms' ? 'sms' : 'whatsapp',
        text: bodyText,
        status: rec.status === 'bounced' ? 'failed' : rec.status,
        timestamp: rec.dispatched_at || rec.created_at,
        providerMessageId: rec.provider_message_id,
      };
    });

  return items.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
