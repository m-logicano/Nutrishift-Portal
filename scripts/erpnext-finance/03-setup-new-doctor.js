/**
 * 03-setup-new-doctor.js
 *
 * Automates onboarding a new Doctor or Clinical Nutritionist into Nutrishift:
 * 1. Creates ERPNext `Healthcare Practitioner` record with rate & department.
 * 2. Creates linked `Supplier` record (for paying practitioner visit fees/commissions).
 * 3. Creates a consultation `Item` for receptionist billing with the doctor's rate.
 * 4. Creates a practitioner-specific `Cost Center` to track revenue vs. payout P&L.
 *
 * Usage:
 *   node scripts/erpnext-finance/03-setup-new-doctor.js --name "Dr. Sara Mohamed" --type "Dietitian" --rate 400 --fixed-fee 200
 *   Add --execute to run live.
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
const COMPANY = 'Nutrishift';
const SUFFIX = ' - NS';

const headers = {
  Authorization: `token ${API_KEY}:${API_SECRET}`,
  'Content-Type': 'application/json',
};

// Parse command line arguments
const args = process.argv.slice(2);
const isExecute = args.includes('--execute');

function getArg(flag, defaultValue = null) {
  const idx = args.indexOf(flag);
  return idx !== -1 && args[idx + 1] ? args[idx + 1].trim() : defaultValue;
}

const doctorName = getArg('--name');
const practitionerType = getArg('--type', 'Doctor'); // Doctor or Dietitian
const patientRate = parseFloat(getArg('--rate', '500'));
const fixedFee = parseFloat(getArg('--fixed-fee', '250'));
const mobile = getArg('--phone', '');

if (!doctorName) {
  console.error('ERROR: Doctor name is required.');
  console.log('Usage: node scripts/erpnext-finance/03-setup-new-doctor.js --name "Dr. Name" [--type "Dietitian"] [--rate 400] [--fixed-fee 200] [--phone "010..."] [--execute]');
  process.exit(1);
}

const slug = doctorName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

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

async function run() {
  console.log('================================================================');
  console.log(` Onboard New Healthcare Practitioner: "${doctorName}"`);
  console.log(` Mode: ${isExecute ? 'EXECUTE LIVE' : 'DRY RUN - REVIEW'}`);
  console.log(` Type: ${practitionerType} | Consultation Fee: ${patientRate} EGP | Doctor Share: ${fixedFee} EGP`);
  console.log(` Company: ${COMPANY} | ERPNext: ${ERPNEXT_URL}`);
  console.log('================================================================\n');

  // 1. Healthcare Practitioner
  console.log('STEP 1: Healthcare Practitioner Profile');
  const hpRes = await api(`/api/resource/Healthcare Practitioner?filters=[["first_name","=","${encodeURIComponent(doctorName)}"]]`);
  const existingHp = hpRes.ok && hpRes.data.data.length > 0 ? hpRes.data.data[0] : null;

  if (existingHp) {
    console.log(`  [ALREADY EXISTS] Practitioner: '${existingHp.name}'`);
  } else {
    console.log(`  [NEEDS CREATION] Practitioner: '${doctorName}' (Charge: ${patientRate} EGP)`);
    if (isExecute) {
      const hpCreate = await api('/api/resource/Healthcare Practitioner', 'POST', {
        doctype: 'Healthcare Practitioner',
        first_name: doctorName,
        status: 'Active',
        practitioner_type: practitionerType,
        op_consulting_charge: patientRate,
        mobile_phone: mobile || undefined,
      });
      if (hpCreate.ok) {
        console.log(`    -> Created Healthcare Practitioner: '${doctorName}'`);
      } else {
        console.error(`    -> FAILED creating Practitioner:`, hpCreate.error);
      }
    }
  }

  // 2. Practitioner Payable Account / Supplier (for fee payouts)
  console.log('\nSTEP 2: Practitioner Supplier Account (For Fee Payouts)');
  const supplierName = `${doctorName} (Practitioner)`;
  const supRes = await api(`/api/resource/Supplier/${encodeURIComponent(supplierName)}`);
  if (supRes.ok) {
    console.log(`  [ALREADY EXISTS] Supplier: '${supplierName}'`);
  } else {
    console.log(`  [NEEDS CREATION] Supplier: '${supplierName}' (Group: Services)`);
    if (isExecute) {
      const supCreate = await api('/api/resource/Supplier', 'POST', {
        doctype: 'Supplier',
        supplier_name: supplierName,
        supplier_group: 'Services',
        supplier_type: 'Individual',
        country: 'Egypt',
      });
      if (supCreate.ok) {
        console.log(`    -> Created Supplier: '${supplierName}'`);
      } else {
        console.error(`    -> FAILED creating Supplier:`, supCreate.error);
      }
    }
  }

  // 3. Consultation Service Item
  console.log('\nSTEP 3: Consultation Service Item (Reception Billing)');
  const itemCode = `consult_${slug}`;
  const itemName = `Consultation - ${doctorName}`;
  const itemRes = await api(`/api/resource/Item/${encodeURIComponent(itemCode)}`);
  if (itemRes.ok) {
    console.log(`  [ALREADY EXISTS] Item: '${itemCode}'`);
  } else {
    console.log(`  [NEEDS CREATION] Item: '${itemCode}' (${itemName}, Rate: ${patientRate} EGP)`);
    if (isExecute) {
      const itemCreate = await api('/api/resource/Item', 'POST', {
        doctype: 'Item',
        item_code: itemCode,
        item_name: itemName,
        item_group: 'Healthcare Services',
        is_stock_item: 0,
        standard_rate: patientRate,
        include_item_in_manufacturing: 0,
        stock_uom: 'Nos',
      });
      if (itemCreate.ok) {
        console.log(`    -> Created Item: '${itemCode}' (${itemName})`);
      } else {
        console.error(`    -> FAILED creating Item:`, itemCreate.error);
      }
    }
  }

  // 4. Practitioner Cost Center (Tracking Doctor P&L)
  console.log('\nSTEP 4: Practitioner Cost Center (P&L Tracking)');
  const normalizedDoctorName = doctorName.replace(/^Dr\.\s*/i, '');
  const costCenterName = `Dr. ${normalizedDoctorName}${SUFFIX}`;
  const ccRes = await api(`/api/resource/Cost Center/${encodeURIComponent(costCenterName)}`);
  if (ccRes.ok) {
    console.log(`  [ALREADY EXISTS] Cost Center: '${costCenterName}'`);
  } else {
    console.log(`  [NEEDS CREATION] Cost Center: '${costCenterName}' (Parent: Main${SUFFIX})`);
    if (isExecute) {
      const ccCreate = await api('/api/resource/Cost Center', 'POST', {
        doctype: 'Cost Center',
        cost_center_name: `Dr. ${normalizedDoctorName}`,
        company: COMPANY,
        parent_cost_center: `Main${SUFFIX}`,
        is_group: 0,
      });
      if (ccCreate.ok) {
        console.log(`    -> Created Cost Center: '${costCenterName}'`);
      } else {
        console.error(`    -> FAILED creating Cost Center:`, ccCreate.error);
      }
    }
  }

  console.log('\n================================================================');
  if (!isExecute) {
    console.log(` [SUMMARY] DRY RUN complete for "${doctorName}".`);
    console.log(` To execute live: node scripts/erpnext-finance/03-setup-new-doctor.js --name "${doctorName}" --rate ${patientRate} --fixed-fee ${fixedFee} --execute`);
  } else {
    console.log(` [SUCCESS] Practitioner "${doctorName}" onboarded successfully into ERPNext.`);
  }
  console.log('================================================================\n');
}

run().catch(console.error);
