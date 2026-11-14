import { NextRequest, NextResponse } from 'next/server';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { telegramLinkRepo } from '@/modules/communications/infrastructure/telegram-link.repo';
import { telegramBotWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/telegram-bot.verifier';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';
import {
  inboundTenantResolver,
  InboundTenantResolutionError,
} from '@/modules/communications/application/inbound-tenant-resolver.service';
import {
  telegramEnrollmentService,
  TelegramEnrollmentTokenInvalidError,
  TelegramEnrollmentUnavailableError,
} from '@/modules/communications/application/telegram-enrollment.service';
import {
  extractNormalizedHeaders,
  resolveWebhookSecrets,
  tryParseWebhookJson,
  verifyWebhookSignatureAgainstSecrets,
} from '@/modules/communications/application/webhook-secret-resolver';

interface TelegramWebhookPayload {
  update_id?: number;
  message?: {
    message_id: number;
    from?: { id: number; first_name?: string; username?: string };
    chat?: { id: number; type: string };
    date: number;
    text?: string;
  };
}

function extractStartToken(text: string): string {
  const match = text.match(/^\/start(?:@[A-Za-z0-9_]+)?(?:\s+(.+))?$/);
  return match?.[1]?.trim() ?? '';
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const rawBody = await request.text();
    const headersRecord = extractNormalizedHeaders(request);

    const { secrets } = await resolveWebhookSecrets({
      providerType: 'telegram_bot',
      channel: 'telegram',
      vaultSecretFields: ['secretToken'],
      envVarNames: ['TELEGRAM_BOT_SECRET_TOKEN'],
    });

    if (secrets.length === 0) {
      return NextResponse.json(
        { error: 'Service Unavailable: Telegram secret token is not configured' },
        { status: 503 }
      );
    }

    const verifyRes = await verifyWebhookSignatureAgainstSecrets(
      telegramBotWebhookVerifier,
      rawBody,
      headersRecord,
      request.url,
      secrets
    );
    if (!verifyRes.isValid) {
      return NextResponse.json(
        { error: 'Unauthorized: Invalid Telegram secret token', reason: verifyRes.reason },
        { status: 401 }
      );
    }

    const payload = tryParseWebhookJson<TelegramWebhookPayload>(rawBody);
    if (!payload) {
      return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
    }

    const msg = payload.message;
    if (!msg || !msg.chat) {
      return NextResponse.json({ received: true, ignored: true });
    }

    const chatId = String(msg.chat.id);
    const text = (msg.text || '').trim();
    const senderName = msg.from?.first_name || msg.from?.username || chatId;
    const now = formatMariaDbDateTime(new Date(msg.date * 1000));

    if (text.startsWith('/start')) {
      const token = extractStartToken(text);
      const { link } = await telegramEnrollmentService.consumeStartToken({
        token,
        chatId,
        telegramUsername: msg.from?.username ?? null,
      });

      return NextResponse.json({
        success: true,
        action: 'ENROLLMENT_PROCESSED',
        tenantId: link.tenant_id,
        patientId: link.patient_id,
        chatId,
        message: 'Patient Telegram channel enrolled successfully',
      });
    }

    const providerMessageId = String(msg.message_id);
    const existing = await communicationMessageRepo.findByProviderMessageId(
      'telegram_bot',
      providerMessageId
    );
    if (existing) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const telegramLink = await telegramLinkRepo.findTenantByChatId(chatId);
    const tenantRes = await inboundTenantResolver.resolve({
      providerType: 'telegram_bot',
      explicitTenantId: telegramLink?.tenant_id ?? null,
      explicitProviderAccountId: telegramLink?.provider_account_id ?? null,
      senderIdentity: chatId,
      channel: 'telegram',
    });

    const record = await communicationMessageRepo.create({
      tenantId: tenantRes.tenantId,
      branchId: tenantRes.branchId || undefined,
      sourceModule: 'chat',
      recipientId: chatId,
      destination: chatId,
      channel: 'telegram',
      providerAccountId: tenantRes.providerAccountId ?? null,
      providerType: 'telegram_bot',
      status: 'delivered',
      providerMessageId,
      body: text,
      errorMessage: null,
      dispatchedAt: now,
    });

    await notificationSseBroker.publish(chatId, {
      type: 'COMMUNICATION_INBOUND_RECEIVED',
      data: {
        id: record.id,
        tenantId: tenantRes.tenantId,
        patientId: telegramLink?.patient_id ?? chatId,
        patientName: senderName,
        senderPhone: chatId,
        channel: 'telegram',
        body: text,
        timestamp: now,
      },
    });

    return NextResponse.json({ success: true, messageId: record.id });
  } catch (err) {
    if (err instanceof TelegramEnrollmentTokenInvalidError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 400 });
    }
    if (err instanceof TelegramEnrollmentUnavailableError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 503 });
    }
    if (err instanceof InboundTenantResolutionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 422 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
