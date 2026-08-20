"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const Core = require("../source/shared/core.js");

function createHarness() {
  const session = {};
  const calls = { create: [], update: [], remove: [] };
  let messageListener = null;
  let removedListener = null;
  let nextTabId = 700;

  const chrome = {
    runtime: {
      id: "synthetic-extension-id",
      onMessage: { addListener(listener) { messageListener = listener; } },
      onInstalled: { addListener() {} },
      onStartup: { addListener() {} }
    },
    storage: {
      session: {
        async get(key) {
          if (key === null) {
            return { ...session };
          }
          if (Array.isArray(key)) {
            return Object.fromEntries(key.map((item) => [item, session[item]]));
          }
          return { [key]: session[key] };
        },
        async set(values) {
          Object.assign(session, values);
        },
        async remove(keys) {
          for (const key of Array.isArray(keys) ? keys : [keys]) {
            delete session[key];
          }
        },
        async setAccessLevel() {}
      }
    },
    tabs: {
      async create(options) {
        calls.create.push(options);
        return { id: nextTabId++ };
      },
      async update(tabId, options) {
        calls.update.push({ tabId, options });
        return { id: tabId, ...options };
      },
      async remove(tabId) {
        calls.remove.push(tabId);
      },
      onRemoved: { addListener(listener) { removedListener = listener; } }
    }
  };

  const context = {
    chrome,
    crypto: { randomUUID: () => "synthetic-request-id" },
    Date,
    Object,
    Promise,
    Set,
    URL,
    globalThis: null,
    importScripts() {}
  };
  context.globalThis = context;
  context.RSPaymentsCore = Core;

  const source = fs.readFileSync(path.join(__dirname, "../source/background.js"), "utf8");
  vm.runInNewContext(source, context, { filename: "background.js" });

  async function dispatch(message, sender) {
    assert.equal(typeof messageListener, "function");
    return new Promise((resolve) => {
      const asyncResponse = messageListener(message, sender, resolve);
      assert.equal(asyncResponse, true);
    });
  }

  return { calls, chrome, dispatch, removedListener: () => removedListener, session };
}

const repairShoprSender = {
  id: "synthetic-extension-id",
  url: "https://synthetic-fixture.repairshopr.com/invoices/synthetic-record",
  tab: { id: 11 }
};

test("background routes invoice through session storage without URL leakage", async () => {
  const harness = createHarness();
  const opened = await harness.dispatch({
    type: Core.MESSAGE_TYPES.OPEN_PAYMENT_DESTINATION,
    target: Core.TARGETS.ALTERNATIVE_PAYMENTS,
    invoiceNumber: "SYN-INV-00042"
  }, repairShoprSender);

  assert.equal(opened.ok, true);
  assert.equal(harness.calls.create.length, 1);
  assert.equal(harness.calls.create[0].url, "about:blank");
  assert.equal(harness.calls.create[0].active, false);
  assert.equal(harness.calls.update.length, 1);
  assert.equal(harness.calls.update[0].options.url, Core.TARGET_DEFINITIONS.ALTERNATIVE_PAYMENTS.url);
  assert.equal(harness.calls.update[0].options.url.includes("SYN-INV-00042"), false);

  const key = Core.routeKey(700);
  assert.equal(harness.session[key].invoiceNumber, "SYN-INV-00042");

  const claimed = await harness.dispatch({
    type: Core.MESSAGE_TYPES.CLAIM_PENDING_ROUTE,
    target: Core.TARGETS.ALTERNATIVE_PAYMENTS
  }, {
    id: "synthetic-extension-id",
    url: Core.TARGET_DEFINITIONS.ALTERNATIVE_PAYMENTS.url,
    tab: { id: 700 }
  });

  assert.equal(claimed.ok, true);
  assert.equal(claimed.invoiceNumber, "SYN-INV-00042");
  assert.equal(harness.session[key], undefined);

  const replay = await harness.dispatch({
    type: Core.MESSAGE_TYPES.CLAIM_PENDING_ROUTE,
    target: Core.TARGETS.ALTERNATIVE_PAYMENTS
  }, {
    id: "synthetic-extension-id",
    url: Core.TARGET_DEFINITIONS.ALTERNATIVE_PAYMENTS.url,
    tab: { id: 700 }
  });
  assert.equal(replay.code, "NO_PENDING_ROUTE");
});

