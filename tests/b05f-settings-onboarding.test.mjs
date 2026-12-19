import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("B05-F Settings, Workspace, Global States & Meta Legal Readiness", () => {
  const root = process.cwd();

  const settingsPage = fs.readFileSync(path.join(root, "app/settings/page.tsx"), "utf8");
  const wsSettingsPage = fs.readFileSync(
    path.join(root, "app/settings/workspace/page.tsx"),
    "utf8",
  );
  const dataDeletionPage = fs.readFileSync(
    path.join(root, "app/data-deletion/page.tsx"),
    "utf8",
  );

  // Settings persists to real backend endpoints, no fake setTimeout
  assert.ok(settingsPage.includes("/api/auth/profile"));
  assert.ok(settingsPage.includes("/api/auth/account/security"));
  assert.ok(settingsPage.includes("updateNotificationPreferences"));
  assert.ok(!settingsPage.includes("setTimeout"));

  // Workspace settings supports business details & ownership transfer
  assert.ok(wsSettingsPage.includes("businessName") && wsSettingsPage.includes("timezone"));
  assert.ok(wsSettingsPage.includes("transfer-ownership"));

  // Global loading, error, and 404 pages exist
  assert.ok(fs.existsSync(path.join(root, "app/not-found.tsx")));
  assert.ok(fs.existsSync(path.join(root, "app/error.tsx")));
  assert.ok(fs.existsSync(path.join(root, "app/loading.tsx")));

  // Meta review required routes exist and data-deletion links to them
  assert.ok(fs.existsSync(path.join(root, "app/privacy-policy/page.tsx")));
  assert.ok(fs.existsSync(path.join(root, "app/terms-of-service/page.tsx")));
  assert.ok(fs.existsSync(path.join(root, "app/help-support/page.tsx")));
  assert.ok(dataDeletionPage.includes("/privacy-policy"));
  assert.ok(dataDeletionPage.includes("/terms-of-service"));

  // Sidebar must define --sidebar-width CSS variable so the desktop spacer prevents content overlap
  const sidebarUi = fs.readFileSync(path.join(root, "components/ui/sidebar.tsx"), "utf8");
  assert.ok(sidebarUi.includes('"--sidebar-width": SIDEBAR_WIDTH'));
});
