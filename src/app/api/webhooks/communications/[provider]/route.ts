import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { webhookReconcilerService } from '@/modules/communications/application/webhook-reconciler.service';
import { formatMariaDbDateTime } from '@/server/db/schema';
import { notificationSseBroker } from '@/modules/notifications/infrastructure/sse-broker';
import { metaWhatsAppWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/meta-whatsapp.verifier';
import { twilioWebhookVerifier } from '@/modules/communications/infrastructure/webhook-verifiers/twilio.verifier';
import {
  inboundTenantResolver,
  InboundTenantResolutionError,
} from '@/modules/communications/application/inbound-tenant-resolver.service';
import {
  resolveWebhookSecrets,
  verifyWebhookSignatureAgainstSecrets,
} from '@/modules/communications/application/webhook-secret-resolver';

function constantTimeEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
): Promise<Response> {
  const { provider } = await params;
  const { searchParams } = new URL(request.url);

  if (provider === 'meta_whatsapp' || provider === 'whatsapp') {
    const { secrets } = await resolveWebhookSecrets({
      providerType: 'meta_whatsapp',
      channel: 'whatsapp',
      vaultSecretFields: ['verifyToken'],
      envVarNames: ['META_WEBHOOK_VERIFY_TOKEN'],
    });

    if (secrets.length === 0) {
      return NextResponse.json(
        { error: 'Service Unavailable: META_WEBHOOK_VERIFY_TOKEN is not configured' },
        { status: 503 }
      );
    }

    const mode = searchParams.get('hub.mode');
    const challenge = searchParams.get('hub.challenge');
    const providedToken = searchParams.get('hub.verify_token') || '';
    const tokenValid = providedToken.length > 0 && secrets.some((s) => constantTimeEquals(providedToken, s));

    if (mode !== 'subscribe' || !challenge || !tokenValid) {
      return NextResponse.json(
        { error: 'Forbidden: Invalid Meta webhook verify token' },
        { status: 403 }
      );
    }

    return new Response(challenge, { status: 200 });
  }

  return NextResponse.json({ status: 'active', provider });
}

