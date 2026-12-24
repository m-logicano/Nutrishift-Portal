import 'server-only';
import type { RowDataPacket } from 'mysql2/promise';
import { executeQuery, getMariaDbPool, isVitestRuntime } from '@/server/db/pool';

export interface LocalPatientLinkedCounts {
  readonly assessments: number;
  readonly inbodyAndReports: number;
  readonly investigations: number;
  readonly externalLinks: number;
}

export interface LocalPatientLinksSummary {
  readonly total: number;
  readonly counts: LocalPatientLinkedCounts;
}

interface CountRow extends RowDataPacket {
  readonly cnt: number | string;
}

const LOCAL_PATIENT_LINK_TABLES = {
  assessments: ['patient_assessments', 'appointment_assessment_dispatches'],
  inbodyAndReports: ['service_reports', 'patient_inbody_assessments'],
  investigations: [
    'investigation_orders',
    'investigation_results',
    'investigation_result_documents',
    'investigation_observations',
  ],
  externalLinks: ['patient_external_links', 'communication_telegram_links'],
} as const;

type LinkCategory = keyof typeof LOCAL_PATIENT_LINK_TABLES;

function isMissingTableError(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err);
  return (
    message.includes("doesn't exist") ||
    message.includes('ER_NO_SUCH_TABLE') ||
    message.includes('Unknown table')
  );
}

async function countTableRowsForPatient(tableName: string, patientId: string): Promise<number> {
  try {
    const rows = await executeQuery<CountRow[]>(
      `SELECT COUNT(*) AS cnt FROM \`${tableName}\` WHERE patient_id = ?`,
      [patientId]
    );
    return Number(rows[0]?.cnt ?? 0);
  } catch (err) {
    if (isMissingTableError(err)) {
      console.warn(`[PatientLocalLinksRepo] Optional table "${tableName}" not provisioned; skipping count.`);
      return 0;
    }
    throw err;
  }
}

async function countCategory(category: LinkCategory, patientId: string): Promise<number> {
  const tables = LOCAL_PATIENT_LINK_TABLES[category];
  const counts = await Promise.all(
    tables.map((table) => countTableRowsForPatient(table, patientId))
  );
  return counts.reduce((sum, value) => sum + value, 0);
}

/**
 * Counts local MariaDB records referencing `patient_id` so hard-delete cannot orphan
 * clinical assessments, InBody reports, lab investigations, or external account links.
 */
export async function countLocalPatientLinkedRecords(
  patientId: string
): Promise<LocalPatientLinksSummary> {
  const cleanId = patientId.trim();
  if (!cleanId) {
    throw new Error('[PatientLocalLinksRepo] patientId is required');
  }

  const pool = getMariaDbPool();
  if (!pool) {
    if (isVitestRuntime()) {
      return {
        total: 0,
        counts: { assessments: 0, inbodyAndReports: 0, investigations: 0, externalLinks: 0 },
      };
    }
    throw new Error(
      `[PatientLocalLinksRepo] MariaDB pool unavailable while checking linked records for patientId=${cleanId}`
    );
  }

  const [assessments, inbodyAndReports, investigations, externalLinks] = await Promise.all([
    countCategory('assessments', cleanId),
    countCategory('inbodyAndReports', cleanId),
    countCategory('investigations', cleanId),
    countCategory('externalLinks', cleanId),
  ]);

  return {
    total: assessments + inbodyAndReports + investigations + externalLinks,
    counts: { assessments, inbodyAndReports, investigations, externalLinks },
  };
}
