import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { EXTERNAL_SYNC_CONFIG } from '@/config/integrations';
import { OutboxRepository } from '@/lib/outbox/outbox.repo';
import {
  TransientSyncError,
  type ExternalPatientSyncPort,
  type ResolvedExternalTargetConfig,
} from '../../domain/external-patient-sync.port';
import { ExternalSyncAdapterRegistry } from '../../infrastructure/external-sync-adapter.registry';
import { PatientExternalLinkRepository } from '../../infrastructure/patient-external-link.repo';
import { TenantExternalTargetRepository } from '../../infrastructure/tenant-external-target.repo';
import {
  PatientExternalSyncService,
  type QueueLike,
} from '../patient-external-sync.service';

const BASE_TARGET: ResolvedExternalTargetConfig = {
  id: '22222222-2222-4222-8222-222222222222',
  tenantId: 'nutrishift-main',
  targetSystem: 'mdidiet',
  baseUrl: 'https://mdidiet.example.com',
  targetTenantId: 'tenant-1',
  secretEnvKey: 'MDIDIET_SYNC_SECRET',
  timeoutMs: 8000,
  isEnabled: true,
  configJson: null,
};

describe('PatientExternalSyncService', () => {
  const originalEnabled = process.env.EXTERNAL_SYNC_ENABLED;
  const originalFastPath = process.env.EXTERNAL_SYNC_FAST_PATH_ENABLED;

  let targetRepo: TenantExternalTargetRepository;
  let linkRepo: PatientExternalLinkRepository;
  let outboxRepo: OutboxRepository;
  let registry: ExternalSyncAdapterRegistry;
  let queueAddMock: ReturnType<typeof vi.fn<QueueLike['add']>>;
  let service: PatientExternalSyncService;

  beforeEach(async () => {
    process.env.EXTERNAL_SYNC_ENABLED = 'true';
    process.env.EXTERNAL_SYNC_FAST_PATH_ENABLED = 'true';

    targetRepo = new TenantExternalTargetRepository();
    linkRepo = new PatientExternalLinkRepository();
    outboxRepo = new OutboxRepository();
    registry = new ExternalSyncAdapterRegistry();
    queueAddMock = vi.fn<QueueLike['add']>().mockResolvedValue({ id: 'job-1' });

    await targetRepo.upsertTarget({
      id: BASE_TARGET.id,
      tenantId: BASE_TARGET.tenantId,
      targetSystem: 'mdidiet',
      baseUrl: BASE_TARGET.baseUrl,
      targetTenantId: BASE_TARGET.targetTenantId,
      secretEnvKey: BASE_TARGET.secretEnvKey,
      timeoutMs: BASE_TARGET.timeoutMs,
      isEnabled: true,
    });

    service = new PatientExternalSyncService({
      targetRepo,
      linkRepo,
      outboxRepo,
      registry,
      getQueue: () => ({ add: queueAddMock }),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalEnabled === undefined) delete process.env.EXTERNAL_SYNC_ENABLED;
    else process.env.EXTERNAL_SYNC_ENABLED = originalEnabled;
    if (originalFastPath === undefined) delete process.env.EXTERNAL_SYNC_FAST_PATH_ENABLED;
    else process.env.EXTERNAL_SYNC_FAST_PATH_ENABLED = originalFastPath;
  });

  it('persists link, inserts outbox event, and marks synced on fast-path success', async () => {
    const adapter: ExternalPatientSyncPort = {
      targetSystem: 'mdidiet',
      syncPatient: vi.fn().mockResolvedValue({ externalId: 'cust-mdi-99', created: true }),
    };
    registry.registerAdapter(adapter);

    const summary = await service.enqueuePatientSync({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00501',
      customerId: 'CUST-00100',
      fullName: 'Nour Ahmed',
      sex: 'Female',
      eventType: 'patient.created',
    });

    expect(summary.targetsDispatched).toBe(1);
    expect(adapter.syncPatient).toHaveBeenCalledTimes(1);

    const link = await linkRepo.findByPatientAndTarget('nutrishift-main', 'PAT-00501', 'mdidiet');
    expect(link?.sync_status).toBe('synced');
    expect(link?.external_id).toBe('cust-mdi-99');
  });

  it('never throws to caller on transient downstream error and marks link failed + queued', async () => {
    const adapter: ExternalPatientSyncPort = {
      targetSystem: 'mdidiet',
      syncPatient: vi.fn().mockRejectedValue(new TransientSyncError('MdiDiet offline', 503)),
    };
    registry.registerAdapter(adapter);

    const summary = await service.enqueuePatientSync({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00502',
      customerId: 'CUST-00101',
      fullName: 'Karim Adel',
      sex: 'Male',
      eventType: 'patient.created',
    });

    expect(summary.targetsFailed).toBe(1);
    expect(queueAddMock).toHaveBeenCalledWith(
      EXTERNAL_SYNC_CONFIG.queue.eventType,
      expect.objectContaining({
        patientId: 'PAT-00502',
        targetSystem: 'mdidiet',
      }),
      expect.any(Object)
    );

    const link = await linkRepo.findByPatientAndTarget('nutrishift-main', 'PAT-00502', 'mdidiet');
    expect(link?.sync_status).toBe('failed');
    expect(link?.last_error).toContain('MdiDiet offline');
  });

  it('short-circuits identical payload_hash when already synced and resyncs on demographic update', async () => {
    const adapter: ExternalPatientSyncPort = {
      targetSystem: 'mdidiet',
      syncPatient: vi
        .fn()
        .mockResolvedValueOnce({ externalId: 'cust-mdi-77', created: true })
        .mockResolvedValueOnce({ externalId: 'cust-mdi-77', created: false }),
    };
    registry.registerAdapter(adapter);

    await service.enqueuePatientSync({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00503',
      customerId: 'CUST-00102',
      fullName: 'Salma Tarek',
      mobile: '+201001234567',
      eventType: 'patient.created',
    });

    const unchanged = await service.enqueuePatientSync({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00503',
      customerId: 'CUST-00102',
      fullName: 'Salma Tarek',
      mobile: '+201001234567',
      eventType: 'patient.updated',
    });

    expect(unchanged.targetsUnchanged).toBe(1);
    expect(adapter.syncPatient).toHaveBeenCalledTimes(1);

    const updated = await service.enqueuePatientSync({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00503',
      customerId: 'CUST-00102',
      fullName: 'Salma Tarek',
      mobile: '+201007654321',
      eventType: 'patient.updated',
    });

    expect(updated.targetsDispatched).toBe(1);
    expect(adapter.syncPatient).toHaveBeenCalledTimes(2);
  });

  it('dispatches independently across multiple registered targets via ExternalSyncAdapterRegistry', async () => {
    const firstAdapter: ExternalPatientSyncPort = {
      targetSystem: 'mdidiet',
      syncPatient: vi.fn().mockResolvedValue({ externalId: 'mdi-multi-1', created: true }),
    };
    const secondTargetId = 'lab_portal' as unknown as typeof BASE_TARGET.targetSystem;
    const secondAdapter: ExternalPatientSyncPort = {
      targetSystem: secondTargetId,
      syncPatient: vi.fn().mockRejectedValue(new TransientSyncError('Lab timeout', 504)),
    };

    const multiTargetRepo: Pick<
      TenantExternalTargetRepository,
      'findActiveTargetsByTenant' | 'findTarget'
    > = {
      findActiveTargetsByTenant: vi.fn().mockResolvedValue([
        BASE_TARGET,
        {
          ...BASE_TARGET,
          id: '33333333-3333-4333-8333-333333333333',
          targetSystem: secondTargetId,
          baseUrl: 'https://labs.example.com',
        },
      ]),
      findTarget: vi.fn(),
    };

    registry.registerAdapter(firstAdapter);
    registry.registerAdapter(secondAdapter);

    const multiService = new PatientExternalSyncService({
      targetRepo: multiTargetRepo as TenantExternalTargetRepository,
      linkRepo,
      outboxRepo,
      registry,
      getQueue: () => ({ add: queueAddMock }),
    });

    const summary = await multiService.enqueuePatientSync({
      tenantId: 'nutrishift-main',
      patientId: 'PAT-00504',
      customerId: 'CUST-00103',
      fullName: 'Layla Mansour',
      eventType: 'patient.created',
    });

    expect(summary.targetsFound).toBe(2);
    expect(summary.targetsDispatched).toBe(1);
    expect(summary.targetsFailed).toBe(1);

    const mdiLink = await linkRepo.findByPatientAndTarget('nutrishift-main', 'PAT-00504', 'mdidiet');
    const labLink = await linkRepo.findByPatientAndTarget(
      'nutrishift-main',
      'PAT-00504',
      secondTargetId
    );
    expect(mdiLink?.sync_status).toBe('synced');
    expect(labLink?.sync_status).toBe('failed');
  });
});
