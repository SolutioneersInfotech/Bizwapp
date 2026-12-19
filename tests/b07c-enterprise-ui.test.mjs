import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  canAdminWorkspace,
  canOwnerWorkspace,
  canReadWorkspace,
  canWriteWorkspace,
} from "../lib/workspace.ts";

test("B07-C: workspace role helpers support owner, admin, manager, agent, and viewer", () => {
  assert.equal(canReadWorkspace("viewer"), true);
  assert.equal(canWriteWorkspace("viewer"), false);
  assert.equal(canWriteWorkspace("agent"), true);
  assert.equal(canWriteWorkspace("manager"), true);
  assert.equal(canAdminWorkspace("manager"), false);
  assert.equal(canAdminWorkspace("admin"), true);
  assert.equal(canOwnerWorkspace("admin"), false);
  assert.equal(canOwnerWorkspace("owner"), true);
});

test("B07-C: enterprise API client and settings tabs exist with required endpoints", () => {
  const root = process.cwd();
  const apiSource = fs.readFileSync(path.join(root, "lib", "enterprise-api.ts"), "utf8");
  for (const endpoint of [
    "/permissions",
    "/roles",
    "/teams",
    "/audit-logs",
    "/api-keys",
    "/presence",
    "/routing-rules",
    "/sla-policies",
    "/routing/performance",
    "/saved-replies",
    "/custom-fields",
  ]) {
    assert.ok(apiSource.includes(endpoint), `Missing endpoint ${endpoint} in enterprise-api.ts`);
  }

  for (const tabFile of [
    "MembersTeamsTab.tsx",
    "RolesPermissionsTab.tsx",
    "RoutingSlaTab.tsx",
    "AuditKeysTab.tsx",
    "CustomFieldsTab.tsx",
  ]) {
    assert.ok(
      fs.existsSync(path.join(root, "components", "settings", tabFile)),
      `Missing settings tab component ${tabFile}`,
    );
  }
});
