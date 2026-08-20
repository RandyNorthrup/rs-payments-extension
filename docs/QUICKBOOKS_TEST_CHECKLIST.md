# QuickBooks Authorized Tester Checklist

QuickBooks support is best-effort until this checklist passes. Use a non-sensitive test invoice when possible. Do not record production invoice values, customer names, screenshots, HTML, cookies, tokens, or company identifiers.

## Setup

- Chrome current stable.
- RS Payments loaded unpacked from a known commit.
- Tester already signed in to QuickBooks Online.
- RepairShopr and QuickBooks contain one invoice with the same complete displayed invoice number.

## Happy path

1. Open matching RepairShopr invoice detail.
2. Confirm visible heading says `Invoice #{value}`.
3. Click **Take Payment**.
4. Choose **Cash/Check**.
5. Confirm one QuickBooks tab opens.
6. Confirm global search contains complete RepairShopr invoice number.
7. Confirm visible result is type **Invoice** and reference number matches completely.
8. Confirm extension did not open invoice result or trigger payment/recording action.

Record only pass/fail, Chrome version, extension commit, general route shape, semantic control labels, result type, and sanitized error code.

## Negative paths

- Logged out: QuickBooks shows normal login; extension does not fill credentials. Completing login in the same tab within 15 minutes may resume only after the verified QBO search field appears.
- No match: search remains open and notice says no exact invoice found.
- Multiple exact matches: search remains open and notice reports ambiguity.
- Partial match only: not reported as exact.
- Search UI changed: extension stops and shows manual-review notice.
- Long/alphanumeric invoice: complete value remains unchanged.

## Evidence return

Provide sanitized answers:

- QuickBooks origin and path shape.
- Search trigger role and accessible name.
- Search input role, accessible name, placeholder, or stable test attribute.
- Whether Enter changes route or reloads page.
- Result container role.
- Where result type and complete invoice reference appear.
- Pass/fail for each path.

Do not provide source HTML, screenshots with production data, HAR files, console dumps, or identifiers.
