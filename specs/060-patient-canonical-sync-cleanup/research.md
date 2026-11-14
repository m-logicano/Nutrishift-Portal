# Phase 0 Research: Patient Custom Fields, Fail-Loud Sync & Beta Cleanup Strategy

**Feature**: `060-patient-canonical-sync-cleanup`
**Date**: 2026-11-12

---

## R1 — Live ERPNext `Patient` Custom Field Audit (Path A Analysis)

### Findings from Live ERPNext (`https://erpn.nutri-shift.com`)
Querying `GET /api/resource/Custom Field?filters=[["dt","=","Patient"]]` confirmed that **only one** Custom Field currently exists on `Patient`:
- `Patient-stripe_customer_id` (`Data`, `insert_after: "email"`).

Meanwhile, a full codebase scan of `src/` shows four fields queried or written on `Patient` that currently do not exist on ERPNext:

| Fieldname | Queried in List/Filter API? | Written / Single-GET Read? | Live HTTP Result in List Query | Impact Currently |
|---|---|---|---|---|
| `primary_healthcare_practitioner` | `src/lib/erpnext/services.ts:105` | `PatientDocSchema` (`types.ts:34`, unused) | `417 DataError: Field not permitted in query` | Breaks customer-to-patient lookup in `resolvePatientByIdentifier`; caused `mdi bridge - 1` and `Mahmoud Mostafa - 1/-2/-3` duplicates |
| `custom_subscription_tier` | `patient-directory.ts:40` (filter), `erpnext-patient.gateway.ts:35,55` | `subscription-override.ts:49`, `trial.ts:20`, `erpnext-login.ts:141`, `services.ts:818`, UI badges | `417 DataError: Field not permitted in query` | Breaks directory tier filter, gateway queries, tier overrides (silently dropped on PUT), and always defaults to `'free'` |
| `custom_family_role` | `patient-directory.ts:198`, `erpnext-patient.gateway.ts:35,55` | `admin.ts:360`, `services.ts:753`, `register-patient-profile.action.ts:43`, `resolve-patient-identity.ts` | `417 DataError: Field not permitted in query` | Completely breaks `searchFamilyAccounts` and phone/customer patient resolution |
| `custom_primary_patient` | `patient-directory.ts:199`, `erpnext-patient.gateway.ts:35,55` | `admin.ts:361`, `services.ts:754`, `register-patient-profile.action.ts:44`, `resolve-patient-identity.ts` | `417 DataError: Field not permitted in query` | Completely breaks dependent/family tree linking |
| `custom_trial_redeemed_at` | `trial.ts:20` (single-doc `?fields=` works, ignored by Frappe `get_doc`) | `trial.ts:54` (`PUT` payload) | Ignored in single-doc GET; silently dropped by ERPNext on `PUT` | Free trial redemption never persists in ERPNext |

Notice also that `scripts/erpnext/install-assessment-fixtures.ts` already defined `custom_family_role` and `custom_primary_patient` on `Patient`, but:
1. It omitted `custom_subscription_tier` and `custom_trial_redeemed_at`,
2. It relied on Next.js `@/` path aliases (`tsx`/Node execution friction) and caught errors with `console.warn` instead of `--dry-run`/`--execute`/`--verify`, and
3. It was never applied against live ERPNext.

### Decision
- **Decision**: Follow **Path A** via a standard plain-Node idempotent setup script `scripts/erpnext-finance/07-setup-patient-custom-fields.js` (matching `04-`, `05-`, `06-` in `scripts/erpnext-finance/` and wired into `setup-all.js`), creating `custom_subscription_tier`, `custom_family_role`, `custom_primary_patient`, and `custom_trial_redeemed_at` as standard ERPNext `Custom Field` records on `Patient`. Remove dead `primary_healthcare_practitioner` from `services.ts:105` (no UI/domain logic uses it and keeping an unused standard-looking field out of queries avoids confusion).
- **Rationale**: Strictly complies with Constitution Principle IV (**Non-Destructive External Integration** — `custom_*` Custom Fields only, zero core DocType schema or Property Setter mutations) while restoring full functionality to Portal auth, tier gating, directory search/filter, family linking, and trial tracking.
- **Additional Bug Found in Audit**: `src/modules/subscriptions/trial.ts:54` passes `new Date().toISOString()` to `custom_trial_redeemed_at`. If provisioned as ERPNext `Datetime`, MariaDB rejects ISO-8601 `'T'`/`'Z'` per Constitution MariaDB invariants, so `consumeTrial()` must format via clinic/MariaDB `YYYY-MM-DD HH:mm:ss`. Also `services.ts:92,105` and `patient-directory.ts:43-55` omitted `custom_subscription_tier` from `fields=[...]`, which caused Portal login/sync/directory to read `undefined` -> Zod `'free'` even when the field exists. Both will be included in the fix.

