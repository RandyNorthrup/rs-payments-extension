# Architecture

## Runtime flow

```text
RepairShopr invoice page
  -> verified Take Payment click
  -> accessible two-choice modal
  -> service worker validates sender, invoice, and destination
  -> blank destination tab created
  -> one-time route stored in chrome.storage.session by tab ID
  -> tab navigated to fixed allowlisted portal URL
  -> optional login redirects occur in that same tab
  -> automation waits for exact verified destination search contract
  -> matching destination content script claims route
  -> route deleted
  -> destination search receives and commits full invoice number
  -> exact result count classified
  -> search remains open; no result or payment action is clicked
```

## Trust boundaries

### RepairShopr content script

- Runs only on `https://*.repairshopr.com/invoices/*`.
- Requires an individual invoice route.
- Requires exactly one visible Take Payment anchor with matching same-origin `/payment_form` destination.
- Requires one visible `Invoice #{invoiceNumber}` heading in the same observed title row.
- Extracts only displayed invoice number, never RepairShopr URL record ID.
- Fails open: invalid or ambiguous contract preserves native RepairShopr behavior.

### Service worker

- Treats all messages as untrusted.
- Validates extension sender ID, exact origin/path, target enum, tab ID, invoice schema, request age, and route ownership.
- Creates destination tab as inactive `about:blank`, stores route, then navigates and activates tab. This prevents destination content script from racing route creation.
- Stores one route under a created tab ID for at most 15 minutes so AP/QB login or MFA can finish in that same tab.
- Removes route on claim, invalidity, expiration, tab closure, or destination-opening failure.
- Uses fixed code-owned destinations; messages cannot supply URLs.

### Destination content scripts

- Wait for a verified destination search-page contract before claiming a route.
- Claim routes only from matching target origin, exact allowed path, and created tab ID.
- Receive invoice number once.
- Enter and commit the complete value in native portal search.
- Require exactly one full-value match for success.
- Leave zero/multiple results for manual review.
- Never click invoice results, invoice detail links, Charge now, payment methods, Pay, Save, Submit, or equivalent controls.

### Alternative Payments MAIN-world bridge

- Exists because live AP testing proved AP requires its controlled Search value plus Enter before it creates a committed filter token and refreshes results.
- Runs only on exact AP invoice-list match pattern and rechecks exact HTTPS origin, `/dashboard/invoices` path, one visible Search input, and one visible Invoice # table.
- Has no Chrome extension APIs, storage, cookies, network calls, logging, or secrets.
- Receives one validated invoice value through an ephemeral DOM event, applies it with the page-world native input setter, sends an Enter key sequence, and returns only a non-sensitive status code.
- Is independently verified by the isolated content script. AP's exact committed filter token must exist and the result table must settle before exact, zero, or multiple matches are reported.
- Raw Search-field text, highlighted text in an unfiltered row, and changed rows without the committed token never count as a completed search or success.
- Never clicks, scrolls, opens results, or invokes payment actions.

### Login handoff

- AP and QBO routes remain only in `chrome.storage.session`, bound to the originally created destination tab.
- Login/SSO redirects cannot claim the route because origin/path and page-contract checks fail closed.
- After login returns the same tab to the verified destination page, the newly injected content script claims and deletes the route once.
- Route expires after 15 minutes and is deleted immediately if the tab closes.

## Data lifecycle

Route record fields:

- random request ID;
- created target tab ID;
- destination enum;
- displayed invoice number;
- creation timestamp.

Record lives only in `chrome.storage.session`, which remains restricted to trusted extension contexts. Invoice number never enters URL, local/sync storage, logs, telemetry, or repository data.

## Permissions

Only extension permission: `storage`. No `scripting` or `debugger` permission is used.

Host access is limited to RepairShopr tenant subdomains, Alternative Payments app, and QuickBooks Online app. Extension requests no `tabs` permission because opening and updating its created tab does not require access to users' general tab metadata.

## Build

Runtime is buildless JavaScript with no dependencies. Shared code uses a small dual-environment wrapper so Node tests can import pure validation functions while Chrome content scripts receive the same API in their isolated worlds.

CI runs tests, builds the extension ZIP, and verifies its version, SHA-256 checksum, required entries, and archive paths. Pushing a matching annotated `vMAJOR.MINOR.PATCH` tag runs the same gates before GitHub creates a release with generated notes, ZIP, and checksum assets. Official GitHub actions are pinned to reviewed commit SHAs.

## Known limitation

Alternative Payments contract was observed live. QuickBooks DOM contract was not available to project owner; adapter is deliberately conservative and must be refined from authorized tester evidence before verified release claims.
