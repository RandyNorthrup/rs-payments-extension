# Privacy

RS Payments operates locally inside Chrome. It has no analytics, telemetry, remote configuration, backend, or network client.

## Data used

The extension reads the displayed invoice number from the current RepairShopr invoice heading. It transfers that value once to the destination tab through Chrome extension messaging and `chrome.storage.session`.

Routing records:

- exist only in browser memory;
- are associated with one newly created destination tab;
- expire after 15 minutes, allowing AP/QB login in the same tab;
- are deleted when claimed, rejected, expired, or when the tab closes;
- are never written to local or sync storage;
- are never included in destination URLs, logs, analytics, or repository fixtures.

## Data not accessed

RS Payments does not request cookie, history, web request, downloads, clipboard, identity, or broad tabs permissions. It does not read passwords, tokens, authentication headers, customer details, invoice totals, payment methods, bank data, or card data.

Destination websites manage their existing login sessions. RS Payments does not extract or export those sessions, read credentials, or fill login fields. A pending invoice route resumes only if the originally created tab reaches the exact verified destination search page before expiry.

## Network behavior

Extension code does not call `fetch`, `XMLHttpRequest`, WebSocket, or external APIs. Normal page requests remain controlled by RepairShopr, Alternative Payments, QuickBooks, and Chrome.

## Public repository

Tests and fixtures use synthetic domains, invoice numbers, and businesses. Do not submit production screenshots, HTML, HAR files, invoice numbers, customer identities, tokens, or tenant hostnames in issues or pull requests.
