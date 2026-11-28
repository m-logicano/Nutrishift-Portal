# Quickstart & Verification Guide: Portal Self-Service Profile Management

**Feature**: `096-portal-profile-management`  
**Date**: 2026-11-27

---

## Prerequisites

- Local dev environment configured (`.env` with `ERPNEXT_URL`, `ERPNEXT_ADMIN_API_KEY`, `ERPNEXT_ADMIN_API_SECRET`, `NEXTAUTH_SECRET`, `REDIS_URL`).
- Dependencies installed (`pnpm install`).

---

## Automated Verification Scenarios

Run co-located unit/component tests first, then the full project verification gate:

```bash
pnpm vitest run src/modules/patients/application/__tests__/portal-profile.service.test.ts src/modules/patients/application/__tests__/portal-profile.actions.test.ts src/components/portal/__tests__/ProfileEditModal.test.tsx src/components/portal/__tests__/ChangePasswordModal.test.tsx
pnpm lint && pnpm type-check && pnpm test && pnpm build
```

### Expected Outcomes Covered by Tests

1. **Profile Hydration (`getPortalProfileSnapshot`)**:
   - Customer-only user resolves `Customer` + primary `Address` without creating a `Patient` record.
   - Patient user resolves `Patient` + `Customer` + primary `Address` with clinical identifiers preserved.
2. **Profile Update Action (`updatePortalProfileAction`)**:
   - Rejects unauthenticated sessions loudly.
   - Ignores/does not allow overriding session `customerId` or `patientId` from client inputs.
   - Validates Egyptian & international mobile numbers via `validatePhoneNumber` and past DOB via `isValidPastBirthDate`.
   - Updates `Customer`, `Patient` (if present), Frappe `User.first_name`, and upserts `Address` (reusing `addressDocName` when present).
   - Fails loud with `syncReport` when a mandatory ERPNext target returns an error.
3. **Password Change Action (`changePortalPasswordAction`)**:
   - Enforces Redis rate limit after repeated attempts.
   - Verifies `currentPassword` against Frappe `/api/method/login` before updating `User.new_password`.
   - Rejects weak passwords matching `AUTH_CONFIG.password` rules or mismatched `confirmPassword`.
4. **UI Modals (`ProfileEditModal` & `ChangePasswordModal`)**:
   - Render in AR (RTL) and EN (LTR) with Nutrishift light clinical styling (`#1C3B2B` / `#C59B48` / `#FFFFFF`).
   - Display canonical `PhoneNumberField`, `LocationCascadeFields`, `DateInput`, `GenderSelectorField` and localized inline validation errors.

---

## Manual Smoke Validation Checklist

1. **Customer-only user**:
   - Sign in as a registered Customer without a `patientId`.
   - Open `#tab-profile` (or click sidebar `⚙️`).
   - Confirm `PortalAccountCard` displays name, email (read-only), customer ID, phone, and address, alongside the "Activate Medical File" card.
   - Click **Edit Profile**, update name, phone, and Governorate/City, save, reload page, and confirm updated values persist and header/hero greeting reflects the new name.
2. **Patient user**:
   - Sign in as an active Patient (`PAT-...`).
   - Open `#tab-profile`; verify clinical bar + demographic summary (`dob`, `sex`, `bloodGroup`, `maritalStatus`, `occupation`, residence address).
   - Edit profile twice in a row and verify in ERPNext that the linked `Address` was updated in place (no duplicate `Address` created).
3. **Password change**:
   - Click **Change Password**, submit wrong current password → confirm localized error without modifying password.
   - Submit valid current password + compliant new password → confirm success, sign out, and sign in with the new password.
4. **Demo Mode**:
   - Enter Demo Mode (`explore_demo`) without logging in; verify edit/password actions are disabled or prompt sign-in instead of firing mutations.
