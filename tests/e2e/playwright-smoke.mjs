import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const mockCatalog = {
  plans: [
    {
      code: "free",
      version: 1,
      name: "Free",
      description: "Inbox, contacts, templates",
      limits: { maxContacts: 500, maxTeamMembers: 1, maxMessagingAccounts: 1, maxMonthlyMessages: 500, maxActiveWorkflows: 0 },
      features: { campaigns: false, automation: false, apiKeys: false, advancedRbac: false, sla: false, advancedReports: false },
      pricing: { currency: "INR", monthlyAmountMinor: 0, annualAmountMinor: 0, standardMonthlyAmountMinor: 0, standardAnnualAmountMinor: 0, taxRateBps: 1800 },
      recommended: false,
      isCustom: false,
    },
    {
      code: "growth",
      version: 1,
      name: "Growth",
      description: "Automation, reporting, routing",
      limits: { maxContacts: 50000, maxTeamMembers: 10, maxMessagingAccounts: 3, maxMonthlyMessages: 100000, maxActiveWorkflows: 25 },
      features: { campaigns: true, automation: true, teamRouting: true, apiKeys: true, advancedRbac: false, sla: false, advancedReports: true },
      pricing: { currency: "INR", monthlyAmountMinor: 149900, annualAmountMinor: 1499000, standardMonthlyAmountMinor: 249900, standardAnnualAmountMinor: 2499000, taxRateBps: 1800 },
      recommended: true,
      isCustom: false,
    },
  ],
  addons: [],
  activePromotions: [],
  messagingPolicy: { noMarkup: true, directProviderBilling: true, compulsoryWallet: false, gstRateBps: 1800 },
};

const apiServer = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "http://localhost:3902");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-workspace-id");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,OPTIONS");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }
  res.setHeader("Content-Type", "application/json");
  const url = req.url || "";
  if (url.includes("/public/pricing-catalog")) return res.end(JSON.stringify({ success: true, data: mockCatalog }));
  if (url.toLowerCase().includes("/api/auth/login")) {
    res.setHeader("Set-Cookie", "token=ci_jwt; Path=/; HttpOnly; SameSite=Lax");
    return res.end(JSON.stringify({ success: true, token: "ci_jwt", user: { id: "u1", email: "ci@bizwapp.test", firstName: "CI", lastName: "Owner" } }));
  }
  if (url.includes("/api/auth/me")) return res.end(JSON.stringify({ success: true, user: { id: "u1", email: "ci@bizwapp.test", firstName: "CI", lastName: "Owner" } }));
  if (url.endsWith("/workspaces")) return res.end(JSON.stringify({ success: true, workspaces: [{ id: "ws1", _id: "ws1", name: "CI WS", role: "owner", status: "active" }], activeWorkspaceId: "ws1" }));
  if (url.includes("/permissions")) return res.end(JSON.stringify({ success: true, permissions: ["workspace:manage", "team:read"] }));
  if (url.includes("/subscription")) return res.end(JSON.stringify({ success: true, data: { subscription: { _id: "sub1", workspaceId: "ws1", planCode: "growth", planVersion: 1, status: "trialing", trialEndsAt: new Date(Date.now() + 86400000).toISOString(), currentPeriodStart: new Date().toISOString(), currentPeriodEnd: new Date(Date.now() + 86400000).toISOString(), cancelAtPeriodEnd: false, grandfathered: false, enforcementOverride: "inherit", billingProvider: "none" }, plan: mockCatalog.plans[1], limits: mockCatalog.plans[1].limits, features: mockCatalog.plans[1].features, inactiveStatus: false, enforced: false, readOnlyExportAllowed: true, usage: { periodKey: "2026-12", resources: { contacts: 10, teamMembers: 1, messagingAccounts: 1, activeWorkflows: 0 }, metrics: { messages_sent: 0, campaign_dispatches: 0, workflow_runs: 0, api_calls: 0 } } } }));
  if (url.includes("/billing/invoices")) return res.end(JSON.stringify({ invoices: [] }));
  return res.end(JSON.stringify({ success: true, data: [] }));
});

await new Promise((r) => apiServer.listen(5001, "127.0.0.1", r));

const nextProc = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "start", "-p", "3902", "-H", "127.0.0.1"], {
  env: { ...process.env, NEXT_PUBLIC_API_URL: "http://localhost:5001" },
  stdio: "pipe",
});

await new Promise((resolve) => {
  nextProc.stdout.on("data", (d) => {
    if (d.toString().includes("Ready")) resolve();
  });
  setTimeout(resolve, 8000);
});

const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  const runtimeErrors = [];
  const serverErrors = [];
  page.on("pageerror", (err) => runtimeErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Minified React error #(321|418)/.test(msg.text())) {
      runtimeErrors.push(msg.text());
    }
  });
  page.on("response", (resp) => {
    if (resp.status() >= 500) serverErrors.push(`${resp.status()} ${resp.url()}`);
  });

  await page.goto("http://localhost:3902/", { waitUntil: "networkidle" });
  await page.goto("http://localhost:3902/pricing", { waitUntil: "networkidle" });
  await page.waitForSelector("text=Growth");
  await page.goto("http://localhost:3902/login", { waitUntil: "networkidle" });
  await page.fill('input[type="email"]', "ci@bizwapp.test");
  await page.fill('input[type="password"]', "Password!123");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.goto("http://localhost:3902/settings/workspace?section=billing", { waitUntil: "networkidle" });
  await page.waitForSelector("text=Current Plan: Growth");

  assert.deepEqual(runtimeErrors, [], `Runtime/hydration errors: ${runtimeErrors.join("; ")}`);
  assert.deepEqual(serverErrors, [], `HTTP 5xx errors: ${serverErrors.join("; ")}`);
  console.log("CI_PLAYWRIGHT_SMOKE_PASS");
} finally {
  await browser.close();
  nextProc.kill();
  apiServer.close();
}
