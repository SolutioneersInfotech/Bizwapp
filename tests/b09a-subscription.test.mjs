import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("B09-A: frontend subscription API, WorkspaceContext entitlement helpers, and EntitlementGuard exist", () => {
  const root = process.cwd();
  const subApi = fs.readFileSync(path.join(root, "lib/subscription-api.ts"), "utf8");
  const wsCtx = fs.readFileSync(path.join(root, "contexts/WorkspaceContext.tsx"), "utf8");
  const guard = fs.readFileSync(path.join(root, "components/subscription/EntitlementGuard.tsx"), "utf8");

  for (const endpoint of ["/subscription/plans", "/subscription/usage", "/subscription/plan"]) {
    assert.ok(subApi.includes(endpoint), `Missing ${endpoint} in lib/subscription-api.ts`);
  }
  assert.ok(wsCtx.includes("hasEntitlement"));
  assert.ok(wsCtx.includes("subscriptionState"));
  assert.ok(guard.includes("hasEntitlement"));
});
