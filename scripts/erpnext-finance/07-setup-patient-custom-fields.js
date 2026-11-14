/**
 * 07-setup-patient-custom-fields.js
 *
 * Idempotently provisions required non-destructive Custom Field definitions on ERPNext 'Patient'
 * (`custom_subscription_tier`, `custom_family_role`, `custom_primary_patient`, `custom_trial_redeemed_at`)
 * and verifies list/filter REST queries return HTTP 200.
 *
 * Usage:
 *   node scripts/erpnext-finance/07-setup-patient-custom-fields.js           # Dry run
 *   node scripts/erpnext-finance/07-setup-patient-custom-fields.js --execute # Apply changes
 *   node scripts/erpnext-finance/07-setup-patient-custom-fields.js --verify  # Verify HTTP 200 queries
 */

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs');
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('path');

const PATIENT_CUSTOM_FIELD_SPECS = [
  {
    dt: 'Patient',
    fieldname: 'custom_subscription_tier',
    label: 'Subscription Tier',
    fieldtype: 'Select',
    insert_after: 'status',
    options: 'free\nstarter\nvip\nintensive\nelite\npaid\npremium\npro\nadmin',
    default: 'free',
    in_list_view: 1,
    in_standard_filter: 1,
    description: 'Authoritative portal subscription tier for access gating and admin filtering.',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_family_role',
    label: 'Family Role',
    fieldtype: 'Select',
    insert_after: 'customer',
    options: 'Primary Account Holder\nSpouse\nChild\nParent\nOther',
    default: 'Primary Account Holder',
    in_standard_filter: 1,
    description: 'Role of this patient within a shared Customer family billing account.',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_primary_patient',
    label: 'Primary Patient',
    fieldtype: 'Link',
    insert_after: 'custom_family_role',
    options: 'Patient',
    description: 'Primary account holder Patient when this record is a dependent family member.',
  },
  {
    dt: 'Patient',
    fieldname: 'custom_trial_redeemed_at',
    label: 'Trial Redeemed At',
    fieldtype: 'Datetime',
    insert_after: 'custom_subscription_tier',
    description: 'Clinic local datetime (YYYY-MM-DD HH:mm:ss) when free trial was consumed.',
  },
];

