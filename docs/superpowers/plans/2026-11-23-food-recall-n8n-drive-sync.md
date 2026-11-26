# Food Recall n8n Workflow Enhancement & Google Drive Integration Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade n8n workflow `P5gd4Jt1QZMCPce2` ("Nutrishift - 72-Hour Food Recall Clinical Analysis Engine") to strictly adhere to the Nutrishift clinical recall rules (Tab 1 checklist, Tab 2 6-column Consolidated Action Matrix, 6-slot auto-fill) and automatically generate and save both a Google Document and a raw JSON file into Google Drive folder `1Twmd6uHwzIX6AbJWfwGtrnl94umxBWOT`.

**Architecture:** 
1. Enhance the JavaScript code node (`Validate & Build Two-Tab Report`) to guarantee 100% adherence to `schema.json`, auto-backfill missing meal slots, construct Tab 1 with the interactive clinic checklist (`### 6. ملاحظات للمتابعة في العيادة`), and construct Tab 2 with the 6-column Consolidated Action Matrix (`| الخلل المرصود | التصنيف | الدليل | الأهمية | البديل المقترح | التعليل الطبي |`).
2. Add native `n8n-nodes-base.googleDrive` v3 nodes using existing connected credentials (`Crevira-Google-Resources-manager-Clinet-accessTo-Crevira-Drive`, ID: `c22nkRczrvWNmrBI`) targeting folder `1Twmd6uHwzIX6AbJWfwGtrnl94umxBWOT`.
3. First Drive node creates an editable Google Doc (`convertToGoogleDocument: true`); second Drive node uploads the structured `.json` clinical archive.
4. Update `Respond to Webhook` to return the clinical analysis alongside the created Google Doc URL and Drive File ID.

**Tech Stack:** n8n Workflow Engine, JavaScript (ES6 in n8n Code Nodes), Google Drive API (OAuth2 via n8n), OpenAI GPT-4o, Python 3.13 (`validate_recall_analysis.py`).

**Spec:** Local Skill `72hour-food-recall-analysis` (`C:\Users\mahmoud\.gemini\config\skills\72hour-food-recall-analysis\SKILL.md`) and references (`clinical-report-formatting-guide.md`, `clinical-nutrition-rules.md`).

---

## Global Constraints
- Do not break existing webhook trigger path: `nutrishift-72h-food-recall-analysis`.
- Target Drive Folder ID must strictly be `"1Twmd6uHwzIX6AbJWfwGtrnl94umxBWOT"`.
- Every recorded day must contain all 6 standard clinical slots (`breakfast`, `snack_1`, `lunch`, `snack_2`, `dinner`, `snack_3`).
- Macro arithmetic must preserve Atwater 4-4-9 ($4\times P + 4\times C + 9\times F$).
- All clinical defects must map to the 6 valid categories and include severity badges (`HIGH`, `MODERATE`, `LOW`).

---

## Tasks

### Task 1: Update n8n Code Node (`Validate & Build Two-Tab Report`)
**Deliverable:** Upgraded JavaScript code that:
- Normalizes and audits all 3 days, ensuring missing slots are backfilled with `status: "unrecorded"`, `items: []`, and 0 macros.
- Calculates Atwater calories, meal totals, daily totals, overall averages, and macro percentage splits.
- Builds Tab 1 (Egyptian Arabic patient version):
  - 1. الخلاصة السريعة (Bottom Line)
  - 2. متوسط أرقامك
  - 3. ملخص الوجبات بالدبابيس (📌)
  - 4. أهم نقاط محتاجين نصلحها سوا
  - 5. بدائل عملية وسهلة (Nutrishift Swaps)
  - 6. ملاحظات للمتابعة في العيادة (Interactive checklist `* [ ]`)
- Builds Tab 2 (Formal Clinical Arabic clinician version):
  - 1. جدول مقارنة السعرات وتوزيع المغذيات الكبرى (Atwater 4-4-9)
  - 2. الاستنتاج السريري وخطة التدخل (Executive summary callout + **6-Column Consolidated Action Matrix Table**)
  - 3. تدقيق جودة البيانات وتنبيهات الأخصائي (`dietitian_review_flags`, missing portions, missing timestamps)
- Emits `readable_doc_title`, `json_file_title`, `readable_report_content` (HTML styled for Google Docs), and `clinical_analysis`.

Steps:
- [ ] Write the upgraded code logic in scratch script.
- [ ] Test with Execution #1198 payload to verify zero errors and check markdown output.
- [ ] Run `validate_recall_analysis.py` against the produced analysis to ensure 100% compliance.

---

### Task 2: Configure Google Drive Nodes in n8n
**Deliverable:** n8n node configurations for Google Drive:
- Node `Create Google Doc`:
  - Type: `n8n-nodes-base.googleDrive` v3
  - Operation: `createFromText`
  - Credentials: `googleDriveOAuth2Api` (`c22nkRczrvWNmrBI`)
  - Folder ID: `1Twmd6uHwzIX6AbJWfwGtrnl94umxBWOT`
  - Name: `={{ $json.readable_doc_title }}`
  - Content: `={{ $json.readable_report_content }}`
  - Options: `{ "convertToGoogleDocument": true }`
- Node `Upload JSON Archive`:
  - Type: `n8n-nodes-base.googleDrive` v3
  - Operation: `createFromText`
  - Credentials: `googleDriveOAuth2Api` (`c22nkRczrvWNmrBI`)
  - Folder ID: `1Twmd6uHwzIX6AbJWfwGtrnl94umxBWOT`
  - Name: `={{ $json.json_file_title }}`
  - Content: `={{ $json.clinical_json_str }}`
  - Options: `{ "convertToGoogleDocument": false }`

Steps:
- [ ] Construct the node JSON schemas according to n8n specifications.
- [ ] Chain the nodes in sequence after `Validate & Build Two-Tab Report`.

---

### Task 3: Assemble Workflow & Connect Response
**Deliverable:** Full workflow JSON wiring:
- Connect:
  `Validate & Build Two-Tab Report` -> `Create Google Doc` -> `Upload JSON Archive` -> `Respond to Webhook`.
- Update `Respond to Webhook` response body expression to include:
  ```json
  {
    "status": "success",
    "client_name": "...",
    "client_code": "...",
    "google_doc_id": "...",
    "google_doc_url": "https://docs.google.com/document/d/{{ $json.id }}/edit",
    "google_drive_json_file_id": "...",
    "google_drive_json_url": "https://drive.google.com/file/d/{{ $json.id }}/view",
    "clinical_analysis": { ... }
  }
  ```
- Remove or bypass the broken HTTP request node (`Dispatch to Nutrishift Portal`) that was throwing 404s.

Steps:
- [ ] Validate connection graph and schema via python test script.
- [ ] Deploy the updated workflow via `PUT https://n8n.mdibridge.com/api/v1/workflows/P5gd4Jt1QZMCPce2`.
- [ ] Verify workflow activation state.

---

### Task 4: End-to-End Verification
**Deliverable:** Live execution proving the workflow executes end-to-end and saves files to Drive.
- [ ] Trigger the workflow via webhook with a complete test payload.
- [ ] Confirm execution succeeds in n8n execution history.
- [ ] Confirm the Google Doc is created in folder `1Twmd6uHwzIX6AbJWfwGtrnl94umxBWOT`.
- [ ] Confirm the JSON archive is uploaded to folder `1Twmd6uHwzIX6AbJWfwGtrnl94umxBWOT`.
- [ ] Verify the clinical report content in the created Google Doc includes both Tab 1 and Tab 2 with the 6-column table.
