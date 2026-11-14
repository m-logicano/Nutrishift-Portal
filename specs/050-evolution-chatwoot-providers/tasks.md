# Tasks: 050-evolution-chatwoot-providers

**Input**: Design documents from `specs/050-evolution-chatwoot-providers/`  
**Prerequisites**: `plan.md`, `spec.md`, Constitution v1.0.1  
**Target Verification**: `pnpm lint && pnpm type-check && pnpm test test/modules/communications`  

---

## Phase 1: Setup & Migrations
- [X] T001 [P] Create MariaDB DDL migration in `src/server/db/migrations/025-add-telegram-channel-enum.sql` to update `channel` ENUMs with `'telegram'`.

## Phase 2: Configuration & Schemas
- [X] T002 [P] Update `src/server/db/schema.ts` and `src/config/communications.ts` to include `'telegram'` channel and `'evolution_api'`, `'chatwoot'`, `'telegram_bot'` provider types.
- [X] T003 [P] Update `src/config/env.ts` with validated environment variables for Evolution API, Chatwoot, and Telegram.
- [X] T004 [P] Update `src/modules/communications/domain/provider-account.types.ts` with Zod config schemas for `evolution_api`, `chatwoot`, and `telegram_bot`.
- [X] T005 [P] Update `src/modules/communications/domain/provider-field-schemas.ts` with dynamic form field schemas for `evolution_api`, `chatwoot`, and `telegram_bot`.

## Phase 3: Infrastructure Adapters & Registry
- [X] T006 [P] Implement Evolution API adapter in `src/modules/communications/infrastructure/adapters/evolution-api.adapter.ts`.
- [X] T007 [P] Implement Telegram Bot adapter in `src/modules/communications/infrastructure/adapters/telegram-bot.adapter.ts`.
- [X] T008 Register adapters in `src/modules/communications/infrastructure/provider-adapter.registry.ts`.

## Phase 4: Platform Seeder
- [X] T009 Update `src/server/db/seed-platform-defaults.ts` to execute `025-add-telegram-channel-enum.sql` and seed Evolution API, Telegram Bot, and Chatwoot accounts.

## Phase 5: Verification & Tests
- [X] T010 [P] Create unit tests in `test/modules/communications/evolution-api-adapter.test.ts`.
- [X] T011 [P] Create unit tests in `test/modules/communications/telegram-bot-adapter.test.ts`.
- [X] T012 Update `test/modules/communications/provider-account-seeder.test.ts` to verify Evolution API and Telegram seeder paths.
- [X] T013 Run full verification: `pnpm type-check` and `pnpm test test/modules/communications`.
