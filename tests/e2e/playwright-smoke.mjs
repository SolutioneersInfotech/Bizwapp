import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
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

let refuseLogout = false;
let profileDenied = false;
let profileRequiresBearer = false;
let profileAuthority = {type:"legacy"};
let profileWrites = 0;
let onboardingDismissed = false;
let existingProfileBio = "Retained biography from fixture";
const profileBodies=[];
const profileRequests = [];
const apiServer = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", req.headers.origin || "http://localhost:3902");
  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-workspace-id, idempotency-key");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,OPTIONS");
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
  if (url.includes("/api/auth/logout")) {
    if (refuseLogout) { res.writeHead(403); return res.end(JSON.stringify({success:false})); }
    res.setHeader("Set-Cookie", "token=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax");
    return res.end(JSON.stringify({success:true}));
  }
  if (url.includes("/api/auth/profile") && req.method === "PATCH") {
    if (req.headers.authorization !== "Bearer ci_jwt") { res.writeHead(401); return res.end(JSON.stringify({code:"unauthorized"})); }
    let raw="";
    req.on("data",chunk=>{raw+=chunk;});
    req.on("end",()=>{
      const body=JSON.parse(raw);
      profileBodies.push(body);
      if(typeof body.profileBio==="string") existingProfileBio=body.profileBio;
      profileWrites++;
      res.end(JSON.stringify({success:true,user:{id:"u1",email:"ci@bizwapp.test",firstName:"CI",lastName:"Owner",profileBio:existingProfileBio}}));
    });
    return;
  }
  if (url.includes("/api/auth/me")) {
    profileRequests.push(req.headers.authorization || null);
    if (profileDenied) { res.writeHead(403); return res.end(JSON.stringify({code:"workspace_access_denied"})); }
    const authenticated = req.headers.authorization === "Bearer ci_jwt" || (!profileRequiresBearer && /(?:^|; )token=ci_jwt(?:;|$)/.test(req.headers.cookie || ""));
    if (!authenticated) { res.writeHead(401); return res.end(JSON.stringify({code:"unauthorized"})); }
    return res.end(JSON.stringify({ success: true, sessionAuthority:profileAuthority, user: { id: "u1", email: "ci@bizwapp.test", firstName: "CI", lastName: "Owner", profileBio:existingProfileBio,language:"en",timeFormat:"12h",timezone:"UTC" } }));
  }
  if (url.endsWith("/workspaces/ws1") && req.method === "PATCH") { onboardingDismissed=true; return res.end(JSON.stringify({success:true})); }
  if (url.endsWith("/workspaces")) return res.end(JSON.stringify({ success: true, workspaces: [{ id: "ws1", _id: "ws1", name: "CI WS", role: "owner", status: "active", onboardingDismissed }], activeWorkspaceId: "ws1" }));
  if (url.includes("/permissions")) return res.end(JSON.stringify({ success: true, permissions: ["workspace:manage", "team:read", "contacts:read", "conversations:read", "campaigns:read", "automation:read", "reports:read"] }));
  if (url.includes("/subscription")) return res.end(JSON.stringify({ success: true, data: { subscription: { _id: "sub1", workspaceId: "ws1", planCode: "growth", planVersion: 1, status: "trialing", trialEndsAt: new Date(Date.now() + 86400000).toISOString(), currentPeriodStart: new Date().toISOString(), currentPeriodEnd: new Date(Date.now() + 86400000).toISOString(), cancelAtPeriodEnd: false, grandfathered: false, enforcementOverride: "inherit", billingProvider: "none" }, plan: mockCatalog.plans[1], limits: mockCatalog.plans[1].limits, features: mockCatalog.plans[1].features, inactiveStatus: false, enforced: false, readOnlyExportAllowed: true, usage: { periodKey: "2026-12", resources: { contacts: 10, teamMembers: 1, messagingAccounts: 1, activeWorkflows: 0 }, metrics: { messages_sent: 0, campaign_dispatches: 0, workflow_runs: 0, api_calls: 0 } } } }));
  if (url.includes("/billing/profile")) return res.end(JSON.stringify({ profile: { workspaceId: "ws1", legalName: "CI Co", billingEmail: "ci@bizwapp.test", gstin: "29ABCDE1234F1Z5", taxExempt: false, address: { line1: "100 MG Road", state: "KA", postalCode: "560001", country: "IN" } } }));
  if (url.includes("/billing/invoices")) return res.end(JSON.stringify({ invoices: [{ _id: "inv1", workspaceId: "ws1", invoiceNumber: "BZW-202612-0001", type: "invoice", planCode: "growth", planVersion: 1, billingCycle: "monthly", subtotalMinor: 149900, taxMinor: 26982, totalMinor: 176882, currency: "INR", gstin: "29ABCDE1234F1Z5", legalName: "CI Co", status: "paid", issuedAt: new Date().toISOString() }] }));
  if (url.includes("/billing/checkout") && req.method === "POST") return res.end(JSON.stringify({ checkout: { transactionId: "tx1", provider: "razorpay", checkoutMode: "subscription", providerOrderId: null, providerSubscriptionId: "sub_ci_1", keyId: null, currency: "INR", subtotalMinor: 149900, taxMinor: 26982, totalMinor: 176882, planCode: "growth", planVersion: 1, billingCycle: "monthly", status: "created" } }));
  if (url.includes("/analytics")) return res.end(JSON.stringify({ success: true, data: {} })); // Sparse analytics test
  if (url.includes("/whatsapp/accounts")) return res.end(JSON.stringify({ success: true, accounts: [] }));
  return res.end(JSON.stringify({ success: true, data: [], members: [], invitations: [], teams: [], roles: [], rules: [], policies: [], logs: [], keys: [], fields: [], replies: [] }));
});

