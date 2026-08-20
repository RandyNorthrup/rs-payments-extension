# Changelog

All notable changes will be documented here.

## 0.1.0 - 2026-08-20

### Added

- RepairShopr invoice-page contract and Take Payment interception.
- Accessible, responsive two-choice payment-destination modal.
- Session-only one-time routing service worker.
- Alternative Payments exact invoice search adapter.
- Best-effort QuickBooks Online invoice search adapter.
- Synthetic tests, security checks, documentation, and release tooling.
- Shareable release archive with installation instructions and SHA-256 checksum.
- Tag-triggered GitHub Release workflow with pinned actions, version gates, tests, package verification, generated notes, and ZIP/checksum assets.

### Changed

- Alternative Payments now commits Search with Enter and requires AP's own filter token before classifying results, preventing highlighted rows in the unfiltered list from producing a false success notice.

### Known limitation

- QuickBooks adapter requires live validation and possible selector refinement by an authorized tester.
