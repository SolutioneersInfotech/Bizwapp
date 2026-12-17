import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  CUSTOMER_SERVICE_WINDOW_MS,
  getMessageDeliveryInfo,
  isMessagingWindowOpenFromMessages,
} from "../lib/whatsapp-helpers.ts";

describe("B04-B WhatsApp Business Frontend Integration", () => {
  it("evaluates the 24-hour customer service window accurately", () => {
    const now = 1_700_000_000_000;
    assert.equal(isMessagingWindowOpenFromMessages([], now), false);
    assert.equal(
      isMessagingWindowOpenFromMessages(
        [{ direction: "outbound", timestamp: new Date(now - 1000).toISOString() }],
        now,
      ),
      false,
    );
    assert.equal(
      isMessagingWindowOpenFromMessages(
        [
          {
            direction: "inbound",
            timestamp: new Date(now - CUSTOMER_SERVICE_WINDOW_MS - 1000).toISOString(),
          },
        ],
        now,
      ),
      false,
    );
    assert.equal(
      isMessagingWindowOpenFromMessages(
        [
          {
            direction: "inbound",
            timestamp: new Date(now - 60 * 60 * 1000).toISOString(),
          },
        ],
        now,
      ),
      true,
    );
  });

  it("extracts delivery, read, and failure statuses cleanly", () => {
    assert.equal(getMessageDeliveryInfo({ deliveryStatus: "read" }).isRead, true);
    assert.equal(getMessageDeliveryInfo({ deliveryStatus: "delivered" }).isDelivered, true);
    const failed = getMessageDeliveryInfo({
      deliveryStatus: "failed",
      errorCode: "131047",
      errorMessage: "Re-engagement message",
    });
    assert.equal(failed.isFailed, true);
    assert.equal(failed.errorCode, "131047");
    assert.equal(failed.errorMessage, "Re-engagement message");
  });

  it("keeps WhatsApp credentials out of browser JS and enforces B04-B contracts", () => {
    const root = process.cwd();
    const waLib = fs.readFileSync(path.join(root, "lib/whatsapp-accounts.ts"), "utf8");
    const wsSettings = fs.readFileSync(path.join(root, "app/settings/workspace/page.tsx"), "utf8");
    const waManager = fs.readFileSync(
      path.join(root, "components/whatsapp/WhatsAppAccountsManager.tsx"),
      "utf8",
    );
    const callbackPage = fs.readFileSync(path.join(root, "app/whatsapp/callback/page.tsx"), "utf8");
    const chatArea = fs.readFileSync(path.join(root, "components/ChatArea.tsx"), "utf8");
    const msgCtx = fs.readFileSync(path.join(root, "contexts/MessageContext.tsx"), "utf8");

    assert.ok(!waLib.includes("localStorage"));
    assert.ok(!callbackPage.includes("localStorage"));
    assert.ok(callbackPage.includes("completeWhatsAppEmbeddedSignup"));
    assert.ok(callbackPage.includes("access_denied"));

    assert.ok(wsSettings.includes("WhatsAppAccountsManager"));
    assert.ok(waManager.includes("startWhatsAppEmbeddedSignup"));
    assert.ok(waManager.includes("checkWhatsAppAccountHealth"));
    assert.ok(waManager.includes("setDefaultWhatsAppAccount"));
    assert.ok(waManager.includes("disconnectWhatsAppAccount"));
    assert.ok(waManager.includes("syncWorkspaceTemplates"));

    assert.ok(chatArea.includes("Sending WhatsApp number"));
    assert.ok(chatArea.includes("24-hour customer service window is closed"));
    assert.ok(chatArea.includes("Retry"));
    assert.ok(msgCtx.includes("selectedPhoneNumberId"));
  });
});
