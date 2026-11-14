import { NextRequest, NextResponse } from 'next/server';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { evolutionApiWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/evolution-api.verifier';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';
import {
  inboundTenantResolver,
  InboundTenantResolutionError,
} from '@/modules/communications/application/inbound-tenant-resolver.service';
import {
  extractNormalizedHeaders,
  resolveWebhookSecrets,
  tryParseWebhookJson,
  verifyWebhookSignatureAgainstSecrets,
} from '@/modules/communications/application/webhook-secret-resolver';

interface EvolutionWebhookItem {
  key?: {
    id?: string;
    fromMe?: boolean;
    remoteJid?: string;
  };
  update?: {
    status?: string;
  };
  message?: {
    conversation?: string;
    extendedTextMessage?: { text?: string };
  };
  pushName?: string;
  messageTimestamp?: number | string;
}

interface EvolutionWebhookPayload {
  event?: string;
  instance?: string;
  data?: EvolutionWebhookItem | EvolutionWebhookItem[];
}

function mapEvolutionReceiptStatus(statusStr: string): 'read' | 'delivered' | 'dispatched' | 'failed' {
  if (statusStr === 'READ') return 'read';
  if (statusStr === 'DELIVERY_ACK') return 'delivered';
  if (statusStr === 'ERROR') return 'failed';
  return 'dispatched';
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const rawBody = await request.text();
    const headersRecord = extractNormalizedHeaders(request);
    const peekPayload = tryParseWebhookJson<EvolutionWebhookPayload>(rawBody);
    const receiverIdentity =
      typeof peekPayload?.instance === 'string' && peekPayload.instance.trim()
        ? peekPayload.instance.trim()
        : null;

    const { secrets, matchedAccount } = await resolveWebhookSecrets({
      providerType: 'evolution_api',
      channel: 'whatsapp',
      receiverIdentity,
      vaultSecretFields: ['webhookSecret', 'apiKey'],
      envVarNames: ['EVOLUTION_WEBHOOK_SECRET', 'EVOLUTION_API_KEY'],
      configIdentityFields: ['instanceName'],
    });

    if (secrets.length === 0) {
      return NextResponse.json(
        { error: 'Service Unavailable: Evolution webhook secret is not configured' },
        { status: 503 }
      );
    }

    const verifyRes = await verifyWebhookSignatureAgainstSecrets(
      evolutionApiWebhookVerifier,
      rawBody,
      headersRecord,
      request.url,
      secrets
    );
    if (!verifyRes.isValid) {
      return NextResponse.json(
        { error: 'Unauthorized', reason: verifyRes.reason },
        { status: 401 }
      );
    }

    if (!peekPayload) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const { event, data } = peekPayload;

    if (event === 'messages.update' && Array.isArray(data)) {
      for (const item of data) {
        const msgId = item.key?.id;
        const statusStr = item.update?.status;
        if (!msgId || !statusStr) continue;

        const domainStatus = mapEvolutionReceiptStatus(statusStr);
        const existing = await communicationMessageRepo.findByProviderMessageId('evolution_api', msgId);
        if (existing) {
          await communicationMessageRepo.updateStatus(existing.id, {
            status: domainStatus,
            deliveredAt:
              domainStatus === 'delivered' || domainStatus === 'read'
                ? formatMariaDbDateTime(new Date())
                : null,
          });
        }
      }
      return NextResponse.json({ success: true, processed: 'receipts' });
    }

    if (event === 'messages.upsert' && data && !Array.isArray(data)) {
      const key = data.key || {};
      if (!key.fromMe) {
        if (key.id) {
          const existing = await communicationMessageRepo.findByProviderMessageId(
            'evolution_api',
            key.id
          );
          if (existing) {
            return NextResponse.json({ received: true, duplicate: true });
          }
        }

        const cleanDigits = (key.remoteJid || '').split('@')[0].replace(/[^\d]/g, '');
        const fromPhone = `+${cleanDigits}`;
        const messageText =
          data.message?.conversation || data.message?.extendedTextMessage?.text || '';
        const contactName = data.pushName || fromPhone;
        const now = formatMariaDbDateTime(
          data.messageTimestamp ? new Date(Number(data.messageTimestamp) * 1000) : new Date()
        );

        const tenantRes = await inboundTenantResolver.resolve({
          providerType: 'evolution_api',
          providerMessageId: key.id || null,
          receiverIdentity,
          senderIdentity: fromPhone,
          explicitTenantId: matchedAccount?.tenant_id ?? null,
          explicitBranchId: matchedAccount?.branch_id ?? null,
          explicitProviderAccountId: matchedAccount?.id ?? null,
          channel: 'whatsapp',
        });

        const record = await communicationMessageRepo.create({
          tenantId: tenantRes.tenantId,
          branchId: tenantRes.branchId || undefined,
          sourceModule: 'chat',
          recipientId: fromPhone,
          destination: fromPhone,
          channel: 'whatsapp',
          providerAccountId: tenantRes.providerAccountId ?? null,
          providerType: 'evolution_api',
          status: 'delivered',
          providerMessageId: key.id || null,
          body: messageText,
          errorMessage: null,
          dispatchedAt: now,
        });

        await notificationSseBroker.publish(fromPhone, {
          type: 'COMMUNICATION_INBOUND_RECEIVED',
          data: {
            id: record.id,
            tenantId: tenantRes.tenantId,
            patientId: fromPhone,
            patientName: contactName,
            senderPhone: fromPhone,
            channel: 'whatsapp',
            body: messageText,
            timestamp: now,
          },
        });
      }

      return NextResponse.json({ success: true, processed: 'inbound_message' });
    }

    return NextResponse.json({ success: true, ignored: true });
  } catch (err) {
    if (err instanceof InboundTenantResolutionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 422 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
