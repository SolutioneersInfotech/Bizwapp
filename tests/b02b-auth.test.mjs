import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  oidcConfig,
  isOidcConfigured,
  signPayload,
  verifyPayload,
  sessionCookieOptions,
  safeReturnTo,
  claimsToUser,
  pkceChallenge,
  allowConfiguredLegacyGoogle,
  issueLogoutFence,
  issueLoginGeneration,
  readLoginGeneration,
  transactionMatchesGeneration,
  readLogoutFence,
  issueSessionBinding,
  readSessionBinding,
  transactionMatchesFence,
  randomToken,
} from "../lib/server/oidc.ts";

describe("B02-B Frontend OIDC & Auth Integration", () => {
  const origEnv = { ...process.env };

  beforeEach(() => {
    process.env.AUTH_ISSUER = "https://auth.solutioneers.in";
    process.env.AUTH_CLIENT_ID = "bizwapp-web";
    process.env.AUTH_REDIRECT_URI = "https://www.bizwapp.com/api/oidc/callback";
    process.env.AUTH_SESSION_SECRET = "a".repeat(48);
    delete process.env.AUTH_AUDIENCE;
    delete process.env.AUTH_APPLE_ENABLED;
    delete process.env.AUTH_COOKIE_DOMAIN;
  });

  afterEach(() => {
    process.env = { ...origEnv };
  });

  it("enforces secure OIDC defaults (audience, Apple disabled, HttpOnly cookies, domain)", () => {
    const cfg = oidcConfig();
    assert.equal(cfg.audience, "https://api.bizwapp.com");
    assert.equal(cfg.appleEnabled, false);
    assert.equal(cfg.facebookEnabled, true);
    assert.equal(isOidcConfigured(), true);

    const opts = sessionCookieOptions(300);
    assert.equal(opts.httpOnly, true);
    assert.equal(opts.sameSite, "lax");
    assert.equal(opts.path, "/");
    assert.equal(opts.maxAge, 300);

    process.env.AUTH_COOKIE_DOMAIN = ".bizwapp.com";
    assert.equal(sessionCookieOptions(300).domain, ".bizwapp.com");
  });

  it("signs and verifies PKCE/state/nonce transaction payloads and rejects tampering", () => {
    const signed = signPayload({ state: "st-1", nonce: "nc-1", codeVerifier: "cv-1" });
    const verified = verifyPayload(signed);
    assert.equal(verified?.state, "st-1");
    assert.equal(verifyPayload(signed + "tamper"), null);
    assert.equal(verifyPayload("malformed"), null);
    assert.ok(pkceChallenge("verifier-123").length > 20);
  });

  it("rejects delayed credential and callback generations after logout, permits fresh explicit login", () => {
    const absent = readLogoutFence(undefined);
    assert.equal(absent.kind, "absent");
    assert.equal(readSessionBinding(undefined, absent).allowed, true);
    const before = issueSessionBinding("subject-a", null);
    assert.equal(readSessionBinding(before, absent).allowed, true);
    const signedFence = issueLogoutFence();
    const fence = readLogoutFence(signedFence);
    assert.equal(fence.kind, "valid");
    assert.equal(readSessionBinding(before, fence).allowed, false);
    assert.equal(readSessionBinding(undefined, fence).allowed, false);
    assert.equal(transactionMatchesFence(null, fence), false);
    assert.equal(transactionMatchesFence(undefined, fence), false);
    assert.equal(transactionMatchesFence(fence.fingerprint, fence), true);
    const generation = readLoginGeneration(issueLoginGeneration(fence.fingerprint),fence);
    const fresh = issueSessionBinding("subject-b", fence.fingerprint,generation.fingerprint);
    assert.equal(readSessionBinding(fresh, fence).allowed,false);
    assert.deepEqual(readSessionBinding(fresh, fence,generation).binding.subject, "subject-b");
    const nextFence = readLogoutFence(issueLogoutFence());
    assert.equal(readSessionBinding(fresh, nextFence).allowed, false);
    assert.equal(transactionMatchesFence(fence.fingerprint, nextFence), false);
    for (const raw of [signedFence + "-tampered", signPayload({kind:"oidc-logout-fence",nonce:randomToken(32),exp:Date.now()-1})]) {
      const invalid = readLogoutFence(raw);
      assert.equal(invalid.kind, "invalid");
      assert.equal(readSessionBinding(fresh, invalid).allowed, false);
      assert.equal(transactionMatchesFence(fence.fingerprint, invalid), false);
    }
  });

  it("independent login generations reject a late refresh or callback without requiring logout",()=>{
    const fence=readLogoutFence(issueLogoutFence());
    const a=readLoginGeneration(issueLoginGeneration(fence.fingerprint),fence);
    const b=readLoginGeneration(issueLoginGeneration(fence.fingerprint),fence);
    assert.equal(a.kind,"valid");assert.equal(b.kind,"valid");assert.notEqual(a.fingerprint,b.fingerprint);
    const alpha=issueSessionBinding("subject-a",fence.fingerprint,a.fingerprint);
    const beta=issueSessionBinding("subject-b",fence.fingerprint,b.fingerprint);
    assert.equal(readSessionBinding(alpha,fence,a).allowed,true);
    assert.equal(readSessionBinding(beta,fence,b).allowed,true);
    assert.equal(readSessionBinding(alpha,fence,b).allowed,false);
    assert.equal(readSessionBinding(beta,fence,{kind:"absent"}).allowed,false);
    assert.equal(transactionMatchesGeneration(a.fingerprint,b),false);
    assert.equal(transactionMatchesGeneration(b.fingerprint,b),true);
    assert.equal(readSessionBinding(undefined,fence,b).allowed,false);
  });

  it("configured legacy recovery does not silently expand during an issuer outage",()=>{
    assert.equal(allowConfiguredLegacyGoogle(true,false,false,false),true);
    assert.equal(allowConfiguredLegacyGoogle(true,true,true,false),true);
    assert.equal(allowConfiguredLegacyGoogle(true,true,false,false),false);
    assert.equal(allowConfiguredLegacyGoogle(true,true,true,true),false);
    assert.equal(allowConfiguredLegacyGoogle(false,true,true,false),false);
  });

  it("prevents open redirects in safeReturnTo", () => {
    assert.equal(safeReturnTo("/dashboard"), "/dashboard");
    assert.equal(safeReturnTo("/auth/link-account"), "/auth/link-account");
    assert.equal(safeReturnTo("https://evil.example.com"), "/dashboard");
    assert.equal(safeReturnTo("//evil.example.com"), "/dashboard");
    assert.equal(safeReturnTo(null), "/dashboard");
  });

  it("sanitizes claimsToUser without exposing raw tokens", () => {
    const u = claimsToUser({
      sub: "sub-1",
      email: "user@example.com",
      given_name: "Priya",
      family_name: "Sharma",
    });
    assert.deepEqual(u, {
      id: "sub-1",
      email: "user@example.com",
      firstName: "Priya",
      lastName: "Sharma",
      emailVerified: false,
      orgId: null,
      roles: [],
    });
    assert.equal("access_token" in u, false);
    assert.equal("refresh_token" in u, false);
  });

  it("keeps OIDC tokens out of browser JS/localStorage and enforces contract across routes", () => {
    const root = process.cwd();
    const authCtx = fs.readFileSync(path.join(root, "contexts/AuthContext.tsx"), "utf8");
    const socketTs = fs.readFileSync(path.join(root, "lib/socket.ts"), "utf8");
    const linkPage = fs.readFileSync(path.join(root, "app/auth/link-account/page.tsx"), "utf8");
    const loginRoute = fs.readFileSync(path.join(root, "app/api/oidc/login/route.ts"), "utf8");
    const providersRoute = fs.readFileSync(path.join(root, "app/api/oidc/providers/route.ts"), "utf8");

    assert.ok(!authCtx.includes("sol_access_token"));
    assert.ok(!authCtx.includes("sol_refresh_token"));
    assert.ok(authCtx.includes("/api/auth/me"));
    assert.ok(authCtx.includes("social_link_required"));

    assert.ok(socketTs.includes("withCredentials: true"));
    assert.ok(socketTs.includes("session_expired"));
    assert.ok(!socketTs.includes("sol_access_token"));

    assert.ok(linkPage.includes("/api/auth/csrf-token"));
    assert.ok(linkPage.includes("/api/auth/link-oidc"));
    assert.ok(linkPage.includes("x-csrf-token"));

    assert.ok(loginRoute.includes("idp_hint"));
    assert.ok(providersRoute.includes("/v1/auth/social/providers"));
  });
});
