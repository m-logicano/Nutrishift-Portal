# Quickstart Validation Guide: Dynamic Patient Account Linking (Nutrishift-Portal → MdiDiet)

**Feature**: `098-mdidiet-patient-account-linking` | **Date**: 2026-12-01

## Prerequisites

1. **Databases Ready**:
   - `Nutrishift-Portal` MariaDB migration `src/server/db/migrations/053-create-external-account-links.sql` applied.
   - `MdiDiet` PostgreSQL migration (`npm run db:migrate`) applied so `external_customer_links` is created with `FORCE ROW LEVEL SECURITY`.
2. **Environment Configuration** (shared 32+ character HMAC secret, never committed):
   - In `Nutrishift-Portal/.env.local`: `EXTERNAL_SYNC_ENABLED=true`, `MDIDIET_SYNC_SECRET=<shared-secret>`, `MDIDIET_API_BASE_URL=<mdidiet-url>`, `MDIDIET_DEFAULT_TENANT_ID=<mdidiet-tenant-id>`.
   - In `MdiDiet/.env.local`: `NUTRISHIFT_SYNC_SECRET=<same-shared-secret>`, `NUTRISHIFT_SYNC_REPLAY_WINDOW_SEC=300`.
3. **Tenant Target Binding**:
   - Ensure an active row exists in `tenant_external_targets` linking Portal `tenant_id` → `target_system = 'mdidiet'` with `target_tenant_id` and `secret_env_key = 'MDIDIET_SYNC_SECRET'`.

---

## Automated Verification Suites

1. **Nutrishift-Portal Gate** (from `c:\wamp64\www\Nutrishift-Portal`):
   ```bash
   pnpm lint && pnpm lint:boundaries && pnpm type-check && pnpm test && pnpm build
   ```
2. **MdiDiet Gate** (from `c:\wamp64\www\MdiDiet`):
   ```bash
   npm run lint && npm run check-types && npm test && npm run build
   ```

---

## End-to-End Validation Scenarios

### Scenario 1: New Primary Patient Creation → Automatic Link
1. Create a new Patient in `Nutrishift-Portal` (via Self-Service Portal activation, Reception Quick Create, Public Booking, or Conflict Resolution).
2. Confirm Portal clinical registration completes immediately and returns `patientId`.
3. Verify `patient_external_links` has a row `(tenant_id, patient_id, target_system='mdidiet')` with `sync_status = 'synced'` and non-null `external_id`.
4. Verify `MdiDiet` `customers` contains the matching customer under `target_tenant_id`, and `external_customer_links` links `(tenant_id, 'nutrishift_portal', patient_id)` → `customers.id`.

### Scenario 2: Linked Family Member Sharing Email / Phone (Collision Guard)
1. Add a linked family member (`custom_family_role = 'Child'`, `custom_primary_patient = PAT-001`) under the same `Customer` sharing the primary account email and mobile.
2. Verify `MdiDiet` creates a **second distinct `customers` row** and **second `external_customer_links` row** (`family_role = 'Child'`, `external_primary_entity_id = 'PAT-001'`), leaving the primary patient untouched.

### Scenario 3: Profile Edit Propagation & Idempotency
1. Update the patient's mobile number and city via `updatePortalProfile`.
2. Confirm `MdiDiet` updates the existing `customers` record in place (`created: false`).
3. Re-submit the exact same payload (`idempotency_key` / unchanged `payload_hash`) and confirm no duplicate customer or redundant HTTP call occurs.

### Scenario 4: Security & Resilience (Outage + Replay + Invalid Signature)
1. Send a request to `MdiDiet` `POST /api/integrations/nutrishift/customers` with an invalid signature or stale `X-Nutrishift-Timestamp` → expect HTTP `401` and zero DB changes.
2. Temporarily stop `MdiDiet`, create a patient in `Nutrishift-Portal` → confirm Portal patient creation succeeds and `patient_external_links` records `last_error`.
3. Restart `MdiDiet` and run `pnpm worker` or `retryPatientExternalSyncAction` → confirm the link transitions cleanly to `synced`.
