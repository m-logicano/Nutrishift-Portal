/**
 * 02-setup-new-clinic.js
 *
 * Automates the creation of a new Nutrishift Clinic Branch in ERPNext:
 * 1. Branch Cost Center (for branch-specific P&L, rent, revenue, and expenses)
 * 2. Dedicated Cash Drawer Account under Assets (1100 - Cash In Hand)
 * 3. Clinic Stores Warehouse under All Warehouses (for medical/nutrition inventory)
 * 4. Dedicated POS Profile for the new branch reception desk
 *
 * Usage:
 *   node scripts/erpnext-finance/02-setup-new-clinic.js --name "New Cairo"           # Dry Run
 *   node scripts/erpnext-finance/02-setup-new-clinic.js --name "New Cairo" --execute # Execute Live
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

// Parse args
const args = process.argv.slice(2);
const isExecute = args.includes('--execute');
const nameIdx = args.findIndex(a => a === '--name' || a === '-n');
const branchName = nameIdx !== -1 && args[nameIdx + 1] ? args[nameIdx + 1].trim() : null;

if (!branchName) {
  console.error('ERROR: Branch name is required.');
  console.log('Usage: node scripts/erpnext-finance/02-setup-new-clinic.js --name "Branch Name" [--execute]');
  process.exit(1);
}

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
  console.log(` Setup New Clinic Branch: "${branchName}"`);
  console.log(` Mode: ${isExecute ? 'EXECUTE LIVE' : 'DRY RUN - REVIEW'}`);
  console.log(` Company: ${COMPANY} | ERPNext: ${ERPNEXT_URL}`);
  console.log('================================================================\n');

  // 1. Cost Center
  const costCenterName = `${branchName} Branch${SUFFIX}`;
  console.log('STEP 1: Clinic Branch Cost Center');
  const ccCheck = await api(`/api/resource/Cost Center/${encodeURIComponent(costCenterName)}`);
  if (ccCheck.ok) {
    console.log(`  [ALREADY EXISTS] Cost Center: '${costCenterName}'`);
  } else {
    console.log(`  [NEEDS CREATION] Cost Center: '${costCenterName}' (Parent: Nutrishift${SUFFIX})`);
    if (isExecute) {
      const ccCreate = await api('/api/resource/Cost Center', 'POST', {
        doctype: 'Cost Center',
        cost_center_name: `${branchName} Branch`,
        company: COMPANY,
        parent_cost_center: `Nutrishift${SUFFIX}`,
        is_group: 0,
      });
      if (ccCreate.ok) {
        console.log(`    -> Created Cost Center: '${costCenterName}'`);
      } else {
        console.error(`    -> FAILED creating Cost Center:`, ccCreate.error);
      }
    }
  }

  // 2. Dedicated Cash Drawer Account
  const cashAccountName = `Cash Drawer (${branchName})`;
  const fullCashAccount = `${cashAccountName}${SUFFIX}`;
  console.log('\nSTEP 2: Dedicated Cash Drawer Account');
  const accCheck = await api(`/api/resource/Account/${encodeURIComponent(fullCashAccount)}`);
  if (accCheck.ok) {
    console.log(`  [ALREADY EXISTS] Account: '${fullCashAccount}'`);
  } else {
    console.log(`  [NEEDS CREATION] Account: '${fullCashAccount}' (Parent: 1100 - Cash In Hand${SUFFIX}, Type: Cash)`);
    if (isExecute) {
      const accCreate = await api('/api/resource/Account', 'POST', {
        doctype: 'Account',
        account_name: cashAccountName,
        company: COMPANY,
        parent_account: `1100 - Cash In Hand${SUFFIX}`,
        account_type: 'Cash',
        account_currency: 'EGP',
        is_group: 0,
      });
      if (accCreate.ok) {
        console.log(`    -> Created Cash Account: '${fullCashAccount}'`);
      } else {
        console.error(`    -> FAILED creating Cash Account:`, accCreate.error);
      }
    }
  }

  // 3. Clinic Stores Warehouse
  const warehouseName = `Clinic Stores (${branchName})${SUFFIX}`;
  console.log('\nSTEP 3: Branch Warehouse / Inventory Store');
  const whCheck = await api(`/api/resource/Warehouse/${encodeURIComponent(warehouseName)}`);
  if (whCheck.ok) {
    console.log(`  [ALREADY EXISTS] Warehouse: '${warehouseName}'`);
  } else {
    console.log(`  [NEEDS CREATION] Warehouse: '${warehouseName}' (Parent: All Warehouses${SUFFIX})`);
    if (isExecute) {
      const whCreate = await api('/api/resource/Warehouse', 'POST', {
        doctype: 'Warehouse',
        warehouse_name: `Clinic Stores (${branchName})`,
        company: COMPANY,
        parent_warehouse: `All Warehouses${SUFFIX}`,
      });
      if (whCreate.ok) {
        console.log(`    -> Created Warehouse: '${warehouseName}'`);
      } else {
        console.error(`    -> FAILED creating Warehouse:`, whCreate.error);
      }
    }
  }

  // 4. Dedicated POS Profile for Branch Reception
  const posProfileName = `POS Reception - ${branchName}`;
  console.log('\nSTEP 4: Dedicated POS Profile for Branch Reception');
  const posCheck = await api(`/api/resource/POS Profile/${encodeURIComponent(posProfileName)}`);
  if (posCheck.ok) {
    console.log(`  [ALREADY EXISTS] POS Profile: '${posProfileName}'`);
  } else {
    console.log(`  [NEEDS CREATION] POS Profile: '${posProfileName}'`);
    if (isExecute) {
      const posCreate = await api('/api/resource/POS Profile', 'POST', {
        doctype: 'POS Profile',
        name: posProfileName,
        company: COMPANY,
        warehouse: warehouseName,
        currency: 'EGP',
        selling_price_list: 'Standard Selling',
        cost_center: costCenterName,
        write_off_account: `5212 - Round Off${SUFFIX}`,
        write_off_cost_center: costCenterName,
        write_off_limit: 50,
        payments: [
          { mode_of_payment: 'Cash', default: 1 },
          { mode_of_payment: 'Credit Card', default: 0 },
          { mode_of_payment: 'InstaPay', default: 0 },
          { mode_of_payment: 'Vodafone Cash', default: 0 },
        ],
      });
      if (posCreate.ok) {
        console.log(`    -> Created POS Profile: '${posProfileName}'`);
      } else {
        console.error(`    -> FAILED creating POS Profile:`, posCreate.error);
      }
    }
  }

  console.log('\n================================================================');
  if (!isExecute) {
    console.log(' [SUMMARY] This was a DRY RUN for branch: ' + branchName);
    console.log(` To execute live: node scripts/erpnext-finance/02-setup-new-clinic.js --name "${branchName}" --execute`);
  } else {
    console.log(` [SUCCESS] Branch "${branchName}" configured successfully in ERPNext.`);
  }
  console.log('================================================================\n');
}

run().catch(console.error);
