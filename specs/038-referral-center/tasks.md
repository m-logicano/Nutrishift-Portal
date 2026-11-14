# Tasks: Referral Center Module (038-referral-center)

## Format: `- [ ] [TaskID] [P?] [Story?] Description with file path`

## Phase 1: Setup & Configuration
- [X] T001 Create referral configuration schema and thresholds in `src/config/referrals.ts`
- [X] T002 [P] Create Arabic localization copy file in `src/copy/referrals.ar.ts`
- [X] T003 [P] Create English localization copy file in `src/copy/referrals.en.ts`
- [X] T004 Add referral cache tags to `src/config/cache-tags.ts`

## Phase 2: Foundational Domain & Infrastructure (Blocking Prerequisites)
- [X] T005 Define referral enums (Scope, Status, Urgency, FacilityType) in `src/modules/referrals/domain/referral-enums.ts`
- [X] T006 Define Zod schemas and TypeScript domain types in `src/modules/referrals/domain/referral.types.ts`
- [X] T007 [P] Implement pure SLA evaluation logic in `src/modules/referrals/domain/sla-evaluator.ts`
- [X] T008 [P] Define repository interface contracts in `src/modules/referrals/domain/referral.repository.ts`
- [X] T009 Implement in-memory / Redis cache repository in `src/modules/referrals/infrastructure/referral-cache.repo.ts`
- [X] T010 Implement ERPNext / database adapter in `src/modules/referrals/infrastructure/erpnext-referral.adapter.ts`
- [X] T011 Create event dispatcher interface for referral state events in `src/modules/referrals/infrastructure/referral-event-dispatcher.ts`

## Phase 3: Outbound Referral Dispatch (User Story 1 - P1)
- [X] T012 [P] [US1] Create unit tests for outbound dispatch validation in `src/modules/referrals/domain/__tests__/dispatch-validator.test.ts`
- [X] T013 [US1] Implement dispatchOutboundReferralAction in `src/modules/referrals/application/dispatch-referral.action.ts`
- [X] T014 [US1] Implement getOutboundReferralsAction with filtering and pagination in `src/modules/referrals/application/get-outbound-referrals.action.ts`
- [X] T015 [P] [US1] Build reusable ReferralScopeBadge component in `src/components/referrals/ReferralScopeBadge.tsx`
- [X] T016 [P] [US1] Build reusable ReferralStatusBadge component in `src/components/referrals/ReferralStatusBadge.tsx`
- [X] T017 [P] [US1] Build reusable UrgencyBadge component in `src/components/referrals/UrgencyBadge.tsx`
- [X] T018 [US1] Build OutboundReferralsLedgerView in `src/app/admin/referrals/outbound/views/OutboundReferralsLedgerView.tsx`
- [X] T019 [US1] Wire Next.js server page in `src/app/admin/referrals/outbound/page.tsx`
- [X] T020 [US1] Build QuickReferralModal for consultation cockpit in `src/components/referrals/QuickReferralModal.tsx`

## Phase 4: Inbound Triage Workbench & Closed Loop (User Story 2 - P1)
- [X] T021 [P] [US2] Create unit tests for inbound triage state machine in `src/modules/referrals/domain/__tests__/triage-state.test.ts`
- [X] T022 [US2] Implement acceptInboundReferralAction in `src/modules/referrals/application/accept-referral.action.ts`
- [X] T023 [US2] Implement rejectInboundReferralAction with mandatory reason validation in `src/modules/referrals/application/reject-referral.action.ts`
- [X] T024 [US2] Implement closeReferralLoopAction to return findings to ordering doctor in `src/modules/referrals/application/close-referral-loop.action.ts`
- [X] T025 [US2] Build InboundTriageWorkbenchView in `src/app/admin/referrals/inbound/views/InboundTriageWorkbenchView.tsx`
- [X] T026 [US2] Build DirectAppointmentBookingDialog linking referral to appointment slots in `src/components/referrals/DirectAppointmentBookingDialog.tsx`
- [X] T027 [US2] Wire Next.js server page in `src/app/admin/referrals/inbound/page.tsx`

## Phase 5: Directory & Facilities Management (User Story 3 - P2)
- [X] T028 [US3] Implement getFacilitiesDirectoryAction in `src/modules/referrals/application/manage-facilities.action.ts`
- [X] T029 [US3] Implement saveContractedFacilityAction with contract dates in `src/modules/referrals/application/save-facility.action.ts`
- [X] T030 [US3] Build FacilitiesDirectoryView in `src/app/admin/referrals/directory/views/FacilitiesDirectoryView.tsx`
- [X] T031 [US3] Wire Next.js server page in `src/app/admin/referrals/directory/page.tsx`

## Phase 6: Telemetry, SLA Clocks & Detailed Dossier (User Story 4 - P2)
- [X] T032 [US4] Implement getReferralMetricsAction in `src/modules/referrals/application/get-referral-metrics.action.ts`
- [X] T033 [US4] Build ReferralAnalyticsView with turnaround time graphs in `src/app/admin/referrals/analytics/views/ReferralAnalyticsView.tsx`
- [X] T034 [US4] Wire Next.js server page in `src/app/admin/referrals/analytics/page.tsx`
- [X] T035 [US4] Build ReferralDossierView with closed-loop timeline in `src/app/admin/referrals/[id]/views/ReferralDossierView.tsx`
- [X] T036 [US4] Wire Next.js server dynamic page in `src/app/admin/referrals/[id]/page.tsx`

## Phase 7: Navigation, Cross-Module Wiring & Verification Gate
- [X] T037 Register Referral Center Hub and subItems in `src/components/admin/AdminSidebar.tsx`
- [X] T038 Create layout shell with sub-navigation header in `src/app/admin/referrals/layout.tsx` and redirect in `src/app/admin/referrals/page.tsx`
- [X] T039 Wire automatic SMS/WhatsApp notification events on referral dispatch and loop closure
- [X] T040 Run full verification gate: `pnpm lint && pnpm type-check && pnpm test && pnpm build`
