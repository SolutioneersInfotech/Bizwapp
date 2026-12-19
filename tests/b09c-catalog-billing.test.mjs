import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("B09-C: public pricing page, Billing & Subscription settings tab, and catalog contracts exist", () => {
  const root = process.cwd();
  const pricingPage = fs.readFileSync(path.join(root, "app/pricing/page.tsx"), "utf8");
  const billingTab = fs.readFileSync(
    path.join(root, "components/settings/BillingSubscriptionTab.tsx"),
    "utf8",
  );
  const wsSettings = fs.readFileSync(path.join(root, "app/settings/workspace/page.tsx"), "utf8");
  const middleware = fs.readFileSync(path.join(root, "middleware.ts"), "utf8");
  const subApi = fs.readFileSync(path.join(root, "lib/subscription-api.ts"), "utf8");

  assert.ok(middleware.includes('"/pricing"'), "/pricing must be public in middleware.ts");
  assert.ok(pricingPage.includes("fetchPublicPricingCatalog"));
  // Never hardcode commercial prices in frontend pricing page
  for (const forbidden of ["699", "1499", "2999", "4999"]) {
    assert.ok(!pricingPage.includes(forbidden), `Pricing page must not hardcode ${forbidden}`);
  }

  assert.ok(wsSettings.includes("BillingSubscriptionTab"));
  assert.ok(wsSettings.includes('"billing"'));
  assert.ok(billingTab.includes("INDIAN_STATES_AND_UTS"));
  assert.ok(billingTab.includes("redeemWorkspacePromotion"));
  assert.ok(billingTab.includes("manageWorkspaceAddon"));
  assert.ok(billingTab.includes("fetchInvoiceDocument"));

  assert.ok(subApi.includes("/public/pricing-catalog"));
  assert.ok(subApi.includes("/subscription/promotions/redeem"));
  assert.ok(subApi.includes("/subscription/addons"));
});
