---
name: forensic-receipt-preservation
description: Export tamper-evident portable query receipts, knolo-verified-answer-v1 citations, and composed provenance attestations for post-incident review.
---

# Forensic Receipt Preservation Playbook

Use this playbook to package reproducible, offline-verifiable evidence after an AI agent security incident without requiring network access or live model replays.

## Evidence Packaging Checklist

1. **Export dual portable receipt bundles:**
   - **Internal bundle:** `knolo receipt export` (ordinary mode, `redactedCaller: false`) for internal incident-response chain of custody.
   - **External bundle:** `knolo receipt export --redact` (`redactedCaller: true`) for sharing with auditors, customers, or external responders without leaking internal caller identifiers.
2. **Generate a `knolo-verified-answer-v1` citation object:**
   - Run `knolo receipt cite <bundle.json> --pack <skills.v5>` and record `bundleSha256`, `pack.byteSha256`, and `pack.stateRoot`.
   - Any 1-byte modification to the receipt bundle invalidates `bundleSha256` during offline verification.
3. **Preserve composition provenance sidecars:**
   - Archive `composition.json`, `attestation.json`, and member `.knolo` files so reviewers can independently verify both the derived pack `stateRoot`, the cited upstream pack `stateRoot`, and the combined `compositionRoot`.
4. **Verify determinism before closing the incident.** Confirm that `knolo receipt verify` returns `ok: true` and `integrity: "record-and-replay"` on both bundles offline, and confirm that no absolute workstation paths or credentials appear in exported JSON metadata.

## Epistemic Boundary

Portable receipts, citations (`bundleSha256`), and `cited` composition attestations verify artifact integrity and replay consistency. They do **not** certify factual accuracy, completeness, or legal sufficiency of incident conclusions.
