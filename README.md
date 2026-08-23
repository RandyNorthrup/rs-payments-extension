# RS Payments

[![CI](https://github.com/RandyNorthrup/rs-payments-extension/actions/workflows/ci.yml/badge.svg)](https://github.com/RandyNorthrup/rs-payments-extension/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/RandyNorthrup/rs-payments-extension?display_name=tag&sort=semver)](https://github.com/RandyNorthrup/rs-payments-extension/releases/latest)
[![License: MIT](https://img.shields.io/github/license/RandyNorthrup/rs-payments-extension)](LICENSE)
[![Chrome Manifest V3](https://img.shields.io/badge/Chrome-Manifest%20V3-4285F4?logo=googlechrome&logoColor=white)](manifest.json)

RS Payments is a Chrome Manifest V3 extension for one narrow RepairShopr workflow:

1. Open a RepairShopr invoice.
2. Click the existing **Take Payment** control.
3. Choose **Cash/Check** or **Credit / ACH**.
4. The extension opens the corresponding logged-in portal and searches for the complete visible RepairShopr invoice number.

The extension does not process, submit, record, reconcile, edit, or refund payments. It contains no API credentials or secrets and makes no external network requests. Existing backend synchronization remains responsible for reconciliation.

## Current support

- RepairShopr invoice detection and modal: implemented against the sanitized live contract documented in the [project plan](docs/RS_PAYMENTS_PROJECT_PLAN.md).
- Alternative Payments search: implemented against the verified invoice-list search contract. It enters the invoice number, commits the search with Enter, stops on the filtered results, and never clicks an invoice or payment action.
- QuickBooks Online search: best-effort implementation based on official Intuit search behavior. Live validation by an authorized QuickBooks user remains required before claiming verified support.

## Install a release

1. Open the [GitHub Releases page](https://github.com/RandyNorthrup/rs-payments-extension/releases) and select the release you want.
2. Download `rs-payments-<version>.zip` and its optional `.sha256` checksum file.
3. Verify the checksum if desired, then extract the ZIP to a permanent folder.
4. Open `chrome://extensions` in Chrome.
5. Enable **Developer mode**.
6. Select **Load unpacked** and choose the extracted folder containing `manifest.json`.

Chrome does not keep an unpacked extension loaded from the ZIP itself. Keep the extracted folder in place after installation.

## Install from source

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome.
3. Enable **Developer mode**.
4. Select **Load unpacked**.
5. Select this repository directory (the directory containing `manifest.json`).

This project is intentionally not distributed through Chrome Web Store. Review source before loading it.

## Use

1. Sign in to RepairShopr and destination portals normally. RS Payments never reads or fills credentials.
2. Open an individual RepairShopr invoice.
3. Click **Take Payment**.
4. Choose a destination.
5. Review the destination search result. Complete any later payment action yourself.

If RepairShopr page structure is ambiguous, native Take Payment behavior remains unchanged. If destination lookup is missing or ambiguous, extension leaves search page open and shows a notice; it never chooses a result.

If Alternative Payments or QuickBooks requires login, complete login in the opened destination tab. The one-time route remains bound to that tab for up to 15 minutes and resumes only after the same tab reaches the verified destination search page. Closing the tab, reloading/disabling the extension, or expiry discards the route.

## Permissions

- `storage`: holds one-time, tab-bound invoice routing data in `chrome.storage.session` for at most 15 minutes so AP/QB login can complete.
- `https://*.repairshopr.com/*`: detects the verified invoice page and Take Payment control.
- `https://app.alternativepayments.io/*`: enters invoice number into Alternative Payments invoice search and verifies exact result count.
- `https://qbo.intuit.com/*`: performs best-effort QuickBooks global transaction search.

Not requested: cookies, tabs, history, webRequest, debugger, downloads, clipboard, identity, native messaging, or all-sites access.

Alternative Payments uses one narrowly scoped, privilege-free MAIN-world helper because its controlled Search field does not accept isolated-world synthetic input. The helper writes the validated value and sends Enter, which AP requires to commit its filter. It has no Chrome APIs, network calls, storage, secrets, or result/payment actions. Success requires AP's committed filter token plus settled exact-row verification; raw input text or highlighting in an unfiltered table is never enough.

## Development

Requires Node.js 22 or newer. Runtime has no package dependencies.

```powershell
npm test
```

Create release archive:

```powershell
.\scripts\build-release.ps1
```

The script creates a versioned ZIP and SHA-256 checksum in `dist/`. Generated release files are ignored by Git.

Verify a release archive:

```powershell
.\scripts\verify-release.ps1 -Version 0.1.0
```

## Releases

Maintainers publish a release by pushing an annotated `vMAJOR.MINOR.PATCH` tag whose version exactly matches both `manifest.json` and `package.json`. The GitHub Release workflow then:

1. installs locked development dependencies;
2. runs the complete test suite;
3. builds the versioned extension ZIP;
4. independently verifies its SHA-256 checksum, version, required files, and archive paths;
5. creates a GitHub release with generated notes, ZIP, and checksum assets.

Invalid tags, version mismatches, failed tests, invalid packages, or checksum failures stop publication.

See [architecture](docs/ARCHITECTURE.md), [privacy](PRIVACY.md), [security policy](SECURITY.md), and [QuickBooks tester checklist](docs/QUICKBOOKS_TEST_CHECKLIST.md).

## Author

Randy Northrup — [@RandyNorthrup](https://github.com/RandyNorthrup)

## License

MIT. See [LICENSE](LICENSE).

## Support this project

If this project saves you time, you can
[buy me a coffee](https://www.paypal.com/donate/?hosted_button_id=Q9VC7B42R7K82)
via PayPal. Thank you!
