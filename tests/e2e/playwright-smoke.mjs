import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { createHash, randomUUID } from "node:crypto";
import { generateKeyPair, exportJWK, SignJWT } from "jose";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");


// Actual isolated OIDC issuer: signed tokens, authorization code/PKCE/state,
// refresh rotation and held responses to exercise the BFF cookie race. No
// third-party operations; the server and all accounts are synthetic loopback.
const appBase = "http://localhost:3902";
const issuerBase = "http://127.0.0.1:5002";
const audience = "https://api.bizwapp.com";
const clientId = "bizwapp-ci";
const keys = await generateKeyPair("RS256");
const publicJwk = { ...(await exportJWK(keys.publicKey)), kid:"ci-oidc-key", alg:"RS256", use:"sig" };
const codes = new Map();
const refreshCredentials = new Map();
const accessCredentials = new Map();
let nextOidcSubject = "ci-oidc-alpha";
let authorizationExchanges=0;
let heldGrant = null;
let issuerUnavailable=false;
let releaseHeldGrant = null;
function holdGrant(kind, definitiveFailure=false) {
  let started, release;
  const arrived = new Promise(resolve=>{started=resolve;});
  const gate = new Promise(resolve=>{release=resolve;});
  heldGrant={kind,started,gate,definitiveFailure};
  releaseHeldGrant=release;
  return {arrived,release};
}
async function issueTokens(subject, nonce) {
  const name = subject.endsWith("beta") ? "CI Beta" : "CI Alpha";
  const email = subject.endsWith("beta") ? "beta@bizwapp.test" : "alpha@bizwapp.test";
  const access = await new SignJWT({email,name,email_verified:true,token_use:"access"})
    .setProtectedHeader({alg:"RS256",typ:"at+jwt",kid:"ci-oidc-key"})
    .setIssuer(issuerBase).setAudience(audience).setSubject(subject).setJti(randomUUID())
    .setIssuedAt().setExpirationTime("5m").sign(keys.privateKey);
  const identity = await new SignJWT({email,name,email_verified:true,...(nonce ? {nonce} : {})})
    .setProtectedHeader({alg:"RS256",typ:"JWT",kid:"ci-oidc-key"})
    .setIssuer(issuerBase).setAudience(clientId).setSubject(subject)
    .setIssuedAt().setExpirationTime("5m").sign(keys.privateKey);
  const refresh = randomUUID();
  accessCredentials.set(access,subject);
  refreshCredentials.set(refresh,subject);
  return {access_token:access,id_token:identity,refresh_token:refresh,expires_in:300};
}
const issuerServer = http.createServer(async (req,res)=>{
  const url=new URL(req.url||"/",issuerBase);
  const json=(status,body)=>{res.writeHead(status,{"Content-Type":"application/json"});res.end(JSON.stringify(body));};
  if(url.pathname==="/.well-known/openid-configuration") return json(200,{issuer:issuerBase,jwks_uri:issuerBase+"/oauth/jwks"});
  if(url.pathname==="/oauth/jwks") return json(200,{keys:[publicJwk]});
  if(url.pathname==="/v1/auth/social/providers") return json(200,{providers:["google","facebook"]});
  if(url.pathname==="/oauth/auth"){
    const redirect=url.searchParams.get("redirect_uri");
    if(redirect!==appBase+"/api/oidc/callback" || url.searchParams.get("client_id")!==clientId ||
       url.searchParams.get("code_challenge_method")!=="S256") return json(400,{error:"invalid_request"});
    const code=randomUUID();
    codes.set(code,{subject:nextOidcSubject,nonce:url.searchParams.get("nonce"),challenge:url.searchParams.get("code_challenge")});
    const target=new URL(redirect);
    target.searchParams.set("code",code);
    target.searchParams.set("state",url.searchParams.get("state")||"");
    target.searchParams.set("iss",issuerBase);
    res.writeHead(302,{Location:target.href});return res.end();
  }
  if(url.pathname==="/oauth/token" || url.pathname==="/oauth/token/revocation"){
    let raw="";
    for await(const chunk of req) raw+=chunk;
    const fields=new URLSearchParams(raw);
    if(url.pathname.endsWith("/revocation")){
      refreshCredentials.delete(fields.get("token"));
      return json(200,{ok:true});
    }
    if(issuerUnavailable) return json(503,{error:"temporarily_unavailable"});
    if(fields.get("client_id")!==clientId) return json(400,{error:"invalid_client"});
    const grant=fields.get("grant_type");
    let subject,nonce;
    if(grant==="authorization_code"){
      const code=fields.get("code");
      const tx=codes.get(code);
      codes.delete(code);
      const challenge=createHash("sha256").update(fields.get("code_verifier")||"").digest("base64url");
      if(!tx||challenge!==tx.challenge||fields.get("redirect_uri")!==appBase+"/api/oidc/callback") return json(400,{error:"invalid_grant"});
      subject=tx.subject;nonce=tx.nonce;authorizationExchanges++;
    }else if(grant==="refresh_token"){
      const refresh=fields.get("refresh_token");
      subject=refreshCredentials.get(refresh);
      refreshCredentials.delete(refresh);
      if(!subject) return json(400,{error:"invalid_grant"});
    }else return json(400,{error:"unsupported_grant_type"});
    if(heldGrant?.kind===grant){
      const pending=heldGrant;heldGrant=null;pending.started();await pending.gate;
      if(pending.definitiveFailure) return json(400,{error:"invalid_grant"});
    }
    return json(200,await issueTokens(subject,nonce));
  }
  return json(404,{error:"not_found"});
});
await new Promise(resolve=>issuerServer.listen(5002,"127.0.0.1",resolve));
function actualOidcSubject(req) {
  const cookie=(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("sol_access_token="));
  return cookie ? accessCredentials.get(cookie.slice("sol_access_token=".length)) : undefined;
}
function mockOidcUser(subject) {
  const beta=subject.endsWith("beta");
  return {id:beta?"oidc-account-b":"oidc-account-a",email:beta?"beta@bizwapp.test":"alpha@bizwapp.test",firstName:"CI",lastName:beta?"Beta":"Alpha",profileBio:""};
}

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
let profileAttempts = 0;
let heldBetaProfile = null;
let heldLegacyLogin = null;
let heldLegacyBetaProfile = null;
let heldDirectGoogle = null;
let directCallbackCompat=false;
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
  if (url === "/api/auth/auth/google" && req.method === "GET") {
    const send=()=>{res.setHeader("Set-Cookie", ["token=ci_google_jwt; Path=/; HttpOnly; SameSite=Lax",`bw_legacy_public_generation=${randomUUID()}; Path=/; SameSite=Lax`]);res.writeHead(302,{Location:appBase+(directCallbackCompat?"/auth/callback?token=ci_beta_jwt":"/dashboard")});res.end();};
    if(heldDirectGoogle){const hold=heldDirectGoogle;heldDirectGoogle=null;hold.started();void hold.gate.then(send);return;}
    return send();
  }
  if (url.toLowerCase().includes("/api/auth/login")) {
    let raw="";
    req.on("data",chunk=>{raw+=chunk;});
    req.on("end",async()=>{
      const body=JSON.parse(raw||"{}");
      if(body.identifier==="fail@bizwapp.test"){res.writeHead(401);return res.end(JSON.stringify({message:"Invalid credentials."}));}
      const beta=body.identifier==="legacy-beta@bizwapp.test";
      if(heldLegacyLogin && (heldLegacyLogin.identifier ? heldLegacyLogin.identifier===body.identifier : beta)){const hold=heldLegacyLogin;heldLegacyLogin=null;hold.started();await hold.gate;}
      const token=beta?"ci_beta_jwt":"ci_jwt";
      res.setHeader("Set-Cookie", [`token=${token}; Path=/; HttpOnly; SameSite=Lax`,`bw_legacy_public_generation=${randomUUID()}; Path=/; SameSite=Lax`]);
      return res.end(JSON.stringify({ success: true, token, user: beta?{id:"legacy-account-b",email:"legacy-beta@bizwapp.test",firstName:"Legacy",lastName:"Beta"}:{ id:"u1",email:"ci@bizwapp.test",firstName:"CI",lastName:"Owner" } }));
    });
    return;
  }
  if (url.includes("/api/auth/logout")) {
    if (refuseLogout) { res.writeHead(403); return res.end(JSON.stringify({success:false})); }
    res.setHeader("Set-Cookie", ["token=; Path=/; HttpOnly; Max-Age=0; SameSite=Lax",`bw_legacy_public_generation=${randomUUID()}; Path=/; SameSite=Lax`]);
    return res.end(JSON.stringify({success:true}));
  }
  if (url.includes("/api/auth/profile") && req.method === "PATCH") {
    profileAttempts++;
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
    const realSubject=actualOidcSubject(req);
    if(realSubject && !req.headers.authorization) {
      const result=()=>res.end(JSON.stringify({success:true,sessionAuthority:{type:"oidc",subject:realSubject},user:mockOidcUser(realSubject)}));
      if(realSubject.endsWith("beta") && heldBetaProfile){heldBetaProfile.started();void heldBetaProfile.gate.then(result);return;}
      return result();
    }
    if (profileDenied) { res.writeHead(403); return res.end(JSON.stringify({code:"workspace_access_denied"})); }
    const bearer=(req.headers.authorization||"").startsWith("Bearer ")?req.headers.authorization.slice(7):null;
    const cookie=(req.headers.cookie||"").split(";").map(x=>x.trim()).find(x=>x.startsWith("token="))?.slice(6);
    const credential=bearer || (!profileRequiresBearer?cookie:null);
    if(credential==="ci_google_jwt") return res.end(JSON.stringify({success:true,sessionAuthority:{type:"legacy",method:"google-direct"},user:{id:"legacy-google-account",email:"legacy-google@bizwapp.test",firstName:"Legacy",lastName:"Google"}}));
    if (credential!=="ci_jwt" && credential!=="ci_beta_jwt") { res.writeHead(401); return res.end(JSON.stringify({code:"unauthorized"})); }
    if(credential==="ci_beta_jwt") {
      const result=()=>res.end(JSON.stringify({success:true,sessionAuthority:{type:"legacy"},user:{id:"legacy-account-b",email:"legacy-beta@bizwapp.test",firstName:"Legacy",lastName:"Beta"}}));
      if(heldLegacyBetaProfile){heldLegacyBetaProfile.started();void heldLegacyBetaProfile.gate.then(result);return;}
      return result();
    }
    return res.end(JSON.stringify({ success: true, sessionAuthority:profileAuthority, user: { id: "u1", email: "ci@bizwapp.test", firstName: "CI", lastName: "Owner", profileBio:existingProfileBio,language:"en",timeFormat:"12h",timezone:"UTC" } }));
  }
  if (url.endsWith("/workspaces/ws1") && req.method === "PATCH") { onboardingDismissed=true; return res.end(JSON.stringify({success:true})); }
  if (url.endsWith("/workspaces") && actualOidcSubject(req)) {
    const beta=actualOidcSubject(req).endsWith("beta"), id=beta?"ws-beta":"ws-alpha";
    return res.end(JSON.stringify({success:true,workspaces:[{id,_id:id,name:beta?"Beta Workspace":"Alpha Workspace",role:"owner",status:"active",onboardingDismissed:true}],activeWorkspaceId:id}));
  }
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
  env: { ...process.env, NEXT_PUBLIC_API_URL: "http://localhost:5001", AUTH_ISSUER:issuerBase, AUTH_CLIENT_ID:clientId, AUTH_AUDIENCE:audience, AUTH_REDIRECT_URI:appBase+"/api/oidc/callback", AUTH_SESSION_SECRET:"isolated-ci-test-cookie-secret-not-for-production-1234567890" },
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


