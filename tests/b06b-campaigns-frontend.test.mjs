import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

test("B06-B: campaigns API client maps B06-A backend endpoints cleanly", () => {
  const api = read("lib/campaigns-api.ts");
  assert.match(api, /\/api\/auth\/campaigns/);
  assert.match(api, /\/preview/);
  assert.match(api, /\/schedule/);
  assert.match(api, /\/launch/);
  assert.match(api, /\/pause/);
  assert.match(api, /\/resume/);
  assert.match(api, /\/cancel/);
  assert.match(api, /\/recipients/);
  assert.match(api, /\/analytics/);
  assert.match(api, /export function exportRecipientsCsv/);
  assert.match(api, /export async function duplicateCampaignToDraft/);
});

test("B06-B: campaigns overview and detail pages use PagePrimitives, RBAC, bounded polling, and distinct delivery states", () => {
  const overview = read("app/campaigns/page.tsx");
  assert.match(overview, /<PageContainer/);
  assert.match(overview, /<PageHeader/);
  assert.match(overview, /canWrite/);
  assert.match(overview, /setOnboardingModalOpen\(true\)/);
  assert.match(overview, /setInterval\(/);

  const detail = read("app/campaigns/[id]/page.tsx");
  assert.match(detail, /<PageContainer/);
  assert.match(detail, /<PageHeader/);
  assert.match(detail, /Queued/);
  assert.match(detail, /Submitted/);
  assert.match(detail, /Sent/);
  assert.match(detail, /Delivered/);
  assert.match(detail, /Read/);
  assert.match(detail, /Failed/);
  assert.match(detail, /Skipped/);
  assert.match(detail, /exportRecipientsCsv/);
});

test("B06-B: CampaignWizardDialog supports sender selection, audience modes, variable mapping, preview, and preflight", () => {
  const wizard = read("components/campaigns/CampaignWizardDialog.tsx");
  assert.match(wizard, /No Cross-Provider Failover/);
  assert.match(wizard, /all_contacts/);
  assert.match(wizard, /segment/);
  assert.match(wizard, /tags/);
  assert.match(wizard, /contacts/);
  assert.match(wizard, /manual/);
  assert.match(wizard, /WhatsAppTemplatePreview/);
  assert.match(wizard, /previewCampaign/);
  assert.match(wizard, /scheduleCampaign/);
  assert.match(wizard, /launchCampaign/);
});

test("B06-B: sidebar and mobile drawer include Campaigns navigation", () => {
  const sidebar = read("components/app-sidebar.tsx");
  const clientLayout = read("components/ClientLayout.tsx");
  assert.match(sidebar, /url:\s*"\/campaigns"/);
  assert.match(clientLayout, /url:\s*"\/campaigns"/);
});
