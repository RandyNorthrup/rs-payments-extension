(function initializeCore(globalScope, factory) {
  "use strict";

  const api = factory();
  globalScope.RSPaymentsCore = api;

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis === "object" ? globalThis : this, function createCore() {
  "use strict";

  const TARGETS = Object.freeze({
    ALTERNATIVE_PAYMENTS: "ALTERNATIVE_PAYMENTS",
    QUICKBOOKS: "QUICKBOOKS"
  });

  const MESSAGE_TYPES = Object.freeze({
    OPEN_PAYMENT_DESTINATION: "OPEN_PAYMENT_DESTINATION",
    CLAIM_PENDING_ROUTE: "CLAIM_PENDING_ROUTE",
    ROUTE_RESULT: "ROUTE_RESULT"
  });

  const ROUTE_RESULTS = Object.freeze({
    EXACT_MATCH: "EXACT_MATCH",
    NO_MATCH: "NO_MATCH",
    AMBIGUOUS: "AMBIGUOUS",
    UNSUPPORTED_PAGE: "UNSUPPORTED_PAGE",
    ERROR: "ERROR"
  });

  const TARGET_DEFINITIONS = Object.freeze({
    [TARGETS.ALTERNATIVE_PAYMENTS]: Object.freeze({
      url: "https://app.alternativepayments.io/dashboard/invoices",
      origin: "https://app.alternativepayments.io",
      path: "/dashboard/invoices"
    }),
    [TARGETS.QUICKBOOKS]: Object.freeze({
      url: "https://qbo.intuit.com/app/homepage",
      origin: "https://qbo.intuit.com",
      path: "/app/homepage"
    })
  });

  const ROUTE_KEY_PREFIX = "rs-payments-route:";
  const ROUTE_TTL_MS = 15 * 60_000;
  const MAX_INVOICE_NUMBER_LENGTH = 128;
  const CONTROL_CHARACTERS = /[\u0000-\u001F\u007F-\u009F]/u;
  const BIDI_CONTROL_CHARACTERS = /[\u202A-\u202E\u2066-\u2069]/u;

  function normalizeInvoiceNumber(value) {
    return typeof value === "string" ? value.trim() : "";
  }

  function validateInvoiceNumber(value) {
    if (typeof value !== "string") {
      return { ok: false, code: "INVOICE_NOT_STRING" };
    }

    const normalized = normalizeInvoiceNumber(value);
    if (!normalized) {
      return { ok: false, code: "INVOICE_EMPTY" };
    }
    if (normalized.length > MAX_INVOICE_NUMBER_LENGTH) {
      return { ok: false, code: "INVOICE_TOO_LONG" };
    }
    if (CONTROL_CHARACTERS.test(normalized) || BIDI_CONTROL_CHARACTERS.test(normalized)) {
      return { ok: false, code: "INVOICE_UNSAFE_CHARACTERS" };
    }

    return { ok: true, value: normalized };
  }

  function parseInvoiceHeading(text) {
    if (typeof text !== "string") {
      return { ok: false, code: "HEADING_NOT_STRING" };
    }

    const match = text.trim().match(/^Invoice\s+#(.+)$/u);
    if (!match) {
      return { ok: false, code: "HEADING_SHAPE_MISMATCH" };
    }

    return validateInvoiceNumber(match[1]);
  }

  function parseUrl(value, base) {
    try {
      return new URL(value, base);
    } catch {
      return null;
    }
  }

  function isRepairShoprHostname(hostname) {
    return typeof hostname === "string" && hostname.endsWith(".repairshopr.com");
  }

  function getRepairShoprRecordId(pageUrl) {
    const parsed = parseUrl(pageUrl);
    if (!parsed || parsed.protocol !== "https:" || !isRepairShoprHostname(parsed.hostname)) {
      return null;
    }

    const match = parsed.pathname.match(/^\/invoices\/([^/]+)\/?$/u);
    return match ? match[1] : null;
  }

  function isRepairShoprInvoiceUrl(pageUrl) {
    return getRepairShoprRecordId(pageUrl) !== null;
  }

  function isExpectedTakePaymentHref(href, pageUrl) {
    const page = parseUrl(pageUrl);
    const destination = parseUrl(href, pageUrl);
    const recordId = getRepairShoprRecordId(pageUrl);

    if (!page || !destination || !recordId) {
      return false;
    }

    return destination.origin === page.origin &&
      destination.pathname === `/invoices/${recordId}/payment_form`;
  }

  function selectRepairShoprContract({ pageUrl, candidates }) {
    if (!isRepairShoprInvoiceUrl(pageUrl) || !Array.isArray(candidates)) {
      return { ok: false, code: "NOT_VERIFIED_INVOICE_PAGE" };
    }

    const validButtons = candidates.filter((candidate) => candidate &&
      candidate.visible === true &&
      typeof candidate.text === "string" &&
      candidate.text.trim() === "Take Payment" &&
      isExpectedTakePaymentHref(candidate.href, pageUrl));

    if (validButtons.length !== 1) {
      return { ok: false, code: "TAKE_PAYMENT_CARDINALITY" };
    }

    const candidate = validButtons[0];
    const headings = Array.isArray(candidate.headingTexts) ? candidate.headingTexts : [];
    const parsedHeadings = headings
      .map(parseInvoiceHeading)
      .filter((result) => result.ok);

    if (parsedHeadings.length !== 1) {
      return { ok: false, code: "INVOICE_HEADING_CARDINALITY" };
    }

    return {
      ok: true,
      invoiceNumber: parsedHeadings[0].value,
      candidateId: candidate.id
    };
  }

  function classifyExactMatches(invoiceNumber, displayedValues) {
    const validated = validateInvoiceNumber(invoiceNumber);
    if (!validated.ok || !Array.isArray(displayedValues)) {
      return { status: ROUTE_RESULTS.ERROR, exactCount: 0 };
    }

    const exactCount = displayedValues.reduce((count, value) => {
      return count + (normalizeInvoiceNumber(value) === validated.value ? 1 : 0);
    }, 0);

    if (exactCount === 1) {
      return { status: ROUTE_RESULTS.EXACT_MATCH, exactCount };
    }
    if (exactCount > 1) {
      return { status: ROUTE_RESULTS.AMBIGUOUS, exactCount };
    }
    return { status: ROUTE_RESULTS.NO_MATCH, exactCount: 0 };
  }

  function isTarget(value) {
    return value === TARGETS.ALTERNATIVE_PAYMENTS || value === TARGETS.QUICKBOOKS;
  }

  function getTargetDefinition(target) {
    return isTarget(target) ? TARGET_DEFINITIONS[target] : null;
  }

  function isAllowedTargetPage(target, pageUrl) {
    const definition = getTargetDefinition(target);
    const parsed = parseUrl(pageUrl);
    if (!definition || !parsed || parsed.origin !== definition.origin) {
      return false;
    }

    if (target === TARGETS.ALTERNATIVE_PAYMENTS) {
      return parsed.pathname === definition.path || parsed.pathname === `${definition.path}/`;
    }

    return parsed.pathname === "/app" || parsed.pathname.startsWith("/app/");
  }

  function isSafeRepairShoprSender(sender, extensionId) {
    return Boolean(sender &&
      sender.id === extensionId &&
      typeof sender.url === "string" &&
      isRepairShoprInvoiceUrl(sender.url));
  }

  function isSafeTargetSender(sender, extensionId, target) {
    return Boolean(sender &&
      sender.id === extensionId &&
      Number.isInteger(sender.tab && sender.tab.id) &&
      typeof sender.url === "string" &&
      isAllowedTargetPage(target, sender.url));
  }

  function routeKey(tabId) {
    return `${ROUTE_KEY_PREFIX}${tabId}`;
  }

  function isValidRouteRecord(record, now = Date.now()) {
    if (!record || typeof record !== "object" || !Number.isInteger(record.tabId)) {
      return false;
    }
    if (!isTarget(record.target) || !validateInvoiceNumber(record.invoiceNumber).ok) {
      return false;
    }
    if (typeof record.requestId !== "string" || !record.requestId || !Number.isFinite(record.createdAt)) {
      return false;
    }
    return now - record.createdAt >= 0 && now - record.createdAt <= ROUTE_TTL_MS;
  }

  return Object.freeze({
    MAX_INVOICE_NUMBER_LENGTH,
    MESSAGE_TYPES,
    ROUTE_KEY_PREFIX,
    ROUTE_RESULTS,
    ROUTE_TTL_MS,
    TARGETS,
    TARGET_DEFINITIONS,
    classifyExactMatches,
    getRepairShoprRecordId,
    getTargetDefinition,
    isAllowedTargetPage,
    isExpectedTakePaymentHref,
    isRepairShoprInvoiceUrl,
    isSafeRepairShoprSender,
    isSafeTargetSender,
    isTarget,
    isValidRouteRecord,
    normalizeInvoiceNumber,
    parseInvoiceHeading,
    routeKey,
    selectRepairShoprContract,
    validateInvoiceNumber
  });
});
