const assert = require("node:assert/strict");
const test = require("node:test");
const { createApp } = require("../server");
const { normalizePhoneNumber } = require("../lib/pairing");

test("normalizes WhatsApp numbers", () => {
  assert.equal(normalizePhoneNumber("+234 801 234 5678"), "2348012345678");
  assert.equal(normalizePhoneNumber("002348012345678"), "2348012345678");
});

test("rejects invalid WhatsApp numbers", () => {
  assert.throws(
    () => normalizePhoneNumber("123"),
    /valid WhatsApp number/
  );
});

test("safe test bots are marked for re-pairing", () => {
  const { getBot } = require("../lib/bots");
  assert.equal(getBot("rxhl-v9").allowRepair, true);
  assert.equal(getBot("sc-bug-v4").allowRepair, true);
  assert.equal(getBot("venom-2-1").allowRepair, true);
});

test("serves the bot catalog and validates pair requests", async () => {
  const app = createApp({
    botManager: {
      status: () => ({ running: false, pid: null })
    },
    pairingManager: {
      startPairingCode: () => ({ status: "connecting", code: null }),
      getPairingStatus: () => ({ status: "code-ready", code: "ABCD-EFGH" })
    }
  });
  const server = app.listen(0);

  try {
    const address = server.address();
    const baseUrl = `http://127.0.0.1:${address.port}`;

    const botsResponse = await fetch(`${baseUrl}/api/bots`);
    assert.equal(botsResponse.status, 200);
    const bots = await botsResponse.json();
    assert.equal(bots.bots[0].id, "anita-v2");
    assert.equal(bots.bots[0].available, true);
    assert.deepEqual(
      bots.bots.filter((bot) => bot.available).map((bot) => bot.id),
      ["anita-v2", "rxhl-v9", "sc-bug-v4", "venom-2-1"]
    );

    const invalidResponse = await fetch(`${baseUrl}/api/pair`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ botId: "anita-v2" })
    });
    assert.equal(invalidResponse.status, 400);

    const pairResponse = await fetch(`${baseUrl}/api/pair`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        botId: "anita-v2",
        phoneNumber: "+234 801 234 5678"
      })
    });
    assert.equal(pairResponse.status, 202);

    const statusResponse = await fetch(`${baseUrl}/api/pair/anita-v2`);
    assert.equal(statusResponse.status, 200);
    const status = await statusResponse.json();
    assert.equal(status.code, "ABCD-EFGH");
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});
