#!/usr/bin/env tsx

/**
 * Backfill Assessment Sections Script
 * 
 * Re-parses historical assessment records in MariaDB `patient_assessments`
 * using the updated Fillout widget mapping schemas, reducing `unmappedCount` to 0
 * and populating structured clinical sections (`eatingBehavior`, `weightHistory`,
 * `lifestyleActivity`, `dietaryPreferences`, `familyHistory`, `medicalHistory`).
 *
 * Usage:
 *   npx tsx scripts/backfill-assessment-sections.ts [--dry-run] [--form-id=evu5SnvQzaus] [--record-id=<uuid>]
 */

import { executeQuery, getMariaDbPool } from '../src/server/db/pool';
import { loadEnvConfig } from '@next/env';
import { adaptFilloutSubmission } from '../src/modules/assessments/infrastructure/adapters/fillout.adapter';
import { extractAssessmentAnalysis } from '../src/modules/assessments/domain/vitals-extractor';
import { evu5SnvQzausConfig } from '../src/config/forms/evu5SnvQzaus.config';
import { formatMariaDbDateTime } from '../src/server/db/schema';

loadEnvConfig(process.cwd());

interface CliArgs {
  isDryRun: boolean;
  formId?: string;
  recordId?: string;
}

function parseCliArgs(): CliArgs {
  const args = process.argv.slice(2);
  const isDryRun = args.includes('--dry-run');
  const formIdArg = args.find((a) => a.startsWith('--form-id='));
  const recordIdArg = args.find((a) => a.startsWith('--record-id='));

  return {
    isDryRun,
    formId: formIdArg ? formIdArg.split('=')[1] : undefined,
    recordId: recordIdArg ? recordIdArg.split('=')[1] : undefined,
  };
}

function safeParseJson<T>(val: unknown, fallback: T): T {
  if (!val) return fallback;
  if (typeof val === 'object') return val as T;
  try {
    return JSON.parse(String(val)) as T;
  } catch {
    return fallback;
  }
}

export async function runBackfill(options?: Partial<CliArgs>) {
  const cliArgs = parseCliArgs();
  const isDryRun = options?.isDryRun ?? cliArgs.isDryRun;
  const formIdFilter = options?.formId ?? cliArgs.formId;
  const recordIdFilter = options?.recordId ?? cliArgs.recordId;

  console.log(`[Backfill] Starting assessment re-parse backfill...`);
  console.log(`[Backfill] Options: dryRun=${isDryRun}, formId=${formIdFilter ?? 'all'}, recordId=${recordIdFilter ?? 'all'}`);

  let query = 'SELECT * FROM patient_assessments WHERE 1=1';
  const params: unknown[] = [];

  if (formIdFilter) {
    query += ' AND form_id = ?';
    params.push(formIdFilter);
  }
  if (recordIdFilter) {
    query += ' AND id = ?';
    params.push(recordIdFilter);
  }

  query += ' ORDER BY submitted_at ASC';

  const rows = await executeQuery<any[]>(query, params);
  console.log(`[Backfill] Found ${rows.length} assessment records to evaluate.`);

  let updatedCount = 0;
  let skippedCount = 0;

  for (const row of rows) {
    const rawUnmapped = safeParseJson<any[]>(row.raw_unmapped_json, []);
    const sections = safeParseJson<Record<string, any>>(row.sections_json, {});
    const vitals = safeParseJson<Record<string, any>>(row.vitals_json, {});
    const unmappedBefore = rawUnmapped.length;

    // Assemble all known questions from unmapped questions and previous mapped vitals/identity
    const questions: Array<{ id: string; name: string; type: string; value: unknown }> = [...rawUnmapped];

    if (
      sections.personalHistory?.code &&
      !questions.some((q) => q.id === evu5SnvQzausConfig.identityFields?.codeWidgetId)
    ) {
      questions.push({
        id: evu5SnvQzausConfig.identityFields?.codeWidgetId || 'cak1eFkvnM6bHomhVbxaUF',
        name: 'كود المريض',
        type: 'ShortAnswer',
        value: sections.personalHistory.code,
      });
    }

    if (
      sections.personalHistory?.fullName &&
      !questions.some((q) => q.id === evu5SnvQzausConfig.identityFields?.nameWidgetId)
    ) {
      questions.push({
        id: evu5SnvQzausConfig.identityFields?.nameWidgetId || 'epUeujBqgnAPFFc3mQGyJk',
        name: 'الاسم ثلاثي',
        type: 'ShortAnswer',
        value: sections.personalHistory.fullName,
      });
    }

    if (
      sections.personalHistory?.phone &&
      !questions.some((q) => q.id === evu5SnvQzausConfig.identityFields?.phoneWidgetId)
    ) {
      questions.push({
        id: evu5SnvQzausConfig.identityFields?.phoneWidgetId || 'uLGaRgaWL9N6MuwWLSoddE',
        name: 'رقم الهاتف',
        type: 'PhoneNumber',
        value: sections.personalHistory.phone,
      });
    }

    if (
      vitals.weightKg &&
      !questions.some((q) => evu5SnvQzausConfig.vitals[0].widgetIds.includes(q.id))
    ) {
      questions.push({
        id: evu5SnvQzausConfig.vitals[0].widgetIds[0],
        name: 'وزنك الحالي بالكيلوغرام',
        type: 'NumberInput',
        value: vitals.weightKg,
      });
    }

    if (
      vitals.heightCm &&
      !questions.some((q) => evu5SnvQzausConfig.vitals[1].widgetIds.includes(q.id))
    ) {
      questions.push({
        id: evu5SnvQzausConfig.vitals[1].widgetIds[0],
        name: 'طولك بالسنتيمتر',
        type: 'NumberInput',
        value: vitals.heightCm,
      });
    }

    // Re-extract using updated config & adapter
    const newSections = adaptFilloutSubmission(row.form_id, questions);
    const analysis = extractAssessmentAnalysis(row.form_id, questions);
    const unmappedAfter = analysis.rawUnmappedQuestions.length;

    console.log(
      `[Record ${row.id}] Form: ${row.form_id} | Questions: ${questions.length} | Unmapped: ${unmappedBefore} -> ${unmappedAfter}`
    );

    if (isDryRun) {
      console.log(`  [DRY RUN] Would update sections keys: [${Object.keys(newSections).join(', ')}]`);
      skippedCount++;
      continue;
    }

    const nowFormatted = formatMariaDbDateTime(new Date());

    await executeQuery(
      `UPDATE patient_assessments SET
        sections_json = ?,
        vitals_json = ?,
        clinical_flags_json = ?,
        raw_unmapped_json = ?,
        version = version + 1,
        updated_at = ?
       WHERE id = ?`,
      [
        JSON.stringify(newSections),
        JSON.stringify(analysis.vitals),
        JSON.stringify(analysis.clinicalFlags),
        JSON.stringify(analysis.rawUnmappedQuestions),
        nowFormatted,
        row.id,
      ]
    );

    updatedCount++;
    console.log(`  [UPDATED] Successfully updated record ${row.id}`);
  }

  console.log(`\n[Backfill Complete] Total records: ${rows.length}, Updated: ${updatedCount}, Skipped: ${skippedCount}`);
}

// Only execute when invoked directly from CLI
if (process.argv[1]?.includes('backfill-assessment-sections')) {
  runBackfill()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Backfill Error]', err);
      process.exit(1);
    });
}
