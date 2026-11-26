# Quickstart & Validation Guide: 087-food-recall-google-form-portal-integration

## Prerequisites

- Node.js 20+ & pnpm
- Running MariaDB instance on `127.0.0.1:3307` (`nutrishift-portal`)

---

## 1. Setup & Migration Execution

Apply the new database migration to ensure the live database catalog is updated:

```bash
# Verify connection and apply migration 040
pnpm db:migrate
```

Or execute directly via MySQL/MariaDB:
```sql
-- Migration 040 validation query:
SELECT form_id, platform, base_url, url_params_json FROM assessment_forms WHERE form_id = 'nutrishift-food-recall-72h';
SELECT id, form_id, assignment_mode, priority, is_active FROM assessment_assignment_rules WHERE form_id = 'nutrishift-food-recall-72h';
```

Expected output:
- `platform`: `google_forms`
- `base_url`: `https://docs.google.com/forms/d/e/1FAIpQLSdtLkQHqwsoDzsrWTx7SzO-R3wCzPOPcVvlJfdZF7kUAfY9MA/viewform`
- `assignment_mode`: `auto_attach_manual_send`
- `is_active`: `1`

---

## 2. Automated Test Verification

Run targeted test suites to verify rule evaluation and Google Forms URL generation:

```bash
# 1. Test URL builder with Google Forms entry ID parameters
pnpm vitest run src/lib/assessments/__tests__/build-url.test.ts

# 2. Test rule resolver service resolving multiple forms with auto_attach_manual_send
pnpm vitest run src/modules/assessments/application/__tests__/rule-resolver.service.test.ts

# 3. Test appointment booking dispatch integration
pnpm vitest run src/modules/appointments/application/__tests__/book-appointment-dispatch.test.ts
```

---

## 3. Manual UI Verification Scenario

1. Log into the portal admin desk: `http://localhost:3001/admin/reception`.
2. Select any registered patient (or quick-create one).
3. Book an appointment.
4. Open the created appointment details modal and navigate to the **Assessments** tab.
5. **Verify**:
   - Both the primary medical assessment and the **72-Hour Food Recall** form appear in the list.
   - The 72-Hour Food Recall status is **"قيد الانتظار" (Pending)**.
   - The WhatsApp message was **not** automatically fired.
   - Clicking **"نسخ الرابط" (Copy Link)** or inspecting the link reveals the prefilled Google Forms URL with `entry.1c90b87f` (Patient Name), `entry.33728e0c` (Patient Phone), and `entry.25e2f1d5` (Patient ID).
6. Click **"إرسال الرابط" (Send Link)**.
   - Verify the link is queued to the communications outbox and the UI status transitions to "تم الإرسال" (Sent).
