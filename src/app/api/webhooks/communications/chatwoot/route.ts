import { NextRequest, NextResponse } from 'next/server';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { chatwootWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/chatwoot.verifier';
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

interface ChatwootWebhookPayload {
  event?: string;
  message_type?: string;
  content?: string;
  id?: number | string;
  account?: { id?: number | string };
  inbox?: { id?: number | string };
  conversation?: { id: number; inbox_id?: number | string; channel?: string };
  sender?: { id: number; name?: string; phone_number?: string };
}

function extractChatwootReceiverIdentity(payload: ChatwootWebhookPayload | null): string | null {
  const candidate = payload?.inbox?.id ?? payload?.conversation?.inbox_id ?? payload?.account?.id;
  return candidate !== undefined && candidate !== null ? String(candidate) : null;
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const rawBody = await request.text();
    const headersRecord = extractNormalizedHeaders(request);
    const peekPayload = tryParseWebhookJson<ChatwootWebhookPayload>(rawBody);
    const receiverIdentity = extractChatwootReceiverIdentity(peekPayload);

    const { secrets, matchedAccount } = await resolveWebhookSecrets({
      providerType: 'chatwoot',
      channel: 'whatsapp',
      receiverIdentity,
      vaultSecretFields: ['webhookSecret'],
      envVarNames: ['CHATWOOT_WEBHOOK_SECRET'],
      configIdentityFields: ['inboxId', 'accountId'],
    });

    if (secrets.length === 0) {
      return NextResponse.json(
        { error: 'Service Unavailable: Chatwoot webhook secret is not configured' },
        { status: 503 }
      );
    }

    const verifyRes = await verifyWebhookSignatureAgainstSecrets(
      chatwootWebhookVerifier,
      rawBody,
      headersRecord,
      request.url,
      secrets
    );
    if (!verifyRes.isValid) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid Chatwoot webhook signature', reason: verifyRes.reason },
        { status: 401 }
      );
    }

    if (!peekPayload) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    if (peekPayload.event === 'message_created' && peekPayload.message_type === 'incoming') {
      const providerMessageId =
        peekPayload.id !== undefined && peekPayload.id !== null ? String(peekPayload.id) : null;

      if (providerMessageId) {
        const existing = await communicationMessageRepo.findByProviderMessageId(
          'chatwoot',
          providerMessageId
        );
        if (existing) {
          return NextResponse.json({ received: true, duplicate: true });
        }
      }

      const senderPhone =
        peekPayload.sender?.phone_number ||
        `chatwoot-user-${peekPayload.sender?.id ?? 'unknown'}`;
      const contactName = peekPayload.sender?.name || senderPhone;
      const bodyText = peekPayload.content || '';
      const now = formatMariaDbDateTime(new Date());

      const tenantRes = await inboundTenantResolver.resolve({
        providerType: 'chatwoot',
        providerMessageId,
        receiverIdentity,
        senderIdentity: senderPhone,
        explicitTenantId: matchedAccount?.tenant_id ?? null,
        explicitBranchId: matchedAccount?.branch_id ?? null,
        explicitProviderAccountId: matchedAccount?.id ?? null,
        channel: 'whatsapp',
      });

      const record = await communicationMessageRepo.create({
        tenantId: tenantRes.tenantId,
        branchId: tenantRes.branchId || undefined,
        sourceModule: 'chat',
        recipientId: senderPhone,
        destination: senderPhone,
        channel: 'whatsapp',
        providerAccountId: tenantRes.providerAccountId ?? null,
        providerType: 'chatwoot',
        status: 'delivered',
        providerMessageId,
        body: bodyText,
        errorMessage: null,
        dispatchedAt: now,
      });

      await notificationSseBroker.publish(senderPhone, {
        type: 'COMMUNICATION_INBOUND_RECEIVED',
        data: {
          id: record.id,
          tenantId: tenantRes.tenantId,
          patientId: senderPhone,
          patientName: contactName,
          senderPhone,
          channel: 'whatsapp',
          body: bodyText,
          timestamp: now,
        },
      });

      return NextResponse.json({ success: true, messageId: record.id });
    }

    return NextResponse.json({ received: true, ignored: true });
  } catch (err) {
    if (err instanceof InboundTenantResolutionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 422 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
