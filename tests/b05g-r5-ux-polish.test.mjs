import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

test("B05-G-R5-UX: PagePrimitives defines standardized typography tokens and shared state components", () => {
  const primitives = read("components/layout/PagePrimitives.tsx");
  assert.match(primitives, /export function PageContainer/);
  assert.match(primitives, /export function PageHeader/);
  assert.match(primitives, /export function SectionHeader/);
  assert.match(primitives, /export function CardHeading/);
  assert.match(primitives, /export function EmptyState/);
  assert.match(primitives, /export function ErrorState/);
  assert.match(primitives, /export function LoadingState/);
  assert.match(primitives, /export function PageSkeleton/);
  assert.match(primitives, /text-2xl font-semibold/);
  assert.match(primitives, /text-sm font-normal/);
  assert.match(primitives, /text-lg font-semibold/);
  assert.match(primitives, /text-base font-semibold/);
});

test("B05-G-R5-UX: authenticated CRM pages adopt PageContainer and PageHeader", () => {
  const pages = [
    "app/dashboard/page.tsx",
    "app/contacts/page.tsx",
    "app/templates/page.tsx",
    "app/reports/page.tsx",
    "app/notifications/page.tsx",
    "app/settings/page.tsx",
    "app/settings/workspace/page.tsx",
    "app/automation/page.tsx",
  ];
  for (const page of pages) {
    const src = read(page);
    assert.match(src, /<PageContainer/, `${page} should use PageContainer`);
    assert.match(src, /<PageHeader/, `${page} should use PageHeader`);
  }
});

test("B05-G-R5-UX: sidebar uses semantic dark/light tokens and includes Notifications in menu & user dropdown", () => {
  const sidebar = read("components/app-sidebar.tsx");
  assert.match(sidebar, /border-border bg-muted\/50/);
  assert.match(sidebar, /url:\s*"\/notifications"/);

  const userMenu = read("components/SidebarUserMenu.tsx");
  assert.match(userMenu, /href="\/notifications"/);
  assert.match(userMenu, /href="\/help-support"/);
  assert.match(userMenu, /setTheme\(opt\.id\)/);
});

test("B05-G-R5-UX: conversations preserves 3-pane inbox and uses dark-mode safe bubble tokens", () => {
  const conv = read("app/conversations/page.tsx");
  assert.match(conv, /bg-card border text-foreground rounded-bl-sm/);
});
