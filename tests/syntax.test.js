"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

function JavaScriptFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    return entry.isDirectory() ? JavaScriptFiles(fullPath) :
      (entry.name.endsWith(".js") ? [fullPath] : []);
  });
}

test("all runtime JavaScript parses in Node", () => {
  const files = JavaScriptFiles(path.join(__dirname, "../source"));
  assert.ok(files.length > 0);
  for (const file of files) {
    execFileSync(process.execPath, ["--check", file], { stdio: "pipe" });
  }
});
