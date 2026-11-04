/**
 * 01-initial-financial-setup.js
 *
 * Configures the complete Nutrishift ERPNext financial foundation:
 * - Operating Bank Account: Banque Misr (1210)
 * - Sets default_bank_account on Company Nutrishift
 * - Clearing Accounts: POS Card Terminal, InstaPay, Vodafone Cash
 * - Links Mode of Payment for Credit Card, InstaPay, and Vodafone Cash
 * - Clinical Income Accounts: Consultations, Follow-ups, InBody, Nutrition Packages
 * - Deferred Revenue Account: 2170 (Unearned subscription/package revenue)
 * - Doctor Commission & Fees: Accrued Fees Payable (2115) & Professional Fees Expense (5120)
 * - Primary Clinic POS Profile: Main Reception Desk - Nutrishift
 *
 * Usage:
 *   node scripts/erpnext-finance/01-initial-financial-setup.js           # Defaults to --dry-run
 *   node scripts/erpnext-finance/01-initial-financial-setup.js --execute # Actually posts changes
 */

const fs = require('fs');
const path = require('path');

// Read environment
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

async function getAccount(name) {
  const res = await api(`/api/resource/Account/${encodeURIComponent(name)}`);
  return res.ok ? res.data.data : null;
}

async function createAccountIfMissing(name, payload) {
  const fullName = `${name}${SUFFIX}`;
  const existing = await getAccount(fullName);
  if (existing) {
    console.log(`  [ALREADY EXISTS] Account: ${fullName}`);
    return existing;
  }

  console.log(`  [NEEDS CREATION] Account: ${fullName} (Parent: ${payload.parent_account}, Type: ${payload.account_type || 'None'})`);
  if (!isExecute) return null;

  const res = await api('/api/resource/Account', 'POST', {
    doctype: 'Account',
    account_name: name,
    company: COMPANY,
    account_currency: 'EGP',
    is_group: 0,
    ...payload,
  });

  if (res.ok) {
    console.log(`    -> Created: ${fullName}`);
    return res.data.data;
  } else {
    console.error(`    -> FAILED to create ${fullName}:`, res.error);
    return null;
  }
}