---

## R2 — Silent Fallbacks & Query Semantics (`resolvePatientByIdentifier`, Gateway, Directory)

### Audit of Error Handling Across Patient Lookups
1. `resolvePatientByIdentifier` (`src/lib/erpnext/services.ts:68-118`):
   - Wraps the entire Customer-lookup + Patient-lookup sequence in a single `try/catch` that returns `{ customer: null, patient: null }` on any exception.
   - Effect: Whenever ERPNext returns HTTP 417, 401/403, 500, or a network error, callers (`syncMemberWithERPNext`, `loginWithERPNext`, `bookAppointmentAction`) treat it identically to "record does not exist", leading `syncMemberWithERPNext` to create duplicate `Customer`/`Patient` pairs (`mdi bridge - 1`, `Mahmoud Mostafa - 1/-2/-3`).
   - Also, `syncMemberWithERPNext` (`services.ts:698`) calls `resolvePatientByIdentifier(cleanEmail)` **without** `{ skipCache: true }`, risking 60-second Next.js cache misses immediately after registration/sync.
   - Also, when a `Customer` has multiple family `Patient` records, `patRes[0]` picks arbitrarily without matching `email` or `custom_family_role === 'Primary Account Holder'` or ordering by `creation asc`.
2. `ERPNextPatientGateway` (`src/modules/patients/infrastructure/erpnext-patient.gateway.ts`):
   - `findPatientByCode` (lines 21-23): catches **all** errors (including 500 or Zod error) and returns `null`, rather than returning `null` only on `ERPNextApiError` with `status === 404` and re-throwing unexpected errors.
   - `findPatientsByCustomer` (lines 40-43) and `findPatientsByPhone` (lines 60-63): catch all errors and return `[]`.
3. `src/modules/admin/patient-directory.ts`:
   - `listPatients` (lines 82-85), `searchPatients` (lines 145-148, 168-171), `searchFamilyAccounts` (lines 252-254, 266-269): catch all errors and return `[]`. (Note: `total` count `frappe.client.get_count` catch fallback at line 99 also silently hides filter errors like HTTP 417.)
4. `src/modules/subscriptions/trial.ts:36-39`:
   - `isTrialEligible` catches all errors and returns `false`.

### Decision
- **Decision**:
  - In `resolvePatientByIdentifier`: Remove the top-level silent `catch`; let all ERPNext API/validation errors propagate loudly. Pass `order_by=creation asc` on Customer->Patient lookup and deterministically prefer an exact email match or `Primary Account Holder` over dependents when `patRes.length > 1`.
  - In `syncMemberWithERPNext`: Pass `{ skipCache: true }` to `resolvePatientByIdentifier(cleanEmail, { skipCache: true })`, and only fallback-retry lookup on genuine ERPNext `409 Conflict` / duplicate collision (not arbitrary errors).
  - In `ERPNextPatientGateway`: `findPatientByCode` returns `null` only when `err instanceof ERPNextApiError && err.status === 404`; all other errors (plus `findPatientsByCustomer` and `findPatientsByPhone` errors) re-throw loudly with context.
  - In `patient-directory.ts`: Re-throw errors from `listPatients`, `searchPatients`, `searchFamilyAccounts`, and `get_count` (note `/admin/patients/page.tsx` is a Server Component wrapped by Next.js error boundary) so any ERPNext schema/query mismatch surfaces visibly instead of showing an empty clinic roster.
- **Rationale**: Directly enforces Constitution Principle I (**Fail Loud — Never Silent Fallbacks**).
- **Risk & Caller Check**:
  - `loginWithERPNext` (`src/lib/auth/erpnext-login.ts:88`) has an outer auth boundary catch that logs critically and returns `null`; propagating from `resolvePatientByIdentifier` prevents falsely authenticating against mismatched customer data and logs the real root cause.
  - `syncGoogleUserToERPAndGhost` (`src/lib/auth/google-sync.ts`) and `createWalkInPatientAction` (`src/actions/admin.ts`) surface thrown errors instead of creating `- 1` duplicates.
  - `resolvePatientIdentity` (`src/modules/patients/application/resolve-patient-identity.ts`) uses `ERPNextPatientGateway`; throwing ensures unverified API states never silently become `CONFLICT_UNREGISTERED`.

