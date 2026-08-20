# RS Payments Extension: Standalone Project Plan

Status: v0.1.0 implemented; unpacked Chrome load, RepairShopr modal, and Alternative Payments exact-result flow pass; QuickBooks live validation remains
Plan version: 1.4
Date: 2026-08-20
Target: Google Chrome only
Distribution: Public GitHub repository; manual unpacked installation; no Chrome Web Store publication
Relationship to wider project: Independent, narrowly scoped extension

## 1. Product decision

RS Payments is a small Chrome Manifest V3 extension that changes one RepairShopr interaction:

1. User opens a RepairShopr invoice.
2. User clicks the existing Take Payment button.
3. RS Payments intercepts that click only when page and invoice-number detection are unambiguous.
4. Extension opens an accessible modal with exactly two payment-routing actions:
   - Cash/Check
   - Credit / ACH
5. Cash/Check opens QuickBooks search and leaves the exact invoice result visible using the displayed RepairShopr invoice number.
6. Credit / ACH opens Alternative Payments search and leaves the exact invoice result visible using the same displayed RepairShopr invoice number.

Extension never takes a payment, records a payment, edits an invoice, calls payment APIs, or performs reconciliation. Existing backend synchronization owns reconciliation.

## 2. Hard scope boundaries

### Included

- Chrome desktop.
- RepairShopr invoice-detail pages.
- Existing RepairShopr Take Payment control.
- Two-choice modal.
- Invoice-number extraction from visible RepairShopr invoice data.
- QuickBooks invoice lookup through logged-in QuickBooks web UI.
- Alternative Payments invoice lookup through logged-in Alternative Payments web UI.
- Existing browser login sessions.
- Manual installation from public GitHub source or release archive.
- Accessible, responsive extension-owned UI.
- Read-only portal automation ending at filtered search results; no invoice-result click or detail-page navigation.

### Excluded

- Wider RepairShopr productivity-extension features.
- Firefox, Edge, Safari, and mobile-browser support.
- Chrome Web Store publication.
- RepairShopr API.
- QuickBooks API.
- Alternative Payments API.
- API keys, OAuth client credentials, secrets, tokens, passwords, cookies, or session extraction.
- Payment submission.
- Clicking Pay, Charge, Record Payment, Save, Submit, or equivalent portal actions.
- Payment reconciliation.
- Creating, editing, voiding, refunding, or deleting invoices or payments.
- Analytics, telemetry, remote configuration, or external logging.
- Cloud backend.
- Automatic updates outside normal GitHub/manual distribution.

## 3. Zero-secret invariant

RS Payments must never contain, request, store, read, transmit, log, or export:

- API keys.
- Client IDs or client secrets.
- Access or refresh tokens.
- Passwords.
- Browser cookies.
- Authentication headers.
- QuickBooks company credentials.
- Alternative Payments credentials.
- RepairShopr credentials.

Browser and each website manage their own login session. RS Payments receives no cookies permission, never reads authentication state directly, and never fills credentials. A tab-bound session route may wait up to 15 minutes for AP/QB login and resumes only after that same tab reaches the verified search page.

When user is logged out:

- Target website may show its normal login page; after login, same-tab verified search can resume within the route lifetime.
- Extension stops.
- Extension does not fill credentials.
- Extension does not observe password fields.
- Extension does not retry or bypass authentication.

Public GitHub repository must contain no tenant hostname, production invoice number, customer identity, screenshots with business data, DOM dump, HAR file, cookie, token, or secret.

## 4. Authoritative invoice identifier

### 4.1 Sole mapping key

Displayed RepairShopr invoice number is sole cross-system correlation key.

Do not use:

- RepairShopr numeric record ID from page URL.
- RepairShopr internal database ID.
- Alternative Payments UUID from detail URL.
- QuickBooks internal transaction ID.
- Customer name.
- Invoice total.
- RepairShopr Ref # unless separately proven to be authoritative invoice number.
- Row position.
- Creation date.
- Partial or fuzzy match.

### 4.2 Required invoice-number contract

Primary evidence comes from one RepairShopr invoice-detail page containing native Take Payment button. Invoice-list comparison is not required to build RepairShopr interception and modal.

