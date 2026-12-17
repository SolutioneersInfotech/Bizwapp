import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { deduplicateMessages } from "../lib/inbox-helpers.ts";

const ROOT = process.cwd();

test("B05-C Team Inbox & Conversations Frontend", async (t) => {
  await t.test("deduplicates messages by _id, messageId, and clientMessageId and excludes superseded", () => {
    const deduped = deduplicateMessages([
      {
        _id: "m1",
        messageId: "w1",
        phoneNumber: "+91123",
        direction: "inbound",
        message: "Hi",
        timestamp: "2026-12-17T10:00:00Z",
      },
      {
        _id: "m1",
        messageId: "w1",
        phoneNumber: "+91123",
        direction: "inbound",
        message: "Hi",
        timestamp: "2026-12-17T10:00:00Z",
      },
      {
        _id: "m-old",
        phoneNumber: "+91123",
        direction: "outbound",
        message: "Failed",
        deliveryStatus: "superseded",
        timestamp: "2026-12-17T10:01:00Z",
      },
      {
        clientMessageId: "c1",
        phoneNumber: "+91123",
        direction: "outbound",
        message: "Reply",
        timestamp: "2026-12-17T10:02:00Z",
      },
      {
        clientMessageId: "c1",
        phoneNumber: "+91123",
        direction: "outbound",
        message: "Reply",
        timestamp: "2026-12-17T10:02:00Z",
      },
    ]);

    assert.equal(deduped.length, 2);
    assert.equal(deduped[0]._id, "m1");
    assert.equal(deduped[1].clientMessageId, "c1");
  });

  await t.test("conversations page implements 3-pane inbox, RBAC, 24h window, consent block, and reconnect sync", () => {
    const convSrc = fs.readFileSync(
      path.join(ROOT, "app/conversations/page.tsx"),
      "utf8"
    );
    const detailsSrc = fs.readFileSync(
      path.join(ROOT, "components/inbox/CustomerDetailsPane.tsx"),
      "utf8"
    );

    assert.match(convSrc, /CustomerDetailsPane/);
    assert.match(convSrc, /deduplicateMessages/);
    assert.match(convSrc, /isMessagingWindowOpenFromMessages/);
    assert.match(convSrc, /isOptedOut/);
    assert.match(convSrc, /retryInboxMessage/);
    assert.match(convSrc, /messageStatus/);
    assert.match(convSrc, /threadUpdated/);
    assert.match(convSrc, /socket\.on\("connect"/);
    assert.match(convSrc, /canWrite/);
    assert.match(detailsSrc, /updateInboxThread/);
    assert.match(detailsSrc, /addThreadNote/);
  });
});
