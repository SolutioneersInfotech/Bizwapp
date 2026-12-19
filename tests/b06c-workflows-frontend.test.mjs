import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");

function read(relPath) {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

test("B06-C: workflows API client maps all backend workflow endpoints", () => {
  const api = read("lib/workflows-api.ts");
  assert.match(api, /\/api\/auth\/workflows/);
  assert.match(api, /\/api\/auth\/workflows\/templates/);
  assert.match(api, /\/validate/);
  assert.match(api, /\/publish/);
  assert.match(api, /\/pause/);
  assert.match(api, /\/archive/);
  assert.match(api, /\/dry-run/);
  assert.match(api, /\/executions/);
});

test("B06-C: VisualWorkflowBuilder uses @xyflow/react and supports trigger, condition, delay, and action nodes", () => {
  const builder = read("components/workflows/VisualWorkflowBuilder.tsx");
  assert.match(builder, /@xyflow\/react/);
  assert.match(builder, /TriggerNodeView/);
  assert.match(builder, /ConditionNodeView/);
  assert.match(builder, /DelayNodeView/);
  assert.match(builder, /ActionNodeView/);
  assert.match(builder, /dryRunWorkflow/);
  assert.match(builder, /publishWorkflow/);
  assert.match(builder, /validateWorkflow/);
});

test("B06-C: automation overview preserves Google Sheets tabs and integrates Visual Workflows and Builder routes", () => {
  const autoPage = read("app/automation/page.tsx");
  assert.match(autoPage, /WorkflowsOverviewTab/);
  assert.match(autoPage, /Google Sheet Sync/);
  assert.match(autoPage, /Sheet Automations/);

  const overviewTab = read("components/workflows/WorkflowsOverviewTab.tsx");
  assert.match(overviewTab, /listWorkflowBlueprints/);
  assert.match(overviewTab, /Use Blueprint/);

  const detailPage = read("app/automation/[id]/page.tsx");
  assert.match(detailPage, /VisualWorkflowBuilder/);
  assert.match(detailPage, /Execution History/);
  assert.match(detailPage, /cancelWorkflowExecution/);
});
