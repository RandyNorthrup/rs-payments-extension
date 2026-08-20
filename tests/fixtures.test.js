"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const fixtureDirectory = path.join(__dirname, "../fixtures");

test("fixtures contain only explicit synthetic contract values", () => {
  const html = fs.readdirSync(fixtureDirectory)
    .filter((name) => name.endsWith(".html"))
    .map((name) => fs.readFileSync(path.join(fixtureDirectory, name), "utf8"))
    .join("\n");

  assert.match(html, /SYN-INV-00042/u);
  assert.match(html, /Example Repair LLC/u);
  assert.doesNotMatch(html, /mitec/iu);
  assert.doesNotMatch(html, /\b\d{7}\b/u);
});