// Delayed Set-Cookie and account-switch regressions against the actual compiled
// BFF, not the earlier mocked OIDC display endpoint.
// Legitimate app button submits the same-origin POST from a fresh public page.
const buttonContext=await browser.newContext({viewport:{width:1440,height:900}});
try {
  const buttonPage=await buttonContext.newPage();
  nextOidcSubject="ci-oidc-alpha";
  await buttonPage.goto(appBase+"/login",{waitUntil:"networkidle"});
  const start=buttonPage.waitForResponse(r=>r.url()===appBase+"/api/oidc/login?idp=google"&&r.request().method()==="POST");
  await buttonPage.getByRole("button",{name:"Continue with Google"}).click();
  assert.equal((await start).status(),303);
  await buttonPage.waitForURL("**/dashboard");
  await buttonPage.getByRole("button",{name:"User profile menu"}).waitFor();
  console.log("CI_OIDC_APP_LOGIN_POST_PASS");
} finally { await buttonContext.close(); }
const realContext=await browser.newContext({viewport:{width:1440,height:900}});
let graphAttempts=0;
await realContext.route("https://graph.facebook.com/**", route=>{graphAttempts++;return route.abort();});
let realPage;
const boundedArrival=(p,label)=>new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(new Error(label+" did not reach mock token endpoint")),6000);p.then(()=>{clearTimeout(timer);resolve();},reject);});
try {
  const getSession=()=>realContext.request.get(appBase+"/api/oidc/session");
  const assertReadNoCookieWrite=response=>assert.equal(response.headersArray().filter(h=>h.name.toLowerCase()==="set-cookie").length,0);
  const signOut=()=>realContext.request.post(appBase+"/api/oidc/logout",{headers:{Origin:appBase}});
  const getLogin=()=>realContext.request.post(appBase+"/api/oidc/login?idp=google",{maxRedirects:0,headers:{Origin:appBase,"Sec-Fetch-Site":"same-origin"}});
  const beginCallback=async()=>{
    const loginResponse=await getLogin();assert.equal(loginResponse.status(),303);
    const provider=await realContext.request.get(loginResponse.headers().location,{maxRedirects:0});assert.equal(provider.status(),302);
    return provider.headers().location;
  };
  const submitSameOriginLogin=async(page)=>{
    await page.goto(appBase+"/login",{waitUntil:"networkidle"});
    await page.evaluate(()=>{
      const form=document.createElement("form");form.method="POST";form.action="/api/oidc/login?idp=google";document.body.appendChild(form);form.submit();
    });
  };
  const explicitLogin=async(page,subject)=>{
    nextOidcSubject=subject;
    await submitSameOriginLogin(page);
    await page.waitForURL("**/dashboard");
    await page.getByRole("button",{name:"User profile menu"}).waitFor();
  };
  const firstCallback=await beginCallback();
  assert.equal((await realContext.request.get(firstCallback,{maxRedirects:0})).status(),302);
  assert.equal((await (await getSession()).json()).user.id,"ci-oidc-alpha");


  // Actual top-level cross-site navigation and cross-site forms cannot advance
  // the login generation. The existing Alpha session survives untouched.
  const protectedCookies=await realContext.cookies();
  const external=await realContext.newPage();
  try {
    await external.goto(issuerBase+"/");
    await external.evaluate(target=>{
      const a=document.createElement("a");a.href=target;a.textContent="External link";document.body.appendChild(a);
    },appBase+"/api/oidc/login?idp=google");
    const forced=external.waitForResponse(r=>r.url()===appBase+"/api/oidc/login?idp=google");
    await external.getByText("External link",{exact:true}).click();
    const forcedResponse=await forced;
    assert.equal(forcedResponse.status(),303);
    assert.equal((await forcedResponse.headerValues("set-cookie")).length,0);
    await external.goto(issuerBase+"/");
    await external.evaluate(target=>{
      const form=document.createElement("form");form.method="post";form.action=target;
      const button=document.createElement("button");button.type="submit";button.textContent="External submit";form.appendChild(button);document.body.appendChild(form);
    },appBase+"/api/oidc/login?idp=google");
    const crossPost=external.waitForResponse(r=>r.url()===appBase+"/api/oidc/login?idp=google"&&r.request().method()==="POST");
    await external.getByRole("button",{name:"External submit"}).click();
    const denied=await crossPost;
    assert.equal(denied.status(),403);
    assert.equal((await denied.headerValues("set-cookie")).length,0);
    const noOrigin=await realContext.request.post(appBase+"/api/oidc/login?idp=google",{maxRedirects:0});
    assert.equal(noOrigin.status(),403);
    assertReadNoCookieWrite(noOrigin);
    const currentCookies=await realContext.cookies();
    for(const name of ["sol_access_token","sol_refresh_token","sol_id_token","bw_oidc_session_binding","bw_oidc_public_generation","bw_oidc_public_credential_generation","bw_oidc_login_generation"]){
      assert.equal(currentCookies.find(c=>c.name===name)?.value,protectedCookies.find(c=>c.name===name)?.value);
    }
    assert.equal((await (await getSession()).json()).user.id,"ci-oidc-alpha");
    console.log("CI_OIDC_CROSS_SITE_LOGIN_DENIED_PASS");
  } finally { await external.close(); }

  // Remove access only so actual BFF refresh is initiated. Hold token issuance
  // until *after* a second request's logout proof, then release the late response.
  await realContext.clearCookies({name:"sol_access_token"});
  issuerUnavailable=true;
  assert.equal((await getSession()).status(),503);
  assert.ok((await realContext.cookies()).some(cookie=>cookie.name==="sol_refresh_token" && cookie.value));
  issuerUnavailable=false;
  const refresh=holdGrant("refresh_token");
  const lateRefresh=realContext.request.get(appBase+"/api/oidc/session");
  await boundedArrival(refresh.arrived,"Held refresh");
  const logoutResponse=await signOut();
  assert.equal(logoutResponse.status(),200);
  assert.equal((await (await getSession()).json()).authenticated,false);
  refresh.release();
  assert.equal((await (await lateRefresh).json()).authenticated,true);
  assert.ok((await realContext.cookies()).some(cookie=>cookie.name==="sol_access_token" && cookie.value));
  const rejectedRefresh=await getSession();
  assert.equal((await rejectedRefresh.json()).authenticated,false);
  assertReadNoCookieWrite(rejectedRefresh);
  assert.ok((await realContext.cookies()).some(cookie=>cookie.name==="sol_access_token" && cookie.value));

  // Start authorization before logout; callback already exchanging its code
  // when another tab signs out. A late token response cannot outrun the fence.
  const callbackUrl=await beginCallback();
  const callback=holdGrant("authorization_code");
  const lateCallback=realContext.request.get(callbackUrl,{maxRedirects:0});
  await boundedArrival(callback.arrived,"Held callback");
  assert.equal((await signOut()).status(),200);
  assert.equal((await (await getSession()).json()).authenticated,false);
  callback.release();
  assert.equal((await lateCallback).status(),302);
  assert.ok((await realContext.cookies()).some(cookie=>cookie.name==="sol_access_token" && cookie.value));
  const rejectedCallback=await getSession();
  assert.equal((await rejectedCallback.json()).authenticated,false);
  assertReadNoCookieWrite(rejectedCallback);
  assert.ok((await realContext.cookies()).some(cookie=>cookie.name==="sol_access_token" && cookie.value));

  // A callback that has not started exchanging cannot consume a pre-logout transaction.
  const preLogoutCallback=await beginCallback();
  const exchangeCount=authorizationExchanges;
  assert.equal((await signOut()).status(),200);
  const staleCallback=await realContext.request.get(preLogoutCallback,{maxRedirects:0});
  assert.ok(staleCallback.headers().location.includes("error=invalid_state"));
  assert.equal(authorizationExchanges,exchangeCount);
  // Invalid signed fence never authorizes a session and is recoverable by explicit logout.
  await realContext.addCookies([{name:"bw_oidc_logout_fence",value:"invalid-fence",url:appBase,httpOnly:true,secure:true,sameSite:"Lax"}]);
  const invalidFence=await getSession();
  assert.equal(invalidFence.status(),409);
  assertReadNoCookieWrite(invalidFence);
  assert.ok((await getLogin()).headers().location.includes("error=invalid_session_fence"));
  assert.equal((await signOut()).status(),200);

  // Different-subject login without a logout uses a new independent generation.
  // A held Alpha refresh cannot overwrite Beta authority under the same fence.
  nextOidcSubject="ci-oidc-alpha";
  const alphaStart=await beginCallback();
  assert.equal((await realContext.request.get(alphaStart,{maxRedirects:0})).status(),302);
  assert.equal((await (await getSession()).json()).user.id,"ci-oidc-alpha");
  await realContext.clearCookies({name:"sol_access_token"});
  const switchedRefresh=holdGrant("refresh_token");
  const oldRefresh=realContext.request.get(appBase+"/api/oidc/session");
  await boundedArrival(switchedRefresh.arrived,"Held old-account refresh");
  nextOidcSubject="ci-oidc-beta";
  const betaStart=await beginCallback();
  assert.equal((await realContext.request.get(betaStart,{maxRedirects:0})).status(),302);
  assert.equal((await (await getSession()).json()).user.id,"ci-oidc-beta");
  switchedRefresh.release();
  assert.equal((await (await oldRefresh).json()).user.id,"ci-oidc-alpha");
  const markerPair=await realContext.cookies();
  const marker=(name)=>markerPair.find(cookie=>cookie.name===name)?.value;
  assert.ok(marker("bw_oidc_public_generation"));
  assert.ok(marker("bw_oidc_public_credential_generation"));
  assert.notEqual(marker("bw_oidc_public_generation"),marker("bw_oidc_public_credential_generation"));
  assert.equal((await (await getSession()).json()).authenticated,false);

  // Hold the actual mismatched-generation read response at the browser
  // boundary, complete a newer callback, then deliver the stale HTTP reply.
  const staleReadPage=await realContext.newPage();
  try {
    await staleReadPage.goto(appBase+"/login",{waitUntil:"networkidle"});
    let arrived,release;
    const gotRead=new Promise(resolve=>{arrived=resolve;});
    const deliverRead=new Promise(resolve=>{release=resolve;});
    await staleReadPage.route("**/api/oidc/session?stale-proof=1",async route=>{
      const response=await route.fetch();
      arrived(response);
      await deliverRead;
      await route.fulfill({response});
    });
    const delayedRead=staleReadPage.evaluate(async()=>await (await fetch("/api/oidc/session?stale-proof=1",{cache:"no-store"})).json());
    const staleReply=await gotRead;
    try {
      assert.equal((await staleReply.json()).authenticated,false);
      assertReadNoCookieWrite(staleReply);
      nextOidcSubject="ci-oidc-beta";
      const newerStart=await beginCallback();
      assert.equal((await realContext.request.get(newerStart,{maxRedirects:0})).status(),302);
      assert.equal((await (await getSession()).json()).user.id,"ci-oidc-beta");
    } finally { release(); }
    assert.equal((await delayedRead).authenticated,false);
    assert.equal((await (await getSession()).json()).user.id,"ci-oidc-beta");
  } finally { await staleReadPage.close(); }


  // a new login. Read-side anonymous replies must not erase its cookies.
  nextOidcSubject="ci-oidc-alpha";
  const failingStart=await beginCallback();
  assert.equal((await realContext.request.get(failingStart,{maxRedirects:0})).status(),302);
  await realContext.clearCookies({name:"sol_access_token"});
  const failedRefresh=holdGrant("refresh_token",true);
  const lateFailure=realContext.request.get(appBase+"/api/oidc/session");
  await boundedArrival(failedRefresh.arrived,"Held definitive refresh failure");
  nextOidcSubject="ci-oidc-beta";
  const freshStart=await beginCallback();
  assert.equal((await realContext.request.get(freshStart,{maxRedirects:0})).status(),302);
  const freshCookies=await realContext.cookies();
  assert.equal((await (await getSession()).json()).user.id,"ci-oidc-beta");
  failedRefresh.release();
  const staleFailure=await lateFailure;
  assert.equal((await staleFailure.json()).authenticated,false);
  assertReadNoCookieWrite(staleFailure);
  const afterFailure=await realContext.cookies();
  for(const name of ["sol_access_token","sol_refresh_token","sol_id_token","bw_oidc_session_binding","bw_oidc_public_credential_generation"]){
    assert.equal(afterFailure.find(c=>c.name===name)?.value,freshCookies.find(c=>c.name===name)?.value);
  }
  assert.equal((await (await getSession()).json()).user.id,"ci-oidc-beta");
  console.log("CI_OIDC_STALE_READ_NO_COOKIE_DELETE_PASS");


  // outrun a newer explicit login under the same logout fence either.
  nextOidcSubject="ci-oidc-alpha";
  const earlierCallbackUrl=await beginCallback();
  const earlierCallback=holdGrant("authorization_code");
  const oldLogin=realContext.request.get(earlierCallbackUrl,{maxRedirects:0});
  await boundedArrival(earlierCallback.arrived,"Held old-account callback");
  nextOidcSubject="ci-oidc-beta";
  const laterCallbackUrl=await beginCallback();
  assert.equal((await realContext.request.get(laterCallbackUrl,{maxRedirects:0})).status(),302);
  assert.equal((await (await getSession()).json()).user.id,"ci-oidc-beta");
  earlierCallback.release();
  assert.equal((await oldLogin).status(),302);
  assert.equal((await (await getSession()).json()).authenticated,false);

  // Explicit new transaction binds the latest fence and generation and succeeds.
  realPage=await realContext.newPage();
  realPage.on("pageerror",err=>runtimeErrors.push(err.message));
  realPage.on("response",resp=>{if(resp.status()>=500) serverErrors.push(`${resp.status()} ${resp.url()}`);});
  await explicitLogin(realPage,"ci-oidc-alpha");
  await realPage.getByRole("button",{name:"User profile menu"}).waitFor();
  await realPage.waitForFunction(()=>JSON.parse(localStorage.getItem("user")||"null")?.id==="oidc-account-a");
  await realPage.waitForFunction(()=>document.cookie.includes("bw_oidc_public_generation=") && !document.cookie.includes("sol_access_token="));
  await realPage.evaluate(()=>{
    localStorage.setItem("bw_whatsapp_auth_owner",localStorage.getItem("bw_verified_identity"));
    localStorage.setItem("whatsapp_auth",JSON.stringify({phoneNumberId:"fixture",whatsappBusinessAccountId:"fixture",accessToken:"fixture-never-send"}));
  });
  await realPage.goto(appBase+"/settings?tab=profile",{waitUntil:"networkidle"});
  await realPage.waitForSelector("#fullName");
  const alphaRev=await realPage.evaluate(()=>localStorage.getItem("bw_session_changed"));
  const second=await realContext.newPage();
  second.on("pageerror",err=>runtimeErrors.push(err.message));
  second.on("response",resp=>{if(resp.status()>=500) serverErrors.push(`${resp.status()} ${resp.url()}`);});
  // Same auth mode, different validated subject and canonical app account.
  // Hold B's canonical profile after callback cookies changed, before storage
  // revision is published. A stale user action in A must not reach the API.
  let betaStarted,betaRelease;
  const betaArrival=new Promise(resolve=>{betaStarted=resolve;});
  const betaGate=new Promise(resolve=>{betaRelease=resolve;});
  heldBetaProfile={started:betaStarted,gate:betaGate,release:betaRelease};
  nextOidcSubject="ci-oidc-beta";
  await submitSameOriginLogin(second);
  await boundedArrival(betaArrival,"Held beta profile");
  assert.equal(await realPage.evaluate(()=>localStorage.getItem("bw_session_changed")),alphaRev);
  const priorAttempts=profileAttempts;
  await realPage.evaluate(()=>{
    // Models a queued click without activating the old browser tab.
    const button=Array.from(document.querySelectorAll("button")).find(el=>el.textContent?.trim()==="Save Changes");
    if(button && !button.disabled) button.click();
    else window.dispatchEvent(new Event("focus"));
  });
  await realPage.waitForSelector("#fullName",{state:"hidden"});
  assert.equal(profileAttempts,priorAttempts);
  heldBetaProfile=null;betaRelease();
  await second.waitForURL("**/dashboard");
  await second.getByRole("button",{name:"User profile menu"}).filter({hasText:"CI Beta"}).waitFor();
  await second.waitForFunction(()=>JSON.parse(localStorage.getItem("user")||"null")?.id==="oidc-account-b");
  assert.notEqual(await second.evaluate(()=>localStorage.getItem("bw_session_changed")),alphaRev);
  assert.equal(await second.evaluate(()=>localStorage.getItem("whatsapp_auth")),null);
  assert.equal(await second.evaluate(()=>localStorage.getItem("bw_whatsapp_auth_owner")),null);
  assert.equal(graphAttempts,0);
  await realPage.bringToFront();
  const betaMenu=realPage.getByRole("button",{name:"User profile menu"}).filter({hasText:"CI Beta"});
  await betaMenu.waitFor();
  await betaMenu.click();
  await realPage.getByText("beta@bizwapp.test",{exact:true}).waitFor();
  assert.equal(await realPage.getByText("alpha@bizwapp.test",{exact:true}).count(),0);
  await realPage.keyboard.press("Escape");
  const betaRev=await second.evaluate(()=>localStorage.getItem("bw_session_changed"));
  await second.reload({waitUntil:"networkidle"});
  await second.getByRole("button",{name:"User profile menu"}).waitFor();
  assert.equal(await second.evaluate(()=>localStorage.getItem("bw_session_changed")),betaRev);
  await second.getByRole("button",{name:"User profile menu"}).click();
  await second.getByRole("menuitem",{name:"Sign Out"}).click();
  await second.waitForURL("**/login**");
  await realPage.waitForURL("**/login**");
  assert.equal(await realPage.getByRole("button",{name:"User profile menu"}).count(),0);
  console.log("CI_OIDC_FENCE_AND_CROSS_TAB_PASS");
} catch(err) {
  fs.mkdirSync("test-results",{recursive:true});
  if(realPage) await realPage.screenshot({path:path.join("test-results","oidc-fence-failure.png"),fullPage:true}).catch(()=>{});
  throw err;
} finally {
  releaseHeldGrant?.();
  heldGrant=null;
  if(heldBetaProfile){heldBetaProfile.release?.();heldBetaProfile=null;}
  await realContext.close();
}


  // Legacy-cookie-only cross-tab intent: close A before another tab's password
  // login can mutate the common cookie; a failed proof remains retryable.
  const legacyContext=await browser.newContext({viewport:{width:1440,height:900}});
  let releaseLogin,releaseProfile;
  try {
    const a=await legacyContext.newPage();
    const b=await legacyContext.newPage();
    const submit=async(p,identifier)=>{
      await p.fill('input[placeholder="name@company.com"]',identifier);
      await p.fill('input[type="password"]',"Password!123");
      await p.click('button[type="submit"]');
    };
    await a.goto(appBase+"/login",{waitUntil:"networkidle"});await submit(a,"ci@bizwapp.test");
    await a.waitForURL("**/dashboard");
    await a.getByRole("button",{name:"User profile menu"}).waitFor();
    await a.goto(appBase+"/settings?tab=profile",{waitUntil:"networkidle"});
    await a.waitForSelector("#fullName");
    assert.equal(await a.evaluate(()=>localStorage.getItem("token")),null);
    await b.goto(appBase+"/login",{waitUntil:"networkidle"});
    await submit(b,"fail@bizwapp.test");
    await b.getByText("Invalid credentials.",{exact:true}).waitFor();
    await a.waitForSelector("#fullName",{state:"hidden"});
    assert.equal(await a.getByRole("button",{name:"User profile menu"}).count(),0);
    assert.ok(await b.evaluate(()=>localStorage.getItem("bw_legacy_auth_intent")!==localStorage.getItem("bw_legacy_auth_intent_done")));

    let loginStarted,profileStarted;
    const loginArrival=new Promise(resolve=>{loginStarted=resolve;});
    const loginGate=new Promise(resolve=>{releaseLogin=resolve;});
    const profileArrival=new Promise(resolve=>{profileStarted=resolve;});
    const profileGate=new Promise(resolve=>{releaseProfile=resolve;});
    heldLegacyLogin={started:loginStarted,gate:loginGate};
    heldLegacyBetaProfile={started:profileStarted,gate:profileGate};
    await submit(b,"legacy-beta@bizwapp.test");
    await boundedArrival(loginArrival,"Held legacy login");
    const oldAttempts=profileAttempts;
    await a.evaluate(()=>{
      const button=Array.from(document.querySelectorAll("button")).find(el=>el.textContent?.trim()==="Save Changes");
      if(button && !button.disabled) button.click();
    });
    assert.equal(profileAttempts,oldAttempts);
    releaseLogin();
    await boundedArrival(profileArrival,"Held legacy beta profile");
    // The shared cookie has changed, but authoritative completion is held.
    assert.ok((await legacyContext.cookies()).some(cookie=>cookie.name==="token" && cookie.value==="ci_beta_jwt"));
    assert.equal(await a.getByRole("button",{name:"User profile menu"}).count(),0);
    assert.ok(await b.evaluate(()=>localStorage.getItem("bw_legacy_auth_intent")!==localStorage.getItem("bw_legacy_auth_intent_done")));
    heldLegacyBetaProfile=null;releaseProfile();
    await b.waitForURL("**/dashboard");
    await b.getByRole("button",{name:"User profile menu"}).filter({hasText:"Legacy Beta"}).waitFor();
    await a.bringToFront();
    await a.getByRole("button",{name:"User profile menu"}).filter({hasText:"Legacy Beta"}).waitFor();
    assert.equal(await b.evaluate(()=>localStorage.getItem("bw_legacy_auth_intent")===localStorage.getItem("bw_legacy_auth_intent_done")),true);
    // Model a late older password-cookie response after the newer proof won.
    // Cookie-only rehydration must not silently adopt Alpha again.
    const betaFingerprint=await b.evaluate(()=>localStorage.getItem("bw_verified_identity"));
    await legacyContext.addCookies([{name:"token",value:"ci_jwt",url:appBase,httpOnly:true,sameSite:"Lax"},{name:"bw_legacy_public_generation",value:randomUUID(),url:appBase,httpOnly:false,sameSite:"Lax"}]);
    await a.reload({waitUntil:"networkidle"});
    await a.waitForSelector("text=Account access could not be verified");
    assert.equal(await a.getByRole("button",{name:"User profile menu"}).count(),0);
    assert.equal(await a.evaluate(()=>localStorage.getItem("bw_verified_identity")),betaFingerprint);
    console.log("CI_LEGACY_INTENT_CROSS_TAB_PASS");
  } finally {
    releaseLogin?.();releaseProfile?.();
    heldLegacyLogin=null;heldLegacyBetaProfile=null;
    await legacyContext.close();
  }


  // Logout while an ordinary password response is already in flight: the
  // backend token may still arrive, but the browser must not adopt it silently.
  const logoutRaceContext=await browser.newContext({viewport:{width:1440,height:900}});
  let releaseLatePassword;
  try {
    const pendingPage=await logoutRaceContext.newPage();
    const clearingPage=await logoutRaceContext.newPage();
    await pendingPage.goto(appBase+"/login",{waitUntil:"networkidle"});
    let started;
    const arrived=new Promise(resolve=>{started=resolve;});
    const gate=new Promise(resolve=>{releaseLatePassword=resolve;});
    heldLegacyLogin={started,gate};
    await pendingPage.fill('input[placeholder="name@company.com"]',"legacy-beta@bizwapp.test");
    await pendingPage.fill('input[type="password"]',"Password!123");
    const lateResponse=pendingPage.waitForResponse(res=>res.url().toLowerCase().endsWith("/api/auth/login")&&res.status()===200);
    await pendingPage.click('button[type="submit"]');
    await boundedArrival(arrived,"Held password across logout");
    await clearingPage.goto(appBase+"/login",{waitUntil:"networkidle"});
    await clearingPage.getByRole("button",{name:"Clear previous attempt"}).click();
    await clearingPage.waitForFunction(()=>localStorage.getItem("bw_verified_identity")==="signed-out-pending-legacy" && localStorage.getItem("bw_logout_pending")===null);
    releaseLatePassword();
    await lateResponse;
    assert.ok((await logoutRaceContext.cookies()).some(cookie=>cookie.name==="token" && cookie.value==="ci_beta_jwt"));
    await clearingPage.goto(appBase+"/dashboard",{waitUntil:"networkidle"});
    await clearingPage.waitForSelector("text=Account access could not be verified");
    assert.equal(await clearingPage.getByRole("button",{name:"User profile menu"}).count(),0);
    assert.equal(await clearingPage.evaluate(()=>localStorage.getItem("bw_verified_identity")),"signed-out-pending-legacy");
    // Fresh explicit password login acknowledges a new intent and may recover.
    await clearingPage.goto(appBase+"/login",{waitUntil:"networkidle"});
    await clearingPage.fill('input[placeholder="name@company.com"]',"legacy-beta@bizwapp.test");
    await clearingPage.fill('input[type="password"]',"Password!123");
    await clearingPage.click('button[type="submit"]');
    await clearingPage.waitForURL("**/dashboard");
    await clearingPage.getByRole("button",{name:"User profile menu"}).filter({hasText:"Legacy Beta"}).waitFor();
    assert.notEqual(await clearingPage.evaluate(()=>localStorage.getItem("bw_verified_identity")),"signed-out-pending-legacy");
    console.log("CI_LEGACY_LOGOUT_TOMBSTONE_PASS");
  } finally {
    releaseLatePassword?.();
    heldLegacyLogin=null;
    await logoutRaceContext.close();
  }


  // Historical direct-Google recovery after the narrow tombstone needs both
  // a user-initiated direct intent and the backend's verified marked method.
  const directContext=await browser.newContext({viewport:{width:1440,height:900}});
  let releaseDirect;
  try {
    const recovery=await directContext.newPage();
    await recovery.route("**/api/oidc/providers",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({oidc:false,providers:["google"],legacyGoogle:true})}));
    await recovery.goto(appBase+"/login",{waitUntil:"networkidle"});
    await recovery.evaluate(()=>localStorage.setItem("bw_verified_identity","signed-out-pending-legacy"));
    await recovery.reload({waitUntil:"networkidle"});
    let directStarted;
    const directArrival=new Promise(resolve=>{directStarted=resolve;});
    const directGate=new Promise(resolve=>{releaseDirect=resolve;});
    heldDirectGoogle={started:directStarted,gate:directGate};
    const click=recovery.getByRole("button",{name:"Continue with Google"}).click();
    await boundedArrival(directArrival,"Held marked legacy Google recovery");
    // The explicit Google intent alone must NOT admit a late password cookie.
    await directContext.addCookies([{name:"token",value:"ci_beta_jwt",url:appBase,httpOnly:true,sameSite:"Lax"},{name:"bw_legacy_public_generation",value:randomUUID(),url:appBase,httpOnly:false,sameSite:"Lax"}]);
    const watch=await directContext.newPage();
    await watch.goto(appBase+"/dashboard",{waitUntil:"networkidle"});
    await watch.waitForSelector("text=A sign-in attempt is in progress or could not be confirmed.");
    assert.equal(await watch.getByRole("button",{name:"User profile menu"}).count(),0);
    releaseDirect();await click;
    await recovery.waitForURL("**/dashboard");
    await recovery.getByRole("button",{name:"User profile menu"}).filter({hasText:"Legacy Google"}).waitFor();
    assert.equal(await recovery.evaluate(()=>localStorage.getItem("bw_legacy_auth_intent")===localStorage.getItem("bw_legacy_auth_intent_done")),true);
    assert.notEqual(await recovery.evaluate(()=>localStorage.getItem("bw_verified_identity")),"signed-out-pending-legacy");
    console.log("CI_LEGACY_DIRECT_RECOVERY_PASS");
  } finally {
    releaseDirect?.();
    heldDirectGoogle=null;
    await directContext.close();
  }


  // A superseded request can still write a late cookie even when the latest
  // explicit intent has already completed before the user signs out.
  const supersededContext=await browser.newContext({viewport:{width:1440,height:900}});
  let releaseOlder;
  try {
    const older=await supersededContext.newPage();
    const newer=await supersededContext.newPage();
    const submit=async(p,identifier)=>{
      await p.fill('input[placeholder="name@company.com"]',identifier);
      await p.fill('input[type="password"]',"Password!123");
      await p.click('button[type="submit"]');
    };
    await older.goto(appBase+"/login",{waitUntil:"networkidle"});
    let started;
    const arrival=new Promise(resolve=>{started=resolve;});
    const gate=new Promise(resolve=>{releaseOlder=resolve;});
    heldLegacyLogin={identifier:"ci@bizwapp.test",started,gate};
    const oldResponse=older.waitForResponse(res=>res.url().toLowerCase().endsWith("/api/auth/login")&&res.status()===200);
    await submit(older,"ci@bizwapp.test");
    await boundedArrival(arrival,"Held superseded password");
    await newer.goto(appBase+"/login",{waitUntil:"networkidle"});
    await submit(newer,"legacy-beta@bizwapp.test");
    await newer.waitForURL("**/dashboard");
    await newer.getByRole("button",{name:"User profile menu"}).filter({hasText:"Legacy Beta"}).waitFor();
    assert.equal(await newer.evaluate(()=>localStorage.getItem("bw_legacy_auth_intent")===localStorage.getItem("bw_legacy_auth_intent_done")),true);
    assert.ok(await newer.evaluate(()=>Object.keys(localStorage).some(k=>k.startsWith("bw_legacy_request:"))));
    await newer.getByRole("button",{name:"User profile menu"}).click();
    await newer.getByRole("menuitem",{name:"Sign Out"}).click();
    await newer.waitForFunction(()=>localStorage.getItem("bw_verified_identity")==="signed-out-pending-legacy" && localStorage.getItem("bw_logout_pending")===null);
    releaseOlder();await oldResponse;
    assert.ok((await supersededContext.cookies()).some(cookie=>cookie.name==="token" && cookie.value==="ci_jwt"));
    await newer.goto(appBase+"/dashboard",{waitUntil:"networkidle"});
    await newer.waitForSelector("text=Account access could not be verified");
    assert.equal(await newer.getByRole("button",{name:"User profile menu"}).count(),0);
    assert.equal(await newer.evaluate(()=>localStorage.getItem("bw_verified_identity")),"signed-out-pending-legacy");
    await newer.goto(appBase+"/login",{waitUntil:"networkidle"});
    await submit(newer,"legacy-beta@bizwapp.test");
    await newer.waitForURL("**/dashboard");
    await newer.getByRole("button",{name:"User profile menu"}).filter({hasText:"Legacy Beta"}).waitFor();
    console.log("CI_LEGACY_SUPERSEDED_LOGOUT_PASS");
  } finally {
    releaseOlder?.();heldLegacyLogin=null;
    await supersededContext.close();
  }


  // Compatibility callback cannot originate a login, consume an arbitrary
  // bearer, change a current authority, or invalidate another tab.
  const callbackContext=await browser.newContext({viewport:{width:1440,height:900}});
  try {
    const existing=await callbackContext.newPage();
    await existing.goto(appBase+"/login",{waitUntil:"networkidle"});
    await existing.fill('input[placeholder="name@company.com"]',"ci@bizwapp.test");
    await existing.fill('input[type="password"]',"Password!123");
    await existing.click('button[type="submit"]');
    await existing.waitForURL("**/dashboard");
    await existing.getByRole("button",{name:"User profile menu"}).filter({hasText:"CI Owner"}).waitFor();
    const previous=await existing.evaluate(()=>[localStorage.getItem("bw_verified_identity"),localStorage.getItem("bw_session_changed"),localStorage.getItem("bw_legacy_auth_intent"),localStorage.getItem("bw_legacy_auth_intent_done")]);
    const before=profileRequests.length;
    const forced=await callbackContext.newPage();
    await forced.goto(appBase+"/auth/callback?token=ci_beta_jwt",{waitUntil:"networkidle"});
    await forced.getByText("No current sign-in attempt was found. Please use Sign In.").waitFor();
    assert.equal(new URL(forced.url()).searchParams.has("token"),false);
    assert.equal(profileRequests.slice(before).includes("Bearer ci_beta_jwt"),false);
    assert.deepEqual(await forced.evaluate(()=>[localStorage.getItem("bw_verified_identity"),localStorage.getItem("bw_session_changed"),localStorage.getItem("bw_legacy_auth_intent"),localStorage.getItem("bw_legacy_auth_intent_done")]),previous);
    await forced.goto(appBase+"/auth/callback?error=access_denied&token=ci_beta_jwt",{waitUntil:"networkidle"});
    await forced.getByText("Sign-in was cancelled. You can try again or use your email and password.").waitFor();
    assert.equal(profileRequests.slice(before).includes("Bearer ci_beta_jwt"),false);
    await existing.bringToFront();
    await existing.getByRole("button",{name:"User profile menu"}).filter({hasText:"CI Owner"}).waitFor();
    assert.deepEqual(await existing.evaluate(()=>[localStorage.getItem("bw_verified_identity"),localStorage.getItem("bw_session_changed"),localStorage.getItem("bw_legacy_auth_intent"),localStorage.getItem("bw_legacy_auth_intent_done")]),previous);
    console.log("CI_LEGACY_UNSOLICITED_CALLBACK_INERT_PASS");
  } finally { await callbackContext.close(); }

  // A valid direct cookie flow can traverse the obsolete callback URL, but
  // its query bearer is ignored; only the pre-existing intent and marked
  // browser credential may complete the canonical Google account.
  const compatContext=await browser.newContext({viewport:{width:1440,height:900}});
  try {
    const compat=await compatContext.newPage();
    await compat.route("**/api/oidc/providers",route=>route.fulfill({status:200,contentType:"application/json",body:JSON.stringify({oidc:false,providers:["google"],legacyGoogle:true})}));
    await compat.goto(appBase+"/login",{waitUntil:"networkidle"});
    const before=profileRequests.length;
    directCallbackCompat=true;
    await compat.getByRole("button",{name:"Continue with Google"}).click();
    await compat.waitForURL("**/dashboard");
    await compat.getByRole("button",{name:"User profile menu"}).filter({hasText:"Legacy Google"}).waitFor();
    assert.equal(profileRequests.slice(before).includes("Bearer ci_beta_jwt"),false);
    assert.equal(await compat.evaluate(()=>localStorage.getItem("bw_legacy_auth_intent")===localStorage.getItem("bw_legacy_auth_intent_done")),true);
    console.log("CI_LEGACY_CALLBACK_COOKIE_PROOF_PASS");
  } finally { directCallbackCompat=false;await compatContext.close(); }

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
  issuerServer.close();
}