---

## R3 — Beta Cleanup Strategy: Delete-with-Related-Data & Clean Recreate vs. In-Place Rename

The user explicitly asked:
> *"Rename legacy Patients to canonical `PAT-2026-XXXXX` series — why not delete them with all related data and recreate cleanly (system still beta and no production important data)"*

We evaluated both approaches against the live ERPNext state audited on `2026-11-12`:

### Live Inventory Snapshot (14 Total `Patient` Records)
1. **Canonical (`PAT-2026-*`, KEEP UNTOUCHED — 2 records)**:
   - `PAT-2026-00001` (`سملى سيد`, `201012866559@portal.nutri-shift.com`, appt `HLC-APP-2026-00039`/`00041`, invoice `ACC-SINV-2026-00026`, pay `ACC-PAY-2026-00026`, address `سملى سيد - Home-Personal`)
   - `PAT-2026-00002` (`elhedya site`, `elhedya.team@gmail.com`, appts `HLC-APP-2026-00036`/`00037`/`00042`, invoices `ACC-SINV-2026-00023`/`00024`, pays `ACC-PAY-2026-00023`/`00024`)
2. **True Unused Oct 24 Orphan & Empty Customer Duplicates (PURGE — no financial/clinical links)**:
   - `Patient/mdi bridge` + `Contact/mdi bridge-mdi bridge` + `Customer/mdi bridge` (`0` appts, `0` invoices, `0` payments, `0` vitals, `0` files, `user: null`).
   - Empty duplicate `Customer` + `Contact` shells: `Mahmoud Mostafa - 2`, `Mahmoud Mostafa - 3` (`0` patients, `0` invoices, `0` payments).
3. **Pure Beta Test/Seed Junk Patients (PURGE, do not recreate)**:
   - `Jane Doe Test` (Sep 23) + `Customer/Jane Doe Test - 1` (no user, 0 appts/invoices)
   - `Test Sync User` (Oct 23) + `Customer/Test Sync User` + `Vital Signs` `HLC-VTS-2026-00001..3` (no user, 0 appts/invoices)
   - `test` (Oct 25, `test@example.com`) + `Customer/test` (no user, 0 appts/invoices)
   - `Amr` (Oct 27, `amrsaiedelkomy@gmail.com`, no `User` record, 0 appts/invoices)
   - `قناة ريزاتا - Rizata channel` (Oct 27, `klboba.team@gmail.com`, no `User` record, 0 appts/invoices)
   - `mahmoud food` (Oct 28, `foodwithmahmoud@gmail.com`, no `User` record, 0 appts, 2 cancelled invoices `ACC-SINV-2026-00008`/`00010` + cancelled payments `ACC-PAY-2026-00008`/`00010`)
4. **Active Beta Users on Legacy IDs (DELETE-WITH-RELATED-DATA + CLEAN RECREATE -> `PAT-2026-XXXXX`)**:
   - `mdi bridge - 1` (`mdibridge1@gmail.com`, `User/mdibridge1@gmail.com` Roles: `[Patient, Customer]`, `Customer/mdi bridge - 1`, `Contact/mdi bridge-mdi bridge - 1`, Appts `HLC-APP-2026-00038` [`No Show`] & `00043` [`Checked In` `2026-11-12`], Invoices `ACC-SINV-2026-00011`/`00012` [Cancelled], `00025`/`00028` [Paid], Pays `ACC-PAY-2026-00011`/`00012` [Cancelled], `00025`/`00028` [Submitted])
   - `Mariam Hassan` (`mariam.hassan.test@nutri-shift.com`, `User/mariam.hassan.test@nutri-shift.com`, Mobile `+201099887766`, Appts `00034`/`00035`/`00040`, Invoices `00006`, `00013`–`00017`, `00019`–`00020` [Cancelled], `00021`, `00022`, `00027` [Paid], corresponding Payments)
   - `Mahmoud Mostafa` + `Mahmoud Mostafa - 1` (`mahmoud.mostafa20132013@gmail.com`, `User/mahmoud.mostafa20132013@gmail.com`, `Customer/Mahmoud Mostafa` & `- 1`, Vitals `HLC-VTS-2026-00004`/`00005` on `Mahmoud Mostafa`, Cancelled Invoices `00009`/`00018` + Payments on `Mahmoud Mostafa - 1`)
   - `محمود مصطفى` (`0101286655@portal.nutri-shift.com`, Mobile `0101286655`, `Customer/محمود مصطفى`, Appt `00044`, Invoice `00029` [Paid], Pay `00029` [Submitted]). **CRITICAL**: `User/0101286655@portal.nutri-shift.com` is ALSO the `user_id` of `Healthcare Practitioner/Mahmoud Mostafa`!

