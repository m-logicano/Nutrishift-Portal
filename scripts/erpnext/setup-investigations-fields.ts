/**
 * Idempotent Marely HMS (ERPNext Healthcare) Custom Field Provisioning Script.
 * Feature 093: Clinical Labs & Investigations Platform
 *
 * Provisions minimal non-destructive correlation & external-center tracking fields
 * on native `Lab Test` and `Clinical Procedure` DocTypes (Rule 14 compliant).
 *
 * Usage:
 *   pnpm exec tsx scripts/erpnext/setup-investigations-fields.ts           # Dry Run
 *   pnpm exec tsx scripts/erpnext/setup-investigations-fields.ts --execute # Execute Live
 */

import fs from 'node:fs';
import path from 'node:path';
import { INVESTIGATIONS_CONFIG } from '../../src/config/investigations';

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
    const val = line.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
    if (!process.env[key]) process.env[key] = val;
  }
}

loadLocalEnv();

interface CustomFieldSpec {
  readonly dt: string;
  readonly fieldname: string;
  readonly label: string;
  readonly fieldtype: 'Data';
  readonly insert_after: string;
  readonly read_only: number;
  readonly description: string;
}

const FIELDS_TO_PROVISION: readonly CustomFieldSpec[] = [
  {
    dt: INVESTIGATIONS_CONFIG.ehrSync.labDoctype,
    fieldname: INVESTIGATIONS_CONFIG.ehrSync.portalResultIdCustomField,
    label: 'Portal Investigation Result ID',
    fieldtype: 'Data',
    insert_after: 'template',
    read_only: 1,
    description: 'Idempotent Nutrishift Portal result correlation key (Feature 093)',
  },
  {
    dt: INVESTIGATIONS_CONFIG.ehrSync.labDoctype,
    fieldname: INVESTIGATIONS_CONFIG.ehrSync.performingCenterCustomField,
    label: 'External Performing Center',
    fieldtype: 'Data',
    insert_after: INVESTIGATIONS_CONFIG.ehrSync.portalResultIdCustomField,
    read_only: 0,
    description: 'External commercial laboratory or diagnostic center name',
  },
  {
    dt: INVESTIGATIONS_CONFIG.ehrSync.procedureDoctype,
    fieldname: INVESTIGATIONS_CONFIG.ehrSync.portalResultIdCustomField,
    label: 'Portal Investigation Result ID',
    fieldtype: 'Data',
    insert_after: 'procedure_template',
    read_only: 1,
    description: 'Idempotent Nutrishift Portal result correlation key (Feature 093)',
  },
  {
    dt: INVESTIGATIONS_CONFIG.ehrSync.procedureDoctype,
    fieldname: INVESTIGATIONS_CONFIG.ehrSync.performingCenterCustomField,
    label: 'External Performing Center',
    fieldtype: 'Data',
    insert_after: INVESTIGATIONS_CONFIG.ehrSync.portalResultIdCustomField,
    read_only: 0,
    description: 'External radiology or diagnostic imaging center name',
  },
];

async function provisionFields(): Promise<void> {
  const baseUrl = (process.env.ERPNEXT_BASE_URL || process.env.ERPNEXT_URL || '').replace(/\/$/, '');
  const apiKey = process.env.ERPNEXT_API_KEY || process.env.ERPNEXT_ADMIN_API_KEY || '';
  const apiSecret = process.env.ERPNEXT_API_SECRET || process.env.ERPNEXT_ADMIN_API_SECRET || '';
  const execute = process.argv.includes('--execute');

  if (!baseUrl || !apiKey || !apiSecret) {
    throw new Error('Missing ERPNEXT_BASE_URL/ERPNEXT_API_KEY/ERPNEXT_API_SECRET in environment.');
  }

  const headers = {
    Authorization: `token ${apiKey}:${apiSecret}`,
    'Content-Type': 'application/json',
  };

  for (const field of FIELDS_TO_PROVISION) {
    const customFieldId = `${field.dt}-${field.fieldname}`;
    const checkRes = await fetch(
      `${baseUrl}/api/resource/Custom Field/${encodeURIComponent(customFieldId)}`,
      { headers }
    );

    if (checkRes.ok) {
      console.log(`[EXISTS] ${customFieldId}`);
      continue;
    }

    if (!execute) {
      console.log(`[DRY-RUN] Would create ${customFieldId}`);
      continue;
    }

    const createRes = await fetch(`${baseUrl}/api/resource/Custom Field`, {
      method: 'POST',
      headers,
      body: JSON.stringify(field),
    });

    if (!createRes.ok) {
      const text = await createRes.text();
      throw new Error(`Failed creating ${customFieldId}: HTTP ${createRes.status} ${text}`);
    }
    console.log(`[CREATED] ${customFieldId}`);
  }
}

provisionFields().catch((err) => {
  console.error('[setup-investigations-fields] Error:', err);
  process.exit(1);
});
