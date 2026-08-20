(function initializeAlternativePaymentsMainBridge() {
  "use strict";

  const REQUEST_EVENT = "rs-payments:ap-search-request:v1";
  const RESPONSE_EVENT = "rs-payments:ap-search-response:v1";
  const MAX_INVOICE_NUMBER_LENGTH = 128;
  const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F-\u009F]/u;
  const BIDI_CONTROL_CHARACTERS = /[\u202A-\u202E\u2066-\u2069]/u;
  const pendingRequestIds = new Set();

  if (globalThis.__rsPaymentsAlternativePaymentsMainLoaded || window.top !== window) {
    return;
  }
  globalThis.__rsPaymentsAlternativePaymentsMainLoaded = true;

  function isAllowedPage() {
    return location.origin === "https://app.alternativepayments.io" &&
      (location.pathname === "/dashboard/invoices" || location.pathname === "/dashboard/invoices/");
  }

  function isVisible(element) {
    if (!(element instanceof Element) || element.hidden || element.getAttribute("aria-hidden") === "true") {
      return false;
    }
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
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
    return (copy.textContent || "").replace(/\s+/gu, " ").trim();
  }

  function validateInvoiceNumber(value) {
    const normalized = typeof value === "string" ? value.trim() : "";
    return normalized &&
      normalized.length <= MAX_INVOICE_NUMBER_LENGTH &&
      !CONTROL_CHARACTERS.test(normalized) &&
      !BIDI_CONTROL_CHARACTERS.test(normalized)
      ? normalized
      : null;
  }

  function findVerifiedSearchInput() {
    if (!isAllowedPage()) {
      return { ok: false, code: "AP_WRONG_PAGE" };
    }

    const searchInputs = Array.from(document.querySelectorAll("input[placeholder='Search']"))
      .filter(isVisible);
    const invoiceTables = Array.from(document.querySelectorAll("table"))
      .filter(isVisible)
      .filter((table) => Array.from(table.querySelectorAll("thead th"))
        .some((header) => cleanElementText(header) === "Invoice #"));

    if (searchInputs.length !== 1 || invoiceTables.length !== 1) {
      return { ok: false, code: "AP_PAGE_CONTRACT_MISMATCH" };
    }
    return { ok: true, input: searchInputs[0] };
  }

  function respond(requestId, ok, code) {
    document.dispatchEvent(new CustomEvent(RESPONSE_EVENT, {
      detail: JSON.stringify({ requestId, ok, code })
    }));
  }

  document.addEventListener(REQUEST_EVENT, (event) => {
    let request;
    try {
      request = JSON.parse(typeof event.detail === "string" ? event.detail : "");
    } catch {
      return;
    }

    const requestId = typeof request.requestId === "string" ? request.requestId : "";
    const invoiceNumber = validateInvoiceNumber(request.invoiceNumber);
    if (!requestId || requestId.length > 128 || !invoiceNumber) {
      respond(requestId, false, "AP_INVALID_BRIDGE_REQUEST");
      return;
    }

    if (pendingRequestIds.has(requestId)) {
      return;
    }

    const contract = findVerifiedSearchInput();
    if (!contract.ok) {
      respond(requestId, false, contract.code);
      return;
    }

    const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value");
    if (!descriptor || typeof descriptor.set !== "function") {
      respond(requestId, false, "AP_NATIVE_INPUT_UNAVAILABLE");
      return;
    }

    const input = contract.input;
    pendingRequestIds.add(requestId);
    input.focus({ preventScroll: true });
    descriptor.set.call(input, invoiceNumber);
    input.dispatchEvent(new InputEvent("input", {
      bubbles: true,
      composed: true,
      data: invoiceNumber,
      inputType: "insertText"
    }));
    input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));

    // AP updates its controlled input from the input event, then commits the
    // filter on Enter. Defer the key sequence so the input state update can
    // finish before the search is committed.
    setTimeout(() => {
      if (!isAllowedPage() || !document.contains(input) || input.value !== invoiceNumber) {
        pendingRequestIds.delete(requestId);
        respond(requestId, false, "AP_SEARCH_VALUE_REJECTED");
        return;
      }

      try {
        const keyboardOptions = {
          key: "Enter",
          code: "Enter",
          keyCode: 13,
          which: 13,
          bubbles: true,
          composed: true,
          cancelable: true
        };
        input.dispatchEvent(new KeyboardEvent("keydown", keyboardOptions));
        input.dispatchEvent(new KeyboardEvent("keypress", {
          ...keyboardOptions,
          charCode: 13
        }));
        input.dispatchEvent(new KeyboardEvent("keyup", keyboardOptions));
        respond(requestId, true, "AP_SEARCH_ENTER_SENT");
      } catch {
        respond(requestId, false, "AP_SEARCH_ENTER_FAILED");
      } finally {
        pendingRequestIds.delete(requestId);
      }
    }, 25);
  });
})();