test("background rejects forged sender, wrong tab, target, and unsafe invoice", async () => {
  const harness = createHarness();
  const forged = await harness.dispatch({
    type: Core.MESSAGE_TYPES.OPEN_PAYMENT_DESTINATION,
    target: Core.TARGETS.ALTERNATIVE_PAYMENTS,
    invoiceNumber: "SYN-INV-00042"
  }, {
    id: "synthetic-extension-id",
    url: "https://evil.test/invoices/1",
    tab: { id: 11 }
  });
  assert.equal(forged.code, "UNTRUSTED_REPAIRSHOPR_SENDER");

  const unsafe = await harness.dispatch({
    type: Core.MESSAGE_TYPES.OPEN_PAYMENT_DESTINATION,
    target: Core.TARGETS.ALTERNATIVE_PAYMENTS,
    invoiceNumber: "BAD\nINVOICE"
  }, repairShoprSender);
  assert.equal(unsafe.ok, false);

  const unknown = await harness.dispatch({ type: "UNKNOWN" }, repairShoprSender);
  assert.equal(unknown.code, "UNKNOWN_MESSAGE_TYPE");
  assert.equal(harness.calls.create.length, 0);
});

test("closing destination tab deletes pending route", async () => {
  const harness = createHarness();
  await harness.dispatch({
    type: Core.MESSAGE_TYPES.OPEN_PAYMENT_DESTINATION,
    target: Core.TARGETS.QUICKBOOKS,
    invoiceNumber: "SYN-INV-00042"
  }, repairShoprSender);

  const key = Core.routeKey(700);
  assert.ok(harness.session[key]);
  harness.removedListener()(700);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(harness.session[key], undefined);
});

test("AP and QuickBooks routes survive login redirects only in their original tab", async () => {
  for (const target of [Core.TARGETS.ALTERNATIVE_PAYMENTS, Core.TARGETS.QUICKBOOKS]) {
    const harness = createHarness();
    await harness.dispatch({
      type: Core.MESSAGE_TYPES.OPEN_PAYMENT_DESTINATION,
      target,
      invoiceNumber: "SYN-INV-00042"
    }, repairShoprSender);

    const key = Core.routeKey(700);
    const blockedLoginPage = await harness.dispatch({
      type: Core.MESSAGE_TYPES.CLAIM_PENDING_ROUTE,
      target
    }, {
      id: "synthetic-extension-id",
      url: "https://login.example.test/",
      tab: { id: 700 }
    });
    assert.equal(blockedLoginPage.code, "UNTRUSTED_TARGET_SENDER");
    assert.ok(harness.session[key]);

    const definition = Core.getTargetDefinition(target);
    const wrongTab = await harness.dispatch({
      type: Core.MESSAGE_TYPES.CLAIM_PENDING_ROUTE,
      target
    }, {
      id: "synthetic-extension-id",
      url: definition.url,
      tab: { id: 701 }
    });
    assert.equal(wrongTab.code, "NO_PENDING_ROUTE");
    assert.ok(harness.session[key]);

    const resumed = await harness.dispatch({
      type: Core.MESSAGE_TYPES.CLAIM_PENDING_ROUTE,
      target
    }, {
      id: "synthetic-extension-id",
      url: definition.url,
      tab: { id: 700 }
    });
    assert.equal(resumed.ok, true);
    assert.equal(resumed.invoiceNumber, "SYN-INV-00042");
    assert.equal(harness.session[key], undefined);
  }
});
