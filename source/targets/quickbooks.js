(async function initializeQuickBooks() {
  "use strict";

  if (globalThis.__rsPaymentsQuickBooksLoaded || window.top !== window) {
    return;
  }
  globalThis.__rsPaymentsQuickBooksLoaded = true;

  const Core = globalThis.RSPaymentsCore;
  const Target = globalThis.RSPaymentsTarget;
  if (!Core.isAllowedTargetPage(Core.TARGETS.QUICKBOOKS, location.href)) {
    return;
  }

  function findSearchInput() {
    const exact = Target.uniqueVisibleElements([
      "input[role='searchbox']",
      "input[type='search']",
      "input[aria-label='Search']",
      "input[placeholder='Search']",
      "input[placeholder*='Search transactions']"
    ]);
    return exact.length === 1 ? exact[0] : null;
  }

  const searchInput = await Target.waitForCondition(findSearchInput, {
    timeoutMs: 15_000,
    intervalMs: 150
  });
  if (!searchInput) {
    return;
  }

  const route = await Target.claimRoute(Core.TARGETS.QUICKBOOKS);
  if (!route) {
    return;
  }

  function report(status) {
    const outcome = Target.outcomeMessage(status, "QuickBooks");
    Target.showNotice(outcome.kind, outcome.text);
    Target.sendResult(route, status);
  }

  function hasExactReference(container) {
    const wanted = route.invoiceNumber;
    const textCandidates = [container, ...container.querySelectorAll("a, span, div, td, th")];
    return textCandidates.some((element) => {
      const text = Target.cleanElementText(element);
      return text === wanted || text === `#${wanted}` ||
        text === `Invoice ${wanted}` || text === `Invoice #${wanted}`;
    });
  }

  function resultState() {
    const loading = Target.uniqueVisibleElements([
      "[aria-busy='true']",
      "[role='progressbar']",
      "[data-loading='true']"
    ]).length > 0;

    const groups = [
      Target.uniqueVisibleElements(["table tbody tr"]),
      Target.uniqueVisibleElements(["[role='row']"]),
      Target.uniqueVisibleElements(["[role='listitem']"]),
      Target.uniqueVisibleElements(["a"])
    ];
    const candidates = groups.find((group) => group.some((element) => /\bInvoice\b/iu.test(element.textContent || ""))) || [];
    const values = candidates
      .filter((element) => /\bInvoice\b/iu.test(element.textContent || "") && hasExactReference(element))
      .map(() => route.invoiceNumber);

    return {
      ready: document.readyState !== "loading",
      loading,
      values
    };
  }

  Target.setInputValue(searchInput, route.invoiceNumber);
  Target.pressEnter(searchInput);

  const result = await Target.waitForSettledExactMatch(route.invoiceNumber, resultState, {
    minimumWaitMs: 1_500,
    settleMs: 800,
    timeoutMs: 20_000
  });
  report(result.status);
})();
