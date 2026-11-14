# Quickstart: Patient Custom Fields Provisioning, Fail-Loud Sync Verification & Beta Cleanup

**Feature**: `060-patient-canonical-sync-cleanup`
**Date**: 2026-11-12

---

## 1. Prerequisites

- `.env.local` configured with `ERPNEXT_URL`, `ERPNEXT_ADMIN_API_KEY`, `ERPNEXT_ADMIN_API_SECRET`, `REDIS_HOST`, `REDIS_PORT`.
- Dependencies installed (`pnpm install`).

---

## 2. Step 1 — Provision Patient Custom Fields in ERPNext (Path A)

### Dry Run (Preview Only)
```bash
node scripts/erpnext-finance/07-setup-patient-custom-fields.js
```

### Execute & Verify HTTP 200 Queries
```bash
node scripts/erpnext-finance/07-setup-patient-custom-fields.js --execute
node scripts/erpnext-finance/07-setup-patient-custom-fields.js --verify
```

Expected:
- Creates/verifies `Patient-custom_subscription_tier`, `Patient-custom_family_role`, `Patient-custom_primary_patient`, and `Patient-custom_trial_redeemed_at`.
- `--verify` confirms `GET /api/resource/Patient` list queries with `fields=["name","custom_subscription_tier","custom_family_role","custom_primary_patient","custom_trial_redeemed_at"]` and `filters=[["custom_subscription_tier","=","free"]]` return `HTTP 200`.
- Also included in full bootstrap via `node scripts/erpnext-finance/setup-all.js --execute`.

---

## 3. Step 2 — Run Portal Automated Unit & Integration Tests + Verification Gate

```bash
pnpm test
pnpm lint && pnpm type-check && pnpm build
```

Expected:
- All Vitest tests pass, including HTTP 417/500 fail-loud tests for `resolvePatientByIdentifier`, duplicate-prevention `{ skipCache: true }` tests for `syncMemberWithERPNext`, `ERPNextPatientGateway` error propagation, `patient-directory` tier querying, and MariaDB datetime formatting in `consumeTrial`.
- Zero ESLint warnings/errors, zero TypeScript errors, clean production build.

---

## 4. Step 3 — Beta ERPNext Cleanup & Clean Canonical Patient Recreation

### Dry Run (Inspect Exact Cohorts, Linked Financial/Clinical Docs, & Recreation Seeds)
```bash
node scripts/erpnext/cleanup-legacy-beta-patients.js
```

Verify the dry-run summary lists:
- `PROTECTED_CANONICAL`: `PAT-2026-00001` (`سملى سيد`), `PAT-2026-00002` (`elhedya site`) untouched.
- `ORPHAN_DUPLICATE`: Oct 24 `mdi bridge` orphan + `Mahmoud Mostafa - 2` / `- 3` empty shells.
- `TEST_FIXTURE_PURGE`: `Jane Doe Test`, `Test Sync User`, `test`, `Amr`, `قناة ريزاتا - Rizata channel`, `mahmoud food`.
- `ACTIVE_LEGACY_RECREATE`: `mdi bridge - 1`, `Mariam Hassan`, `Mahmoud Mostafa` / `- 1`, `محمود مصطفى` (preserving `User/*` and `Healthcare Practitioner/Mahmoud Mostafa`).

### Execute Live Beta Cleanup & Clean Recreate
```bash
node scripts/erpnext/cleanup-legacy-beta-patients.js --execute
```

Post-execution verification:
1. Re-run `node scripts/erpnext/cleanup-legacy-beta-patients.js` (dry run) — confirms 0 legacy-ID Patients, 0 orphans, 0 `- 1` duplicates remain, and `Accounts Settings.delete_linked_ledger_entries === 0`.
2. Query live Patients via ERPNext API — all Patients match `^PAT-2026-\d{5}$` (`PAT-2026-00001`..`PAT-2026-00006`).
3. Verify `Healthcare Practitioner/Mahmoud Mostafa` still has `user_id = "0101286655@portal.nutri-shift.com"`.
4. Open `/admin/patients`, `/admin/appointments`, and `/admin/queue` in the running Portal (after restarting Next.js dev server / cache clear) — confirm all patient ID badges render canonical `PAT-2026-XXXXX` IDs and filtering by tier works cleanly.
