import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

test("B05-A Dashboard, Identity & Application Shell Stabilization", async (t) => {
  await t.test("OIDC session route hydrates profile claims from verified ID token", () => {
    const sessionSrc = fs.readFileSync(
      path.join(ROOT, "app/api/oidc/session/route.ts"),
      "utf8"
    );
    assert.match(sessionSrc, /verifyIdTokenSignature/);
    assert.match(sessionSrc, /ID_COOKIE/);
    assert.match(sessionSrc, /hydrateUser/);
  });

  await t.test("dashboard API clients use authenticated workspace-scoped backendApi", () => {
    const analyticsSrc = fs.readFileSync(
      path.join(ROOT, "hooks/api/getAnalytics.js"),
      "utf8"
    );
    const recentSrc = fs.readFileSync(
      path.join(ROOT, "hooks/api/getRecentConversations.js"),
      "utf8"
    );
    assert.match(analyticsSrc, /backendApi\.get/);
    assert.doesNotMatch(analyticsSrc, /axios\.get/);
    assert.match(recentSrc, /backendApi\.get/);
    assert.doesNotMatch(recentSrc, /axios\.get/);
  });

  await t.test("dashboard removes random mock chart data and provides retry states", () => {
    const dashSrc = fs.readFileSync(
      path.join(ROOT, "app/dashboard/page.tsx"),
      "utf8"
    );
    assert.doesNotMatch(dashSrc, /Math\.random\s*\(/);
    assert.match(dashSrc, /statsError/);
    assert.match(dashSrc, /messagesError/);
    assert.match(dashSrc, /loadStats/);
    assert.match(dashSrc, /loadLatestMessages/);
  });

  await t.test("sidebar profile menu is integrated into desktop sidebar and mobile drawer", () => {
    const sidebarSrc = fs.readFileSync(
      path.join(ROOT, "components/app-sidebar.tsx"),
      "utf8"
    );
    const layoutSrc = fs.readFileSync(
      path.join(ROOT, "components/ClientLayout.tsx"),
      "utf8"
    );
    const menuSrc = fs.readFileSync(
      path.join(ROOT, "components/SidebarUserMenu.tsx"),
      "utf8"
    );
    assert.match(sidebarSrc, /SidebarUserMenu/);
    assert.match(layoutSrc, /SidebarUserMenu/);
    assert.match(layoutSrc, /WorkspaceSwitcher/);
    assert.match(menuSrc, /My Profile/);
    assert.match(menuSrc, /Account Settings/);
    assert.match(menuSrc, /Sign Out/);
  });
});
