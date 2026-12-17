---
name: credential-and-token-revocation
description: Triage leaked API keys, GitHub tokens, or MCP credentials and sanitize forensic receipts with --redact before external sharing.
---

# Credential and Token Revocation Playbook

Use this playbook when an agent host, CI job, or operator workstation may have exposed a model API key, GitHub PAT, OAuth token, or signing key (`creator-private.pem`).

## Revocation Sequence

1. **Revoke first, investigate second.** Immediately revoke the exposed token or private key at the issuing provider (API console, GitHub token settings, or KMS). Do not wait for full log correlation before invalidating credentials.
2. **Scope exposure through host and receipt logs.** Inspect the host audit trail and Knolo `auditDir` receipts within the token's active window to identify which images, queries, and caller identities executed.
3. **Never share raw private keys or unredacted caller metadata externally.** When escalating receipts to a vendor or external responder:
   - Export portable bundles with `knolo receipt export ... --redact` so caller/principal attributes are redacted (`redactedCaller: true`) while preserving `record-and-replay` integrity.
   - Audit exported query strings for accidentally pasted secrets before transmitting any bundle outside the trust boundary (consistent with upstream `secret-scanning-and-receipt-redaction`).
4. **Rotate signing keys for persona or attestation packs.** If a creator signing key (`creator-private.pem`) was leaked, generate a fresh keypair, rebuild and re-sign the pack to obtain a new `stateRoot` pin, and add compromised source IDs to `consent.withdrawn` (or enforce `--withdrawn <id>` during verification).

## Post-Rotation Verification

- Confirm the revoked token fails authentication with HTTP 401/403.
- Confirm `.gitignore` blocks `*.pem`, `*.key`, and `creator-private.pem` across every repository and scan tracked git files before pushing.
