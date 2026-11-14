import { describe, it, expect, beforeEach } from 'vitest';
import { communicationMessageRepo } from '@/modules/communications/infrastructure/communication-message.repo';
import { WebhookReconcilerService } from '@/modules/communications/application/webhook-reconciler.service';

describe('Webhook Reconciler Service (User Story 2 - T030, T031)', () => {
  let reconciler: WebhookReconcilerService;

  beforeEach(() => {
    communicationMessageRepo.clear();
    reconciler = new WebhookReconcilerService();
  });

  it('reconciles forward status transition from dispatched to delivered', async () => {
    const msg = await communicationMessageRepo.create({
      tenantId: 'tenant-1',
      sourceModule: 'notifications',
      recipientId: '+201011111111',
      channel: 'whatsapp',
      providerType: 'meta_whatsapp',
      destination: '+201011111111',
      status: 'queued',
      providerMessageId: 'wam_msg_001',
    });

    await communicationMessageRepo.updateStatus(msg.id, { status: 'dispatched' });

    const result = await reconciler.reconcileDeliveryReceipt({
      providerType: 'meta_whatsapp',
      providerMessageId: 'wam_msg_001',
      status: 'delivered',
      timestamp: 1700000000,
    });

    expect(result.success).toBe(true);
    expect(result.updated).toBe(true);
    expect(result.messageId).toBe(msg.id);

    const updatedMsg = await communicationMessageRepo.findById(msg.id);
    expect(updatedMsg?.status).toBe('delivered');
    expect(updatedMsg?.delivered_at).toBeTruthy();
  });

  it('detects duplicate webhook receipt for identical status without error', async () => {
    const msg = await communicationMessageRepo.create({
      tenantId: 'tenant-1',
      sourceModule: 'notifications',
      recipientId: '+201011111111',
      channel: 'whatsapp',
      providerType: 'meta_whatsapp',
      destination: '+201011111111',
      status: 'queued',
      providerMessageId: 'wam_msg_002',
    });

    await communicationMessageRepo.updateStatus(msg.id, { status: 'delivered' });

    // Duplicate delivered webhook arrives
    const result = await reconciler.reconcileDeliveryReceipt({
      providerType: 'meta_whatsapp',
      providerMessageId: 'wam_msg_002',
      status: 'delivered',
    });

    expect(result.success).toBe(true);
    expect(result.updated).toBe(false);
    expect(result.duplicate).toBe(true);
  });

  it('suppresses regression when delivered arrives for already-read message via monotonic guard', async () => {
    const msg = await communicationMessageRepo.create({
      tenantId: 'tenant-1',
      sourceModule: 'notifications',
      recipientId: '+201011111111',
      channel: 'whatsapp',
      providerType: 'meta_whatsapp',
      destination: '+201011111111',
      status: 'queued',
      providerMessageId: 'wam_msg_003',
    });

    await communicationMessageRepo.updateStatus(msg.id, { status: 'dispatched' });
    await communicationMessageRepo.updateStatus(msg.id, { status: 'read' });

    // Out-of-order delivered arrives after read
    const result = await reconciler.reconcileDeliveryReceipt({
      providerType: 'meta_whatsapp',
      providerMessageId: 'wam_msg_003',
      status: 'delivered',
    });

    expect(result.success).toBe(false);
    expect(result.updated).toBe(false);
    expect(result.reason).toBe('monotonic_guard');

    const current = await communicationMessageRepo.findById(msg.id);
    expect(current?.status).toBe('read');
  });

  it('returns not_found for unknown providerMessageId', async () => {
    const result = await reconciler.reconcileDeliveryReceipt({
      providerType: 'meta_whatsapp',
      providerMessageId: 'nonexistent_wam_id',
      status: 'delivered',
    });

    expect(result.success).toBe(false);
    expect(result.reason).toBe('not_found');
  });

  it('detects inbound duplicates via isDuplicateInbound', async () => {
    await communicationMessageRepo.create({
      tenantId: 'tenant-1',
      sourceModule: 'chat',
      recipientId: '+201022222222',
      channel: 'whatsapp',
      providerType: 'meta_whatsapp',
      destination: '+201022222222',
      status: 'delivered',
      providerMessageId: 'inbound_001',
    });

    expect(await reconciler.isDuplicateInbound('meta_whatsapp', 'inbound_001')).toBe(true);
    expect(await reconciler.isDuplicateInbound('meta_whatsapp', 'inbound_new')).toBe(false);
    expect(await reconciler.isDuplicateInbound('meta_whatsapp', '')).toBe(false);
  });
});
