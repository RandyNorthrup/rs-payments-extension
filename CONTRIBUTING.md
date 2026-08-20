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

## Maintainer releases

1. Update `manifest.json`, `package.json`, and `CHANGELOG.md` to the same semantic version.
2. Run `npm test`, `.\scripts\build-release.ps1 -Version X.Y.Z`, and `.\scripts\verify-release.ps1 -Version X.Y.Z`.
3. Merge the reviewed release commit to `main`.
4. Create and push annotated tag `vX.Y.Z` on that commit.
5. Confirm the GitHub Release workflow publishes the ZIP and checksum assets.

Never reuse or move a published release tag.
