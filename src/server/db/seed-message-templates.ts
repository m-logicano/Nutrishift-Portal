/**
 * Idempotent Seed Script: seed-message-templates.ts
 * Seeds all 18 authoritative System Template Contracts into `communication_message_templates`,
 * upgrades pre-existing Spec 057 slugs in-place without overwriting admin edits,
 * and migrates any non-empty `assessment_forms.dispatch_message_ar/en` into linked templates.
 *
 * Run: pnpm seed:templates
 */
import fs from 'node:fs';
import path from 'node:path';
import type { RowDataPacket } from 'mysql2/promise';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { getAllSystemTemplateContracts } from '@/modules/communications/domain/templates/system-template-contracts';
import { messageTemplateRepo } from '@/modules/communications/infrastructure/templates/message-template.repo';
import { getMariaDbPool } from '@/server/db/pool';

function loadLocalEnv(): void {
  const envPath = path.resolve(process.cwd(), '.env.local');
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadLocalEnv();

async function migrateAssessmentFormCustomMessages(tenantId: string): Promise<number> {
  const pool = getMariaDbPool();
  if (!pool) return 0;

  const [colRows] = await pool.execute<RowDataPacket[]>(
    `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'assessment_forms'
       AND COLUMN_NAME IN ('dispatch_message_ar', 'dispatch_message_en')`
  );
  if (colRows.length < 2) {
    return 0;
  }

  const [rows] = await pool.execute<RowDataPacket[]>(
    `SELECT form_id, title_ar, title_en, dispatch_message_ar, dispatch_message_en, default_template_id
     FROM assessment_forms
     WHERE (dispatch_message_ar IS NOT NULL AND TRIM(dispatch_message_ar) <> '')
        OR (dispatch_message_en IS NOT NULL AND TRIM(dispatch_message_en) <> '')`
  );

  let migrated = 0;
  for (const raw of rows as Record<string, unknown>[]) {
    if (raw.default_template_id) continue;
    const formId = String(raw.form_id);
    const cleanSlug = `assessment-form-${formId.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`.slice(0, 90);
    const existing = await messageTemplateRepo.findBySlug(tenantId, cleanSlug);
    const msgAr = String(raw.dispatch_message_ar ?? '').trim();
    const msgEn = String(raw.dispatch_message_en ?? '').trim();
    const bodyAr =
      msgAr ||
      'أهلاً بحضرتك يا {{salutation}}،\nيرجى استكمال "{{formTitle}}" من الرابط التالي:\n{{assessmentUrl}}';
    const bodyEn =
      msgEn ||
      'Hello {{salutation}},\nPlease complete "{{formTitle}}" using this link:\n{{assessmentUrl}}';

    const template =
      existing ??
      (
        await messageTemplateRepo.upsert(
          tenantId,
          {
            slug: cleanSlug,
            templateKey: null,
            isSystem: false,
            ownerModule: 'assessments',
            direction: 'outbound_clinic_to_patient',
            titleAr: `رسالة إرسال نموذج: ${String(raw.title_ar || formId)}`,
            titleEn: `Form Invitation: ${String(raw.title_en || formId)}`,
            supportedChannels: ['whatsapp', 'email', 'in_app'],
            subjectAr: '{{formTitle}} — نيوتري شيفت',
            subjectEn: '{{formTitle}} — NutriShift',
            bodyAr,
            bodyEn,
            variablesHint: ['salutation', 'patientName', 'formTitle', 'assessmentUrl'],
            requiredVariables: ['salutation', 'formTitle', 'assessmentUrl'],
            channelOverrides: [],
            isActive: true,
            changeReason: `Migrated from assessment_forms.dispatch_message_* for form "${formId}"`,
          },
          { actorId: 'system_seed', actorRole: 'system' }
        )
      ).template;

    await pool.execute(
      'UPDATE assessment_forms SET default_template_id = ? WHERE form_id = ?',
      [template.id, formId]
    );
    migrated++;
  }
  return migrated;
}

export async function seedMessageTemplates(): Promise<void> {
  const tenantId = getRequiredDefaultTenantId();
  const pool = getMariaDbPool();
  if (!pool) {
    throw new Error('[seed-message-templates] MariaDB pool is not available.');
  }

  let created = 0;
  let upgraded = 0;
  let preserved = 0;

  for (const contract of getAllSystemTemplateContracts()) {
    const byKey = await messageTemplateRepo.findByKey(tenantId, contract.key);
    if (byKey) {
      preserved++;
      continue;
    }

    const bySlug = await messageTemplateRepo.findBySlug(tenantId, contract.slug);
    if (bySlug) {
      await messageTemplateRepo.markAsSystemTemplate(tenantId, bySlug.id, {
        templateKey: contract.key,
        ownerModule: contract.ownerModule,
        direction: contract.direction,
        requiredVariables: contract.variables.filter((v) => v.required).map((v) => v.key),
        variablesHint: contract.variables.map((v) => v.key),
      });
      upgraded++;
      continue;
    }

    await messageTemplateRepo.upsert(
      tenantId,
      {
        slug: contract.slug,
        templateKey: contract.key,
        isSystem: true,
        ownerModule: contract.ownerModule,
        direction: contract.direction,
        titleAr: contract.titleAr,
        titleEn: contract.titleEn,
        supportedChannels: [...contract.supportedChannels],
        subjectAr: contract.subjectAr,
        subjectEn: contract.subjectEn,
        bodyAr: contract.bodyAr,
        bodyEn: contract.bodyEn,
        variablesHint: contract.variables.map((v) => v.key),
        requiredVariables: contract.variables.filter((v) => v.required).map((v) => v.key),
        channelOverrides: [],
        isActive: true,
        changeReason: 'Initial system template seed',
      },
      { actorId: 'system_seed', actorRole: 'system' }
    );
    created++;
  }

  const migratedForms = await migrateAssessmentFormCustomMessages(tenantId);

  console.log(
    `[seed-message-templates] tenant="${tenantId}" created=${created} upgraded=${upgraded} preserved=${preserved} migratedAssessmentForms=${migratedForms}`
  );
}

if (typeof require !== 'undefined' && require.main === module) {
  seedMessageTemplates()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed-message-templates] Fatal error:', err);
      process.exit(1);
    });
}
