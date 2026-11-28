# Research: Feature 095 (`analysisConfig` & Multi-Form Parity)

**Feature**: `095-unified-assessment-analysis-config`  
**Date**: 2026-11-26

---

## 1. Architectural Decisions

### Decision 1: Store `analysisConfig` & Per-Section `analysisGuidance` Inside `assessment_forms.form_schema_json` (Approach A)
- **Rationale**: Keeping clinical analysis routing (`webhookPath` / `webhookUrl`), overlay mode (`telemetryBanner`), validation strictness (`strictValidation`), and per-section `analysisGuidanceAr/En` inside the existing versioned `form_schema_json` JSON column avoids table joins, keeps section IDs and field IDs coupled atomically in one document, and makes Admin Form Settings (`/admin/settings/assessments/forms`) immediately extensible without extra CRUD tables.
- **Alternatives Considered**: Separate `assessment_analysis_schemas` SQL table (Approach B) — rejected because it splits section/field IDs across two tables and invites schema drift.

### Decision 2: Store Relative `webhookPath` or `webhookUrl` Instead of Hardcoded Env Var Enums
- **Rationale**: Storing `workflowEnvKey: z.enum(['N8N_...'])` in DB JSON violates Rule 10 (Stringly-Typed Extensibility Illusion) and still requires TypeScript deployments whenever a new form is registered. Using relative `webhookPath` (resolved against `process.env.N8N_WEBHOOK_BASE_URL`, fallback `https://n8n.mdibridge.com/webhook` or `ASSESSMENT_CONFIG.aiWebhook`) or explicit `webhookUrl` in `analysisConfig` makes dispatch genuinely DB-driven, while still allowing optional env overrides (`N8N_WEBHOOK_URL_OVERRIDES`).
- **Alternatives Considered**: Env-key enum on `FormAnalysisConfigSchema` — rejected during `/using-superpowers` brainstorming audit.