Before implementing RepairShopr adapter, inspect:

- Visible invoice-number element on same invoice-detail page.
- Native Take Payment element on that page.
- Stable semantic/structural relationship between invoice page, displayed number, and button.

Record only sanitized structural evidence:

- Label/heading identifying invoice number.
- Element type and semantic relationship.
- Whether prefixes, leading zeros, letters, punctuation, or whitespace are meaningful.
- Exact Take Payment tag, accessible name, relative destination pattern, and cardinality.

Before implementing each destination adapter, separately inspect:

- Same user-selected invoice in target portal.
- Exact normalization rules, if any.
- Whether portal search requires full exact value.
- How exact result is distinguished from similar results.

Never record actual production value.

Normalization must remain minimal. Proposed default pending evidence:

- Trim surrounding whitespace.
- Preserve leading zeros.
- Preserve letters and case unless both portals prove case-insensitive.
- Preserve punctuation unless all three portals prove it is presentation-only.
- Reject control characters and unexpectedly long values.
- Compare complete invoice number, never substring only.

## 5. Read-only live observations

Observations made 2026-08-20 through existing logged-in Chrome tabs. No payment, edit, submit, or account-setting action occurred. Original tabs were restored afterward.

### 5.1 RepairShopr

Sanitized observations:

- Invoice detail route shape: https://{tenant}.repairshopr.com/invoices/{repairshoprRecordId}
- The visible invoice number appears once in an `h1` heading whose complete text shape is `Invoice #{invoiceNumber}`.
- The observed heading is `h1.mrm` inside a `div.col-sm-6`.
- Invoice detail contains exactly one visible Take Payment anchor.
- Observed Take Payment destination shape: /invoices/{repairshoprRecordId}/payment_form
- The Take Payment anchor is in `div.col-md-6.btn-bar.title-btns.by-right`.
- The invoice-number heading column and Take Payment column are siblings in the same row.
- The document title also contains the same displayed invoice number, but the visible `Invoice #...` heading is the authoritative extraction source.
- The one inspected value was seven decimal digits. This is one sample, so implementation must not hard-code seven digits or discard leading zeros, letters, case, punctuation, or meaningful whitespace without more evidence.
- Observed button styling is not suitable as sole selector evidence.

This invoice-detail interaction is primary project target. Destination invoice lists matter only after user chooses Cash/Check or Credit / ACH.

Selector consequence:

- Locate within verified invoice-detail context.
- Require visible accessible text Take Payment.
- Require same-tenant relative href ending in /payment_form and containing current RepairShopr record path.
- Require exactly one match.
- From that control's containing title row, require exactly one visible `h1` matching the complete shape `Invoice #{invoiceNumber}`.
- Extract only the value following the literal `Invoice #` label; trim surrounding whitespace only.
- Treat the matching value in the document title as optional corroboration, never as a substitute for a missing visible heading.
- Never use `{repairshoprRecordId}` from the page URL or payment-form href as the invoice number.
- Do not depend only on CSS classes.
- If the route, button, same-row heading, full-value extraction, or cardinality check fails, do not intercept native behavior.

Evidence status:

- Initial M1 live contract is complete for the observed tenant/page as of 2026-08-20.
- Evidence is sanitized and contains no production invoice number, customer identity, screenshot, or DOM dump.
- One page proves the current page contract, not every RepairShopr theme, permission level, or future markup version. Synthetic variants and later multi-page smoke tests remain required.

### 5.2 Alternative Payments

Sanitized observations:

- Invoice list: https://app.alternativepayments.io/dashboard/invoices
- Page has one visible text input with placeholder `Search`.
- Results table has an `Invoice #` column.
- Full displayed invoice number was read from the current RepairShopr `Invoice #...` heading and entered unchanged into Alternative Payments Search.
- Alternative Payments left the typed value uncommitted until Enter was pressed. Enter converted the full search value into a visible search token and refreshed the table asynchronously.
- Settled results contained exactly one row whose complete `Invoice #` value equaled the RepairShopr value and no partial non-exact rows.
- Search value was not placed in the observed URL.
- Search briefly rendered loading rows before the exact result settled, so implementation must observe result-state changes rather than use a fixed delay.
- No payment control was invoked. Original tabs were restored after verification.

