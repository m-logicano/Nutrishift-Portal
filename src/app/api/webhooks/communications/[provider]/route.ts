import { NextRequest, NextResponse } from 'next/server';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { formatMariaDbDateTime } from '@/server/db/schema';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
): Promise<Response> {
  const { provider } = await params;
  const { searchParams } = new URL(request.url);

  // Meta WhatsApp Webhook Challenge Verification
  if (provider === 'meta_whatsapp' || provider === 'whatsapp') {
    const mode = searchParams.get('hub.mode');
    const token = searchParams.get('hub.verify_token');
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

      const statuses = body.entry?.[0]?.changes?.[0]?.value?.statuses || [];
      for (const st of statuses) {
        // Map vendor status to domain status
        const domainStatus =
          st.status === 'read'
            ? 'read'
            : st.status === 'delivered'
            ? 'delivered'
            : st.status === 'sent'
            ? 'dispatched'
            : 'failed';

        // Update corresponding audit message if found
        for (const msg of (communicationMessageRepo as any).inMemoryStore.values()) {
          if (msg.provider_message_id === st.id) {
            await communicationMessageRepo.updateStatus(msg.id, {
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
      }

      return NextResponse.json({ success: true });
    }

    if (provider === 'twilio_sms' || provider === 'twilio_whatsapp') {
      const formData = await request.formData();
      const messageSid = formData.get('MessageSid') as string;
      const messageStatus = formData.get('MessageStatus') as string;

      if (messageSid) {
        const domainStatus =
          messageStatus === 'delivered'
            ? 'delivered'
            : messageStatus === 'read'
            ? 'read'
            : messageStatus === 'failed' || messageStatus === 'undelivered'
            ? 'failed'
            : 'dispatched';

        for (const msg of (communicationMessageRepo as any).inMemoryStore.values()) {
          if (msg.provider_message_id === messageSid) {
            await communicationMessageRepo.updateStatus(msg.id, {
              status: domainStatus,
              deliveredAt:
                domainStatus === 'delivered' ? formatMariaDbDateTime(new Date()) : null,
            });
          }
        }
      }

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ message: 'Unhandled webhook provider' });
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
