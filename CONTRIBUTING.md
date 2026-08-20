# Contributing

## Rules

- Keep scope limited to RepairShopr payment-destination routing.
- Preserve zero-secret and no-payment-submission guarantees.
- Use synthetic fixtures only.
- Keep UI keyboard accessible, responsive at 320 CSS pixels, usable at 400% zoom, and compatible with forced colors and reduced motion.
- Add tests and update documentation with every behavior, permission, host, or security change.
- Do not add runtime dependencies without written architecture and threat-model justification.
- Do not add permissions without a manifest test and documentation update.

## Local checks

```powershell
npm test
```

## Pull requests

Describe behavior, risks, tests, and manual verification. State explicitly whether permissions, origins, routing records, or destination selectors changed.
