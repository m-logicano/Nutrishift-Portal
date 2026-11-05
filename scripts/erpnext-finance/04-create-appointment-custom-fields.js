/**
 * 04-create-appointment-custom-fields.js
 *
 * Ensures all required custom financial fields on ERPNext 'Patient Appointment'
 * doctype exist and have the exact required options.
 *
 * Custom Fields:
 * - custom_fee_gross (Currency)
 * - custom_discount_type (Select: none, percent, fixed)
 * - custom_discount_value (Float)
 * - custom_discount_amount (Currency)
 * - custom_net_amount (Currency)
 * - custom_payment_status (Select: Paid, Partially Paid, Unpaid, Insurance, Free, Refunded)
 * - custom_payment_mode (Select: Cash, Credit Card, Vodafone Cash, InstaPay, Bank Transfer, Insurance)
 * - custom_check_in_timestamp (Datetime)
 * - custom_confirmation_status (Select: Unconfirmed, Confirmed, Arrived, Cancelled)
 * - billing_item (Link -> Item)
 *
 * Usage:
 *   node scripts/erpnext-finance/04-create-appointment-custom-fields.js           # Dry Run
 *   node scripts/erpnext-finance/04-create-appointment-custom-fields.js --execute # Execute Live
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

const FIELDS_TO_SYNC = [
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_fee_gross',
    label: 'Gross Fee',
    fieldtype: 'Currency',
    insert_after: 'paid_amount',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_discount_type',
    label: 'Discount Type',
    fieldtype: 'Select',
    options: 'none\npercent\nfixed',
    insert_after: 'custom_fee_gross',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_discount_value',
    label: 'Discount Value',
    fieldtype: 'Float',
    insert_after: 'custom_discount_type',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_discount_amount',
    label: 'Discount Amount',
    fieldtype: 'Currency',
    insert_after: 'custom_discount_value',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_net_amount',
    label: 'Net Amount Due',
    fieldtype: 'Currency',
    insert_after: 'custom_discount_amount',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_payment_status',
    label: 'Payment Status',
    fieldtype: 'Select',
    options: 'Paid\nPartially Paid\nUnpaid\nInsurance\nFree\nRefunded',
    insert_after: 'custom_net_amount',
    in_list_view: 1,
    in_standard_filter: 1,
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_payment_mode',
    label: 'Payment Mode',
    fieldtype: 'Select',
    options: 'Cash\nCredit Card\nVodafone Cash\nInstaPay\nBank Transfer\nInsurance',
    insert_after: 'custom_payment_status',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_check_in_timestamp',
    label: 'Check In Timestamp',
    fieldtype: 'Datetime',
    insert_after: 'appointment_based_on_check_in',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_confirmation_status',
    label: 'Confirmation Status',
    fieldtype: 'Select',
    options: 'Unconfirmed\nConfirmed\nArrived\nCancelled',
    default: 'Unconfirmed',
    insert_after: 'custom_check_in_timestamp',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_examination_start_time',
    label: 'Examination Start Time',
    fieldtype: 'Datetime',
    insert_after: 'custom_confirmation_status',
  },
  {
    dt: 'Patient Appointment',
    fieldname: 'custom_examination_end_time',
    label: 'Examination End Time',
    fieldtype: 'Datetime',
    insert_after: 'custom_examination_start_time',
  },
];

async function run() {
  console.log('================================================================');
  console.log(` Patient Appointment Custom Fields Setup & Sync`);
  console.log(` Mode: ${isExecute ? 'EXECUTE LIVE' : 'DRY RUN - REVIEW'}`);
  console.log(` ERPNext: ${ERPNEXT_URL}`);
  console.log('================================================================\n');

  const filter = JSON.stringify([['dt', '=', 'Patient Appointment']]);
  const fields = JSON.stringify(['name', 'fieldname', 'fieldtype', 'options']);
  const existingRes = await api(`/api/resource/Custom Field?filters=${encodeURIComponent(filter)}&fields=${encodeURIComponent(fields)}&limit_page_length=50`);
  const existingMap = new Map();
  if (existingRes.ok && existingRes.data.data) {
    existingRes.data.data.forEach(f => existingMap.set(f.fieldname, f));
  }

  for (const field of FIELDS_TO_SYNC) {
    const existing = existingMap.get(field.fieldname);
    if (!existing) {
      console.log(`  [NEEDS CREATION] ${field.fieldname} (${field.fieldtype}) -> Label: "${field.label}"`);
      if (isExecute) {
        const createRes = await api('/api/resource/Custom Field', 'POST', {
          doctype: 'Custom Field',
          ...field,
        });
        if (createRes.ok) {
          console.log(`    -> Created Custom Field: ${field.fieldname}`);
        } else {
          console.error(`    -> FAILED creating ${field.fieldname}:`, createRes.error);
        }
      }
    } else {
      // Check if options need update (e.g. adding Refunded to payment status)
      const optionsMismatch = field.options && existing.options !== field.options;
      if (optionsMismatch) {
        console.log(`  [NEEDS UPDATE OPTIONS] ${field.fieldname}:`);
        console.log(`    Current:  ${JSON.stringify(existing.options)}`);
        console.log(`    Target:   ${JSON.stringify(field.options)}`);
        if (isExecute) {
          const updateRes = await api(`/api/resource/Custom Field/${encodeURIComponent(existing.name)}`, 'PUT', {
            options: field.options,
          });
          if (updateRes.ok) {
            console.log(`    -> Updated options for: ${field.fieldname}`);
          } else {
            console.error(`    -> FAILED updating options for ${field.fieldname}:`, updateRes.error);
          }
        }
      } else {
        console.log(`  [OK] ${field.fieldname} (${existing.fieldtype}) is up-to-date`);
      }
    }
  }

  console.log('\n================================================================');
  if (!isExecute) {
    console.log(' [SUMMARY] Dry run complete. No changes made.');
    console.log(' To execute live: node scripts/erpnext-finance/04-create-appointment-custom-fields.js --execute');
  } else {
    console.log(' [SUCCESS] Custom fields synchronized successfully with ERPNext.');
  }
  console.log('================================================================\n');
}

run().catch(console.error);
