import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("B09-B: frontend billing API contracts and endpoint paths exist", () => {
  const root = process.cwd();
  const subApi = fs.readFileSync(path.join(root, "lib/subscription-api.ts"), "utf8");

  for (const endpoint of [
    "/billing/profile",
    "/billing/invoices",
    "/billing/checkout",
    "/billing/checkout/verify",
    "/billing/cancel",
    "/billing/reconcile",
  ]) {
    assert.ok(subApi.includes(endpoint), `Missing ${endpoint} in lib/subscription-api.ts`);
  }

  for (const symbol of [
    "BillingProfile",
    "BillingInvoice",
    "CheckoutMode",
    "CheckoutSessionPayload",
    "providerSubscriptionId",
    "shortUrl",
    "fetchBillingProfile",
    "updateBillingProfile",
    "fetchBillingInvoices",
    "createBillingCheckout",
    "verifyBillingCheckout",
    "cancelBillingSubscription",
    "reconcileBillingSubscription",
  ]) {
    assert.ok(subApi.includes(symbol), `Missing exported symbol ${symbol} in lib/subscription-api.ts`);
  }
});
