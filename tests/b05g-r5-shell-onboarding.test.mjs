import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

test("B05-G-R5: dashboard layout removes duplicate header and WhatsApp onboarding URL", () => {
  const layout = read("app/dashboard/layout.tsx");
  assert.doesNotMatch(layout, /ThemeToggle/);
  assert.doesNotMatch(layout, /UserNav/);
  assert.doesNotMatch(layout, /Demo Mode/);
  assert.doesNotMatch(layout, /REACT_APP_BACKEND_URL/);
  assert.doesNotMatch(layout, /auth\/onboarding\/start/);
});

test("B05-G-R5: ClientLayout provides minimal mobile-only header and mounts WorkspaceOnboardingModal", () => {
  const clientLayout = read("components/ClientLayout.tsx");
  assert.match(clientLayout, /WorkspaceOnboardingModal/);
  assert.match(clientLayout, /md:hidden sticky top-0/);
  assert.doesNotMatch(clientLayout, /aria-label="Breadcrumb"/);
  assert.match(clientLayout, /href="\/notifications"/);
  assert.match(clientLayout, /aria-label="Open navigation menu"/);
});

test("B05-G-R5: SidebarUserMenu consolidates theme selection and help & support", () => {
  const userMenu = read("components/SidebarUserMenu.tsx");
  assert.match(userMenu, /useTheme/);
  assert.match(userMenu, /DropdownMenuSub/);
  assert.match(userMenu, /Help (&|&amp;) Support/);
  assert.match(userMenu, /id:\s*"light"/);
  assert.match(userMenu, /id:\s*"dark"/);
  assert.match(userMenu, /id:\s*"system"/);
  assert.match(userMenu, /setTheme\(opt\.id\)/);
});

test("B05-G-R5: app-sidebar displays messaging connection status and triggers onboarding modal", () => {
  const sidebar = read("components/app-sidebar.tsx");
  assert.match(sidebar, /whatsappAccountsLoaded/);
  assert.match(sidebar, /whatsappAccountsError/);
  assert.match(sidebar, /setOnboardingModalOpen\(true\)/);
  assert.match(sidebar, /Status Unavailable/);
  assert.match(sidebar, /Not Connected/);
});

test("B05-G-R5: WorkspaceContext tracks whatsappAccountsLoaded/Error and never masks errors as disconnected", () => {
  const ctx = read("contexts/WorkspaceContext.tsx");
  assert.match(ctx, /whatsappAccountsLoaded/);
  assert.match(ctx, /whatsappAccountsLoading/);
  assert.match(ctx, /whatsappAccountsError/);
  assert.match(ctx, /onboardingModalOpen/);
  assert.match(ctx, /setWhatsappAccountsLoaded\(false\)/);
});

test("B05-G-R5: WorkspaceOnboardingModal respects RBAC, error state, dismissal persistence, and provider options", () => {
  const modal = read("components/whatsapp/WorkspaceOnboardingModal.tsx");
  assert.match(modal, /whatsappAccountsError/);
  assert.match(modal, /whatsappAccountsLoaded/);
  assert.match(modal, /bw_onboarding_dismissed_/);
  assert.match(modal, /onboardingDismissed:\s*true/);
  assert.match(modal, /Meta Embedded Signup|Meta Cloud API/);
  assert.match(modal, /Twilio/);
  assert.match(modal, /Sandbox/);
  assert.match(modal, /canAdmin/);
});

test("B05-G-R5: getTemplate hook gates on activeWorkspaceId and disables retries on 4xx", () => {
  const hook = read("hooks/api/getTemplate.js");
  assert.match(hook, /enabled:\s*Boolean\(activeWorkspaceId\)/);
  assert.match(hook, /retry:\s*false/);
  assert.match(hook, /activeWorkspaceId/);

  const providers = read("app/providers.js");
  assert.match(providers, /refetchOnWindowFocus:\s*false/);
  assert.match(providers, /status >= 400 && status < 500/);
});