Adapter consequence:

- Invoice number source is always the current RepairShopr invoice heading, never an Alternative Payments row or URL.
- Open the fixed Alternative Payments invoice-list route and locate exactly one visible `Search` input.
- Enter the complete RepairShopr invoice number unchanged, then send Enter to commit AP's search token.
- Wait for the search token and table to finish loading by observing DOM state with a bounded timeout.
- Read complete values only from the `Invoice #` column.
- When exactly one complete-value match exists, leave the filtered search page open with that row visible.
- Do not click the result, read its internal destination ID, or navigate to invoice detail.
- Stop on zero, multiple, or partial-only matches and leave the user on the filtered list with an accessible explanation.

Evidence status:

- M5 live happy-path search and exact-result visibility contract was verified read-only on 2026-08-20 using the invoice number sourced from the open RepairShopr invoice.
- No production invoice number, customer identity, screenshot, or DOM dump was recorded.
- Synthetic zero-result, duplicate-result, partial-match, slow-loading, and changed-markup cases remain required before release.

### 5.3 QuickBooks

Not yet observed.

Owner does not currently have QuickBooks access. M6 will therefore use official Intuit behavior as the initial best-effort contract and will require live testing by an authorized tester.

Research-backed starting contract:

- QuickBooks Online global search supports transaction reference numbers.
- Search suggestions may appear automatically; Return opens a full-page search when needed.
- Transaction results may include multiple transaction types, so implementation must require an Invoice result and exact complete reference-number match before declaring search complete.
- QuickBooks supports custom invoice numbers containing numbers or letters, so parser must preserve the RepairShopr invoice number exactly.

Unverified live details:

- Exact QuickBooks Online origin used by this account.
- Invoice-list/search route.
- Search input semantics.
- Exact invoice-number result contract.
- Logged-out behavior.
- Whether search navigation can be completed without broad Intuit-domain access.

QuickBooks coding is not blocked. It is test-gated:

- Implement behind a destination adapter with narrow semantic selectors and bounded timeouts.
- Prefer official global search by complete transaction reference number.
- Require result type Invoice plus exact complete invoice number, then leave that search result visible without clicking it.
- On any unknown, ambiguous, logged-out, or changed UI state, stop and show accessible manual-search guidance.
- Do not claim QuickBooks support verified until authorized tester completes the sanitized test matrix.

## 6. User experience specification

### 6.1 Normal RepairShopr flow

When page contract is valid:

1. Extension identifies invoice detail page.
2. Extension extracts authoritative displayed invoice number.
3. Extension validates invoice-number contract.
4. Extension identifies exactly one native Take Payment anchor.
5. User clicks Take Payment.
6. Extension prevents native navigation.
7. Extension opens RS Payments modal.

When any contract fails:

- Extension does not prevent default.
- Native RepairShopr Take Payment behavior remains available.
- Extension may log sanitized diagnostic code locally in memory.

### 6.2 Modal

Required visible actions:

- Cash/Check
- Credit / ACH

Non-payment dismissal mechanisms:

- Close control with accessible name Close payment options.
- Escape key.
- Click outside only if it does not become sole dismissal method.

Modal content:

- Heading: Choose payment destination.
- Brief text explaining no payment is processed by extension.
- Invoice number may be shown because already visible on current page, but must not be written to persistent storage or logs.
- Cash/Check description: Opens matching invoice in QuickBooks.
- Credit / ACH description: Opens matching invoice in Alternative Payments.

Accessibility:

- Native dialog behavior or correctly implemented dialog semantics.
- Focus moves to heading or first action.
- Focus remains within modal while open.
- Escape closes.
- Focus returns to Take Payment.
- Keyboard order follows visual order.
- Buttons have visible focus.
- No color-only meaning.
- Touch targets at least WCAG 2.2 AA target-size minimum unless documented exception applies.
- Works at 200% and 400% zoom.
- Responsive at 320 CSS-pixel width.
- Supports Windows forced colors and reduced motion.

Sources:

