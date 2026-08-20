# Security Policy

## Supported versions

Until first stable release, security fixes apply to current `main` branch.

## Report a vulnerability

Do not open a public issue containing production data or exploit details. Use GitHub private vulnerability reporting when enabled. Otherwise contact repository owner privately through their published GitHub contact method.

Include:

- affected version or commit;
- sanitized reproduction steps;
- security impact;
- proposed mitigation, if known.

Never include credentials, cookies, tokens, real invoice numbers, customer data, tenant hostnames, screenshots, DOM dumps, or HAR files.

## Security boundaries

- No secrets or APIs.
- No remote code.
- No external network requests from extension code.
- Session-only, one-time routing records.
- Exact allowlisted origins and paths.
- Full invoice-number matching only.
- Destination adapters never click invoice results or payment actions.
- RepairShopr integration fails open to native behavior when page contract is ambiguous.

See [architecture](docs/ARCHITECTURE.md) and [privacy](PRIVACY.md).
