/**
 * Fast Test Script: Fill All 3 Assigned Assessment Forms for an Appointment
 *
 * Usage:
 *   npx tsx --env-file=.env.local scripts/test-fill-appointment-forms.ts \
 *     --appointment HLC-APP-2026-00084 \
 *     --patient PAT-2026-00009 \
 *     --variant weight-loss
 *
 * Variants:
 *   weight-loss | insulin-resistance | gut-ibs | athlete | all
 */

import {
  ASSESSMENT_VARIANTS,
  type PatientContext,
  type VariantKey,
} from './fixtures/assessment-variants';

interface CliOptions {
  appointmentId: string;
  patientCode: string;
  patientName: string;
  patientPhone: string;
  variant: VariantKey | 'all';
  baseUrl: string;
  dryRun: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  const opts: Partial<CliOptions> = {
    patientName: 'مريض تجريبي',
    patientPhone: '+201000000000',
    variant: 'weight-loss',
    baseUrl: 'http://localhost:3001',
    dryRun: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--appointment') opts.appointmentId = argv[++i];
    else if (arg === '--patient') opts.patientCode = argv[++i];
    else if (arg === '--name') opts.patientName = argv[++i];
    else if (arg === '--phone') opts.patientPhone = argv[++i];
    else if (arg === '--variant') opts.variant = argv[++i] as VariantKey | 'all';
    else if (arg === '--base-url') opts.baseUrl = argv[++i];
    else if (arg === '--dry-run') opts.dryRun = true;
  }

  if (!opts.appointmentId || !opts.patientCode) {
    throw new Error(
      'Usage: npx tsx --env-file=.env.local scripts/test-fill-appointment-forms.ts --appointment <ID> --patient <CODE> [--variant weight-loss|insulin-resistance|gut-ibs|athlete|all] [--name "..."] [--phone "..."] [--dry-run]'
    );
  }

  return opts as CliOptions;
}

async function postJson(url: string, body: unknown, dryRun: boolean): Promise<{ ok: boolean; status: number; data: unknown }> {
  if (dryRun) {
    return { ok: true, status: 200, data: { dryRun: true, url, body } };
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

async function submitVariantForAppointment(
  ctx: PatientContext,
  variantKey: VariantKey,
  baseUrl: string,
  dryRun: boolean
): Promise<void> {
  const profile = ASSESSMENT_VARIANTS[variantKey];
  if (!profile) {
    throw new Error(`Unknown variant: ${variantKey}`);
  }

  const filloutSecret = process.env.FILLOUT_WEBHOOK_SECRET?.trim() || '';
  const googleSecret = process.env.GOOGLE_FORMS_WEBHOOK_SECRET?.trim() || '';
  const ts = Date.now();
  const cleanBase = baseUrl.replace(/\/+$/, '');

  console.log(`\n=== Submitting variant: ${profile.label} (${ctx.appointmentId}) ===`);

  // 1. Primary Nutritional Assessment (Fillout: evu5SnvQzaus)
  const filloutUrl1 = `${cleanBase}/api/webhooks/assessments${filloutSecret ? `?secret=${encodeURIComponent(filloutSecret)}` : ''}`;
  const payload1 = {
    submissionId: `test-evu5-${variantKey}-${ts}`,
    formId: 'evu5SnvQzaus',
    formName: 'تقييم حالة التغذية الأساسي',
    submittedAt: new Date().toISOString(),
    urlParameters: {
      code: ctx.patientCode,
      appointment: ctx.appointmentId,
      phone: ctx.patientPhone,
      name: ctx.patientName,
    },
    questions: profile.primaryFormQuestions(ctx),
  };
  const res1 = await postJson(filloutUrl1, payload1, dryRun);
  console.log(`[1/3] Primary Assessment (evu5SnvQzaus): HTTP ${res1.status} -> ${res1.ok ? 'OK' : 'FAILED'}`);
  if (!res1.ok) console.error(res1.data);

  // 2. 72-Hour Food Recall (Google Forms: nutrishift-food-recall-72h)
  const googleUrl = `${cleanBase}/api/webhooks/assessments/google-forms`;
  const payload2 = {
    secret: googleSecret || undefined,
    submissionId: `test-gforms-${variantKey}-${ts}`,
    formId: 'nutrishift-food-recall-72h',
    formName: 'جدول تذكر الاكل في 3 ايام ماضية',
    submittedAt: new Date().toISOString(),
    patientCode: ctx.patientCode,
    patientPhone: ctx.patientPhone,
    patientName: ctx.patientName,
    appointmentId: ctx.appointmentId,
    answers: profile.foodRecallAnswers(),
  };
  const res2 = await postJson(googleUrl, payload2, dryRun);
  console.log(`[2/3] 72h Food Recall (nutrishift-food-recall-72h): HTTP ${res2.status} -> ${res2.ok ? 'OK' : 'FAILED'}`);
  if (!res2.ok) console.error(res2.data);

  // 3. Primary Symptoms & Complaints (Fillout: aevNFNY2Gcus)
  const payload3 = {
    submissionId: `test-aevN-${variantKey}-${ts}`,
    formId: 'aevNFNY2Gcus',
    formName: 'استمارة الأعراض والشكاوى الرئيسية (3 أعراض)',
    submittedAt: new Date().toISOString(),
    urlParameters: {
      code: ctx.patientCode,
      appointment: ctx.appointmentId,
      phone: ctx.patientPhone,
      name: ctx.patientName,
    },
    questions: profile.symptomsFormQuestions(ctx),
  };
  const res3 = await postJson(filloutUrl1, payload3, dryRun);
  console.log(`[3/3] Symptoms Form (aevNFNY2Gcus): HTTP ${res3.status} -> ${res3.ok ? 'OK' : 'FAILED'}`);
  if (!res3.ok) console.error(res3.data);
}

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  const ctx: PatientContext = {
    appointmentId: opts.appointmentId,
    patientCode: opts.patientCode,
    patientName: opts.patientName,
    patientPhone: opts.patientPhone,
  };

  const keys: VariantKey[] =
    opts.variant === 'all'
      ? ['weight-loss', 'insulin-resistance', 'gut-ibs', 'athlete']
      : [opts.variant];

  for (const key of keys) {
    await submitVariantForAppointment(ctx, key, opts.baseUrl, opts.dryRun);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