function loadConfig() {
  const envPath = path.resolve(__dirname, '../../.env.local');
  if (!fs.existsSync(envPath)) {
    throw new Error(`Missing .env.local at ${envPath}`);
  }
  const env = fs.readFileSync(envPath, 'utf8');
  const getVar = (name) => {
    const match = env.match(new RegExp(`^${name}=(.*)$`, 'm'));
    return match ? match[1].trim().replace(/^["']|["']$/g, '') : '';
  };
  const baseUrl = getVar('ERPNEXT_URL').replace(/\/$/, '');
  const apiKey = getVar('ERPNEXT_ADMIN_API_KEY');
  const apiSecret = getVar('ERPNEXT_ADMIN_API_SECRET');
  if (!baseUrl || !apiKey || !apiSecret) {
    throw new Error('ERPNEXT_URL, ERPNEXT_ADMIN_API_KEY, and ERPNEXT_ADMIN_API_SECRET are required in .env.local');
  }
  return { baseUrl, headers: { Authorization: `token ${apiKey}:${apiSecret}`, 'Content-Type': 'application/json' } };
}

async function apiRequest(config, endpoint, method = 'GET', body = null) {
  const res = await fetch(`${config.baseUrl}${endpoint}`, {
    method,
    headers: config.headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }
  return { ok: res.ok, status: res.status, data: parsed };
}

async function getExistingField(config, fieldname) {
  const filters = encodeURIComponent(JSON.stringify([['dt', '=', 'Patient'], ['fieldname', '=', fieldname]]));
  const fields = encodeURIComponent(JSON.stringify(['name', 'fieldname', 'label', 'fieldtype', 'options', 'default', 'insert_after']));
  const res = await apiRequest(config, `/api/resource/Custom%20Field?filters=${filters}&fields=${fields}`);
  if (!res.ok) {
    throw new Error(`Failed querying Custom Field ${fieldname}: HTTP ${res.status} ${JSON.stringify(res.data)}`);
  }
  return res.data?.data?.[0] || null;
}

function buildDriftFields(existing, spec) {
  const updates = {};
  if ((existing.options || '') !== (spec.options || '')) updates.options = spec.options || '';
  if ((existing.default || '') !== (spec.default || '')) updates.default = spec.default || '';
  if (existing.label !== spec.label) updates.label = spec.label;
  if (existing.fieldtype !== spec.fieldtype) updates.fieldtype = spec.fieldtype;
  return updates;
}

async function syncCustomField(config, spec, execute) {
  const existing = await getExistingField(config, spec.fieldname);
  if (!existing) {
    if (!execute) {
      console.log(`[DRY RUN] Would CREATE Patient-${spec.fieldname} (${spec.fieldtype})`);
      return 'planned-create';
    }
    const created = await apiRequest(config, '/api/resource/Custom%20Field', 'POST', { doctype: 'Custom Field', ...spec });
    if (!created.ok) {
      throw new Error(`Failed creating Patient-${spec.fieldname}: HTTP ${created.status} ${JSON.stringify(created.data)}`);
    }
    console.log(`[CREATED] ${created.data?.data?.name || `Patient-${spec.fieldname}`}`);
    return 'created';
  }
  const updates = buildDriftFields(existing, spec);
  if (Object.keys(updates).length === 0) {
    console.log(`[EXISTS] ${existing.name} matches target contract`);
    return 'unchanged';
  }
  if (!execute) {
    console.log(`[DRY RUN] Would UPDATE ${existing.name}:`, Object.keys(updates).join(', '));
    return 'planned-update';
  }
  const updated = await apiRequest(config, `/api/resource/Custom%20Field/${encodeURIComponent(existing.name)}`, 'PUT', updates);
  if (!updated.ok) {
    throw new Error(`Failed updating ${existing.name}: HTTP ${updated.status} ${JSON.stringify(updated.data)}`);
  }
  console.log(`[UPDATED] ${existing.name}`);
  return 'updated';
}

function buildVerificationEndpoints() {
  return [
    {
      label: 'resolvePatientByIdentifier projection + order_by',
      endpoint:
        '/api/resource/Patient?fields=["name","patient_name","customer","mobile","email","status","country","blood_group","sex","custom_subscription_tier","custom_family_role","custom_primary_patient","creation"]&order_by=creation%20asc&limit_page_length=5',
    },
    {
      label: 'ERPNextPatientGateway projection',
      endpoint:
        '/api/resource/Patient?fields=["name","patient_name","customer","mobile","email","status","country","blood_group","sex","dob","custom_family_role","custom_primary_patient","custom_subscription_tier","creation"]&limit_page_length=5',
    },
    {
      label: 'patient-directory tier filter query',
      endpoint:
        '/api/resource/Patient?filters=[["custom_subscription_tier","=","free"]]&fields=["name","patient_name","custom_subscription_tier"]&limit_page_length=5',
    },
    {
      label: 'trial eligibility projection',
      endpoint:
        '/api/resource/Patient?fields=["name","custom_trial_redeemed_at","custom_subscription_tier"]&limit_page_length=5',
    },
  ];
}

async function runVerification(config) {
  console.log('\n--- Verifying Custom Fields & Live HTTP 200 Queries ---');
  for (const spec of PATIENT_CUSTOM_FIELD_SPECS) {
    const existing = await getExistingField(config, spec.fieldname);
    if (!existing) {
      throw new Error(`Verification failed: missing Custom Field Patient-${spec.fieldname}`);
    }
    const drift = buildDriftFields(existing, spec);
    if (Object.keys(drift).length > 0) {
      throw new Error(`Verification failed: drift on ${existing.name}: ${JSON.stringify(drift)}`);
    }
    console.log(`[VERIFIED FIELD] ${existing.name} (${existing.fieldtype})`);
  }
  for (const check of buildVerificationEndpoints()) {
    const res = await apiRequest(config, check.endpoint);
    if (!res.ok) {
      throw new Error(`Verification query failed [${check.label}]: HTTP ${res.status} ${JSON.stringify(res.data)}`);
    }
    const count = Array.isArray(res.data?.data) ? res.data.data.length : 0;
    console.log(`[HTTP ${res.status}] ${check.label} -> ${count} row(s)`);
  }
}

async function main() {
  const execute = process.argv.includes('--execute');
  const verifyOnly = process.argv.includes('--verify');
  const config = loadConfig();
  console.log('=== ERPNext Patient Custom Fields Setup (Path A) ===');
  console.log(`Target: ${config.baseUrl}`);
  console.log(`Mode: ${verifyOnly ? 'VERIFY ONLY' : execute ? 'EXECUTE' : 'DRY RUN'}\n`);

  if (!verifyOnly) {
    for (const spec of PATIENT_CUSTOM_FIELD_SPECS) {
      await syncCustomField(config, spec, execute);
    }
  }
  if (verifyOnly || execute) {
    await runVerification(config);
  }
  console.log('\nDone.');
}

main().catch((err) => {
  console.error('[FATAL]', err instanceof Error ? err.message : err);
  process.exit(1);
});
