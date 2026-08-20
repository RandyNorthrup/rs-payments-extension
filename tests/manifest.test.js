"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
const packageMetadata = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));

test("manifest and package versions match", () => {
  assert.match(manifest.version, /^\d+\.\d+\.\d+$/u);
  assert.equal(manifest.version, packageMetadata.version);
});

test("manifest uses MV3 and minimal permission budget", () => {
  assert.equal(manifest.manifest_version, 3);
  assert.deepEqual(manifest.permissions, ["storage"]);
  assert.equal(manifest.permissions.includes("tabs"), false);
  assert.equal(manifest.host_permissions.includes("<all_urls>"), false);
  assert.equal("externally_connectable" in manifest, false);
});

test("manifest host access is restricted to three approved products", () => {
  assert.deepEqual(manifest.host_permissions, [
    "https://*.repairshopr.com/*",
    "https://app.alternativepayments.io/*",
    "https://qbo.intuit.com/*"
  ]);
});

test("all packaged scripts and styles exist", () => {
  const referenced = [manifest.background.service_worker];
  for (const contentScript of manifest.content_scripts) {
    referenced.push(...contentScript.js, ...(contentScript.css || []));
  }
  for (const relativePath of referenced) {
    assert.equal(fs.existsSync(path.join(root, relativePath)), true, `Missing ${relativePath}`);
  }
});

test("content scripts map to intended hosts only", () => {
  assert.equal(manifest.content_scripts.length, 4);
  assert.deepEqual(manifest.content_scripts[0].matches, ["https://*.repairshopr.com/invoices/*"]);
  assert.deepEqual(manifest.content_scripts[1].matches, ["https://app.alternativepayments.io/dashboard/invoices*"]);
  assert.equal(manifest.content_scripts[1].world, "MAIN");
  assert.deepEqual(manifest.content_scripts[2].matches, ["https://app.alternativepayments.io/dashboard/invoices*"]);
  assert.equal(manifest.content_scripts[2].world, "ISOLATED");
  assert.deepEqual(manifest.content_scripts[3].matches, ["https://qbo.intuit.com/*"]);
});
