(function initializeTargetCommon(globalScope) {
  "use strict";

  if (globalScope.RSPaymentsTarget) {
    return;
  }

  const Core = globalScope.RSPaymentsCore;
  const NOTICE_ID = "rs-payments-target-notice";

  function isVisible(element) {
    if (!(element instanceof Element) || element.hidden || element.getAttribute("aria-hidden") === "true") {
      return false;
    }
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
  }

  function uniqueVisibleElements(selectors, root = document) {
    const found = new Set();
    selectors.forEach((selector) => {
      root.querySelectorAll(selector).forEach((element) => {
        if (isVisible(element)) {
          found.add(element);
        }
      });
    });
    return Array.from(found);
  }

  function createElement(tagName, attributes = {}, text = "") {
    const element = document.createElement(tagName);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    if (text) {
      element.textContent = text;
    }
    return element;
  }

  function showNotice(kind, message) {
    document.getElementById(NOTICE_ID)?.remove();

    const host = createElement("aside", {
      id: NOTICE_ID,
      role: kind === "success" ? "status" : "alert",
      "aria-live": kind === "success" ? "polite" : "assertive",
      "data-kind": kind
    });
    const title = createElement("strong", {}, "RS Payments");
    const body = createElement("span", {}, message);
    const close = createElement("button", {
      type: "button",
      "aria-label": "Dismiss RS Payments notice"
    }, "×");
    close.addEventListener("click", () => host.remove());
    host.append(title, body, close);
    document.body.append(host);
    return host;
  }

  async function claimRoute(target) {
    try {
      const response = await chrome.runtime.sendMessage({
        type: Core.MESSAGE_TYPES.CLAIM_PENDING_ROUTE,
        target
      });
      return response && response.ok === true ? response : null;
    } catch {
      return null;
    }
  }

  async function sendResult(route, status) {
    try {
      await chrome.runtime.sendMessage({
        type: Core.MESSAGE_TYPES.ROUTE_RESULT,
        requestId: route.requestId,
        target: route.target,
        status
      });
    } catch {
      // Result reporting is diagnostic only. Search result remains visible.
    }
  }

  function setInputValue(input, value) {
    const prototype = Object.getPrototypeOf(input);
    const descriptor = Object.getOwnPropertyDescriptor(prototype, "value") ||
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");

    input.focus({ preventScroll: true });
    if (descriptor && typeof descriptor.set === "function") {
      descriptor.set.call(input, value);
    } else {
      input.value = value;
    }
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      composed: true,
      data: value,
      inputType: "insertText"
    }));
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
  }

  function pressEnter(input) {
    input.dispatchEvent(new KeyboardEvent("keydown", {
      key: "Enter",
      code: "Enter",
      bubbles: true,
      composed: true
    }));
    input.dispatchEvent(new KeyboardEvent("keyup", {
      key: "Enter",
      code: "Enter",
      bubbles: true,
      composed: true
    }));
  }

  function cleanElementText(element) {
    const copy = element.cloneNode(true);
    copy.querySelectorAll([
      "[aria-hidden='true']",
      ".material-icons",
      ".material-symbols-rounded",
      ".material-symbols-outlined",
      "svg"
    ].join(",")).forEach((decorative) => decorative.remove());
    return Core.normalizeInvoiceNumber(copy.textContent || "");
  }

  function waitForCondition(read, { timeoutMs = 5_000, intervalMs = 100 } = {}) {
    return new Promise((resolve) => {
      const startedAt = Date.now();
      let timer = null;
      let finished = false;
      const observer = new MutationObserver(check);

      function finish(value) {
        if (finished) {
          return;
        }
        finished = true;
        observer.disconnect();
        if (timer !== null) {
          clearTimeout(timer);
        }
        resolve(value);
      }

      function check() {
        if (finished) {
          return;
        }
        let value = null;
        try {
          value = read();
        } catch {
          value = null;
        }
        if (value) {
          finish(value);
          return;
        }
        if (Date.now() - startedAt >= timeoutMs) {
          finish(null);
          return;
        }
        if (timer !== null) {
          clearTimeout(timer);
        }
        timer = setTimeout(check, intervalMs);
      }

      observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
      check();
    });
  }

  function waitForSettledExactMatch(invoiceNumber, readState, options = {}) {
    const minimumWaitMs = options.minimumWaitMs || 1_200;
    const settleMs = options.settleMs || 700;
    const timeoutMs = options.timeoutMs || 15_000;

    return new Promise((resolve) => {
      const startedAt = Date.now();
      let lastSignature = "";
      let stableSince = 0;
      let timer = null;
      let finished = false;
      const observer = new MutationObserver(inspect);

      function finish(result) {
        if (finished) {
          return;
        }
        finished = true;
        observer.disconnect();
        if (timer !== null) {
          clearTimeout(timer);
        }
        resolve(result);
      }

      function inspect() {
        if (finished) {
          return;
        }
        const now = Date.now();
        let state;
        try {
          state = readState();
        } catch {
          state = { ready: false, loading: false, values: [] };
        }

        const values = Array.isArray(state.values) ? state.values : [];
        if (!state.ready || state.loading) {
          lastSignature = "";
          stableSince = 0;
        } else {
          const signature = JSON.stringify(values);
          if (signature !== lastSignature) {
            lastSignature = signature;
            stableSince = now;
          }

          if (now - startedAt >= minimumWaitMs && now - stableSince >= settleMs) {
            finish(Core.classifyExactMatches(invoiceNumber, values));
            return;
          }
        }

        if (now - startedAt >= timeoutMs) {
          finish({ status: Core.ROUTE_RESULTS.ERROR, exactCount: 0 });
          return;
        }
        if (timer !== null) {
          clearTimeout(timer);
        }
        timer = setTimeout(inspect, 200);
      }

      observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true });
      inspect();
    });
  }

  function outcomeMessage(status, portalName) {
    switch (status) {
      case Core.ROUTE_RESULTS.EXACT_MATCH:
        return {
          kind: "success",
          text: `Exact invoice found in ${portalName}. Review it before continuing.`
        };
      case Core.ROUTE_RESULTS.AMBIGUOUS:
        return {
          kind: "warning",
          text: `Multiple exact invoices found in ${portalName}. Search is open for manual review.`
        };
      case Core.ROUTE_RESULTS.NO_MATCH:
        return {
          kind: "warning",
          text: `No exact invoice found in ${portalName}. Search is open for manual review.`
        };
      default:
        return {
          kind: "error",
          text: `Could not verify ${portalName} search results. Search is open for manual review.`
        };
    }
  }

  globalScope.RSPaymentsTarget = Object.freeze({
    claimRoute,
    cleanElementText,
    isVisible,
    outcomeMessage,
    pressEnter,
    sendResult,
    setInputValue,
    showNotice,
    uniqueVisibleElements,
    waitForCondition,
    waitForSettledExactMatch
  });
})(globalThis);
