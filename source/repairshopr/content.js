(function initializeRepairShoprContent() {
  "use strict";

  if (globalThis.__rsPaymentsRepairShoprLoaded) {
    return;
  }
  globalThis.__rsPaymentsRepairShoprLoaded = true;

  const Core = globalThis.RSPaymentsCore;
  const ROOT_ID = "rs-payments-root";
  let boundAnchor = null;
  let boundHandler = null;
  let refreshQueued = false;

  function isVisible(element) {
    if (!(element instanceof Element) || element.hidden || element.getAttribute("aria-hidden") === "true") {
      return false;
    }
    const style = getComputedStyle(element);
    return style.display !== "none" && style.visibility !== "hidden" && element.getClientRects().length > 0;
  }

  function sameRowHeadingTexts(anchor) {
    const row = anchor.closest(".row");
    if (!row) {
      return [];
    }
    return Array.from(row.querySelectorAll("h1"))
      .filter(isVisible)
      .map((heading) => heading.textContent || "");
  }

  function readPageContract() {
    const anchors = Array.from(document.querySelectorAll("a"));
    const candidates = anchors.map((anchor, index) => ({
      id: index,
      visible: isVisible(anchor),
      text: anchor.textContent || "",
      href: anchor.getAttribute("href") || "",
      headingTexts: sameRowHeadingTexts(anchor)
    }));
    const selected = Core.selectRepairShoprContract({
      pageUrl: location.href,
      candidates
    });

    if (!selected.ok) {
      return selected;
    }

    const anchor = anchors[selected.candidateId];
    if (!anchor || !isVisible(anchor)) {
      return { ok: false, code: "TAKE_PAYMENT_NOT_VISIBLE" };
    }

    return {
      ok: true,
      anchor,
      invoiceNumber: selected.invoiceNumber
    };
  }

  function createElement(tagName, attributes = {}, text = "") {
    const element = document.createElement(tagName);
    Object.entries(attributes).forEach(([name, value]) => {
      element.setAttribute(name, value);
    });
    if (text) {
      element.textContent = text;
    }
    return element;
  }

  function createAction(target, title, description) {
    const button = createElement("button", {
      type: "button",
      class: "rs-payments-action",
      "data-target": target
    });
    button.append(
      createElement("span", { class: "rs-payments-action-title" }, title),
      createElement("span", { class: "rs-payments-action-description" }, description)
    );
    return button;
  }

  function openModal(invoiceNumber, returnFocusTo) {
    document.getElementById(ROOT_ID)?.remove();

    const root = createElement("div", { id: ROOT_ID });
    const overlay = createElement("div", { class: "rs-payments-overlay" });
    const dialog = createElement("section", {
      class: "rs-payments-dialog",
      role: "dialog",
      "aria-modal": "true",
      "aria-labelledby": "rs-payments-title",
      "aria-describedby": "rs-payments-description"
    });
    const closeButton = createElement("button", {
      type: "button",
      class: "rs-payments-close",
      "aria-label": "Close payment options"
    }, "×");
    const heading = createElement("h2", {
      id: "rs-payments-title",
      tabindex: "-1"
    }, "Choose payment destination");
    const description = createElement("p", {
      id: "rs-payments-description",
      class: "rs-payments-description"
    }, "RS Payments opens the matching invoice search. It does not process or record a payment.");
    const invoice = createElement("p", { class: "rs-payments-invoice" });
    invoice.append(
      createElement("span", {}, "Invoice "),
      createElement("strong", {}, invoiceNumber)
    );
    const actions = createElement("div", { class: "rs-payments-actions" });
    const cashButton = createAction(
      Core.TARGETS.QUICKBOOKS,
      "Cash/Check",
      "Open this invoice in QuickBooks search."
    );
    const creditButton = createAction(
      Core.TARGETS.ALTERNATIVE_PAYMENTS,
      "Credit / ACH",
      "Open this invoice in Alternative Payments search."
    );
    const status = createElement("p", {
      class: "rs-payments-status",
      role: "status",
      "aria-live": "polite"
    });

    actions.append(cashButton, creditButton);
    dialog.append(closeButton, heading, description, invoice, actions, status);
    overlay.append(dialog);
    root.append(overlay);
    document.body.append(root);

    let closed = false;
    const close = () => {
      if (closed) {
        return;
      }
      closed = true;
      document.removeEventListener("keydown", handleKeydown, true);
      root.remove();
      if (returnFocusTo && returnFocusTo.isConnected) {
        returnFocusTo.focus({ preventScroll: true });
      }
    };

    const focusable = () => Array.from(dialog.querySelectorAll("button:not([disabled])"));
    const handleKeydown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== "Tab") {
        return;
      }

      const controls = focusable();
      if (controls.length === 0) {
        event.preventDefault();
        heading.focus();
        return;
      }

      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === heading)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    const route = async (target) => {
      cashButton.disabled = true;
      creditButton.disabled = true;
      closeButton.disabled = true;
      root.setAttribute("aria-busy", "true");
      status.textContent = "Opening destination…";

      try {
        const response = await chrome.runtime.sendMessage({
          type: Core.MESSAGE_TYPES.OPEN_PAYMENT_DESTINATION,
          target,
          invoiceNumber
        });

        if (!response || response.ok !== true) {
          throw new Error("ROUTE_FAILED");
        }
        close();
      } catch {
        cashButton.disabled = false;
        creditButton.disabled = false;
        closeButton.disabled = false;
        root.removeAttribute("aria-busy");
        status.setAttribute("role", "alert");
        status.textContent = "Could not open the destination. Try again or use the portal search manually.";
        cashButton.focus();
      }
    };

    closeButton.addEventListener("click", close);
    overlay.addEventListener("click", (event) => {
      if (event.target === overlay) {
        close();
      }
    });
    cashButton.addEventListener("click", () => route(Core.TARGETS.QUICKBOOKS));
    creditButton.addEventListener("click", () => route(Core.TARGETS.ALTERNATIVE_PAYMENTS));
    document.addEventListener("keydown", handleKeydown, true);
    heading.focus({ preventScroll: true });
  }

  function handleTakePaymentClick(event) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }

    const current = readPageContract();
    if (!current.ok || current.anchor !== event.currentTarget) {
      return;
    }

    event.preventDefault();
    openModal(current.invoiceNumber, current.anchor);
  }

  function refreshBinding() {
    refreshQueued = false;
    const contract = readPageContract();
    const nextAnchor = contract.ok ? contract.anchor : null;

    if (nextAnchor === boundAnchor) {
      return;
    }
    if (boundAnchor && boundHandler) {
      boundAnchor.removeEventListener("click", boundHandler, true);
    }

    boundAnchor = nextAnchor;
    boundHandler = nextAnchor ? handleTakePaymentClick : null;
    if (boundAnchor) {
      boundAnchor.addEventListener("click", boundHandler, true);
    }
  }

  function scheduleRefresh() {
    if (refreshQueued) {
      return;
    }
    refreshQueued = true;
    queueMicrotask(refreshBinding);
  }

  refreshBinding();
  const observer = new MutationObserver(scheduleRefresh);
  observer.observe(document.documentElement, { childList: true, subtree: true });
})();
