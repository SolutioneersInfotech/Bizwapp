# BizWapp Production Operations & Disaster Recovery Runbook

## 1. Monitoring & Health Endpoints (`bizwapp-BackEnd`)
- **Liveness (`GET /health`)**: Returns `200` when MongoDB is connected, `503` otherwise, along with `role` (`all` | `api` | `worker`), `redis` status, and `uptime`.
- **Readiness (`GET /health/ready`)**: Verifies MongoDB `readyState === 1` and pings Redis when `REDIS_HOST` / `REDIS_URL` is configured (`REDIS_REQUIRED=true` enforces strict Redis readiness).
- **Platform Admin Diagnostics (`PLATFORM_ADMIN_TOKEN` or `PLATFORM_ADMIN_EMAILS`)**:
  - `GET /api/ops/metrics` (header `x-platform-admin-token`): Returns HTTP `p50Ms`/`p95Ms`, status class counts (`2xx`/`4xx`/`5xx`), RSS/heap MB, CPU usage, event-loop lag `p95`, worker heartbeats, and MongoDB queue depths (`campaignsQueued`, `campaignsRunning`, `recipientsQueued`, `recipientsProcessing`, `workflowsRunning`, `workflowsWaiting`, `slaBreachedOpen`).
  - `GET /api/ops/stalled-jobs`: Lists expired-lease campaigns, stuck `processing` recipients, and expired-lease workflow executions.
  - `POST /api/ops/recover-stalled`: Releases expired leases (`lockedUntil < now`) and re-queues stuck `processing` recipients without touching `submitted` ambiguous deliveries.
- **Free-Tier-Compatible Alerting**:
  - Point UptimeRobot / BetterStack free tier at `https://api.bizwapp.com/health/ready` and `https://www.bizwapp.com/login`.
  - Optional Sentry / OTEL integration via `SENTRY_DSN` / `OTEL_EXPORTER_OTLP_ENDPOINT` without mandatory paid SDKs.
  - Structured JSON logs include `X-Request-Id` / `X-Correlation-Id`, `workspaceId`, and `LOG_LEVEL` (`error|warn|info|debug`) with automatic redaction of tokens, passwords, cookies, and API keys.

## 2. Backup, Encryption & Disaster Recovery
- **MongoDB**:
  - Enable Atlas automated daily snapshots (7–30 day retention) or scheduled `mongodump --archive --gzip` encrypted with AES-256-GCM (`scripts/backup-restore-drill.js`).
  - After restoration to an isolated cluster, run `node scripts/preflight.js` and verify compound Mongoose indexes (`db.<collection>.getIndexes()`).
- **Credential Encryption Key (`WA_CREDENTIALS_ENCRYPTION_KEY`)**:
  - 64-char hex (32 bytes) AES-256-GCM key used to encrypt Meta/Twilio workspace credentials at rest.
  - **Mandatory**: Store `WA_CREDENTIALS_ENCRYPTION_KEY` in a secure offline password manager / vault alongside MongoDB backup credentials. Losing this key renders stored WhatsApp provider tokens unreadable until workspaces reconnect.
- **Redis Recovery**:
  - Redis stores ephemeral distributed lock keys (`campaign:lock:*`, `workflow:lock:*`) and optional Socket.IO pub/sub state. If Redis restarts or flushes, workers automatically fall back to MongoDB atomic lease locks (`lockedUntil`) and recover expired leases cleanly.

## 3. Deployment Preflight & Rollback
- **Preflight**: Run `node scripts/preflight.js` before promoting a Northflank release to validate Node.js 24.x, `MONGO_URI`, `JWT_SECRET`, `WA_CREDENTIALS_ENCRYPTION_KEY`, `AUTH_ISSUER`, `AUTH_AUDIENCE`, and `PROCESS_ROLE` (`all` | `api` | `worker`).
- **Rollback**:
  - Northflank (`bizwapp-BackEnd`): Redeploy previous healthy container image/SHA; no destructive schema migrations exist in B08.
  - Vercel (`Bizwapp`): Instant rollback to previous deployment in Vercel Dashboard.
