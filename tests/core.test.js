"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Core = require("../source/shared/core.js");

const REPAIRSHOPR_URL = "https://synthetic-fixture.repairshopr.com/invoices/synthetic-record";

test("invoice validation preserves complete visible value", () => {
  assert.deepEqual(Core.validateInvoiceNumber("  000A-42  "), {
    ok: true,
    value: "000A-42"
  });
  assert.equal(Core.parseInvoiceHeading("Invoice #000A-42").value, "000A-42");
});

test("invoice validation rejects empty, control, bidi, and oversized values", () => {
  assert.equal(Core.validateInvoiceNumber(" ").ok, false);
  assert.equal(Core.validateInvoiceNumber("A\n42").ok, false);
  assert.equal(Core.validateInvoiceNumber("A\u202E42").ok, false);
  assert.equal(Core.validateInvoiceNumber("A".repeat(129)).ok, false);
});

test("RepairShopr URL record ID is never treated as invoice number", () => {
  assert.equal(Core.getRepairShoprRecordId(REPAIRSHOPR_URL), "synthetic-record");
  const contract = Core.selectRepairShoprContract({
    pageUrl: REPAIRSHOPR_URL,
    candidates: [{
      id: 0,
      visible: true,
      text: "Take Payment",
      href: "/invoices/synthetic-record/payment_form",
      headingTexts: ["Invoice #SYN-INV-00042"]
    }]
  });
  assert.equal(contract.ok, true);
  assert.equal(contract.invoiceNumber, "SYN-INV-00042");
  assert.notEqual(contract.invoiceNumber, "synthetic-record");
});

test("RepairShopr contract requires exact button and heading cardinality", () => {
  const base = {
    id: 0,
    visible: true,
    text: "Take Payment",
    href: "/invoices/synthetic-record/payment_form",
    headingTexts: ["Invoice #SYN-INV-00042"]
  };

  assert.equal(Core.selectRepairShoprContract({
    pageUrl: REPAIRSHOPR_URL,
    candidates: [base, { ...base, id: 1 }]
  }).code, "TAKE_PAYMENT_CARDINALITY");

  assert.equal(Core.selectRepairShoprContract({
    pageUrl: REPAIRSHOPR_URL,
    candidates: [{ ...base, headingTexts: ["Invoice #A", "Invoice #B"] }]
  }).code, "INVOICE_HEADING_CARDINALITY");

  assert.equal(Core.selectRepairShoprContract({
    pageUrl: REPAIRSHOPR_URL,
    candidates: [{ ...base, href: "/invoices/other/payment_form" }]
  }).code, "TAKE_PAYMENT_CARDINALITY");
});

test("modified and malicious origins fail RepairShopr and target allowlists", () => {
  assert.equal(Core.isRepairShoprInvoiceUrl("https://repairshopr.com/invoices/1"), false);
  assert.equal(Core.isRepairShoprInvoiceUrl("https://repairshopr.com.evil.test/invoices/1"), false);
  assert.equal(Core.isRepairShoprInvoiceUrl("http://tenant.repairshopr.com/invoices/1"), false);
  assert.equal(Core.isAllowedTargetPage(
    Core.TARGETS.ALTERNATIVE_PAYMENTS,
    "https://app.alternativepayments.io.evil.test/dashboard/invoices"
  ), false);
  assert.equal(Core.isAllowedTargetPage(
    Core.TARGETS.ALTERNATIVE_PAYMENTS,
    "https://app.alternativepayments.io/dashboard/invoices"
  ), true);
});

test("exact result classification never accepts partial or duplicate matches", () => {
  assert.deepEqual(Core.classifyExactMatches("INV-42", ["INV-42", "INV-420"]), {
    status: Core.ROUTE_RESULTS.EXACT_MATCH,
    exactCount: 1
  });
  assert.deepEqual(Core.classifyExactMatches("INV-42", ["INV-42", "INV-42"]), {
    status: Core.ROUTE_RESULTS.AMBIGUOUS,
    exactCount: 2
  });
  assert.deepEqual(Core.classifyExactMatches("INV-42", ["INV-420"]), {
    status: Core.ROUTE_RESULTS.NO_MATCH,
    exactCount: 0
  });
});

test("route records are tab-bound and allow a 15-minute login handoff", () => {
  const now = 1_000_000;
  const valid = {
    requestId: "synthetic-request",
    tabId: 42,
    target: Core.TARGETS.ALTERNATIVE_PAYMENTS,
    invoiceNumber: "SYN-INV-00042",
    createdAt: now
  };
  assert.equal(Core.ROUTE_TTL_MS, 15 * 60_000);
  assert.equal(Core.isValidRouteRecord(valid, now + Core.ROUTE_TTL_MS), true);
  assert.equal(Core.isValidRouteRecord(valid, now + Core.ROUTE_TTL_MS + 1), false);
  assert.equal(Core.routeKey(42), `${Core.ROUTE_KEY_PREFIX}42`);
});
