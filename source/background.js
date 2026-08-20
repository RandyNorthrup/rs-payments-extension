"use strict";

importScripts("shared/core.js");

const Core = globalThis.RSPaymentsCore;
const claimingTabs = new Set();

async function restrictSessionStorage() {
  if (typeof chrome.storage.session.setAccessLevel === "function") {
    await chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
  }
}

async function cleanExpiredRoutes(now = Date.now()) {
  const stored = await chrome.storage.session.get(null);
  const expiredKeys = Object.entries(stored)
    .filter(([key, value]) => key.startsWith(Core.ROUTE_KEY_PREFIX) && !Core.isValidRouteRecord(value, now))
    .map(([key]) => key);

  if (expiredKeys.length > 0) {
    await chrome.storage.session.remove(expiredKeys);
  }
}

async function openPaymentDestination(message, sender) {
  if (!Core.isSafeRepairShoprSender(sender, chrome.runtime.id)) {
    return { ok: false, code: "UNTRUSTED_REPAIRSHOPR_SENDER" };
  }
  if (!Core.isTarget(message.target)) {
    return { ok: false, code: "INVALID_TARGET" };
  }

  const invoice = Core.validateInvoiceNumber(message.invoiceNumber);
  if (!invoice.ok) {
    return { ok: false, code: invoice.code };
  }

  await cleanExpiredRoutes();
  const definition = Core.getTargetDefinition(message.target);
  const requestId = crypto.randomUUID();
  const tab = await chrome.tabs.create({ url: "about:blank", active: false });

  if (!Number.isInteger(tab && tab.id)) {
    return { ok: false, code: "TAB_CREATION_FAILED" };
  }

  const key = Core.routeKey(tab.id);
  const record = {
    requestId,
    tabId: tab.id,
    target: message.target,
    invoiceNumber: invoice.value,
    createdAt: Date.now()
  };

  try {
    await chrome.storage.session.set({ [key]: record });
    await chrome.tabs.update(tab.id, { url: definition.url, active: true });
    return { ok: true, requestId };
  } catch {
    await chrome.storage.session.remove(key);
    try {
      await chrome.tabs.remove(tab.id);
    } catch {
      // The blank tab may already be gone. No further action is needed.
    }
    return { ok: false, code: "DESTINATION_OPEN_FAILED" };
  }
}

async function claimPendingRoute(message, sender) {
  if (!Core.isTarget(message.target) ||
      !Core.isSafeTargetSender(sender, chrome.runtime.id, message.target)) {
    return { ok: false, code: "UNTRUSTED_TARGET_SENDER" };
  }

  const tabId = sender.tab.id;
  if (claimingTabs.has(tabId)) {
    return { ok: false, code: "ROUTE_ALREADY_CLAIMING" };
  }

  claimingTabs.add(tabId);
  try {
    await cleanExpiredRoutes();
    const key = Core.routeKey(tabId);
    const stored = await chrome.storage.session.get(key);
    const record = stored[key];

    if (!record) {
      return { ok: false, code: "NO_PENDING_ROUTE" };
    }
    if (!Core.isValidRouteRecord(record) || record.tabId !== tabId || record.target !== message.target) {
      await chrome.storage.session.remove(key);
      return { ok: false, code: "INVALID_PENDING_ROUTE" };
    }

    await chrome.storage.session.remove(key);
    return {
      ok: true,
      requestId: record.requestId,
      target: record.target,
      invoiceNumber: record.invoiceNumber
    };
  } finally {
    claimingTabs.delete(tabId);
  }
}

async function acceptRouteResult(message, sender) {
  if (!Core.isTarget(message.target) ||
      !Core.isSafeTargetSender(sender, chrome.runtime.id, message.target) ||
      typeof message.requestId !== "string" ||
      !Object.values(Core.ROUTE_RESULTS).includes(message.status)) {
    return { ok: false, code: "INVALID_ROUTE_RESULT" };
  }

  return { ok: true };
}

async function handleMessage(message, sender) {
  if (!message || typeof message !== "object" || typeof message.type !== "string") {
    return { ok: false, code: "INVALID_MESSAGE" };
  }

  switch (message.type) {
    case Core.MESSAGE_TYPES.OPEN_PAYMENT_DESTINATION:
      return openPaymentDestination(message, sender);
    case Core.MESSAGE_TYPES.CLAIM_PENDING_ROUTE:
      return claimPendingRoute(message, sender);
    case Core.MESSAGE_TYPES.ROUTE_RESULT:
      return acceptRouteResult(message, sender);
    default:
      return { ok: false, code: "UNKNOWN_MESSAGE_TYPE" };
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender)
    .then(sendResponse)
    .catch(() => sendResponse({ ok: false, code: "UNEXPECTED_EXTENSION_ERROR" }));
  return true;
});

chrome.tabs.onRemoved.addListener((tabId) => {
  chrome.storage.session.remove(Core.routeKey(tabId)).catch(() => {});
});

chrome.runtime.onInstalled.addListener(() => {
  restrictSessionStorage().then(() => cleanExpiredRoutes()).catch(() => {});
});

chrome.runtime.onStartup.addListener(() => {
  restrictSessionStorage().then(() => cleanExpiredRoutes()).catch(() => {});
});

restrictSessionStorage().then(() => cleanExpiredRoutes()).catch(() => {});