### Decision 3: Dual-Output Adapters (Canonical Sections + Preserved Domain Overlays)
- **Rationale**: Downstream auditing identified active consumers reading `sections.chiefComplaints` ([PatientSymptomsView.tsx](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/patients/symptoms/PatientSymptomsView.tsx), [PatientSymptomsDocumentModal.tsx](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/patients/symptoms/PatientSymptomsDocumentModal.tsx), [pin-patient-symptoms.action.ts](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/assessments/application/pin-patient-symptoms.action.ts), [erpnext-assessment-sync.projector.ts](file:///c:/wamp64/www/Nutrishift-Portal/src/modules/assessments/infrastructure/sync/erpnext-assessment-sync.projector.ts)) and `sections.foodRecallAnalysis` ([FoodRecallTelemetryBanner.tsx](file:///c:/wamp64/www/Nutrishift-Portal/src/components/admin/assessments/FoodRecallTelemetryBanner.tsx)). Updating both adapters to write schema-aligned sections **plus** these domain overlays preserves zero-regression compatibility across Patient Dossier & ERPNext while eliminating UI unpacking hacks.

### Decision 4: Remove `synthesizeFoodRecallSections` & `buildRecallDayFallbackAnalysis` Once `P5gd4Jt1QZMCPce2` Emits Canonical `sections`
- **Rationale**: Generating UI `highlights`/`recommendations` in TypeScript was a temporary shim before `P5gd4Jt1QZMCPce2` supported canonical `sections` with `pros` / `cons` / `suggestedActions` + `fieldIds`. Upgrading `P5gd4Jt1QZMCPce2` directly unifies all 3 workflows on one contract and lets inbound validation flag any missing/invalid sections or field refs.

### Decision 5: CAS Optimistic Lock Retry + `executionId` Idempotency in `mergeSectionAiAnalysis`
- **Rationale**: `mergeSectionAiAnalysis` previously issued an unlocked `UPDATE ... WHERE id = ?`, creating a lost-update race with `saveAssessmentSectionDoctorNoteAction` and `saveAssessmentSectionAiAnalysisAction`. Using bounded CAS retries (`WHERE id = ? AND version = ?`), preserving clinician-edited sections (`doctorSectionNotes` and `model?.startsWith('edited-by:')`), and skipping duplicate `executionId` deliveries satisfies Constitution Principle VI & Anti-Pattern #005.

---

## 2. Live External Schema Ground Truth

### 2.1 Google Form `1ly3BoekCJ9OmoGIP6yIbAsJVxkYAqrOauy4-y77s02w` (`nutrishift-food-recall-72h`)
Verified via `google-forms:get_form` (`nutrishift1@gmail.com`):
1. `الاسم بالكامل` (Required)
2. `رقم الهاتف` (Required)
3. `كود العميل (إن وجد)`
4. `البريد الإلكتروني`
5. `🗓️ اليوم الأول - احكي لنا أكلت وشربت إيه بالتفصيل` (PARAGRAPH, Required)
6. `🗓️ اليوم الثاني - احكي لنا أكلت وشربت إيه بالتفصيل` (PARAGRAPH, Required)
7. `🗓️ اليوم الثالث - احكي لنا أكلت وشربت إيه بالتفصيل` (PARAGRAPH, Required)
8. `متوسط شرب المية على مدار اليوم تقريباً` (RADIO, Required — 4 options)
9. `هل الأيام دي بتعكس نمط أكلك الطبيعي المعتاد؟` (RADIO, Required — 4 options)
10. `هل بتعاني من أي أعراض هضمية متكررة أو حساسية من أكلات معينة؟` (PARAGRAPH)
11. `أكلات أو مشروبات مش بتحبها وعاوز تستبعدها تماماً من خطتك الجاية` (PARAGRAPH)
12. `أي ملاحظة أو استفسار إضافي حابب توصله لأخصائي التغذية بتاعك؟` (PARAGRAPH)

### 2.2 Fillout `aevNFNY2Gcus` (`3-symtoms diesease screening form-EG`)
Verified live across all 5 form steps via headless browser (never submitted):
1. Step 1 (`📋 البيانات الشخصية - و شكوى المريض`): `الكود`, `الاسم`, `البريد الإلكتروني` (*), `رقم الهاتف`, `ما هي الشكوى الرئيسية؟` (textarea)
2. Step 2 (`1- أعراض الأنيميا`): `هل بتحس بأي عرض من أعراض الأنيميا دي؟` (checkbox: `هبوط`, `دوخة`, `نهجان`, `سقوط شعر`, `لا يوجد`)
3. Step 3 (`2- صحة العضلات والعظام`): `هل بتحس بأي وجع أو شد في عضلاتك أو عظامك؟` (checkbox: `وجع في العضلات`, `وجع في العظام`, `شد عضلي`, `ألم عام`, `لا يوجد`)
4. Step 4 (`3- صحة الجهاز الهضمي والقولون`):
   - `هل بتشتكي من أي مشاكل أو تعب في جهازك الهضمي؟` (`نعم` / `لا`)
   - Conditional when `نعم`: `علم على كل الأعراض اللي بتحس بيها:` (`حاجة سريعة لدخول الحمام بعد الأكل مباشرة`, `مغص`, `ألم فوق المعدة`, `إمساك`, `إسهال`, `القولون العصبي`), `هل بيجيلك مغص أو تقلصات بعد الأكل؟` (`نعم` / `لا`), `هل بتحس برغبة ملحة ومفاجئة لدخول الحمام؟` (`نعم` / `لا`)
5. Step 5 (`4- صحة الكلى والمسالك البولية`):
   - `هل بتشتكي من أي مشاكل أو أعراض في البول؟` (`نعم` / `لا`)
   - `لون البول المعتاد عندك أغلب الوقت:` (7 select stages)
   - `هل بتحس بحرقان أو ألم أثناء التبول؟` (`نعم` / `لا`)

### 2.3 Google Drive Hierarchy (`Readable-Form-Reponse`: `1GYovA23YX_5zEU53w8_xFziksMJXv792`)
- `1-primary-assessment-G_Docs-Ai-Analysed` (`1GRB11rwJb8dSJkobKkQK3F5seD_h13iB`) — live
- `2-72-h-food-recall-G_Docs-Ai-Analysed` (`1VUH-viHmg35pG3sSfUSF-PulGIL3wYpa`) — live (`1Twmd6uHwzIX6AbJWfwGtrnl94umxBWOT` Docs, `1DtgF9u6xswZ_f9SkOIGL4pErgASTiGfs` JSON)
- Missing dedicated AI output folder for Symptoms → create `3-symptoms-complaint-G_Docs-Ai-Analysed` with Docs & JSON subfolders.
