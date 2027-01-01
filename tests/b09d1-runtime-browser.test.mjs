import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("B09-D1: WorkspaceContext has no hooks inside useEffect, and pricing/billing preserve plan intent & Razorpay Checkout", () => {
  const root = process.cwd();
  const wsCtx = fs.readFileSync(path.join(root, "contexts/WorkspaceContext.tsx"), "utf8");
  const pricing = fs.readFileSync(path.join(root, "app/pricing/page.tsx"), "utf8");
  const signup = fs.readFileSync(path.join(root, "app/signup/page.tsx"), "utf8");
  const billingTab = fs.readFileSync(
    path.join(root, "components/settings/BillingSubscriptionTab.tsx"),
    "utf8",
  );

  // Ensure useEffect in WorkspaceContext does not contain nested useCallback/useState
  const effectMatch = wsCtx.match(/useEffect\(\(\) => \{\s*const onDenied[\s\S]*?\}, \[refreshWorkspaces, resetClientCaches, current\]\);/);
  assert.ok(effectMatch, "Expected bw:workspace-access-denied useEffect in WorkspaceContext.tsx");
  assert.ok(effectMatch[0].includes("if (!current()) return;"), "Late access-denied events must not affect another authenticated scope");
  assert.ok(effectMatch[0].includes("removeEventListener"), "Access-denied listener must be removed on scope change");
  assert.ok(
    !effectMatch[0].includes("useCallback") && !effectMatch[0].includes("useState"),
    "React hooks must never be nested inside useEffect",
  );

  assert.ok(pricing.includes("/signup?plan="));
  assert.ok(signup.includes("bw_selected_plan"));
  assert.ok(billingTab.includes("https://checkout.razorpay.com/v1/checkout.js"));
  assert.ok(billingTab.includes("verifyBillingCheckout"));
});