- [Chrome extension accessibility](https://developer.chrome.com/docs/extensions/develop/ui/a11y)
- [W3C WCAG 2.2 changes](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)
- [WAI-ARIA dialog modal pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)

### 6.3 Target-opening behavior

Each payment choice:

- Occurs only from direct user click.
- Opens one active Chrome tab.
- Uses fixed allowlisted HTTPS origin.
- Sends invoice number only through extension-internal transient routing.
- Does not place invoice number in query string, URL fragment, browser history, referrer, or external log.
- Does not close RepairShopr invoice tab.
- Does not start a payment.

Chrome documents that service workers and extension pages can call chrome.tabs.create without requesting broad tabs permission. [Chrome Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs)

### 6.4 Target-portal behavior

On Alternative Payments or QuickBooks:

1. Target content script confirms exact expected origin and page type.
2. Script requests pending invoice number from service worker for its own tab.
3. Service worker validates sender and one-time request.
4. Target script locates exactly one portal search control.
5. Script fills and commits the complete invoice number using the portal's verified interaction contract.
6. Script waits for deterministic results state, not fixed arbitrary delay.
7. Script compares full displayed invoice number using approved normalization.
8. If exactly one exact match exists, script leaves the filtered search page open with that row visible.
9. If zero or multiple exact matches exist, script leaves the filtered search page open without choosing a row.
10. Accessible extension notice reports exact-match, no-match, or ambiguous state.

Extension never clicks an invoice result, opens invoice detail, or clicks any payment control.

## 7. Proposed Chrome architecture

### 7.1 Platform

- Chrome Manifest V3.
- Plain modern JavaScript with JSDoc or TypeScript only if buildless quality cannot be achieved.
- Prefer no runtime dependencies.
- Hand-reviewed manifest.
- Strict packaged-code-only Content Security Policy.
- No remote code.
- No backend.

Because this extension is Chrome-only and narrow, cross-browser framework from wider project is unnecessary. A buildless design improves auditability for public GitHub users. Tooling decision must be recorded before code:

- Option A: buildless JavaScript plus built-in Node test runner.
- Option B: TypeScript with small reproducible build and committed lockfile.

Choose Option A unless type-safety needs demonstrated by implementation exceed JSDoc capability.

### 7.2 Runtime contexts

#### RepairShopr content script

- Runs only on RepairShopr invoice-detail routes.
- Detects invoice number and Take Payment contract.
- Owns modal UI.
- Sends validated routing request to service worker.
- Cannot access session routing storage directly.

#### Service worker

- Validates all messages and sender origins.
- Generates random routing request ID.
- Stores pending route in chrome.storage.session.
- Opens fixed target portal tab with chrome.tabs.create.
- Associates pending request with created tab ID.
- Delivers invoice number once to matching target content script.
- Deletes route immediately after delivery or expiration.
- Never calls external network APIs.

#### Alternative Payments content script

- Runs only on exact Alternative Payments app origin.
- Activates only on invoice-list/search route.
- Requests pending Alternative Payments route for its own tab.
- Uses native portal search.
- Stops on filtered search results and never clicks a result link.

#### QuickBooks content script

- Same pattern as Alternative Payments.
- Exact origin and search contract remain pending live discovery.

### 7.3 Transient routing record

Session-only record fields:

- Random request ID.
- Created target tab ID.
- Target enum: QUICKBOOKS or ALTERNATIVE_PAYMENTS.
- Invoice number.
- Creation timestamp.
- Consumed boolean.

Rules:

- Stored only in chrome.storage.session.
- Trusted extension contexts only.
- Maximum lifetime: 15 minutes, allowing same-tab AP/QB login or MFA while limiting stale-route exposure.
- Delete immediately after one successful delivery.
- Delete on target mismatch, timeout, or malformed message.
- Never copy to storage.local or storage.sync.
- Never log invoice number.
- Maximum one pending route per created target tab.

Chrome documents that storage.session is in-memory, cleared on extension disable/reload/update and browser restart, and hidden from content scripts by default. [Chrome Storage API](https://developer.chrome.com/docs/extensions/reference/api/storage/)

### 7.4 Messaging

Allowed message types:

- OPEN_PAYMENT_DESTINATION
- CLAIM_PENDING_ROUTE
- ROUTE_RESULT

Every message validates:

- Sender extension ID.
- Sender tab ID.
- Sender origin.
- Message type.
- Target enum.
- Invoice-number schema.
- Request age.
- One-time consumption state.

No externally_connectable manifest entry.

Chrome says content-script messages must be treated as untrusted and validated. [Chrome message passing](https://developer.chrome.com/docs/extensions/develop/concepts/messaging)

## 8. Permission budget

### Required extension permission

- storage, solely for chrome.storage.session transient routing.

### Host permissions

Proposed:

- https://*.repairshopr.com/*
- https://app.alternativepayments.io/*
- Exact QuickBooks Online origin, pending discovery.

### Explicitly prohibited

- all_urls.
- tabs permission.
- cookies.
- history.
- webRequest.
- debugger.
- downloads.
- clipboardRead.
- clipboardWrite.
- nativeMessaging.
- identity.
- unlimitedStorage.
- notifications.

Chrome states creating a new tab does not require tabs permission. Host permissions are still needed for content scripts on the three application origins. [Chrome Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs)

No permission may be added without:

- Feature justification.
- Threat review.
- Manifest snapshot test.
- Documentation update.

## 9. Security design

### 9.1 Assets

- RepairShopr invoice number.
- Current RepairShopr page authority.
- Existing QuickBooks/Alternative Payments session managed by each site.
- Correct payment-destination selection.
- Public GitHub release integrity.

### 9.2 Main threats and controls

| Threat | Control |
|---|---|
| Wrong RepairShopr number | Authoritative detail-page contract; never URL record ID |
| Wrong target invoice | Full exact match only; zero/multiple results stop |
| DOM changes target wrong control | Text + route + href + cardinality contract; fail open to native RepairShopr behavior |
| Malicious page forges extension message | Sender ID/origin/tab validation; enumerated schemas |
| Invoice number leaks | Session-only one-time routing; no URLs/logs/persistent storage |
| Open redirect | Fixed target origins and paths; never accept URL from DOM/message |
| Extension triggers payment | No selector or code for portal payment/submit controls |
| Session cookie exposure | No cookies permission; no cookie/header reads |
| Remote-code compromise | Packaged code only; strict CSP; no remote dependencies |
| GitHub supply-chain compromise | Minimal dependencies, protected branch, signed/tagged releases, reproducible archive |
| Duplicate tabs/repeated clicks | Disable modal action after first accepted click; one pending request per target tab |
| Logged-out portal | Keep tab-bound session route for at most 15 minutes; never interact with credential fields; resume only on same tab plus exact verified search page |

### 9.3 DOM safety

- Use textContent, not innerHTML, for dynamic text.
- No eval, Function constructor, inline event handlers, or remote scripts.
- Treat page DOM and invoice number as untrusted input.
- No main-world script injection unless later evidence proves unavoidable and threat model is updated.
- Modal styling isolated from RepairShopr without globally resetting page CSS.
- Page content receives no extension-internal routing state.

Sources:

- [Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)
- [Chrome extension security](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure)
- [OWASP Browser Extension Vulnerabilities](https://cheatsheetseries.owasp.org/cheatsheets/Browser_Extension_Vulnerabilities_Cheat_Sheet.html)

## 10. Public GitHub plan

### 10.1 Repository isolation

This directory is intended to become standalone GitHub project root:

rs-payments-extension/

It must not import code, configuration, issue state, or release artifacts from wider RepairShopr Companion project.

### 10.2 Planned repository contents

- README.md
- LICENSE
- SECURITY.md
- PRIVACY.md
- CONTRIBUTING.md
- CHANGELOG.md
- manifest.json
- source/
- tests/
- fixtures/
- docs/
- .gitignore
- GitHub Actions workflows

All planned repository content now exists. Runtime is buildless and has no package dependencies.

### 10.3 Public-data rules

Fixtures use:

- Fake tenant: example.repairshopr.test
- Fake invoice numbers clearly marked synthetic.
- Fake customer/business names.
- Local fixture origins.
- Synthetic QuickBooks and Alternative Payments pages.

Repository rejects:

- Production tenant hostname.
- Real invoice number.
- Real customer/company name.
- Portal UUID.
- Screenshot from production.
- Raw DOM copy from production.
- HAR/network trace.
- Credentials or secret-like strings.

### 10.4 License

Owner selected MIT. Repository includes the standard MIT license for RS Payments contributors.

### 10.5 Distribution

- Users clone/download GitHub repository or release archive.
- Users open chrome://extensions.
- Users enable Developer mode.
- Users select Load unpacked.
- Users manually update by replacing files and selecting Reload.

Chrome officially documents unpacked installation through Developer mode. [Chrome Hello World: Load an unpacked extension](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world)

Release archive:

- Contains only extension runtime files and required assets.
- Excludes tests, docs, development configuration, source maps with local paths, and production data.
- Is reproducible from tagged source.
- Includes SHA-256 checksum.

No claim of automatic update exists.

## 11. Test strategy

### 11.1 Unit tests

- Invoice-number extraction.
- Allowed/invalid invoice-number cases.
- Preservation of leading zeros and meaningful punctuation.
- Exact matching.
- Route validation.
- Message schemas.
- Session expiry.
- One-time consumption.
- Target-origin allowlist.

### 11.2 Sanitized DOM contract tests

RepairShopr fixtures:

- Valid invoice detail.
- Missing invoice number.
- Duplicate invoice-number labels.
- Missing Take Payment.
- Duplicate Take Payment.
- Changed href.
- Non-invoice page with similar button.
- Hostile invoice-number text.

Alternative Payments fixtures:

- Search field and one exact result.
- No result.
- Duplicate exact results.
- Partial-only result.
- Search loading.
- Logged-out page.
- Changed table structure.

QuickBooks fixtures:

- Defined after M1 read-only discovery.
- Same success, zero, duplicate, partial, loading, and logged-out states.

### 11.3 Packaged Chrome tests

- Load actual Manifest V3 directory.
- Verify only approved hosts receive content scripts.
- Click RepairShopr Take Payment fixture.
- Verify modal and focus behavior.
- Select each destination.
- Verify one tab opens.
- Verify transient invoice number is delivered only to created target tab.
- Verify record deletion.
- Verify no portal payment button is clicked.
- Verify service-worker restart handling.

### 11.4 Live read-only tests

2026-08-20 partial smoke result:

- Unpacked extension loaded in Chrome.
- RepairShopr Take Payment interception opened the accessible destination dialog.
- Dialog displayed Cash/Check and Credit / ACH with the intended descriptions.
- Credit / ACH opened Alternative Payments invoice search without putting the invoice number in the URL.
- A 2026-08-20 failure reproduction proved raw Search text alone left the original 25-row page unfiltered. Highlighting of an exact invoice elsewhere in that broad page caused the prior false-positive success notice.
- Pressing Enter on the already-filled Search field removed the broad pagination and created AP's committed search token. The table briefly showed zero rows while loading, then settled to one row whose complete invoice value exactly matched the token. This proves the adapter must observe settlement instead of classifying the transient empty state.
- Adapter sends Enter after the page-world input update and requires AP's committed filter token before classifying settled rows. It cannot treat raw input text or a broad-table highlight as success. Post-reload live smoke test passed on 2026-08-20.

Required user-selected evidence:

- One matching RepairShopr/Alternative Payments invoice.
- One matching RepairShopr/QuickBooks invoice.

Allowed:

- Open invoice pages.
- Open search pages.
- Enter invoice number into search.

Forbidden:

- Automated clicking of an invoice search result or navigation to invoice detail.
- Payment submission.
- Recording cash payment.
- Saving invoice.
- Editing invoice.
- Sending invoice.
- Creating/voiding/refunding payment.
- Changing integration settings.

### 11.5 Accessibility tests

- Keyboard-only modal workflow.
- Escape and focus return.
- NVDA + Chrome.
- 200% and 400% zoom.
- 320 CSS-pixel width.
- Windows forced colors.
- Reduced motion.
- Long invoice number.
- Extension failure message.

### 11.6 Security tests

- Manifest permission snapshot.
- No cookies/tabs/history/webRequest permission.
- No network fetch/XMLHttpRequest/WebSocket/EventSource in extension code.
- No production domains beyond three allowlisted products.
- Secret scanner on repository.
- Seeded secret/invoice canary absent from logs, errors, and build.
- Message spoofing and replay.
- Expired session record.
- Wrong target tab.
- Open-redirect attempt.
- XSS payload in invoice-number element.

## 12. Implementation order

### M0 — Plan approval

Status: complete. Owner approved scope, public GitHub sharing, MIT license, zero-secret rule, and two payment actions.

Deliverables:

- Approve this scope.
- Choose license.
- Confirm public repository ownership.
- Confirm zero-secret rule.
- Confirm exactly two payment action buttons.

Exit:

- No unresolved decision changes product purpose.

### M1 — RepairShopr Take Payment contract

No code.

Status: initial live contract completed 2026-08-20 for one invoice-detail page; broader variation coverage remains part of implementation and release testing.

Tasks:

1. User opens any RepairShopr invoice detail containing Take Payment.
2. Inspect displayed invoice-number element and Take Payment control on same page.
3. Record sanitized route, element, accessible-name, href, and cardinality contracts.
4. Define RepairShopr invoice-number extraction and validation rules.
5. Build synthetic invoice-detail fixture specification.

Exit:

- Exact RepairShopr invoice-detail context is known.
- Take Payment selector contract is unambiguous.
- Displayed invoice-number source is unambiguous.
- No URL record ID is used as invoice number.

### M2 — Standalone repository scaffold

Status: implemented. Standalone Git repository, Manifest V3 package, documentation, synthetic fixtures, CI, permission tests, and live unpacked loading pass.

Tasks:

- Initialize rs-payments-extension as independent Git repository.
- Add owner-selected license.
- Add README, security, privacy, contributing, and architecture docs.
- Add Manifest V3 with approved permission budget.
- Add synthetic fixture harness.
- Add CI with no repository secrets.

Exit:

- Empty/benign extension loads unpacked.
- No runtime or fixture contains production data.
- Permission snapshot passes.

### M3 — RepairShopr adapter and modal

Status: implemented with fail-open contract tests, accessible/responsive UI checks, and live unpacked modal smoke test passing.

Order:

1. Fixture contract.
2. Invoice-number parser.
3. Take Payment detector.
4. Fail-open behavior.
5. Accessible modal.
6. Unit/component tests.
7. Live read-only smoke.

Exit:

- Valid fixture intercepts.
- Ambiguous/changed fixtures preserve native RepairShopr behavior.
- Modal passes accessibility tests.

### M4 — Routing core

Status: implemented. Session-only tab-bound routing, sender validation, expiry, replay, wrong-origin, and cleanup tests pass.

Tasks:

- Validated message schemas.
- Service worker.
- chrome.storage.session route record.
- Fixed allowlisted tab creation.
- One-time claim and expiry.
- Restart/replay/wrong-tab tests.

Exit:

- No invoice number in URL, logs, or persistent storage.
- No tabs permission required.
- Route reaches only intended created tab.

### M5 — Alternative Payments adapter

Status: adapter implemented and live verified. Testing confirmed AP requires Enter to commit its search token and exposed a broad-list highlight false positive. The privilege-free MAIN-world Enter bridge, committed-token requirement, settled exact-row classification, support codes, and fail-closed page guards are implemented. Post-reload exact-result smoke test passes.

Tasks:

- Encode verified Alternative Payments Search, result-table, and settled exact-row contracts.
- Enter full invoice number sourced only from RepairShopr.
- Leave exactly one exact match visible on the filtered search page.
- Stop on zero/multiple/partial match.
- Never click an invoice result.
- Never select payment method or submit payment.

Exit:

- Synthetic tests pass.
- User-approved live read-only route leaves the correct exact invoice row visible in search.

### M6 — QuickBooks adapter

Status: best-effort adapter and authorized tester checklist implemented. Verified-support claim remains blocked until authorized tester validation.

Tasks:

- Implement official-documentation-based global transaction-reference search.
- Require Invoice result type and complete invoice-number equality.
- Keep selectors semantic, narrow, replaceable, and fail-safe.
- Add fixtures for suggestions, full-page results, zero/multiple results, logged-out state, and changed markup.
- Provide sanitized tester checklist and evidence template.
- Revise adapter from tester evidence before declaring support verified.

Exit:

- Authorized tester confirms live read-only route leaves the correct exact invoice result visible without opening it.
- No payment is recorded.

### M7 — Hardening and GitHub release

Status: automated security, syntax, manifest, routing, fixture, and accessibility-contract tests pass. Release archive, independent verification, tag-triggered GitHub publication, and live Alternative Payments smoke test are implemented. Deeper accessibility and QuickBooks live review remain pending.

Tasks:

- Full packaged Chrome test.
- Accessibility review.
- Security review.
- Secret and production-data scan.
- Documentation review.
- Reproducible release archive and checksum.
- Installation/update/rollback instructions.

Exit:

- Tagged public source matches release archive.
- No secrets or production data.
- Known limitations documented.

## 13. Definition of done

RS Payments v1 is complete only when:

- Existing RepairShopr Take Payment click opens modal on verified invoice pages.
- Modal has Cash/Check and Credit / ACH actions.
- Cash/Check leaves the exact QuickBooks invoice visible in filtered search using the full displayed invoice number.
- Credit / ACH leaves the exact Alternative Payments invoice visible in filtered search using the full displayed invoice number.
- Neither destination adapter clicks an invoice result or opens invoice detail.
- Extension never uses URL IDs as cross-system mapping.
- Extension never reads or stores secrets/cookies.
- Extension makes no API/network requests of its own.
- Extension never starts or records payment.
- Zero/multiple lookup stops safely.
- Native RepairShopr flow remains when adapter confidence fails.
- Accessibility and packaged Chrome tests pass.
- Public repository and release contain only synthetic fixtures.
- Docs explain manual installation, permissions, privacy, limitations, and updates.

## 14. Current blockers

1. QuickBooks live verification requires an authorized tester with account access; coding is not blocked.
2. Exact QuickBooks host permission and live selectors remain unverified.
3. NVDA, 400% zoom, forced-colors, and reduced-motion checks require interactive Chrome testing.

RepairShopr M1, extension implementation, Alternative Payments adapter coding, automated checks, and release packaging have no remaining coding blocker. Admin access and a RepairShopr API token are not required.

## 15. Next steps

1. Complete deeper RepairShopr modal accessibility checks.
2. Exercise keyboard, zoom, forced-colors, reduced-motion, and NVDA checks.
3. Give authorized QuickBooks tester the sanitized checklist and revise adapter from evidence.
4. For later releases, update manifest/package/changelog versions together before pushing the immutable annotated version tag.

## 16. Research sources

- [Chrome Manifest V3](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
- [Chrome content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts)
- [Chrome message passing](https://developer.chrome.com/docs/extensions/develop/concepts/messaging)
- [Chrome Storage API](https://developer.chrome.com/docs/extensions/reference/api/storage/)
- [Chrome Tabs API](https://developer.chrome.com/docs/extensions/reference/api/tabs)
- [Chrome extension security](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure)
- [Chrome extension accessibility](https://developer.chrome.com/docs/extensions/develop/ui/a11y)
- [Chrome unpacked installation](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world)
- [Intuit: Search for transactions and other data in QuickBooks Online](https://quickbooks.intuit.com/learn-support/en-us/help-article/bank-transactions/search-transactions-quickbooks-online/L4hBemuUP_US_en_US)
- [Intuit: Add custom transaction numbers to sales forms in QuickBooks Online](https://quickbooks.intuit.com/learn-support/en-us/help-article/customize-forms/change-invoice-number-sales-forms/L9KLFfphX_US_en_US)
- [OWASP Browser Extension Vulnerabilities](https://cheatsheetseries.owasp.org/cheatsheets/Browser_Extension_Vulnerabilities_Cheat_Sheet.html)
- [WCAG 2.2 changes](https://www.w3.org/WAI/standards-guidelines/wcag/new-in-22/)
- [WAI-ARIA dialog modal pattern](https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/)
