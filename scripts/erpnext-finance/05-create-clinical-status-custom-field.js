/**
 * 05-create-clinical-status-custom-field.js
 *
 * Ensures custom_clinical_status field exists on ERPNext 'Patient Appointment'
 * doctype to track patient room presence ('Waiting', 'In Examination', 'Completed')
 * without conflicting with standard ERPNext status constraints.
 *
 * Usage:
 *   node scripts/erpnext-finance/05-create-clinical-status-custom-field.js           # Dry Run
 *   node scripts/erpnext-finance/05-create-clinical-status-custom-field.js --execute # Live Execute
 */

const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../../.env.local');
const env = fs.readFileSync(envPath, 'utf8');
const getVar = (name) => {
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim() : null;
};

const ERPNEXT_URL = (getVar('ERPNEXT_URL') || 'https://erpn.nutri-shift.com').replace(/\/$/, '');
const API_KEY = getVar('ERPNEXT_ADMIN_API_KEY');
const API_SECRET = getVar('ERPNEXT_ADMIN_API_SECRET');

const headers = {
  Authorization: `token ${API_KEY}:${API_SECRET}`,
  'Content-Type': 'application/json',
};

const isExecute = process.argv.includes('--execute');

async function api(endpoint, method = 'GET', body = null) {
  const res = await fetch(`${ERPNEXT_URL}${endpoint}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const errorText = await res.text();
    return { ok: false, status: res.status, error: errorText };
  }
  return { ok: true, status: res.status, data: await res.json() };
}

const FIELD_TO_SYNC = {
  doctype: 'Custom Field',
  dt: 'Patient Appointment',
  fieldname: 'custom_clinical_status',
  label: 'Clinical Status',
  fieldtype: 'Select',
  options: 'Waiting\nIn Examination\nCompleted\nReturned',
  insert_after: 'custom_confirmation_status',
  in_list_view: 1,
  allow_on_submit: 1,
  read_only: 0,
};

async function main() {
  console.log('=== ERPNext Clinical Status Custom Field Sync ===');
  console.log(`Target ERPNext: ${ERPNEXT_URL}`);
  console.log(`Mode: ${isExecute ? 'EXECUTE (live modifications)' : 'DRY RUN'}\n`);

  // Check if Custom Field already exists
  const checkRes = await api(
    `/api/resource/Custom Field?filters=[["dt","=","Patient Appointment"],["fieldname","=","custom_clinical_status"]]&fields=["name","options"]`
  );

  if (!checkRes.ok) {
    console.error('Failed to query Custom Fields:', checkRes.error);
    process.exit(1);
  }

  const existing = checkRes.data.data?.[0];

  if (!existing) {
    console.log(`[MISSING] Custom Field 'custom_clinical_status' does not exist.`);
    if (isExecute) {
      console.log(`Creating Custom Field...`);
      const createRes = await api('/api/resource/Custom Field', 'POST', FIELD_TO_SYNC);
      if (createRes.ok) {
        console.log(`[CREATED] custom_clinical_status created successfully: ${createRes.data.data.name}`);
      } else {
        console.error(`[FAILED] Error creating field:`, createRes.error);
        process.exit(1);
      }
    } else {
      console.log(`[DRY RUN] Would create Custom Field 'custom_clinical_status'`);
    }
  } else {
    console.log(`[EXISTS] Custom Field 'custom_clinical_status' already exists (${existing.name}).`);
    if (existing.options !== FIELD_TO_SYNC.options) {
      console.log(`[UPDATE NEEDED] Current options:\n${existing.options}\nTarget options:\n${FIELD_TO_SYNC.options}`);
      if (isExecute) {
        const updateRes = await api(`/api/resource/Custom Field/${encodeURIComponent(existing.name)}`, 'PUT', {
          options: FIELD_TO_SYNC.options,
        });
        if (updateRes.ok) {
          console.log(`[UPDATED] Options updated successfully.`);
        } else {
          console.error(`[FAILED] Error updating options:`, updateRes.error);
          process.exit(1);
        }
      }
    } else {
      console.log(`[OK] Options are perfectly aligned.`);
    }
  }

  console.log('\nSync completed.');
}

main().catch((err) => {
  console.error('Fatal Error:', err);
  process.exit(1);
});