async function run() {
  console.log('================================================================');
  console.log(` Nutrishift ERPNext Financial Setup (${isExecute ? 'EXECUTE MODE' : 'DRY RUN - REVIEW MODE'})`);
  console.log(` Company: ${COMPANY} | ERPNext: ${ERPNEXT_URL}`);
  console.log('================================================================\n');

  // 1. Bank Accounts (Banque Misr & Digital Clearing)
  console.log('STEP 1: Bank & Payment Clearing Accounts');
  await createAccountIfMissing('1210 - Banque Misr Operating Account', {
    parent_account: `1200 - Bank Accounts${SUFFIX}`,
    account_type: 'Bank',
  });

  await createAccountIfMissing('1220 - POS Card Clearing Account', {
    parent_account: `1200 - Bank Accounts${SUFFIX}`,
    account_type: 'Bank',
  });

  await createAccountIfMissing('1230 - InstaPay Clearing Account', {
    parent_account: `1200 - Bank Accounts${SUFFIX}`,
    account_type: 'Bank',
  });

  await createAccountIfMissing('1240 - Vodafone Cash Smart Wallet', {
    parent_account: `1200 - Bank Accounts${SUFFIX}`,
    account_type: 'Bank',
  });

  // 2. Set Default Bank Account on Company Nutrishift
  console.log('\nSTEP 2: Company Default Bank Account');
  const compRes = await api(`/api/resource/Company/${encodeURIComponent(COMPANY)}`);
  if (compRes.ok) {
    const currentBank = compRes.data.data.default_bank_account;
    const targetBank = `1210 - Banque Misr Operating Account${SUFFIX}`;
    if (currentBank === targetBank) {
      console.log(`  [OK] Default bank account already set to: ${targetBank}`);
    } else {
      console.log(`  [NEEDS UPDATE] Default bank account is '${currentBank}'. Needs to be '${targetBank}'`);
      if (isExecute) {
        const updateRes = await api(`/api/resource/Company/${encodeURIComponent(COMPANY)}`, 'PUT', {
          default_bank_account: targetBank,
        });
        if (updateRes.ok) {
          console.log(`    -> Updated company default_bank_account to ${targetBank}`);
        } else {
          console.error(`    -> FAILED updating default_bank_account:`, updateRes.error);
        }
      }
    }
  }

  // 3. Update Mode of Payment Account Mappings
  console.log('\nSTEP 3: Mode of Payment Account Mappings');
  const mopMappings = [
    { mode: 'Credit Card', account: `1220 - POS Card Clearing Account${SUFFIX}` },
    { mode: 'InstaPay', account: `1230 - InstaPay Clearing Account${SUFFIX}` },
    { mode: 'Vodafone Cash', account: `1240 - Vodafone Cash Smart Wallet${SUFFIX}` },
  ];

  for (const item of mopMappings) {
    const mopRes = await api(`/api/resource/Mode of Payment/${encodeURIComponent(item.mode)}`);
    if (mopRes.ok) {
      const mopData = mopRes.data.data;
      const accounts = mopData.accounts || [];
      const hasCompanyAcc = accounts.some(a => a.company === COMPANY && a.default_account === item.account);
      if (hasCompanyAcc) {
        console.log(`  [OK] Mode of Payment '${item.mode}' already mapped to '${item.account}'`);
      } else {
        console.log(`  [NEEDS UPDATE] Mode of Payment '${item.mode}' -> map to '${item.account}'`);
        if (isExecute) {
          // Remove any existing entry for this company and add updated
          const filtered = accounts.filter(a => a.company !== COMPANY);
          filtered.push({
            company: COMPANY,
            default_account: item.account,
          });
          const updateRes = await api(`/api/resource/Mode of Payment/${encodeURIComponent(item.mode)}`, 'PUT', {
            accounts: filtered,
          });
          if (updateRes.ok) {
            console.log(`    -> Mapped '${item.mode}' to '${item.account}'`);
          } else {
            console.error(`    -> FAILED mapping '${item.mode}':`, updateRes.error);
          }
        }
      }
    } else {
      console.warn(`  [MISSING DOCTYPE ENTRY] Mode of payment '${item.mode}' not found in ERPNext.`);
    }
  }

  // 4. Clinical Revenue Accounts
  console.log('\nSTEP 4: Clinical Revenue Accounts (Income)');
  await createAccountIfMissing('4115 - In-Clinic Consultation Fees', {
    parent_account: `4100 - Direct Income${SUFFIX}`,
    account_type: 'Income Account',
  });

  await createAccountIfMissing('4125 - Patient Revisit & Follow-up Fees', {
    parent_account: `4100 - Direct Income${SUFFIX}`,
    account_type: 'Income Account',
  });

  await createAccountIfMissing('4130 - InBody Body Composition Analysis Fees', {
    parent_account: `4100 - Direct Income${SUFFIX}`,
    account_type: 'Income Account',
  });

  await createAccountIfMissing('4140 - Clinical Nutrition Package Subscriptions', {
    parent_account: `4100 - Direct Income${SUFFIX}`,
    account_type: 'Income Account',
  });

  // 5. Liabilities (Deferred Revenue & Doctor Payables)
  console.log('\nSTEP 5: Current Liabilities (Deferred Revenue & Doctor Accruals)');
  await createAccountIfMissing('2170 - Deferred Nutrition Package Revenue', {
    parent_account: `2100-2400 - Current Liabilities${SUFFIX}`,
    account_type: 'Current Liability',
  });

  await createAccountIfMissing('2115 - Doctor & Dietitian Accrued Fees Payable', {
    parent_account: `2100 - Accounts Payable${SUFFIX}`,
    account_type: 'Payable',
  });

  // 6. Direct Operational & Professional Expenses
  console.log('\nSTEP 6: Direct Expenses (Doctor Professional Fees & Payment Processing)');
  await createAccountIfMissing('5120 - Doctor & Dietitian Professional Fee Splits', {
    parent_account: `5100 - Direct Expenses${SUFFIX}`,
    account_type: 'Expense Account',
  });

  await createAccountIfMissing('5130 - Payment Gateway & POS Transaction Fees', {
    parent_account: `5100 - Direct Expenses${SUFFIX}`,
    account_type: 'Expense Account',
  });

  // 7. Reception POS Profile
  console.log('\nSTEP 7: Primary Reception POS Profile');
  const posProfileName = 'Main Reception Desk - Nutrishift';
  const posRes = await api(`/api/resource/POS Profile/${encodeURIComponent(posProfileName)}`);
  if (posRes.ok) {
    console.log(`  [ALREADY EXISTS] POS Profile: '${posProfileName}'`);
  } else {
    console.log(`  [NEEDS CREATION] POS Profile: '${posProfileName}'`);
    if (isExecute) {
      const createPos = await api('/api/resource/POS Profile', 'POST', {
        doctype: 'POS Profile',
        name: posProfileName,
        company: COMPANY,
        warehouse: `Finished Goods${SUFFIX}`,
        currency: 'EGP',
        selling_price_list: 'Standard Selling',
        cost_center: `Main${SUFFIX}`,
        write_off_account: `5212 - Round Off${SUFFIX}`,
        write_off_cost_center: `Main${SUFFIX}`,
        write_off_limit: 50,
        payments: [
          { mode_of_payment: 'Cash', default: 1 },
          { mode_of_payment: 'Credit Card', default: 0 },
          { mode_of_payment: 'InstaPay', default: 0 },
          { mode_of_payment: 'Vodafone Cash', default: 0 },
        ],
      });
      if (createPos.ok) {
        console.log(`    -> Created POS Profile: '${posProfileName}'`);
      } else {
        console.error(`    -> FAILED creating POS Profile:`, createPos.error);
      }
    }
  }

  console.log('\n================================================================');
  if (!isExecute) {
    console.log(' [SUMMARY] This was a DRY RUN. No changes were made to ERPNext.');
    console.log(' To execute these changes live, run:');
    console.log(' node scripts/erpnext-finance/01-initial-financial-setup.js --execute');
  } else {
    console.log(' [SUCCESS] Financial configuration applied successfully to ERPNext.');
  }
  console.log('================================================================\n');
}

run().catch(console.error);
