/**
 * Idempotent Workflow Seed Script: seed-workflows.ts
 * Seeds the active "Weight Loss — 25 Tips Before Starting Diet" workflow DAG into workflow_definitions,
 * referencing the centralized Resource Registry asset via ResourceNode (ZERO hardcoded Drive URLs).
 * Run: pnpm seed:workflows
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
      id: 'node_resource_book',
      type: 'resource',
      position: { x: 260, y: 310 },
      data: {
        selectionMode: 'specific',
        providerKey: 'registered_asset',
        resourceId: 'weight-loss-25-tips',
        variantSelector: '$patientSex',
        outputNamespace: 'guide',
        requiredTags: [],
        failIfUnmatched: false,
      },
    },
    {
      id: 'node_cond_guide_matched',
      type: 'condition',
      position: { x: 260, y: 460 },
      data: {
        rule: { '===': [{ var: 'guide.matched' }, true] },
        trueLabel: 'Matched',
        falseLabel: 'Unmatched',
      },
    },
    {
      id: 'node_send_message',
      type: 'action',
      position: { x: 260, y: 610 },
      data: {
        actionId: 'communications.send_message',
        params: {
          patientId: '$patientId',
          channel: 'whatsapp',
          connectedResourceNamespace: 'guide',
          dispatchMode: 'outbox',
          idempotencyKey: 'tips-25-diet:{{appointmentId}}',
        },
      },
    },
  ],
  edges: [
    { id: 'e1', source: 'node_trigger_exam', target: 'node_cond_weight_loss' },
    { id: 'e2', source: 'node_cond_weight_loss', target: 'node_resource_book', sourceHandle: 'true' },
    { id: 'e3', source: 'node_resource_book', target: 'node_cond_guide_matched' },
    { id: 'e4', source: 'node_cond_guide_matched', target: 'node_send_message', sourceHandle: 'true' },
  ],
  metadata: {
    author: 'seed-workflows',
    aiGenerated: false,
    description:
      'Resolves the centralized "25 Tips Before Starting Diet" book via ResourceNode and sends it over WhatsApp (trigger_mode: both).',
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
      'Automatically or manually resolves the male/female book asset from the Resource Registry and dispatches it via WhatsApp.',
    triggerEvent: WORKFLOW_DOMAIN_EVENTS.APPOINTMENT_EXAMINATION_COMPLETED,
    triggerMode: 'both',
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
