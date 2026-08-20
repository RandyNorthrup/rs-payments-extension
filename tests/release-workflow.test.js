"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const releaseWorkflow = fs.readFileSync(path.join(root, ".github/workflows/release.yml"), "utf8");
const ciWorkflow = fs.readFileSync(path.join(root, ".github/workflows/ci.yml"), "utf8");
const workflowSource = `${ciWorkflow}\n${releaseWorkflow}`;

test("release workflow is tag-triggered and minimally privileged", () => {
  assert.match(releaseWorkflow, /tags:\s*\n\s*- "v\*"/u);
  assert.match(releaseWorkflow, /permissions:\s*\n\s*contents: write/u);
  assert.doesNotMatch(releaseWorkflow, /pull_request_target/u);
  assert.doesNotMatch(releaseWorkflow, /workflow_run/u);
});

test("GitHub actions are pinned to reviewed commit SHAs", () => {
  assert.doesNotMatch(workflowSource, /uses:\s+[^\s]+@v\d+/u);
  assert.match(workflowSource, /actions\/checkout@[a-f0-9]{40}/u);
  assert.match(workflowSource, /actions\/setup-node@[a-f0-9]{40}/u);
});

test("release publication is gated by tests, versions, and package verification", () => {
  assert.match(releaseWorkflow, /npm ci/u);
  assert.match(releaseWorkflow, /npm test/u);
  assert.match(releaseWorkflow, /manifest_version/u);
  assert.match(releaseWorkflow, /package_version/u);
  assert.match(releaseWorkflow, /build-release\.ps1/u);
  assert.match(releaseWorkflow, /verify-release\.ps1/u);
  assert.match(releaseWorkflow, /gh release create/u);
  assert.match(releaseWorkflow, /--verify-tag/u);
});
