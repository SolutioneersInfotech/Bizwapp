# B08-B-R1 Performance, Scalability & Worker Reliability Acceptance Report

**Acceptance Verdict**: **PASS** (verified against isolated `MongoMemoryServer` and mocked external providers; remote hosted CI/CD status on GitHub/Northflank/Vercel is not directly inspectable from this environment).

## 1. Paired Repository SHAs (`main`)
- **`bizwapp-BackEnd`**: `bb53b45994dbc115d685a0a844a7ae5c31000c17`
- **`Bizwapp`**: committed on `main` alongside this document (building on `d8e5242cc17ccbe77c38c8f274fbc5c2dc5f832c`).

## 2. Implemented Architecture & Fixes
1. **Database-Level Inbox Pagination (`bizwapp-BackEnd/controllers/inboxController.js` & `Bizwapp/app/conversations/page.tsx`)**:
   - Replaced the `$limit: 200` in-memory inbox slice with a full MongoDB aggregation pipeline (`$group` -> `$lookup` `conversationthreads` + `contacts` -> `$match` filters/search -> `$sort` -> `$facet` `$skip`/`$limit`), unlocking access to conversations beyond 200 threads with true DB-level pagination.
   - Added `"Load more conversations"` pagination in `app/conversations/page.tsx` (`threadPage`, `threadHasMore`, deduplicated append, clean reset on filter/workspace switch).
2. **Fenced Worker Leases, SLA Crash Safety & Atomic Redis Locks**:
   - Added fenced `renewDistributedLock(campaignId, lockOwner)` in `services/campaignService.js` and `lockOwner` fencing inside the recipient batch-claim loop.
   - Replaced non-atomic `GET` + `DEL` Redis lock releases with atomic Lua compare-and-delete in `campaignService.js` and `workflowService.js`.
   - Added `sla.escalationNotificationSent` in `models/ConversationThread.js` and crash-safe retry claiming in `services/routingSlaService.js` (`runSlaMonitorTick`) so a crash between claiming an SLA breach and creating the notification never drops an escalation.
   - Verified `utils/googleSheetSchedular.js` uses `googleSheetmodel.findOneAndUpdate` atomic leases (`lockedUntil`) and `GoogleSheetDeliveryLog` row-level idempotency.
3. **Multi-Instance Socket.IO & `PROCESS_ROLE` Support (`bizwapp-BackEnd/server.js`)**:
   - Added optional `@socket.io/redis-adapter` initialization when `SOCKET_REDIS_ADAPTER=true`.
   - Added `PROCESS_ROLE` (`all` default for single-service deployment; `api` for HTTP + Socket.IO only; `worker` for schedulers + `/health`).
4. **Frontend Polling Optimization (`Bizwapp/app/campaigns/page.tsx`)**:
   - Pauses 8s campaign polling when `document.hidden` is true.

## 3. Measured Benchmarks (`tests/b08b-scalability.test.js`)
Measured against isolated `MongoMemoryServer` seeded with **2,000 contacts** and **260 conversation threads / message records** (`142 MB` RSS, 2 warmup + 20 timed requests per endpoint):

| Endpoint | p50 (ms) | p95 (ms) | p99 (ms) | Notes |
|---|---:|---:|---:|---|
| `GET /api/auth/inbox/threads?page=1&limit=50` | 351.52 | 476.31 | 476.31 | Full DB `$lookup` + `$facet` across 260 threads (`page=6&limit=50` verified `total: 260`, `10` rows, `hasMore: false`) |
| `GET /api/auth/getContacts/:userId?page=1&limit=50` | 21.24 | 28.14 | 28.14 | Indexed workspace pagination |
| `GET /api/auth/analytics` | 28.28 | 38.78 | 38.78 | Workspace-scoped aggregation |
| `GET /api/auth/workspaces/:id/routing/performance` | 15.56 | 21.39 | 21.39 | Persisted SLA & presence metrics |

## 4. Test & Build Evidence
- **`bizwapp-BackEnd` (`npm test`)**: **72 passed, 0 failed, 0 cancelled, 0 skipped** across **26 suites**, including:
  - Concurrent SLA monitor ticks (`1` total escalation notification, `0` duplicates).
  - Concurrent campaign `acquireDistributedLock` (`1` winner), stale `renewDistributedLock` rejection, owner renewal, and expired-lease crash recovery.
  - DB-level inbox pagination beyond 200 threads (`page=6&limit=50` of `260` threads).
  - Production runtime startup smoke test (`b05g-r4-r2-runtime-smoke.test.js`: Node 24 pinning + `/health` readiness).
- **`Bizwapp`**:
  - `npm run typecheck`: **0 errors**.
  - `npm run lint`: **0 errors, 0 warnings**.
  - `npm test`: **50 passed, 0 failed, 0 skipped** across **3 suites**.
  - `npm run build`: **Succeeded** (`next build`, 33 static pages).

## 5. Deployment Configuration & Remaining Limitations
- **Single-Service vs Split API/Worker**: Default `PROCESS_ROLE=all` runs API + Socket.IO + background schedulers in one Northflank service. For independent horizontal scaling, deploy one service with `PROCESS_ROLE=api` and `SOCKET_REDIS_ADAPTER=true` (with `REDIS_HOST`/`REDIS_PORT`/`REDIS_PASSWORD`), and a separate worker service with `PROCESS_ROLE=worker`.
- **Remaining Limitations**:
  - For very large workspaces (>10k threads), optimizing `inboxController.js` to defer `$lookup` until after `$facet` when `status=all`, `assignment=all`, `teamId=all`, and `search=""` can further reduce `inbox/threads` p50 latency from ~350ms to <50ms.
  - Remaining `npm audit --omit=dev` advisories (`mongoose@9`, `nodemailer@10`, `next@16`, `zod@4`, `xlsx`) require breaking major upgrades or package replacement.
