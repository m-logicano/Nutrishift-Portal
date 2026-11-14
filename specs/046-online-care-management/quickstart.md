# Quickstart: Online Care Management (`/admin/online-care`)

**Feature**: `046-online-care-management`  
**Date**: 2026-11-10  

---

## 1. Navigating to the Online Care Hub
* **URL**: `http://localhost:3000/admin/online-care`
* **Sidebar Menu**: `🌐 المتابعات الأونلاين (Online Care)`
* **Sub-views**:
  * `/admin/online-care/sessions` &rarr; جلسات الفيديو المباشرة (Telehealth Sessions)
  * `/admin/online-care/assessments` &rarr; تدقيق الاستبيانات (Assessment Form Audits)
  * `/admin/online-care/plans` &rarr; تسليم وتحديث الخطط (Meal Plan Updates)

---

## 2. Launching a Video Consultation
1. Navigate to `/admin/online-care/sessions`.
2. Inspect today's schedule of appointments marked with `custom_modality = 'Telehealth'`.
3. When it is time for the call, click the green **"الانضمام لمكالمة الفيديو"** button.
4. Google Meet launches in a new tab.
5. In the portal, click **"عرض التقييم الطبي"** to slide open the patient's latest Fillout assessment answers for live reference.

---

## 3. Simulating a Fillout Assessment Submission
Send a test HTTP POST to `/api/webhooks/assessments`:

```bash
curl -X POST http://localhost:3000/api/webhooks/assessments \
  -H "Content-Type: application/json" \
  -H "x-fillout-token: YOUR_SECRET_TOKEN" \
  -d '{
    "submissionId": "sub_test_001",
    "formId": "evu5SnvQzaus",
    "formName": "1 -Primary assessment survey",
    "submittedAt": "2026-11-10T23:00:00Z",
    "urlParameters": {
      "phone": "01012345678",
      "patient_id": "PAT-0001"
    },
    "questions": [
      { "id": "juFLKPhHPwitQcn4PWtEFm", "name": "الوزن الحالي (كجم)", "type": "NumberInput", "value": 84 },
      { "id": "kv37", "name": "طولك كام سنتي متر ؟", "type": "NumberInput", "value": 174 },
      { "id": "q_meds", "name": "ماشي على أي أدوية او علاج مزمن ؟", "type": "MultipleChoice", "value": "لا" }
    ]
  }'
```

Verify in console / ERPNext:
- `Patient Assessment` record created.
- `Vital Signs` updated with weight=84, height=174, BMI=27.7.
- Log indicates Google Sheets row appended.
