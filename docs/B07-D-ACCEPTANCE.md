# B07-D Enterprise Production-Readiness Acceptance Report

**Acceptance Verdict**: **PASS** (with isolated `MongoMemoryServer` and mocked external Meta/Twilio/SMTP providers; hosted CI/CD status is not directly inspectable from this environment).

## 1. Paired Repository SHAs (`main`)
- **`bizwapp-BackEnd`**: `f8221254f85749906b91988cd224d5fcc2b9abe9`
- **`Bizwapp`**: `8e1c8efe0ae3ff1bfb5adb2b8a0acbb91067df59` (plus this acceptance document commit)

## 2. Confirmed Defects Fixed During B07-D Audit
1. **Workspace Scoped API Key HTTP Authentication (`bizwapp-BackEnd`)**:
   - `services/apiKeyService.js` previously validated `bw_live_...` keys only in unit tests. Wired `x-api-key` / `Authorization: ApiKey ...` extraction and verification into `middleware/authMiddleware.js` and `middleware/workspaceMiddleware.js` with strict tenant isolation (`403 workspace_access_denied` on mismatched `x-workspace-id`), scope enforcement via `req.workspacePermissions`, rotation invalidation (`401`), expiry (`401`), and revocation (`401`).
2. **Inbox Team Queue Filtering & SLA Visibility (`bizwapp-BackEnd` + `Bizwapp`)**:
   - Updated `controllers/inboxController.js` (`listInboxThreads`) to expose `assignedTeamId`, `slaBreached`, and `sla` (`firstResponseDueAt`, `resolutionDueAt`, `firstResponseBreached`, `resolutionBreached`) and filter by `teamId`.
   - Updated `lib/inbox-api.ts`, `app/conversations/page.tsx`, and `components/inbox/CustomerDetailsPane.tsx` to add the Team Queue selector, display agent live availability and active chat capacity (`online/away/offline · active/max`) in the assignment dropdown, and render SLA target/breach indicators.
3. **Typed Custom Contact Fields Editing (`Bizwapp`)**:
   - Added workspace `CustomFieldDefinition` loading and typed inputs (`text`, `number`, `date`, `boolean`, `select`) inside the Add/Edit Contact modal in `app/contacts/page.tsx`.

## 3. Requirement-by-Requirement Acceptance Matrix

| Requirement Area | Verification Evidence | Status |
|---|---|---|
| Built-in & custom roles, granular permissions | `tests/b07a-enterprise-access.test.js`, `tests/b07d-acceptance.test.js`, Chromium multi-role acceptance (`Owner`, `Admin`, `Manager`, `Agent`, `Viewer`, custom role `Inbox QA`) | PASS |
| Team management, invitations, lifecycle, ownership transfer, last-owner protection | `tests/b07a-enterprise-access.test.js`, `tests/b03a-workspaces.test.js`, Chromium Settings UI (`MembersTeamsTab.tsx`) | PASS |
| Privilege escalation, tenant isolation, audit integrity | `tests/b07a-enterprise-access.test.js`, `tests/b07d-acceptance.test.js`, Viewer RBAC Chromium test | PASS |
| API key scopes, expiry, rotation, revocation, one-time reveal | `tests/b07a-enterprise-access.test.js`, `tests/b07d-acceptance.test.js` (`x-api-key` HTTP E2E), Chromium API key reveal modal | PASS |
| Agent presence, capacity, round-robin/least-load/priority routing, concurrency | `tests/b07b-routing-sla.test.js`, `SidebarUserMenu` availability + `CustomerDetailsPane` presence | PASS |
| Business hours, holidays, timezone/DST, SLA deadlines, escalations, restart recovery | `tests/b07b-routing-sla.test.js`, `server.js` `startSlaScheduler()` / `stopSlaScheduler()` | PASS |
| Meta/Twilio inbound routing & workflow assignment compatibility | `WebhookForReceiveMessage.js` (`routeAndTrackInbound`), `workflowService.js` (`assign_conversation` membership check), `tests/b06c-workflows.test.js` | PASS |
| Agent/team performance & SLA metrics | `tests/b07b-routing-sla.test.js`, `app/reports/page.tsx` Team Performance SLA card | PASS |
| Saved replies & typed custom fields (CRUD, visibility, inbox/contacts UI) | `tests/b07c-productivity.test.js`, `app/conversations/page.tsx`, `app/contacts/page.tsx`, `ContactDetailsSheet.tsx` | PASS |
| OIDC, inbox, contacts, templates, campaigns, automation regressions | Full `bizwapp-BackEnd` (`67/67`) & `Bizwapp` (`49/49`) suites + `next build` (`33` static pages) | PASS |

## 4. Test & Build Counts
- **`bizwapp-BackEnd` (`npm test`)**: **67 passed, 0 failed, 0 skipped** across **24 suites**.
- **`Bizwapp`**:
  - `npm run typecheck`: **0 errors**.
  - `npm run lint`: **0 errors** (2 pre-existing `react-hooks/exhaustive-deps` warnings in `CampaignWizardDialog.tsx` and `MetaCallback.tsx`).
  - `npm test`: **49 passed, 0 failed, 0 skipped** across **3 suites** (33 subtests).
  - `npm run build`: **Succeeded** (`next build`, 33 static pages).
- **Authenticated Chromium Acceptance (`b07d-acceptance.js`)**: **Passed** (`0` console errors, `0` HTTP 5xx responses) across Owner (desktop, dark/light themes, mobile 390px, custom fields) and Viewer (RBAC control hiding), plus API permission verification for Admin, Manager, Agent, and Custom Role.

## 5. Browser Screenshots
- `docs/screenshots/b07d/owner-settings-dark.png`
- `docs/screenshots/b07d/owner-settings-mobile.png`
- `docs/screenshots/b07d/contacts-custom-field-dialog.png`
- `docs/screenshots/b07d/viewer-rbac-settings.png`

## 6. Deployment, Indexes, Environment & Worker Requirements
- **Node.js Runtime**: `24.x` LTS on Northflank (`bizwapp-BackEnd`); Vercel (`Bizwapp`) with `npm`.
- **Background Workers**: `server.js` starts campaign, workflow, and SLA schedulers (`startSlaScheduler()`) in-process and gracefully stops them on `SIGINT`/`SIGTERM`.
- **MongoDB Indexes**: Mongoose models declare compound tenant-scoped unique/query indexes for `WorkspaceRole`, `WorkspaceTeam`, `WorkspaceApiKey`, `AuditLog`, `AgentPresence`, `RoutingRule`, `SlaPolicy`, `SavedReply`, `CustomFieldDefinition`, and `ConversationThread`.
- **Environment Variables**: No new secrets required beyond existing `JWT_SECRET`, `WA_CREDENTIALS_ENCRYPTION_KEY`, `MONGO_URI`, `REDIS_URL` (optional), OIDC variables, and `NEXT_PUBLIC_API_URL`.