interface MetaWebhookBody {
  entry?: Array<{
    changes?: Array<{
      value?: {
        metadata?: { display_phone_number?: string; phone_number_id?: string };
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
}

async function handleMetaWebhook(
  request: NextRequest,
  rawBody: string,
  headersRecord: Record<string, string | undefined>
): Promise<NextResponse> {
  const body = (rawBody ? JSON.parse(rawBody) : {}) as MetaWebhookBody;
  const changeValue = body.entry?.[0]?.changes?.[0]?.value;
  const receiverIdentity =
    changeValue?.metadata?.display_phone_number || changeValue?.metadata?.phone_number_id || null;

  const { secrets, matchedAccount } = await resolveWebhookSecrets({
    providerType: 'meta_whatsapp',
    channel: 'whatsapp',
    receiverIdentity,
    vaultSecretFields: ['appSecret'],
    envVarNames: ['META_APP_SECRET', 'WHATSAPP_APP_SECRET'],
    configIdentityFields: ['phoneNumberId'],
  });

  if (secrets.length === 0) {
    return NextResponse.json(
      { error: 'Service Unavailable: Meta webhook secret is not configured' },
      { status: 503 }
    );
  }

  const verifyRes = await verifyWebhookSignatureAgainstSecrets(
    metaWhatsAppWebhookVerifier,
    rawBody,
    headersRecord,
    request.url,
    secrets
  );
  if (!verifyRes.isValid) {
    return NextResponse.json(
      { error: 'Unauthorized: Invalid webhook signature', reason: verifyRes.reason },
      { status: 401 }
    );
  }

  for (const st of changeValue?.statuses || []) {
    const domainStatus =
      st.status === 'read'
        ? 'read'
        : st.status === 'delivered'
          ? 'delivered'
          : st.status === 'sent'
            ? 'dispatched'
            : 'failed';

    await webhookReconcilerService.reconcileDeliveryReceipt({
      providerType: 'meta_whatsapp',
      providerMessageId: st.id,
      status: domainStatus,
      timestamp: Number(st.timestamp),
      errorCode: st.errors?.[0] ? String(st.errors[0].code) : null,
      errorMessage: st.errors?.[0]?.title || null,
    });
  }

  const messages = changeValue?.messages || [];
  const contactName = changeValue?.contacts?.[0]?.profile?.name || 'Patient';
  let createdCount = 0;
  let duplicateCount = 0;

  for (const msg of messages) {
    if (msg.id && await webhookReconcilerService.isDuplicateInbound('meta_whatsapp', msg.id)) {
      duplicateCount++;
      continue;
    }

    const fromPhone = `+${msg.from.replace(/[^\d]/g, '')}`;
    const msgText = msg.text?.body || '';
    const now = formatMariaDbDateTime(new Date(Number(msg.timestamp) * 1000));

    const tenantResolution = await inboundTenantResolver.resolve({
      providerType: 'meta_whatsapp',
      providerMessageId: msg.id,
      receiverIdentity,
      senderIdentity: fromPhone,
      explicitTenantId: matchedAccount?.tenant_id ?? null,
      explicitBranchId: matchedAccount?.branch_id ?? null,
      explicitProviderAccountId: matchedAccount?.id ?? null,
      channel: 'whatsapp',
    });

    const record = await communicationMessageRepo.create({
      tenantId: tenantResolution.tenantId,
      branchId: tenantResolution.branchId || undefined,
      sourceModule: 'chat',
      direction: 'inbound',
      recipientId: fromPhone,
      destination: fromPhone,
      channel: 'whatsapp',
      providerAccountId: tenantResolution.providerAccountId ?? null,
      providerType: 'meta_whatsapp',
      status: 'delivered',
      providerMessageId: msg.id,
      body: msgText,
      errorMessage: null,
      dispatchedAt: now,
    });
    createdCount++;

    await notificationSseBroker.publish(fromPhone, {
      type: 'COMMUNICATION_INBOUND_RECEIVED',
      data: {
        id: record.id,
        tenantId: tenantResolution.tenantId,
        patientId: fromPhone,
        patientName: contactName,
        senderPhone: fromPhone,
        channel: 'whatsapp',
        body: msgText,
        timestamp: now,
      },
    });
  }

  if (duplicateCount > 0 && createdCount === 0) {
    return NextResponse.json({ received: true, duplicate: true });
  }
  return NextResponse.json({ success: true, received: true });
}

async function handleTwilioWebhook(
  provider: 'twilio_sms' | 'twilio_whatsapp',
  request: NextRequest,
  rawBody: string,
  parsedFormData: FormData | null,
  headersRecord: Record<string, string | undefined>
): Promise<NextResponse> {
  const searchParams = new URLSearchParams(rawBody);
  const messageSid = (parsedFormData?.get('MessageSid') as string) || searchParams.get('MessageSid');
  const messageStatus =
    (parsedFormData?.get('MessageStatus') as string) || searchParams.get('MessageStatus');
  const bodyText = (parsedFormData?.get('Body') as string) || searchParams.get('Body');
  const fromNumber = (parsedFormData?.get('From') as string) || searchParams.get('From');
  const toNumber = (parsedFormData?.get('To') as string) || searchParams.get('To');
  const receiverIdentity = toNumber ? toNumber.replace(/^whatsapp:/, '').trim() : null;
  const channel = provider === 'twilio_whatsapp' ? 'whatsapp' : 'sms';

  const { secrets, matchedAccount } = await resolveWebhookSecrets({
    providerType: provider,
    channel,
    receiverIdentity,
    vaultSecretFields: ['authToken'],
    envVarNames: ['TWILIO_AUTH_TOKEN'],
  });

  if (secrets.length === 0) {
    return NextResponse.json(
      { error: 'Service Unavailable: Twilio auth token is not configured' },
      { status: 503 }
    );
  }

  const verifyRes = await verifyWebhookSignatureAgainstSecrets(
    twilioWebhookVerifier,
    rawBody,
    headersRecord,
    request.url,
    secrets
  );
  if (!verifyRes.isValid) {
    return NextResponse.json(
      { error: 'Forbidden: Invalid webhook signature', reason: verifyRes.reason },
      { status: 403 }
    );
  }

  if (messageSid && messageStatus) {
    const domainStatus =
      messageStatus === 'delivered'
        ? 'delivered'
        : messageStatus === 'read'
          ? 'read'
          : messageStatus === 'failed' || messageStatus === 'undelivered'
            ? 'failed'
            : 'dispatched';

    await webhookReconcilerService.reconcileDeliveryReceipt({
      providerType: provider,
      providerMessageId: messageSid,
      status: domainStatus,
      timestamp: new Date(),
    });
  }

  if (fromNumber && bodyText) {
    if (messageSid && await webhookReconcilerService.isDuplicateInbound(provider, messageSid)) {
      return NextResponse.json({ received: true, duplicate: true });
    }

    const cleanFrom = fromNumber.replace(/^whatsapp:/, '');
    const now = formatMariaDbDateTime(new Date());
    const tenantResolution = await inboundTenantResolver.resolve({
      providerType: provider,
      providerMessageId: messageSid,
      receiverIdentity,
      senderIdentity: cleanFrom,
      explicitTenantId: matchedAccount?.tenant_id ?? null,
      explicitBranchId: matchedAccount?.branch_id ?? null,
      explicitProviderAccountId: matchedAccount?.id ?? null,
      channel,
    });

    const record = await communicationMessageRepo.create({
      tenantId: tenantResolution.tenantId,
      branchId: tenantResolution.branchId || undefined,
      sourceModule: 'chat',
      direction: 'inbound',
      recipientId: cleanFrom,
      destination: cleanFrom,
      channel,
      providerAccountId: tenantResolution.providerAccountId ?? null,
      providerType: provider,
      status: 'delivered',
      providerMessageId: messageSid || null,
      body: bodyText,
      errorMessage: null,
      dispatchedAt: now,
    });

    await notificationSseBroker.publish(cleanFrom, {
      type: 'COMMUNICATION_INBOUND_RECEIVED',
      data: {
        id: record.id,
        tenantId: tenantResolution.tenantId,
        patientId: cleanFrom,
        patientName: cleanFrom,
        senderPhone: cleanFrom,
        channel,
        body: bodyText,
        timestamp: now,
      },
    });
  }

  return NextResponse.json({ success: true, received: true });
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ provider: string }> }
): Promise<NextResponse> {
  const { provider } = await params;

  try {
    const cloned = request.clone();
    const rawBody = await request.text();
    let parsedFormData: FormData | null = null;
    try {
      parsedFormData = await cloned.formData();
    } catch {
      // Not multipart/form-data
    }

    const headersRecord: Record<string, string | undefined> = {};
    request.headers.forEach((val, key) => {
      headersRecord[key.toLowerCase()] = val;
    });

    if (provider === 'meta_whatsapp') {
      return await handleMetaWebhook(request, rawBody, headersRecord);
    }

    if (provider === 'twilio_sms' || provider === 'twilio_whatsapp') {
      return await handleTwilioWebhook(provider, request, rawBody, parsedFormData, headersRecord);
    }

    return NextResponse.json({ error: `Unhandled webhook provider: "${provider}"` }, { status: 404 });
  } catch (err) {
    if (err instanceof InboundTenantResolutionError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 422 });
    }
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }
}
