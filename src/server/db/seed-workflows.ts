/**
 * Idempotent Workflow Seed Script: seed-workflows.ts
 * Seeds the active "Weight Loss — 25 Tips Before Starting Diet" workflow DAG into workflow_definitions.
 * Run: pnpm seed:workflows
 *
 * ZERO URLs are hardcoded in runtime application modules — once seeded, admins own and edit
 * everything dynamically inside /admin/workflows.
 */
import fs from 'node:fs';
import path from 'node:path';
import { getRequiredDefaultTenantId } from '@/config/communications';
import { WORKFLOW_DOMAIN_EVENTS } from '@/config/workflows';
import type { WorkflowAst } from '@/modules/workflows/domain/contracts/workflow-ast.contract';
import { workflowDefinitionService } from '@/modules/workflows/application/workflow-definition.service';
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

const WORKFLOW_ID = 'wf_weight_loss_25_tips';

const MALE_TIPS_URL =
  process.env.SEED_WEIGHT_LOSS_TIPS_MALE_URL ||
  'https://drive.google.com/file/d/11Jpcj7g6isyu-LN7d14R1g8Giw8gis2Q/view?usp=drive_link';

const FEMALE_TIPS_URL =
  process.env.SEED_WEIGHT_LOSS_TIPS_FEMALE_URL ||
  'https://drive.google.com/file/d/1o2iKFaubxOELUlZp_7H3vmn6fNpFmgtc/view?usp=drive_link';

const DEFAULT_MESSAGE_BODY = [
  'أهلاً {{patientName}}، شكراً لإتمام الكشف في عيادات نوتري شفت!',
  'بناءً على هدفك (إنقاص الوزن)، جهزنالك دليل "25 نصيحة قبل بدء الدايت" المخصص لك.',
  'اضغط على الرابط التالي لبدء التحميل المباشر:',
  '{{guideDownloadUrl}}',
  'نتمنى لك رحلة صحية موفقة!',
].join('\n');

export const WEIGHT_LOSS_25_TIPS_AST: WorkflowAst = {
  nodes: [
    {
      id: 'node_trigger_exam',
      type: 'trigger',
      position: { x: 260, y: 40 },
      data: {
        event: WORKFLOW_DOMAIN_EVENTS.APPOINTMENT_EXAMINATION_COMPLETED,
      },
    },
    {
      id: 'node_cond_weight_loss',
      type: 'condition',
      position: { x: 260, y: 170 },
      data: {
        rule: { '==': [{ var: 'primaryGoal' }, 'weight_loss'] },
        trueLabel: 'Weight Loss',
        falseLabel: 'Other Goal',
      },
    },
    {
      id: 'node_cond_has_phone',
      type: 'condition',
      position: { x: 260, y: 310 },
      data: {
        rule: { is_non_empty: [{ var: 'patientPhone' }] },
        trueLabel: 'Has Phone',
        falseLabel: 'No Phone',
      },
    },
    {
      id: 'node_resolve_url',
      type: 'action',
      position: { x: 260, y: 450 },
      data: {
        actionId: 'workflows.resolve_variant_url',
        params: {
          selectorValue: '$patientSex',
          caseInsensitive: true,
          variants: {
            male: MALE_TIPS_URL,
            female: FEMALE_TIPS_URL,
          },
          autoConvertDirectDownload: true,
          outputKey: 'guideDownloadUrl',
          failIfUnmatched: false,
        },
      },
    },
    {
      id: 'node_cond_url_matched',
      type: 'condition',
      position: { x: 260, y: 590 },
      data: {
        rule: { '===': [{ var: 'variantMatched' }, true] },
        trueLabel: 'Matched',
        falseLabel: 'Unmatched',
      },
    },
    {
      id: 'node_send_whatsapp',
      type: 'action',
      position: { x: 260, y: 730 },
      data: {
        actionId: 'communications.send_whatsapp',
        params: {
          recipientPhone: '$patientPhone',
          messageBody: DEFAULT_MESSAGE_BODY,
          autoConvertDirectDownload: true,
          sendAsDocument: false,
          dispatchMode: 'outbox',
          idempotencyKey: 'tips-25-diet:{{appointmentId}}',
        },
      },
    },
  ],
  edges: [
    { id: 'e1', source: 'node_trigger_exam', target: 'node_cond_weight_loss' },
    { id: 'e2', source: 'node_cond_weight_loss', target: 'node_cond_has_phone', sourceHandle: 'true' },
    { id: 'e3', source: 'node_cond_has_phone', target: 'node_resolve_url', sourceHandle: 'true' },
    { id: 'e4', source: 'node_resolve_url', target: 'node_cond_url_matched' },
    { id: 'e5', source: 'node_cond_url_matched', target: 'node_send_whatsapp', sourceHandle: 'true' },
  ],
  metadata: {
    author: 'seed-workflows',
    aiGenerated: false,
    description:
      'Sends gender-specific auto-download "25 Tips Before Starting Diet" link via WhatsApp after examination completion when primaryGoal is weight_loss.',
  },
};

export async function seedDefaultWorkflows(): Promise<void> {
  const tenantId = getRequiredDefaultTenantId();
  const pool = getMariaDbPool();
  if (!pool) {
    throw new Error('[seed-workflows] MariaDB pool is not available. Check DATABASE_URL / DB env vars.');
  }

  const existing = await workflowDefinitionService.getWorkflow(WORKFLOW_ID, tenantId);
  if (existing) {
    console.log(
      `[seed-workflows] Workflow "${WORKFLOW_ID}" already exists (v${existing.version}, active=${existing.is_active}) — preserving operator customizations.`
    );
    return;
  }

  await workflowDefinitionService.createWorkflow({
    id: WORKFLOW_ID,
    tenantId,
    name: 'Weight Loss — 25 Tips Before Starting Diet',
    description:
      'Automatically sends the male/female auto-download guide link via WhatsApp after examination completion when primaryGoal is weight_loss.',
    triggerEvent: WORKFLOW_DOMAIN_EVENTS.APPOINTMENT_EXAMINATION_COMPLETED,
    astDefinition: WEIGHT_LOSS_25_TIPS_AST,
    isActive: true,
    createdBy: 'system_seed',
  });

  console.log(`[seed-workflows] Seeded ACTIVE workflow "${WORKFLOW_ID}" for tenant "${tenantId}".`);
}

if (typeof require !== 'undefined' && require.main === module) {
  seedDefaultWorkflows()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[seed-workflows] Fatal error:', err);
      process.exit(1);
    });
}
