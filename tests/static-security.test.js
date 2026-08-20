"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");

function filesUnder(directory, extension) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      return filesUnder(fullPath, extension);
    }
    return entry.name.endsWith(extension) ? [fullPath] : [];
  });
}

const sourceFiles = filesUnder(path.join(root, "source"), ".js");
const allSource = sourceFiles.map((file) => fs.readFileSync(file, "utf8")).join("\n");

test("extension source contains no network clients, dynamic code, logs, or HTML injection", () => {
  const forbidden = [
    /\bfetch\s*\(/u,
    /\bXMLHttpRequest\b/u,
    /\bWebSocket\b/u,
    /\bEventSource\b/u,
    /\beval\s*\(/u,
    /\bnew\s+Function\b/u,
    /\.innerHTML\s*=/u,
    /\bconsole\./u
  ];
  for (const pattern of forbidden) {
    assert.doesNotMatch(allSource, pattern);
  }
});

test("source contains no obvious credentials or production identifiers", () => {
  const forbidden = [
    /\bBearer\s+[A-Za-z0-9._-]+/u,
    /\bsk-[A-Za-z0-9_-]{16,}/u,
    /client_secret/iu,
    /refresh_token/iu,
    /mitec/iu
  ];
  for (const pattern of forbidden) {
    assert.doesNotMatch(allSource, pattern);
  }
});

test("Alternative Payments adapter never clicks results or payment actions", () => {
  const source = fs.readFileSync(path.join(root, "source/targets/alternative-payments.js"), "utf8");
  assert.doesNotMatch(source, /\.click\s*\(/u);
  assert.doesNotMatch(source, /Charge now|Charge invoice|payment method/iu);
});

test("Alternative Payments strips decorative sort icons from invoice headers", () => {
  const source = fs.readFileSync(path.join(root, "source/targets/alternative-payments.js"), "utf8");
  const bridge = fs.readFileSync(path.join(root, "source/targets/alternative-payments-main.js"), "utf8");
  const cleanedHeaderChecks = source.match(/Target\.cleanElementText\(header\) === "Invoice #"/gu) || [];
  assert.equal(cleanedHeaderChecks.length, 1);
  assert.match(bridge, /cleanElementText\(header\) === "Invoice #"/u);
  assert.doesNotMatch(source, /normalizeInvoiceNumber\(header\.textContent/u);
});

test("Alternative Payments uses its main-world bridge and requires committed filter evidence", () => {
  const source = fs.readFileSync(path.join(root, "source/targets/alternative-payments.js"), "utf8");
  assert.match(source, /rs-payments:ap-search-request:v1/u);
  assert.doesNotMatch(source, /Target\.setInputValue/u);
  assert.doesNotMatch(source, /Target\.pressEnter/u);
  assert.match(source, /return Target\.uniqueVisibleElements/u);
  assert.doesNotMatch(source, /querySelectorAll\("mark"\)/u);
  assert.doesNotMatch(source, /inputAndResultsChanged/u);
});

test("Alternative Payments main-world bridge is privilege-free and fail-closed", () => {
  const source = fs.readFileSync(path.join(root, "source/targets/alternative-payments-main.js"), "utf8");
  assert.match(source, /location\.origin === "https:\/\/app\.alternativepayments\.io"/u);
  assert.match(source, /location\.pathname === "\/dashboard\/invoices"/u);
  assert.match(source, /AP_PAGE_CONTRACT_MISMATCH/u);
  assert.match(source, /new KeyboardEvent\("keydown"/u);
  assert.match(source, /key: "Enter"/u);
  assert.match(source, /AP_SEARCH_ENTER_SENT/u);
  assert.doesNotMatch(source, /\bchrome\./u);
  assert.doesNotMatch(source, /\.click\s*\(/u);
});

test("QuickBooks waits for a verified search field and never opens one by click", () => {
  const source = fs.readFileSync(path.join(root, "source/targets/quickbooks.js"), "utf8");
  assert.match(source, /waitForCondition\(findSearchInput/u);
  assert.doesNotMatch(source, /\.click\s*\(/u);
});

test("extension-owned UI includes accessible and responsive controls", () => {
  const modal = fs.readFileSync(path.join(root, "source/repairshopr/content.js"), "utf8");
  const css = fs.readFileSync(path.join(root, "source/repairshopr/content.css"), "utf8");
  assert.match(modal, /aria-modal/u);
  assert.match(modal, /Close payment options/u);
  assert.match(modal, /event\.key === "Escape"/u);
  assert.match(css, /@media \(max-width: 520px\)/u);
  assert.match(css, /@media \(forced-colors: active\)/u);
  assert.match(css, /prefers-reduced-motion/u);
  assert.match(css, /min-height: 88px/u);
});
