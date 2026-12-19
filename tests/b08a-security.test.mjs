import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("B08-A: Next.js config defines security headers and CSP, and OIDC login guards googleEnabled", () => {
  const root = process.cwd();
  const nextConfig = fs.readFileSync(path.join(root, "next.config.mjs"), "utf8");
  const oidcLogin = fs.readFileSync(path.join(root, "app/api/oidc/login/route.ts"), "utf8");

  for (const header of [
    "X-Content-Type-Options",
    "X-Frame-Options",
    "Referrer-Policy",
    "Permissions-Policy",
    "Strict-Transport-Security",
    "Content-Security-Policy",
    "frame-ancestors 'none'",
    "https://auth.solutioneers.in",
  ]) {
    assert.ok(nextConfig.includes(header), `Missing ${header} in next.config.mjs`);
  }

  assert.ok(oidcLogin.includes('idp === "google" && !c.googleEnabled'));
});
