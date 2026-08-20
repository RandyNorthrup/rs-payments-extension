(async function initializeAlternativePayments() {
  "use strict";

  if (globalThis.__rsPaymentsAlternativePaymentsLoaded || window.top !== window) {
    return;
  }
  globalThis.__rsPaymentsAlternativePaymentsLoaded = true;

  const Core = globalThis.RSPaymentsCore;
  const Target = globalThis.RSPaymentsTarget;
  const REQUEST_EVENT = "rs-payments:ap-search-request:v1";
  const RESPONSE_EVENT = "rs-payments:ap-search-response:v1";

  if (!Core.isAllowedTargetPage(Core.TARGETS.ALTERNATIVE_PAYMENTS, location.href)) {
    return;
  }

  function findInvoiceTable() {
    const matchingTables = Array.from(document.querySelectorAll("table"))
      .filter(Target.isVisible)
      .map((table) => {
        const headers = Array.from(table.querySelectorAll("thead th"));
        const invoiceColumn = headers.findIndex((header) =>
          Target.cleanElementText(header) === "Invoice #");
        return { table, invoiceColumn };
      })
      .filter((entry) => entry.invoiceColumn >= 0);
    return matchingTables.length === 1 ? matchingTables[0] : null;
  }

  function findPageContract() {
    const searchInputs = Target.uniqueVisibleElements(["input[placeholder='Search']"]);
    const invoiceTable = findInvoiceTable();
    return searchInputs.length === 1 && invoiceTable
      ? { searchInput: searchInputs[0], invoiceTable }
      : null;
  }

  const pageContract = await Target.waitForCondition(findPageContract, {
    timeoutMs: 10_000,
    intervalMs: 150
  });
  if (!pageContract) {
    return;
  }

  const route = await Target.claimRoute(Core.TARGETS.ALTERNATIVE_PAYMENTS);
  if (!route) {
    return;
  }

  function report(status, supportCode = "") {
    const outcome = Target.outcomeMessage(status, "Alternative Payments");
    const message = supportCode ? `${outcome.text} Support code: ${supportCode}.` : outcome.text;
    Target.showNotice(outcome.kind, message);
    Target.sendResult(route, status);
  }

  function readInvoiceValues() {
    const entry = findInvoiceTable();
    if (!entry) {
      return null;
    }
    return Array.from(entry.table.querySelectorAll("tbody tr"))
      .filter(Target.isVisible)
      .map((row) => row.cells && row.cells[entry.invoiceColumn])
      .filter(Boolean)
      .map(Target.cleanElementText)
      .filter(Boolean);
  }

  function hasCommittedFilter(invoiceNumber) {
    return Target.uniqueVisibleElements([
      "input[type='text']",
      "input:not([type])"
    ]).some((input) => input.getAttribute("placeholder") !== "Search" &&
      input.parentElement && Target.cleanElementText(input.parentElement) === invoiceNumber);
  }

  function applySearchInMainWorld() {
    return new Promise((resolve) => {
      let finished = false;
      let retryTimer = null;
      let timeoutTimer = null;

      function finish(result) {
        if (finished) {
          return;
        }
        finished = true;
        document.removeEventListener(RESPONSE_EVENT, onResponse);
        if (retryTimer !== null) {
          clearTimeout(retryTimer);
        }
        if (timeoutTimer !== null) {
          clearTimeout(timeoutTimer);
        }
        resolve(result);
      }

      function onResponse(event) {
        let response;
        try {
          response = JSON.parse(typeof event.detail === "string" ? event.detail : "");
        } catch {
          return;
        }
        if (response.requestId === route.requestId) {
          finish(response);
        }
      }

      function requestSearch() {
        if (finished) {
          return;
        }
        document.dispatchEvent(new CustomEvent(REQUEST_EVENT, {
          detail: JSON.stringify({
            requestId: route.requestId,
            invoiceNumber: route.invoiceNumber
          })
        }));
        retryTimer = setTimeout(requestSearch, 150);
      }

      document.addEventListener(RESPONSE_EVENT, onResponse);
      timeoutTimer = setTimeout(() => finish({ ok: false, code: "AP_MAIN_BRIDGE_TIMEOUT" }), 4_000);
      requestSearch();
    });
  }

  const bridgeResult = await applySearchInMainWorld();
  if (!bridgeResult || bridgeResult.ok !== true) {
    report(Core.ROUTE_RESULTS.ERROR, bridgeResult && bridgeResult.code || "AP_MAIN_BRIDGE_FAILED");
    return;
  }

  let observedCommittedFilter = false;

  function tableState() {
    const loading = Target.uniqueVisibleElements([
      "[aria-busy='true']",
      "[role='progressbar']",
      "[data-loading='true']"
    ]).length > 0;
    const committedFilter = hasCommittedFilter(route.invoiceNumber);
    observedCommittedFilter = observedCommittedFilter || committedFilter;
    const entry = findInvoiceTable();
    if (!entry) {
      return { ready: false, loading, values: [] };
    }

    const values = readInvoiceValues() || [];
    return { ready: committedFilter, loading, values };
  }

  const result = await Target.waitForSettledExactMatch(route.invoiceNumber, tableState);
  const supportCode = result.status === Core.ROUTE_RESULTS.ERROR
    ? observedCommittedFilter ? "AP_RESULTS_NOT_SETTLED" : "AP_SEARCH_NOT_COMMITTED"
    : "";
  report(result.status, supportCode);
})();
