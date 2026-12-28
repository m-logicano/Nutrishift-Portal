import 'server-only';
import { z } from 'zod';
import { erpnext, ERPNextApiError } from '@/lib/erpnext/client';
import type { SourceDisposition } from '../domain/patient-merge.types';
import { USER_PROVISIONING_CONFIG } from '@/config/staff-management';

const NameListSchema = z.array(z.object({ name: z.string() }));

export interface ERPNextLinkCounts {
  readonly appointments: number;
  readonly vitals: number;
  readonly invoices: number;
  readonly subscriptions: number;
  readonly files: number;
}

export interface HardMergeAttemptResult {
  readonly disposition: SourceDisposition;
  readonly note?: string;
}

async function safeCountERPNext(
  doctype: string,
  filters: unknown[][]
): Promise<number> {
  const params = new URLSearchParams({
    fields: JSON.stringify(['name']),
    filters: JSON.stringify(filters),
    limit_page_length: '500',
  });
  try {
    const rows = await erpnext.get<Array<{ name: string }>>(
      `/api/resource/${encodeURIComponent(doctype)}?${params.toString()}`,
      NameListSchema,
      { revalidate: 0 }
    );
    return rows?.length ?? 0;
  } catch (err) {
    if (err instanceof ERPNextApiError && (err.status === 404 || err.status === 417)) {
      return 0;
    }
    throw err;
  }
}

function buildArchivedPlaceholderEmail(sourceId: string, targetId: string): string {
  const safeSrc = sourceId.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'src';
  const safeTgt = targetId.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'tgt';
  const stamp = Date.now().toString(36);
  return `merged-${safeSrc}-to-${safeTgt}-${stamp}${USER_PROVISIONING_CONFIG.syntheticEmailDomain}`;
}

/**
 * ERPNext gateway dedicated to preflight counts, Frappe hard-merge (`rename_doc` with `merge=1`),
 * delete fallback, and clean disable/archive fallback when ERPNext blocks hard merges.
 */
export class ERPNextPatientMergeGateway {
  /**
   * Counts ERPNext linked records for a Patient and/or Customer prior to merge confirmation.
   */
  async countLinkedRecords(params: {
    readonly patientId?: string | null;
    readonly customerId?: string | null;
  }): Promise<ERPNextLinkCounts> {
    const [appointments, vitals, files, invoices, subscriptions] = await Promise.all([
      params.patientId
        ? safeCountERPNext('Patient Appointment', [['patient', '=', params.patientId]])
        : Promise.resolve(0),
      params.patientId
        ? safeCountERPNext('Vital Signs', [['patient', '=', params.patientId]])
        : Promise.resolve(0),
      params.patientId
        ? safeCountERPNext('File', [
            ['attached_to_doctype', '=', 'Patient'],
            ['attached_to_name', '=', params.patientId],
          ])
        : Promise.resolve(0),
      params.customerId
        ? safeCountERPNext('Sales Invoice', [['customer', '=', params.customerId]])
        : Promise.resolve(0),
      params.customerId
        ? safeCountERPNext('Subscription', [
            ['party_type', '=', 'Customer'],
            ['party', '=', params.customerId],
          ])
        : Promise.resolve(0),
    ]);

    return { appointments, vitals, invoices, subscriptions, files };
  }

  /**
   * Attempts Frappe's native `rename_doc(..., merge=1)` hard merge first (re-linking all
   * DocTypes atomically in ERPNext and removing the duplicate). If ERPNext rejects hard merge,
   * attempts a direct delete when unlinked, and finally falls back to clearing the conflicting
   * email and disabling/archiving the source record.
   */
  async mergeOrArchivePatient(
    sourcePatientId: string,
    targetPatientId: string
  ): Promise<HardMergeAttemptResult> {
    try {
      await erpnext.post<unknown>(
        '/api/method/frappe.client.rename_doc',
        z.unknown(),
        {
          doctype: 'Patient',
          old_name: sourcePatientId,
          new_name: targetPatientId,
          merge: 1,
        },
        { revalidate: 0 }
      );
      return { disposition: 'hard_merged' };
    } catch (mergeErr) {
      const mergeReason = mergeErr instanceof Error ? mergeErr.message : String(mergeErr);

      // Attempt hard delete if the source patient has zero remaining ERPNext links
      try {
        await erpnext.delete(
          `/api/resource/Patient/${encodeURIComponent(sourcePatientId)}`,
          z.unknown(),
          { revalidate: 0 }
        );
        return {
          disposition: 'deleted',
          note: `ERPNext hard merge fell back to delete (${mergeReason})`,
        };
      } catch {
        // Fallback: clear email so it never collides/shadows and mark Disabled
        const archivedEmail = buildArchivedPlaceholderEmail(sourcePatientId, targetPatientId);
        await erpnext.put(
          `/api/resource/Patient/${encodeURIComponent(sourcePatientId)}`,
          z.unknown(),
          {
            status: 'Disabled',
            email: archivedEmail,
          }
        );
        return {
          disposition: 'disabled_archived',
          note: `ERPNext blocked hard merge/delete (${mergeReason}); source Patient archived as Disabled with cleared email.`,
        };
      }
    }
  }

  /**
   * Attempts Frappe's native `rename_doc('Customer', ..., merge=1)` first; falls back to
   * direct delete or disabling the source Customer with a cleared placeholder `email_id` so it
   * can never shadow the winning Gmail in `resolveByEmail`.
   */
  async mergeOrArchiveCustomer(
    sourceCustomerId: string,
    targetCustomerId: string
  ): Promise<HardMergeAttemptResult> {
    if (!sourceCustomerId || sourceCustomerId === targetCustomerId) {
      return { disposition: 'skipped' };
    }

    try {
      await erpnext.post<unknown>(
        '/api/method/frappe.client.rename_doc',
        z.unknown(),
        {
          doctype: 'Customer',
          old_name: sourceCustomerId,
          new_name: targetCustomerId,
          merge: 1,
        },
        { revalidate: 0 }
      );
      return { disposition: 'hard_merged' };
    } catch (mergeErr) {
      const mergeReason = mergeErr instanceof Error ? mergeErr.message : String(mergeErr);

      try {
        await erpnext.delete(
          `/api/resource/Customer/${encodeURIComponent(sourceCustomerId)}`,
          z.unknown(),
          { revalidate: 0 }
        );
        return {
          disposition: 'deleted',
          note: `ERPNext Customer hard merge fell back to delete (${mergeReason})`,
        };
      } catch {
        const archivedEmail = buildArchivedPlaceholderEmail(sourceCustomerId, targetCustomerId);
        await erpnext.put(
          `/api/resource/Customer/${encodeURIComponent(sourceCustomerId)}`,
          z.unknown(),
          {
            disabled: 1,
            email_id: archivedEmail,
          }
        );
        return {
          disposition: 'disabled_archived',
          note: `ERPNext blocked Customer hard merge/delete (${mergeReason}); source Customer archived as disabled with cleared email.`,
        };
      }
    }
  }
}

export const erpnextPatientMergeGateway = new ERPNextPatientMergeGateway();
