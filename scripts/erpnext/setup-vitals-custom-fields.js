/**
 * setup-vitals-custom-fields.js
 *
 * Ensures required custom fields on ERPNext 'Vital Signs' DocType exist:
 * - mid_waist (Float): Mid / Average Waist (cm)
 * - rbs (Float): Random Blood Sugar (mg/dL)
 * - spo2 (Int): Oxygen Saturation (SpO2 %)
 *
 * Usage:
 *   node scripts/erpnext/setup-vitals-custom-fields.js           # Dry Run
 *   node scripts/erpnext/setup-vitals-custom-fields.js --execute # Execute Live
 */

const fs = require('fs');
const path = require('path');

const envPath = path.resolve(__dirname, '../../.env.local');
const env = fs.readFileSync(envPath, 'utf8');
const getVar = (name) => {
  const match = env.match(new RegExp(`^${name}=(.*)$`, 'm'));
  return match ? match[1].trim().replace(/^["']|["']$/g, '') : '';
};

const ERPNEXT_URL = getVar('ERPNEXT_URL') || getVar('ERPNEXT_BASE_URL');
const API_KEY = getVar('ERPNEXT_ADMIN_API_KEY') || getVar('ERPNEXT_API_KEY');
const API_SECRET = getVar('ERPNEXT_ADMIN_API_SECRET') || getVar('ERPNEXT_API_SECRET');

const isExecute = process.argv.includes('--execute');

const FIELDS_TO_SYNC = [
  {
    dt: 'Vital Signs',
    fieldname: 'mid_waist',
    label: 'Mid / Average Waist (cm)',
    fieldtype: 'Float',
    insert_after: 'lower_waist',
  },
  {
    dt: 'Vital Signs',
    fieldname: 'rbs',
    label: 'Random Blood Sugar (RBS)',
    fieldtype: 'Float',
    insert_after: 'temperature',
  },
  {
    dt: 'Vital Signs',
    fieldname: 'spo2',
    label: 'Oxygen Saturation (SpO2 %)',
    fieldtype: 'Int',
    insert_after: 'pulse',
  },
];

async function main() {
  console.log(`[setup-vitals-custom-fields] Target: ${ERPNEXT_URL} (execute: ${isExecute})`);

  for (const field of FIELDS_TO_SYNC) {
    const fieldId = `Vital Signs-${field.fieldname}`;
    const checkRes = await fetch(`${ERPNEXT_URL}/api/resource/Custom Field/${encodeURIComponent(fieldId)}`, {
      headers: { Authorization: `token ${API_KEY}:${API_SECRET}` },
    });

    if (checkRes.ok) {
      console.log(`[EXISTS] ${fieldId}`);
      continue;
    }

    if (isExecute) {
      console.log(`[CREATING] ${fieldId}...`);
      const createRes = await fetch(`${ERPNEXT_URL}/api/resource/Custom Field`, {
        method: 'POST',
        headers: {
          Authorization: `token ${API_KEY}:${API_SECRET}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(field),
      });

      if (!createRes.ok) {
        const err = await createRes.text();
        console.error(`[FAILED] ${fieldId}:`, createRes.status, err);
      } else {
        console.log(`[CREATED] ${fieldId} successfully.`);
      }
    } else {
      console.log(`[DRY-RUN] Would create: ${fieldId}`);
    }
  }
}

main().catch(console.error);
