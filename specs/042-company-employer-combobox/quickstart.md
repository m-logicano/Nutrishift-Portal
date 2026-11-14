# Quickstart Validation Guide: Multi-Locale Companies, Combobox & Settings CRUD (Feature 042)

**Branch**: `042-company-employer-combobox`  
**Date**: 2026-11-08  
**Status**: Ready for Verification  

---

## 1. Automated Test Commands

```bash
# Run unit tests for multi-locale catalogs, normalization, and filtering
pnpm test test/company-combobox.test.ts

# Run integration tests for settings CRUD and patient dialog
pnpm test test/company-settings-crud.test.ts

# Full verification gate
pnpm lint && pnpm type-check && pnpm test
```

---

## 2. End-to-End Validation Scenarios

### Scenario 1: Multi-Locale Country Awareness (EG vs SA)
1. Open `QuickPatientCreateDialog` (تسجيل مريض جديد).
2. Enter a Saudi mobile number (`+966 50 123 4567`).
3. Expand Section 3 and focus **"جهة العمل / الشركة التابع لها"**.
4. **Expected Outcome**:
   - The dropdown defaults to Saudi employers (e.g. *أرامكو السعودية*, *سابك*, *الاتصالات السعودية STC*, *مصرف الراجحي*).
5. Switch phone country to Egypt (`+20 10 1234 5678`).
6. **Expected Outcome**:
   - The dropdown updates to default to Egyptian employers (e.g. *فودافون مصر*, *البنك الأهلي المصري*, *بتروجت*).

### Scenario 2: Arabic Normalization & Multinational Search
1. Type `ارامكو` (without hamza).
2. **Expected Outcome**: *أرامكو السعودية (Saudi Aramco)* matches.
3. Type `unilever` or `يونيليفر`.
4. **Expected Outcome**: *يونيليفر مشرق (Unilever Mashreq)* matches with multinational badge `[عالمي]`.

### Scenario 3: Branch Selection
1. Select *فودافون مصر (Vodafone Egypt)*.
2. An optional branch bar appears with chips: `[القرية الذكية]`, `[المعادي]`, `[الإسكندرية]`.
3. Click `القرية الذكية`.
4. **Expected Outcome**: The field value updates to `"فودافون مصر - القرية الذكية"`.

### Scenario 4: Quick Create from Input
1. Type a new company name: `شركة الرياض للتقنية`.
2. Click `+ إضافة "شركة الرياض للتقنية" كجهة عمل جديدة`.
3. **Expected Outcome**: Company is selected and added to custom companies list.

### Scenario 5: Settings CRUD Management (`/admin/settings/companies`)
1. Navigate to `/admin/settings/companies`.
2. Verify tab filters: `الكل`, `مصر 🇪🇬`, `السعودية 🇸🇦`, `عالمي 🌐`.
3. Click **"إضافة جهة عمل جديدة"**; enter:
   - Name Arabic: `شركة البحر الأحمر للطاقة`
   - Name English: `Red Sea Energy Co`
   - Country: `Saudi Arabia (SA)`
   - Sector: `Petroleum & Energy`
   - Branches: `فرع جدة`, `فرع ينبع`
4. Submit form.
5. **Expected Outcome**: Company appears in the table with 2 branches and is immediately selectable in `QuickPatientCreateDialog`.
6. Click **Edit** to modify details, or **Delete** to deactivate a custom company.
