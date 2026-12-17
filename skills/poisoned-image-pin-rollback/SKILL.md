---
name: poisoned-image-pin-rollback
description: Respond to IMAGE_INVALID or COMPOSITION_DIGEST_MISMATCH by quarantining tampered packs and rolling back to verified byteSha256, stateRoot, and compositionRoot pins.
---

# Poisoned Image and Pin Rollback Playbook

Use this playbook when `knolo verify`, `@knolo/mcp`, or `knolo compose verify` fails closed with `IMAGE_INVALID`, `COMPOSITION_DIGEST_MISMATCH`, or an unexpected `stateRoot` / `policyRoot`.

## Quarantine and Offline Diagnosis

1. **Do not bypass or relax pins.** Never overwrite `pins.json` to match an unverified `.v5` or `.knolo` file during an incident. Reconnecting an MCP host without replacing a corrupted image or config will continue failing closed.
2. **Quarantine the suspected file.** Copy the failing `.v5` image and composition directory to an isolated read-only forensic directory and record its actual SHA-256 hash.
3. **Run offline verification against known-good artifacts:**
   - Verify the standalone image: `knolo verify verification/skills.v5`
   - Verify the composed citation sidecar: `knolo compose verify verification/composition`
   - Verify the citation attestation: `knolo attest verify verification/composition/attestation.json --composition verification/composition`
4. **Differentiate transport corruption from tampering.** Compare `byteSha256`, `stateRoot`, and `compositionRoot` against the last signed release tag and CI verification logs (consistent with upstream `cryptographic-pinning-and-toctou`).

## Rollback Procedure

1. Restore the last-known-good `skills.v5`, upstream member `.knolo`, `pins.json`, and `policy.json` from immutable release storage.
2. Re-run `knolo verify`, `knolo compose verify`, and `knolo attest verify` offline before re-enabling agent traffic.
3. Verify that the MCP server reloads cleanly on the next `knolo_verify` call and reports `valid: true` with the expected `stateRoot`.
