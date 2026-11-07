import { NextRequest, NextResponse } from 'next/server';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
): Promise<Response> {
  const { provider } = await params;
  const { searchParams } = new URL(request.url);

  // Meta WhatsApp Webhook Challenge Verification
  if (provider === 'meta_whatsapp' || provider === 'whatsapp') {
    const mode = searchParams.get('hub.mode');
    const challenge = searchParams.get('hub.challenge');

    if (mode === 'subscribe' && challenge) {
      return new Response(challenge, { status: 200 });
    }
  }

  return NextResponse.json({ status: 'active', provider });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
): Promise<NextResponse> {
  const { provider } = await params;

  try {
    if (provider === 'meta_whatsapp') {
      const body = (await request.json()) as {
        entry?: Array<{
          changes?: Array<{
            value?: {
              contacts?: Array<{ profile?: { name?: string }; wa_id?: string }>;
              messages?: Array<{
                from: string;
                id: string;
                timestamp: string;
                text?: { body: string };
                type?: string;
              }>;
              statuses?: Array<{
                id: string;
                status: 'sent' | 'delivered' | 'read' | 'failed';
                timestamp: string;
                errors?: Array<{ code: number; title: string }>;
              }>;
            };
          }>;
        }>;
      };

      const changeValue = body.entry?.[0]?.changes?.[0]?.value;

      // 1. Process Status Receipts
      const statuses = changeValue?.statuses || [];
      for (const st of statuses) {
        const domainStatus =
          st.status === 'read'
            ? 'read'
            : st.status === 'delivered'
            ? 'delivered'
            : st.status === 'sent'
            ? 'dispatched'
            : 'failed';

        // Update corresponding audit message if found
        const existingMsg = await communicationMessageRepo.findByProviderMessageId(st.id);
        if (existingMsg) {
          await communicationMessageRepo.updateStatus(existingMsg.id, {
            status: domainStatus,
            deliveredAt:
              domainStatus === 'delivered' || domainStatus === 'read'
                ? formatMariaDbDateTime(new Date(Number(st.timestamp) * 1000))
                : null,
            errorCode: st.errors?.[0] ? String(st.errors[0].code) : null,
            errorMessage: st.errors?.[0]?.title || null,
          });
        }
      }

      // 2. Process Inbound Messages from Patients
      const messages = changeValue?.messages || [];
      const contactName = changeValue?.contacts?.[0]?.profile?.name || 'Patient';

      for (const msg of messages) {
        const fromPhone = `+${msg.from.replace(/[^\d]/g, '')}`;
        const msgText = msg.text?.body || '';
        const now = formatMariaDbDateTime(new Date(Number(msg.timestamp) * 1000));

        // Create inbound message audit entry
        const record = await communicationMessageRepo.create({
          tenantId: 'clinic_default',
          sourceModule: 'chat',
          recipientId: fromPhone,
          destination: fromPhone,
          channel: 'whatsapp',
          providerType: 'meta_whatsapp',
          status: 'delivered',
          providerMessageId: msg.id,
          body: msgText,
          errorMessage: msgText, // Stores message body in text field for legacy compatibility
          dispatchedAt: now,
        });

        // Broadcast to real-time SSE stream across all pods
        await notificationSseBroker.publish(fromPhone, {
          type: 'COMMUNICATION_INBOUND_RECEIVED',
          data: {
            id: record.id,
            patientId: fromPhone,
            patientName: contactName,
            senderPhone: fromPhone,
            channel: 'whatsapp',
            body: msgText,
            timestamp: now,
          },
        });
      }

      return NextResponse.json({ success: true });
    }

    if (provider === 'twilio_sms' || provider === 'twilio_whatsapp') {
      const formData = await request.formData();
      const messageSid = formData.get('MessageSid') as string;
      const messageStatus = formData.get('MessageStatus') as string;
      const bodyText = formData.get('Body') as string;
      const fromNumber = formData.get('From') as string;

      // Status callback
      if (messageSid && messageStatus) {
        const domainStatus =
          messageStatus === 'delivered'
            ? 'delivered'
            : messageStatus === 'read'
            ? 'read'
            : messageStatus === 'failed' || messageStatus === 'undelivered'
            ? 'failed'
            : 'dispatched';

        const existingMsg = await communicationMessageRepo.findByProviderMessageId(messageSid);
        if (existingMsg) {
          await communicationMessageRepo.updateStatus(existingMsg.id, {
            status: domainStatus,
            deliveredAt:
              domainStatus === 'delivered' ? formatMariaDbDateTime(new Date()) : null,
          });
        }
      }

      // Inbound message reply
      if (fromNumber && bodyText) {
        const channel = provider === 'twilio_whatsapp' ? 'whatsapp' : 'sms';
        const cleanFrom = fromNumber.replace(/^whatsapp:/, '');
        const now = formatMariaDbDateTime(new Date());

        const record = await communicationMessageRepo.create({
          tenantId: 'clinic_default',
          sourceModule: 'chat',
          recipientId: cleanFrom,
          destination: cleanFrom,
          channel,
          providerType: provider,
          status: 'delivered',
          providerMessageId: messageSid || null,
          body: bodyText,
          errorMessage: bodyText,
          dispatchedAt: now,
        });

        await notificationSseBroker.publish(cleanFrom, {
          type: 'COMMUNICATION_INBOUND_RECEIVED',
          data: {
            id: record.id,
            patientId: cleanFrom,
            patientName: cleanFrom,
            senderPhone: cleanFrom,
            channel,
            body: bodyText,
            timestamp: now,
          },
        });
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ message: 'Unhandled webhook provider' });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