### Comparison: Delete + Clean Recreate vs. Rename in Place

| Dimension | Rename In Place (`rename_doc`) | Delete Related Data + Clean Recreate |
|---|---|---|
| `PAT-.YYYY.-` counter consistency (`tabSeries`) | **Manual risk**: `rename_doc` does NOT advance `tabSeries` automatically; next portal signup could collide on `PAT-2026-00003` unless `tabSeries` is updated manually. | **Automatic & exact**: Recreating `Patient` via `POST /api/resource/Patient` increments ERPNext's `PAT-.YYYY.-` series natively (`00003`, `00004`, `00005`, `00006`). |
| Customer `- 1` suffix cleanup | Requires extra orphan deletion + `Customer` rename (`mdi bridge - 1` -> `mdi bridge`) + `Contact` rename. | Recreates `Customer/mdi bridge` and `Contact/mdi bridge-mdi bridge` cleanly with **zero `- 1` suffix**. |
| Cancelled invoices / No-Show test clutter | Leaves all 15+ cancelled invoices and old test appointments in the ledger. | Removes dead test transactions completely; clean slate for beta testing. |
| ERPNext Deletion Mechanics (discovered in live `Accounts Settings`) | Simple rename call. | **Must handle `Accounts Settings.delete_linked_ledger_entries = 0`**: ERPNext blocks deleting cancelled `Sales Invoice`/`Payment Entry` that posted GL Entries unless `delete_linked_ledger_entries` is temporarily enabled (`1`) and restored (`0`) in `finally`, AND submitted (`docstatus = 1`) docs are cancelled in order `Payment Entry` -> `Sales Invoice` before deletion. Also `Patient Appointment` links must be cleared/deleted before `Patient` / `Sales Invoice` if linked. |
| Active `User` credentials impact | Preserved automatically. | **Crucial distinction**: Preserving `User` documents (instead of deleting `User`) preserves logins/passwords **AND** protects `Healthcare Practitioner/Mahmoud Mostafa` (`0101286655@portal.nutri-shift.com`). Wait: when `POST /api/resource/Patient` creates a new Patient with `email: existingUser.email`, `Patient` automatically links `user_id = existingUser.email` without failing on duplicate User! |

### Decision: Delete Legacy Patient + Related Clinical/Financial Docs & Cleanly Recreate Under `PAT-2026-XXXXX` (While Preserving Active `User` Accounts & Canonical `PAT-2026-00001`/`00002`)

- **Why this wins**:
  1. Gives **true** `PAT-2026-00003+` canonical IDs generated by ERPNext's own `Naming Series` (zero `tabSeries` drift).
  2. Eliminates **all** `- 1` / `- 2` / `- 3` duplicate `Customer`, `Contact`, and `Patient` records and purges dead cancelled test invoices/appointments.
  3. By **preserving existing active portal `User` records** (`mdibridge1@gmail.com`, `mahmoud.mostafa20132013@gmail.com`, `mariam.hassan.test@nutri-shift.com`, `0101286655@portal.nutri-shift.com`), neither password logins nor `Healthcare Practitioner/Mahmoud Mostafa` are disrupted, AND recreating `Customer` + `Patient` attaches `user_id` cleanly to the existing `User`!
  4. Non-patient beta test contacts (`Customer/Mahmoud Mostafa-1` with no patient? We leave unlinked admin/staff Contacts `nutri shift`, `Nada Ahmed` untouched, and clean up only Patient cohorts listed in the cleanup contract).

*(Note: Live ERPNext should be verified right before `--execute` by querying live docs via the cleanup script in `--dry-run` mode so any newly created test docs since audit are captured dynamically.)*
