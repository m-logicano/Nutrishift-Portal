/**
 * setup-all.js
 *
 * Master Bootstrap Runner for ERPNext.
 * Sequentially executes all financial, clinical, and schema customization seeders
 * to configure a brand new ERPNext instance from scratch with zero manual work.
 *
 * Execution Order:
 * 1. 04-create-appointment-custom-fields.js (Financial & tracking fields on Patient Appointment)
 * 2. 05-update-appointment-status-options.js (Property Setter for 'In Examination' status)
 * 3. 05-create-clinical-status-custom-field.js (Custom clinical room status field)
 * 4. 06-setup-appointment-duration-support.js (Authoritative duration fields & Appointment Type presets)
 * 5. 01-initial-financial-setup.js (Chart of accounts, modes of payment, POS profile)
 * 6. erpnext_hms_seeders/seed_remote_api.py (Clinical master data: depts, items, packages, TPAs)
 *
 * Usage:
 *   node scripts/erpnext-finance/setup-all.js           # Dry Run (safe preview)
 *   node scripts/erpnext-finance/setup-all.js --execute # Live Bootstrap
 */

const { execSync } = require('child_process');
const path = require('path');

const isExecute = process.argv.includes('--execute');
const flag = isExecute ? '--execute' : '';

const ROOT = path.resolve(__dirname, '../..');

const steps = [
  {
    title: '1. Patient Appointment Custom Fields',
    cmd: `node ${path.join(__dirname, '04-create-appointment-custom-fields.js')} ${flag}`.trim(),
  },
  {
    title: '2. Patient Appointment Status Options (In Examination)',
    cmd: `node ${path.join(__dirname, '05-update-appointment-status-options.js')} ${flag}`.trim(),
  },
  {
    title: '3. Clinical Room Status Custom Field',
    cmd: `node ${path.join(__dirname, '05-create-clinical-status-custom-field.js')} ${flag}`.trim(),
  },
  {
    title: '4. Appointment Duration Support & Type Variants',
    cmd: `node ${path.join(__dirname, '06-setup-appointment-duration-support.js')} ${flag}`.trim(),
  },
  {
    title: '5. Financial Accounts, Clearing, & Modes of Payment',
    cmd: `node ${path.join(__dirname, '01-initial-financial-setup.js')} ${flag}`.trim(),
  },
  {
    title: '6. Patient Subscription, Family & Trial Custom Fields',
    cmd: `node ${path.join(__dirname, '07-setup-patient-custom-fields.js')} ${flag}`.trim(),
  },
  {
    title: '7. Item Catalog Service Type & Duration Custom Fields',
    cmd: `node ${path.join(__dirname, '08-setup-item-catalog-custom-fields.js')} ${flag}`.trim(),
  },
  {
    title: '8. Marley CRM Assignment Rule, Patient Workflow & Notifications',
    cmd: `node ${path.join(__dirname, '09-setup-marley-crm-assignment-and-workflow.js')} ${flag}`.trim(),
  },
];

console.log('================================================================');
console.log('  NUTRISHIFT ERPNEXT MASTER SEEDER & BOOTSTRAP SUITE');
console.log(`  Mode: ${isExecute ? 'LIVE EXECUTION' : 'DRY RUN (Preview Only)'}`);
console.log('================================================================\n');

for (const step of steps) {
  console.log(`\n>>> Running: ${step.title}`);
  console.log(`    Command: ${step.cmd}\n`);
  try {
    execSync(step.cmd, { stdio: 'inherit', cwd: ROOT });
    console.log(`✓ Completed: ${step.title}`);
  } catch (err) {
    console.error(`✗ Error executing ${step.title}:`, err.message);
    process.exit(1);
  }
}

console.log('\n================================================================');
console.log('  CORE SETUP COMPLETE!');
console.log('================================================================');
console.log('\nNext Optional Steps for a Fresh Instance:');
console.log('1. Onboard Clinical Master Data (Departments, Items, Packages, TPAs):');
console.log('   python erpnext_hms_seeders/seed_remote_api.py');
console.log('   OR: bench --site <site> execute erpnext_hms_seeders.seed_erpnext.run\n');
console.log('2. Onboard First Doctor & Consultation Room:');
console.log('   python erpnext_hms_seeders/seed_doctor_onboarding.py\n');
console.log('3. Provision Additional Clinic Branch:');
console.log('   node scripts/erpnext-finance/02-setup-new-clinic.js --name "Branch Name" --execute\n');
