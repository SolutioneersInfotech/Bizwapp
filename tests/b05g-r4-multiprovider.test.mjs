import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("B05-G-R4 Multi-Provider WhatsApp, Twilio BYOC/Sandbox & Capability UI Contracts", () => {
  const root = process.cwd();

  const waAccountsLib = fs.readFileSync(path.join(root, "lib/whatsapp-accounts.ts"), "utf8");
  const waManager = fs.readFileSync(
    path.join(root, "components/whatsapp/WhatsAppAccountsManager.tsx"),
    "utf8",
  );
  const templatesPage = fs.readFileSync(path.join(root, "app/templates/page.tsx"), "utf8");
  const automationPage = fs.readFileSync(path.join(root, "app/automation/page.tsx"), "utf8");

  // Twilio BYOC + Sandbox flow without localStorage credential storage
  assert.ok(waAccountsLib.includes("connectTwilioByocAccount"));
  assert.ok(waAccountsLib.includes("/api/auth/whatsapp/twilio/connect"));
  assert.ok(!waManager.includes("localStorage"));
  assert.ok(waManager.includes("Test-Only Twilio Sandbox"));
  assert.ok(waManager.includes("Twilio BYOC"));

  // Capability-based template UI restrictions
  assert.ok(templatesPage.includes("hasMetaCreateSupport"));
  assert.ok(templatesPage.includes("Managed in Twilio"));

  // Explicit sender/provider selection in Google Sheets automation
  assert.ok(automationPage.includes("WhatsApp Sender / Provider"));
  assert.ok(automationPage.includes("phoneNumberId"));
});
