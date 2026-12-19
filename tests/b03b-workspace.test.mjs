import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  canReadWorkspace,
  canWriteWorkspace,
  canAdminWorkspace,
  canOwnerWorkspace,
  getActiveWorkspaceId,
  setActiveWorkspaceId,
} from "../lib/workspace.ts";

describe("B03-B Multi-Tenant Workspace Frontend, RBAC & State Isolation", () => {
  afterEach(() => {
    setActiveWorkspaceId(null);
  });

  it("enforces RBAC permissions accurately for owner, admin, agent, viewer, and null", () => {
    assert.equal(canReadWorkspace("viewer"), true);
    assert.equal(canWriteWorkspace("viewer"), false);
    assert.equal(canAdminWorkspace("viewer"), false);
    assert.equal(canOwnerWorkspace("viewer"), false);

    assert.equal(canReadWorkspace("agent"), true);
    assert.equal(canWriteWorkspace("agent"), true);
    assert.equal(canAdminWorkspace("agent"), false);
    assert.equal(canOwnerWorkspace("agent"), false);

    assert.equal(canReadWorkspace("admin"), true);
    assert.equal(canWriteWorkspace("admin"), true);
    assert.equal(canAdminWorkspace("admin"), true);
    assert.equal(canOwnerWorkspace("admin"), false);

    assert.equal(canReadWorkspace("owner"), true);
    assert.equal(canWriteWorkspace("owner"), true);
    assert.equal(canAdminWorkspace("owner"), true);
    assert.equal(canOwnerWorkspace("owner"), true);

    assert.equal(canReadWorkspace(null), false);
    assert.equal(canWriteWorkspace(null), false);
  });

  it("tracks and clears active workspace ID cleanly", () => {
    assert.equal(getActiveWorkspaceId(), null);
    setActiveWorkspaceId("ws-123");
    assert.equal(getActiveWorkspaceId(), "ws-123");
    setActiveWorkspaceId(null);
    assert.equal(getActiveWorkspaceId(), null);
  });

  it("propagates workspace context and clears caches/subscriptions across API, Socket.IO, and providers", () => {
    const root = process.cwd();
    const apiTs = fs.readFileSync(path.join(root, "lib/api.ts"), "utf8");
    const socketTs = fs.readFileSync(path.join(root, "lib/socket.ts"), "utf8");
    const wsCtx = fs.readFileSync(path.join(root, "contexts/WorkspaceContext.tsx"), "utf8");
    const appShell = fs.readFileSync(path.join(root, "components/AppShellProviders.tsx"), "utf8");
    const authCtx = fs.readFileSync(path.join(root, "contexts/AuthContext.tsx"), "utf8");
    const settingsWs = fs.readFileSync(path.join(root, "app/settings/workspace/page.tsx"), "utf8");
    const invitePage = fs.readFileSync(path.join(root, "app/workspaces/invite/page.tsx"), "utf8");

    assert.ok(apiTs.includes("x-workspace-id"));
    assert.ok(apiTs.includes("workspace_access_denied"));
    assert.ok(apiTs.includes("bw:workspace-access-denied"));

    assert.ok(socketTs.includes("authPayload.workspaceId"));
    assert.ok(socketTs.includes("workspace:${workspaceId}"));

    assert.ok(wsCtx.includes("queryClient.clear()"));
    assert.ok(wsCtx.includes("clearWorkspaceClientCaches()"));
    assert.ok(wsCtx.includes("/api/auth/workspaces/switch"));

    assert.ok(appShell.includes("key={workspaceKey}"));
    assert.ok(authCtx.includes("setActiveWorkspaceId(null)"));
    assert.ok(authCtx.includes("clearWorkspaceClientCaches()"));

    const membersTab = fs.readFileSync(path.join(root, "components/settings/MembersTeamsTab.tsx"), "utf8");
    const enterpriseApi = fs.readFileSync(path.join(root, "lib/enterprise-api.ts"), "utf8");
    assert.ok(membersTab.includes("/invitations"));
    assert.ok(enterpriseApi.includes("/audit-logs"));
    assert.ok(invitePage.includes("invalid_invitation"));
    assert.ok(invitePage.includes("invitation_email_mismatch"));
  });
});
