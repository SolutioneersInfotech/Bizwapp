# B08-C Production Observability, Backup, DR & Operations Acceptance Report

**Acceptance Verdict**: **PASS** (verified against isolated `MongoMemoryServer` and mocked providers; remote hosted CI/CD status is not directly inspectable from this environment).

## 1. Paired Repository SHAs (`main`)
- **`bizwapp-BackEnd`**: updated on `main` with `observabilityService.js`, `platformAdminMiddleware.js`, `opsController.js`, `/health/ready`, `/api/ops/*`, worker heartbeats, `inboxController.js` fast-path optimization, `scripts/preflight.js`, `scripts/backup-restore-drill.js`, and `tests/b08c-observability.test.js` (building on `bb53b45994dbc115d685a0a844a7ae5c31000c17`).
- **`Bizwapp`**: updated on `main` with `docs/OPERATIONS_RUNBOOK.md` and this acceptance report (building on `08c36a29924bb883a4d6b323fe7e9bc4b2b5da5d`).

## 2. Inbox Fast-Path Optimization Benchmark (`tests/b08b-scalability.test.js`)
Deferring `$lookup` (`conversationthreads` and `contacts`) until *after* `$facet` `$skip`/`$limit` on the default unfiltered inbox view (`status=all`, `assignment=all`, `teamId=all`, `search=""`) reduced `GET /api/auth/inbox/threads?page=1&limit=50` latency across 260 threads (`154 MB` RSS):
- **Before (B08-B-R1)**: `p50 = 351.52 ms`, `p95 = 476.31 ms`
- **After (B08-C)**: `p50 = 76.19 ms` (~4.6x faster), `p95 = 199.85 ms`

## 3. Operational Controls Verified (`tests/b08c-observability.test.js`)
- **Structured Log Redaction**: `sanitizeLogMeta` redacts `password`, `authorization`, `cookie`, `secret`, `apiKey`, `access_token`, `refresh_token` recursively.
- **Liveness & Readiness**: `/health` and `/health/ready` verify MongoDB `readyState`, optional Redis ping, `PROCESS_ROLE`, and attach `X-Request-Id`.
- **Platform Admin Isolation**: Ordinary user JWTs receive `403 platform_admin_required` on `/api/ops/metrics`, `/api/ops/stalled-jobs`, and `/api/ops/recover-stalled`; `x-platform-admin-token` (constant-time comparison) or `PLATFORM_ADMIN_EMAILS` is required.
- **Stalled Job Recovery**: `POST /api/ops/recover-stalled` releases expired campaign/workflow locks and re-queues stuck `processing` recipients while preserving `submitted` ambiguous sends untouched.
- **Encrypted Backup/Restore Drill**: `encryptBackupPayload` / `decryptBackupPayload` (AES-256-GCM) + `WA_CREDENTIALS_ENCRYPTION_KEY` secret decryption verified end-to-end.
- **Deployment Preflight**: `node scripts/preflight.js` validates runtime, required env vars, 64-char hex encryption key, and `PROCESS_ROLE`.

## 4. Launch Risk Assessment & Carried-Forward Items
- **Cost**: `$0` additional infrastructure required (in-process metrics/logs, free-tier UptimeRobot/BetterStack health checks, existing Northflank/Vercel/MongoDB).
- **Carried-Forward Limitations**:
  1. Multi-process OS-level cluster load testing (multiple separate Node processes sharing external Redis) was validated via concurrent async worker tests in-process rather than multi-container orchestration.
  2. Remaining `npm audit --omit=dev` advisories (`mongoose@9`, `nodemailer@10`, `next@16`, `zod@4`, `xlsx`) require breaking major upgrades or package replacement.
  3. Centralized Google OIDC cutover requires setting `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` on Northflank `auth-service` and adding `https://auth.solutioneers.in/v1/auth/social/google/callback` in Google Cloud Console.
