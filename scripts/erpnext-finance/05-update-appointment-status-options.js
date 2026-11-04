/**
 * 05-update-appointment-status-options.js
 *
 * Ensures Frappe / ERPNext 'Patient Appointment' DocType status field includes
 * 'In Examination' via a Property Setter so that appointments can natively transition
 * to In Examination without validation failure.
 *
 * Usage:
 *   node scripts/erpnext-finance/05-update-appointment-status-options.js           # Dry Run
 *   node scripts/erpnext-finance/05-update-appointment-status-options.js --execute # Execute Live
 */

const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../../.env.local');
const env = fs.readFileSync(envPath, 'utf8');
const getVar = (name) => {
  const m = env.match(new RegExp('^' + name + '=(.*)$', 'm'));
  return m ? m[1].trim() : null;
};

const ERPNEXT_URL = getVar('ERPNEXT_URL');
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

const DESIRED_OPTIONS = [
  'Scheduled',
  'Open',
  'Confirmed',
  'Checked In',
  'In Examination',
  'Checked Out',
  'Closed',
  'Cancelled',
  'No Show',
].join('\n');

async function main() {
  console.log(`--- Checking Patient Appointment Status Options ---`);
  console.log(`Target ERPNext: ${ERPNEXT_URL}`);
  console.log(`Mode: ${isExecute ? 'LIVE EXECUTE' : 'DRY RUN'}\n`);

  // 1. Check existing property setter
  const filter = JSON.stringify([
    ['doc_type', '=', 'Patient Appointment'],
    ['field_name', '=', 'status'],
    ['property', '=', 'options'],
  ]);

  const searchRes = await api(`/api/resource/Property Setter?filters=${encodeURIComponent(filter)}&fields=["name","value"]`);
  if (!searchRes.ok) {
    console.error(`Failed to query Property Setter:`, searchRes.error);
    process.exit(1);
  }

  const existingSetters = searchRes.data?.data || [];
  if (existingSetters.length > 0) {
    const setter = existingSetters[0];
    console.log(`Found existing Property Setter: ${setter.name}`);
    if (setter.value?.includes('In Examination')) {
      console.log(`✓ 'In Examination' already present in options. No update needed.`);
      return;
    }

    console.log(`Existing options:\n${setter.value}\n`);
    console.log(`Desired options:\n${DESIRED_OPTIONS}\n`);

    if (isExecute) {
      const updateRes = await api(`/api/resource/Property Setter/${encodeURIComponent(setter.name)}`, 'PUT', {
        value: DESIRED_OPTIONS,
      });
      if (updateRes.ok) {
        console.log(`✓ Successfully updated Property Setter ${setter.name} with 'In Examination'`);
      } else {
        console.error(`✗ Failed to update Property Setter:`, updateRes.error);
        process.exit(1);
      }
    } else {
      console.log(`[DRY RUN] Would update Property Setter ${setter.name}`);
    }
  } else {
    console.log(`No Property Setter found for Patient Appointment.status.options. Creating new one.`);
    const payload = {
      doctype: 'Property Setter',
      doctype_or_field: 'DocField',
      doc_type: 'Patient Appointment',
      field_name: 'status',
      property: 'options',
      property_type: 'Text',
      value: DESIRED_OPTIONS,
    };

    if (isExecute) {
      const createRes = await api('/api/resource/Property Setter', 'POST', payload);
      if (createRes.ok) {
        console.log(`✓ Successfully created Property Setter for Patient Appointment.status.options`);
      } else {
        console.error(`✗ Failed to create Property Setter:`, createRes.error);
        process.exit(1);
      }
    } else {
      console.log(`[DRY RUN] Would create Property Setter with payload:`, JSON.stringify(payload, null, 2));
    }
  }

  console.log(`\nDone.`);
}

main().catch((err) => {
  console.error(`Fatal error:`, err);
  process.exit(1);
});
