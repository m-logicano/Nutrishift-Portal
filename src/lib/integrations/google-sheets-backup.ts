import 'server-only';

export interface AssessmentBackupRow {
  submissionId: string;
  submittedAt: string;
  patientId?: string;
  patientName?: string;
  patientPhone?: string;
  heightCm?: number | null;
  weightKg?: number | null;
  bmi?: number | null;
  age?: number | null;
  gender?: string | null;
  responsesSummary: Record<string, unknown>;
}

/**
 * Secondary Bookkeeping Write: Appends assessment submission to Google Sheets.
 * If GOOGLE_SHEETS_WEBHOOK_URL or GOOGLE_SHEET_ASSESSMENTS_ID is configured, dispatches payload.
 */
export async function appendAssessmentToGoogleSheet(
  row: AssessmentBackupRow
): Promise<{ success: boolean; error?: string }> {
  const webhookUrl = process.env.GOOGLE_SHEETS_ASSESSMENTS_WEBHOOK_URL;

  if (!webhookUrl) {
    // When no external URL configured in dev/staging, log for audit bookkeeping
    console.info(
      `[Google Sheets Backup] Skipped external dispatch (GOOGLE_SHEETS_ASSESSMENTS_WEBHOOK_URL not set). Submission recorded: ${row.submissionId}`
    );
    return { success: true };
  }

  try {
    const payload = {
      timestamp: row.submittedAt,
      submissionId: row.submissionId,
      patientId: row.patientId || '',
      patientName: row.patientName || '',
      phone: row.patientPhone || '',
      heightCm: row.heightCm ?? '',
      weightKg: row.weightKg ?? '',
      bmi: row.bmi ?? '',
      age: row.age ?? '',
      gender: row.gender ?? '',
      answersJson: JSON.stringify(row.responsesSummary),
    };

    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.warn(`[Google Sheets Backup] Append failed with HTTP ${res.status}`);
      return { success: false, error: `HTTP ${res.status}` };
    }

    return { success: true };
  } catch (err: unknown) {
    console.warn('[Google Sheets Backup] Dispatch failed:', err);
    return {
      success: false,
      error: err instanceof Error ? err.message : 'Unknown Google Sheets backup error',
    };
  }
}
