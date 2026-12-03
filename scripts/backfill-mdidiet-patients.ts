import { z } from 'zod';
import { EXTERNAL_SYNC_CONFIG } from '@/config/integrations';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { erpnext } from '@/lib/erpnext/client';
import { PatientDocSchema } from '@/lib/erpnext/types';
import { patientExternalSyncService } from '@/modules/integrations/application/patient-external-sync.service';

const PatientPageSchema = z.array(PatientDocSchema);

/**
 * Idempotent CLI backfill linking existing ERPNext Patient records to configured external targets.
 * Usage: npx tsx --env-file=.env.local scripts/backfill-mdidiet-patients.ts
 */
export async function backfillExternalPatientLinks(options?: {
  tenantId?: string;
  batchSize?: number;
}): Promise<{ processed: number; dispatched: number; unchanged: number; failed: number }> {
  const tenantId = options?.tenantId?.trim() || getRequiredDefaultTenantId();
  const batchSize = options?.batchSize ?? EXTERNAL_SYNC_CONFIG.backfill.defaultBatchSize;

  let offset = 0;
  let processed = 0;
  let dispatched = 0;
  let unchanged = 0;
  let failed = 0;

  while (true) {
    const batch = await erpnext.get(
      `/api/resource/Patient?fields=${encodeURIComponent(JSON.stringify(['name', 'patient_name', 'customer']))}&limit_start=${offset}&limit_page_length=${batchSize}&order_by=creation asc`,
      PatientPageSchema,
      { revalidate: 0 }
    );

    if (batch.length === 0) break;

    for (const patient of batch) {
      processed += 1;
      const summary = await patientExternalSyncService.enqueuePatientSync({
        tenantId,
        patientId: patient.name,
        customerId: patient.customer || undefined,
        fullName: patient.patient_name || undefined,
        eventType: 'patient.created',
        hydrateFromErpNext: true,
      });
      dispatched += summary.targetsDispatched;
      unchanged += summary.targetsUnchanged;
      failed += summary.targetsFailed;
    }

    if (batch.length < batchSize) break;
    offset += batch.length;
  }

  return { processed, dispatched, unchanged, failed };
}

if (
  typeof process !== 'undefined' &&
  process.argv[1] &&
  process.argv[1].includes('backfill-mdidiet-patients')
) {
  backfillExternalPatientLinks()
    .then((summary) => {
      console.log('External patient backfill complete:', JSON.stringify(summary, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('External patient backfill failed:', err);
      process.exit(1);
    });
}
