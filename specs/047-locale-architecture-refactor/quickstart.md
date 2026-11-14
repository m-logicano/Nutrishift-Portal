# Quickstart & Verification Guide: Unified Scalable Locale Architecture

**Feature**: `047-locale-architecture-refactor`  
**Date**: 2026-11-11  

---

## 1. Quick Verification Steps

### Step 1: Run Unit Tests
Verify that all dictionary structures, locale detection logic, and contract assertions pass without errors:
```bash
pnpm test test/admin-shell-localization.test.ts test/booking-tab-localization.test.ts
```

### Step 2: Static Type Check
Ensure zero TypeScript compilation errors across the entire project:
```bash
npx tsc --noEmit
```

### Step 3: Linting Verification
Verify that no lint warnings or errors exist in the modified components:
```bash
npx eslint src/components/admin/AdminSidebar.tsx src/components/admin/AdminTopBarContextPills.tsx src/components/admin/AdminLanguageSwitcher.tsx src/app/admin/layout.tsx
```

### Step 4: Interactive Browser Verification
1. Start the development server (`pnpm dev`) and open `http://localhost:3001/admin/appointments?tab=booking`.
2. Look at the topbar: verify the new `AdminLanguageSwitcher` is visible.
3. Toggle language between **العربية** and **English**:
   - In **العربية**:
     - Whole page is RTL.
     - Sidebar is on the right with Arabic group and nav labels.
     - Topbar shows Arabic shift pills and badges.
     - Main content shows Arabic booking form and tabs.
   - In **English**:
     - Whole page flips to LTR.
     - Sidebar is on the left with English group and nav labels ("Daily Operations", "Reception Desk & Appointments", etc.).
     - Topbar shows English shift pills and badges.
     - Main content shows English booking form and tabs.
     - NO hardcoded RTL wrapper remains.

### Step 5: Full Production Quality Gate
```bash
pnpm lint && pnpm type-check && pnpm test && pnpm build
```
Must pass with exit code 0.
