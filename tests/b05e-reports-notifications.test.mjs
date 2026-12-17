import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { formatPeriodChange } from "../lib/reports-helpers.ts";

test("formatPeriodChange handles positive, negative, zero, and null baselines", () => {
  assert.deepEqual(formatPeriodChange(18.4), {
    label: "+18.4% vs prior period",
    positive: true,
  });
  assert.deepEqual(formatPeriodChange(-12.5), {
    label: "-12.5% vs prior period",
    positive: false,
  });
  assert.deepEqual(formatPeriodChange(0), {
    label: "0% vs prior period",
    positive: null,
  });
  assert.deepEqual(formatPeriodChange(null), {
    label: "No prior period baseline",
    positive: null,
  });
});

test("Reports and Notifications pages remove fabricated data and fake exports", () => {
  const root = process.cwd();
  const reportsPage = fs.readFileSync(path.join(root, "app/reports/page.tsx"), "utf8");
  const notificationsPage = fs.readFileSync(
    path.join(root, "app/notifications/page.tsx"),
    "utf8",
  );

  assert.ok(!reportsPage.includes("+12.5% from last month"));
  assert.ok(reportsPage.includes("downloadReportCsv"));
  assert.ok(reportsPage.includes("Insufficient data"));

  assert.ok(notificationsPage.includes("fetchWorkspaceNotifications"));
  assert.ok(notificationsPage.includes("notificationCreated"));
  assert.ok(notificationsPage.includes("updateNotificationPreferences"));
});
