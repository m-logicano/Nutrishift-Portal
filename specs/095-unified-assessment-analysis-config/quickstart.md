# Quickstart & Validation Guide: Feature 095

**Feature**: `095-unified-assessment-analysis-config`  
**Date**: 2026-11-26

---

## 1. Prerequisites

- MariaDB running (`MARIADB_*` in `.env.local`) and migration `050-retire-internal-intake-and-sync-analysis-configs.sql` applied.
- `.env.local` configured with `N8N_WEBHOOK_BASE_URL=https://n8n.mdibridge.com/webhook`, `N8N_WEBHOOK_SECRET`, and `LOCAL_NGROK_URL`.
- Google Drive folders created under `Readable-Form-Reponse` (`1GYovA23YX_5zEU53w8_xFziksMJXv792`) and n8n workflows `evkfiHKYKTjIiSkk`, `P5gd4Jt1QZMCPce2`, and the active `aevNFNY2Gcus` workflow live on `n8n.mdibridge.com`.

---

## 2. End-to-End Validation Scenarios

### Scenario 1: Retired Internal Form & Canonical 3-Form Catalog
1. Query `SELECT form_id, is_active FROM assessment_forms ORDER BY sort_order;`.
2. **Expected**: Exactly 3 rows (`evu5SnvQzaus`, `nutrishift-food-recall-72h`, `aevNFNY2Gcus`), zero rows for `nutrishift-internal-intake`, each containing `form_schema_json.analysisConfig`.

### Scenario 2: Live 72h Food Recall Canonical Analysis (`6e10913c-5487-4648-9538-46a797cf56fa`)
1. Trigger `P5gd4Jt1QZMCPce2` webhook against `6e10913c-5487-4648-9538-46a797cf56fa`.
2. Open `/admin/online-care/assessments/6e10913c-5487-4648-9538-46a797cf56fa`.
3. **Expected**:
   - `FoodRecallTelemetryBanner` displays calorie/macro telemetry.
   - 4 section cards render (`day_1_recall`, `day_2_recall`, `day_3_recall`, `daily_indicators_notes`).
   - Each card renders structured `Pros / Cons / Suggested Actions` with working numbered hover chips and `aiAnalysisMeta.validationDefects` is empty (`[]`).

### Scenario 3: Live 3-Symptoms Screening (`aevNFNY2Gcus`)
1. Submit synthetic 5-step `aevNFNY2Gcus` payload matching live Fillout schema (`personal_and_complaint`, `anemia_symptoms`, `musculoskeletal_symptoms`, `gi_colon_health`, `kidney_urinary_health`).
2. **Expected**:
   - Outbound dispatch resolves `analysisConfig.webhookPath` (`nutrishift-3-symptoms-ai-analysis`) and triggers active n8n workflow.
   - Dedicated Google Doc + JSON file created under `3-symptoms-complaint-G_Docs-Ai-Analysed`.
   - `sections.chiefComplaints` populates for Patient Dossier pinning, while all 5 cards render cleanly with hoverable numbered references and clinician CRUD editing.

### Scenario 4: Defect Detection & Concurrency Safety
1. Send an inbound `POST /api/webhooks/assessments/ai-analysis` test request containing an unknown `sectionId` and a hallucinated `fieldId`.
2. **Expected**: Invalid `fieldId` stripped, `aiAnalysisMeta.validationDefects` records `UNKNOWN_SECTION` / `INVALID_FIELD_REF`, and existing `doctorSectionNotes` remain intact.

---

## 3. Automated Verification Gate

```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
