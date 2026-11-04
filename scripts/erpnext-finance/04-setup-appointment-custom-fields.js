/**
 * 04-setup-appointment-custom-fields.js
 *
 * Automatically provisions required custom fields on 'Patient Appointment' in ERPNext:
 * - custom_fee_gross (Currency)
 * - custom_discount_amount (Currency)
 * - custom_net_amount (Currency)
 * - custom_payment_status (Select)
 * - custom_payment_mode (Select)
 *
 * Usage:
 *   node scripts/erpnext-finance/04-setup-appointment-custom-fields.js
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

const customFields = [
  {
    dt: 'Patient Appointment',
    label: 'Fee Gross',
    fieldname: 'custom_fee_gross',
    fieldtype: 'Currency',
    insert_after: 'paid_amount',
  },
  {
    dt: 'Patient Appointment',
    label: 'Discount Amount',
    fieldname: 'custom_discount_amount',
    fieldtype: 'Currency',
    insert_after: 'custom_fee_gross',
  },
  {
    dt: 'Patient Appointment',
    label: 'Net Amount',
    fieldname: 'custom_net_amount',
    fieldtype: 'Currency',
    insert_after: 'custom_discount_amount',
  },
  {
    dt: 'Patient Appointment',
    label: 'Payment Status',
    fieldname: 'custom_payment_status',
    fieldtype: 'Select',
    options: 'Paid\nPartially Paid\nUnpaid\nInsurance\nFree',
    default: 'Unpaid',
    insert_after: 'custom_net_amount',
  },
  {
    dt: 'Patient Appointment',
    label: 'Payment Mode',
    fieldname: 'custom_payment_mode',
    fieldtype: 'Select',
    options: 'Cash\nCredit Card / POS\nVodafone Cash / InstaPay\nBank Transfer\nInsurance',
    insert_after: 'custom_payment_status',
  },
];

async function run() {
  console.log(`Connecting to ERPNext: ${ERPNEXT_URL}`);
  for (const cf of customFields) {
    try {
      const res = await fetch(`${ERPNEXT_URL}/api/resource/Custom Field`, {
        method: 'POST',
        headers,
        body: JSON.stringify(cf),
      });
      if (res.ok) {
        console.log(`[CREATED] Custom Field: ${cf.fieldname}`);
      } else {
        const errorText = await res.text();
        if (errorText.includes('DuplicateEntryError') || errorText.includes('already exists')) {
          console.log(`[EXISTS] Custom Field: ${cf.fieldname}`);
        } else {
          console.error(`[FAILED] ${cf.fieldname}: ${res.status} - ${errorText}`);
        }
      }
    } catch (err) {
      console.error(`[ERROR] ${cf.fieldname}:`, err);
    }
  }
  console.log('Finished verifying custom fields.');
}

run();