await new Promise((r) => apiServer.listen(5001, "127.0.0.1", r));

const nextProc = spawn(process.execPath, ["./node_modules/next/dist/bin/next", "start", "-p", "3902", "-H", "127.0.0.1"], {
  env: { ...process.env, NEXT_PUBLIC_API_URL: "http://localhost:5001" },
  stdio: "pipe",
});

// Deterministic readiness poll
for (let i = 0; i < 30; i += 1) {
  try {
    const r = await fetch("http://localhost:3902/pricing");
    if (r.ok) break;
  } catch {}
  await new Promise((r) => setTimeout(r, 500));
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
try {
  const runtimeErrors = [];
  const serverErrors = [];
  page.on("pageerror", (err) => runtimeErrors.push(err.message));
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Minified React error #(321|418)|TypeError/.test(msg.text())) {
      runtimeErrors.push(msg.text());
    }
  });
  page.on("response", (resp) => {
    if (resp.status() >= 500) serverErrors.push(`${resp.status()} ${resp.url()}`);
  });

  await page.goto("http://localhost:3902/", { waitUntil: "networkidle" });
  await page.goto("http://localhost:3902/pricing", { waitUntil: "networkidle" });
  await page.waitForSelector("text=Growth");

  profileRequiresBearer = true;
  await page.goto("http://localhost:3902/login", { waitUntil: "networkidle" });
  await page.fill('input[placeholder="name@company.com"]', "ci@bizwapp.test");
  await page.fill('input[type="password"]', "Password!123");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.waitForFunction(()=>localStorage.getItem("token")==="ci_jwt");
  // Existing optional WhatsApp onboarding is an actual modal and would cover
  // profile/menu actions. Dismiss it through the visible control, never force-click.
  await page.getByRole("button",{name:"Remind me later"}).click();
  await page.waitForFunction(()=>localStorage.getItem("bw_onboarding_dismissed_ws1")==="1");
  await page.waitForLoadState("networkidle");
  assert.equal(onboardingDismissed,true);

  // Saving profile data is not a fresh login; preserve the verified legacy
  // bearer even when the backend does not accept a cookie alone.
  await page.goto("http://localhost:3902/settings?tab=profile", {waitUntil:"networkidle"});
  await page.waitForSelector("#fullName");
  await page.waitForFunction(()=>document.querySelector('textarea[name="profileBio"]')?.value==="Retained biography from fixture");
  await page.fill("#fullName","CI Owner");
  const firstSave=page.waitForResponse(res=>res.url().endsWith("/api/auth/profile") && res.request().method()==="PATCH" && res.status()===200);
  await page.getByRole("button",{name:"Save Changes",exact:true}).click();
  await firstSave;
  await page.getByRole("button",{name:"Save Changes",exact:true}).waitFor();
  assert.equal(profileWrites,1);
  assert.equal("profileBio" in profileBodies[0],false);
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(()=>document.querySelector('textarea[name="profileBio"]')?.value==="Retained biography from fixture");
  await page.fill('textarea[name="profileBio"]',"");
  const secondSave=page.waitForResponse(res=>res.url().endsWith("/api/auth/profile") && res.request().method()==="PATCH" && res.status()===200);
  await page.getByRole("button",{name:"Save Changes",exact:true}).click();
  await secondSave;
  await page.getByRole("button",{name:"Save Changes",exact:true}).waitFor();
  assert.equal(profileWrites,2);
  assert.equal(profileBodies[1].profileBio,"");
  await page.waitForLoadState("networkidle");
  await page.waitForSelector("#fullName");
  await page.waitForFunction(()=>document.querySelector('textarea[name="profileBio"]')?.value==="");
  assert.equal(await page.evaluate(()=>localStorage.getItem("token")),"ci_jwt");
  assert.ok(page.url().includes("/settings"));
  profileRequiresBearer=false;

  for (const route of ["/contacts", "/conversations", "/templates", "/campaigns", "/automation", "/reports"]) {
    await page.goto(`http://localhost:3902${route}`, { waitUntil: "networkidle" });
  }

  await page.goto("http://localhost:3902/settings/workspace?section=billing", { waitUntil: "networkidle" });
  await page.waitForSelector("text=Current Plan: Growth");
  await page.waitForSelector("text=BZW-202612-0001");
  await page.click("text=Select Growth");
  await page.waitForSelector("text=Total Payable:");

  // A stale legacy bearer must not accompany the verified cookie authority.
  profileAuthority={type:"oidc",subject:"issuer-display"};
  await page.route("**/api/oidc/session", route => route.fulfill({ status:200, contentType:"application/json", body:JSON.stringify({authenticated:true,user:{id:"issuer-display",email:"ci@bizwapp.test"}}) }));
  await page.evaluate(()=>localStorage.setItem("token","old-account-token"));
  profileRequests.length = 0;
  await page.reload({waitUntil:"networkidle"});
  await page.waitForSelector("text=Current Plan: Growth");
  assert.ok(profileRequests.length > 0);
  assert.ok(profileRequests.every(value=>value === null));
  assert.equal(await page.evaluate(()=>localStorage.getItem("token")),null);
  // Even a valid canonical API user must be refused if the API authenticated
  // a different cookie/subject than the verified BFF session.
  for (const authority of [{type:"legacy"},{type:"oidc",subject:"other-user"}]) {
    profileAuthority=authority;
    await page.reload({waitUntil:"networkidle"});
    await page.waitForSelector("text=Account access could not be verified");
    assert.equal(await page.locator("text=Current Plan: Growth").count(),0);
  }
  profileAuthority={type:"oidc",subject:"issuer-display"};
  profileDenied=true;
  await page.reload({waitUntil:"networkidle"});
  await page.waitForSelector("text=Account access could not be verified");
  assert.equal(await page.locator("text=Current Plan: Growth").count(),0);
  profileDenied=false;
  profileAuthority={type:"legacy"};
  await page.unroute("**/api/oidc/session");
  // Fresh legacy login still works; explicit logout remains in charge of navigation.
  await page.goto("http://localhost:3902/login",{waitUntil:"networkidle"});
  await page.fill('input[placeholder="name@company.com"]', "ci@bizwapp.test");
  await page.fill('input[type="password"]', "Password!123");
  await page.click('button[type="submit"]');
  await page.waitForURL("**/dashboard");
  await page.waitForFunction(()=>localStorage.getItem("bw_auth_mode")==="legacy" && JSON.parse(localStorage.getItem("user")||"null")?.id==="u1");
  await page.getByRole("button",{name:"User profile menu"}).click();
  refuseLogout=true;
  await page.getByRole("menuitem",{name:"Sign Out"}).click();
  await page.waitForSelector("text=Sign-out not confirmed");
  assert.equal(await page.evaluate(()=>localStorage.getItem("bw_logout_pending")),"1");
  await page.reload({waitUntil:"networkidle"});
  await page.waitForSelector("text=Sign-out not confirmed");
  refuseLogout=false;
  await page.getByRole("button",{name:"Retry sign-out"}).click();
  await page.waitForURL("**/login");
  assert.equal(await page.evaluate(()=>localStorage.getItem("bw_logout_pending")),null);
  // Browser history cannot restore protected content after confirmed logout.
  await page.goBack({waitUntil:"networkidle"});
  await page.waitForURL("**/login**");
  assert.equal(await page.getByRole("button",{name:"User profile menu"}).count(),0);
  await page.goto("http://localhost:3902/dashboard",{waitUntil:"networkidle"});
  await page.waitForURL("**/login**");

  assert.deepEqual(runtimeErrors, [], `Runtime/hydration errors: ${runtimeErrors.join("; ")}`);
  assert.deepEqual(serverErrors, [], `HTTP 5xx errors: ${serverErrors.join("; ")}`);
  console.log("CI_PLAYWRIGHT_SMOKE_PASS");
} catch (err) {
  fs.mkdirSync("test-results", { recursive: true });
  await page.screenshot({ path: path.join("test-results", "playwright-failure.png"), fullPage: true }).catch(() => {});
  throw err;
} finally {
  await browser.close();
  nextProc.kill();
  apiServer.close();
}
