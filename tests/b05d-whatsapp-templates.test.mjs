import test from "node:test";
import assert from "node:assert/strict";
import {
  extractTemplateVariables,
  renderTemplatePreviewText,
  validateTemplateDraft,
} from "../lib/whatsapp-helpers.ts";

test("extractTemplateVariables extracts unique sorted indices", () => {
  assert.deepEqual(extractTemplateVariables("Hi {{2}}, order {{1}} is {{2}}"), [1, 2]);
  assert.deepEqual(extractTemplateVariables("No vars here"), []);
});

test("renderTemplatePreviewText substitutes samples and preserves missing placeholders", () => {
  assert.equal(
    renderTemplatePreviewText("Hi {{1}}, order {{2}} ready", ["Priya", "#402"]),
    "Hi Priya, order #402 ready",
  );
  assert.equal(
    renderTemplatePreviewText("Hi {{1}}, order {{2}}", ["Priya"]),
    "Hi Priya, order {{2}}",
  );
});

test("validateTemplateDraft validates names, sequential variables, samples, and buttons", () => {
  assert.equal(
    validateTemplateDraft({
      name: "Invalid Name!",
      category: "UTILITY",
      language: "en_US",
      bodyText: "Hello",
    }),
    "Template name must contain only lowercase letters, numbers, and underscores.",
  );

  assert.equal(
    validateTemplateDraft({
      name: "order_update",
      category: "UTILITY",
      language: "en_US",
      bodyText: "Hi {{1}}, ref {{3}}",
      bodySamples: ["Priya", "123"],
    }),
    "Body variables must be sequential starting at {{1}}.",
  );

  assert.equal(
    validateTemplateDraft({
      name: "order_update",
      category: "UTILITY",
      language: "en_US",
      bodyText: "Hi {{1}}, ref {{2}}",
      bodySamples: ["Priya"],
    }),
    "Provide a sample value for every body variable.",
  );

  assert.equal(
    validateTemplateDraft({
      name: "order_update",
      category: "UTILITY",
      language: "en_US",
      bodyText: "Hi {{1}}",
      bodySamples: ["Priya"],
      buttons: [{ type: "URL", text: "Track", url: "" }],
    }),
    "URL buttons must include a destination URL.",
  );

  assert.equal(
    validateTemplateDraft({
      name: "order_update",
      category: "UTILITY",
      language: "en_US",
      headerFormat: "TEXT",
      headerText: "Update for {{1}}",
      headerSamples: ["Priya"],
      bodyText: "Your order {{1}} has shipped.",
      bodySamples: ["#101"],
      footerText: "Thanks!",
      buttons: [{ type: "QUICK_REPLY", text: "OK" }],
    }),
    null,
  );
});
