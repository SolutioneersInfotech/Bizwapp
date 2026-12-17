import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

test("B05-B Contacts & Segmentation Frontend Contracts", async (t) => {
  await t.test("contacts page and API client use workspace-scoped relative endpoints with no hardcoded API hosts", () => {
    const pageSrc = fs.readFileSync(path.join(ROOT, "app/contacts/page.tsx"), "utf8");
    const apiSrc = fs.readFileSync(path.join(ROOT, "lib/contacts-api.ts"), "utf8");
    const bulkDelSrc = fs.readFileSync(
      path.join(ROOT, "hooks/api/deleteMultipleContacts.js"),
      "utf8"
    );

    assert.doesNotMatch(pageSrc, /https:\/\/api\.bizwapp\.com/);
    assert.doesNotMatch(pageSrc, /window\.confirm/);
    assert.doesNotMatch(pageSrc, /YOUR_SHEET_ID/);
    assert.match(pageSrc, /activeWorkspaceId/);
    assert.match(pageSrc, /canWrite/);
    assert.match(apiSrc, /\/api\/auth\/contacts\/import/);
    assert.match(apiSrc, /\/api\/auth\/contacts\/export/);
    assert.match(apiSrc, /\/api\/auth\/segments/);
    assert.match(bulkDelSrc, /backendApi\.delete/);
  });

  await t.test("contact details sheet and import dialog expose consent, history, and field mapping", () => {
    const detailsSrc = fs.readFileSync(
      path.join(ROOT, "components/contacts/ContactDetailsSheet.tsx"),
      "utf8"
    );
    const importSrc = fs.readFileSync(
      path.join(ROOT, "components/contacts/ImportContactsDialog.tsx"),
      "utf8"
    );

    assert.match(detailsSrc, /updateContactConsent/);
    assert.match(detailsSrc, /recentMessages/);
    assert.match(importSrc, /importContactsBatch/);
    assert.match(importSrc, /duplicateMode/);
    assert.match(importSrc, /Import Summary/);
  });
});
