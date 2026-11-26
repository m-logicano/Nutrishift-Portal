# Quickstart Validation Guide: 25% Proposed Actions Column in Medical Cards

**Feature**: `084-medical-actions-column`  
**Date**: 2026-11-19  

---

## 1. Prerequisites

- Development server running: `pnpm dev`
- MariaDB and Redis operational
- Logged in to Admin Portal as staff/clinician (`admin@nutrishift.app` or dietitian role)

---

## 2. Automated Test Verification

Run targeted unit and integration tests:

```bash
# 1. Run PatientFullDossierCards test suite
pnpm test PatientFullDossierCards

# 2. Run SectionProposedActionsColumn test suite
pnpm test SectionProposedActionsColumn

# 3. Run Clinical Action Evaluation test suite
pnpm test evaluate-clinical-actions

# 4. Run full type-check
pnpm type-check

# 5. Run linter
pnpm lint
```

Expected Outcome: All tests green with 0 errors.

---

## 3. Manual Consultation Scenario Walkthrough

### Scenario A: Eating Behavior Trigger (Early Postprandial Hunger)
1. Open any patient with `custom_early_hunger_flag = 1` or `earlyHunger: 'yes'` (e.g. `/admin/patients/PAT-100`).
2. Click on the child tab **البيانات الطبية** (Medical Data).
3. Scroll to **سلوكيات ونمط تناول الطعام** (Eating Behavior).
4. Verify the 75% data column shows:
   - Early Hunger: "نعم - يعاني من جوع سريع متكرر"
   - Water consumption, meals, caffeine.
5. Verify the 25% actions column displays:
   - Header: "الإجراءات المقترحة" with count badge `1` or `2`.
   - Card: **بروتوكول الشبع الحجمي (Volumetric Diet)** with badge "هام / Important", description, and tags (`volumetric`, `high-fiber`).

### Scenario B: Medical & Allergy Trigger (Active Allergies & IBS)
1. In the same patient profile, inspect **السجل الطبي والإكلينيكي العام** (General Clinical Background).
2. Verify the 75% column shows allergies ("Lactose, Tree Nuts") and medical history ("IBS").
3. Verify the 25% column displays:
   - **استبعاد تام لمسببات الحساسية المصرحة** (Critical / حرج) with red shield badge.
   - **حمية منخفضة الفودماب للقولون العصبي (Low-FODMAP Diet)** (Important / هام) with amber badge.

### Scenario C: Normal Limits / Reassuring Empty State
1. In the same patient profile, inspect **التفضيلات والرغبات الغذائية** (Dietary Preferences).
2. If no severe dietary triggers exist:
3. Verify the 25% actions column displays:
   - Dashed subtle container with green checkmark (`CheckCircle2`).
   - Title: "لا توجد إجراءات مطلوبة"
   - Subtitle: "بيانات هذا القسم ضمن النطاق الطبيعي"

### Scenario D: Responsive Stacking Test
1. Reduce browser window width below `1024px` (tablet/mobile view).
2. Verify that in each medical card:
   - Data fields render first.
   - The proposed actions column smoothly stacks underneath with a subtle top border (`border-t pt-4`).
   - Zero horizontal scrollbars or clipping.
