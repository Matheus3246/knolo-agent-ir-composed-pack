# Knolo Agent Incident Response Composed Pack + Security Reviewer Persona

[![Verify Knolo Composed Pack](https://github.com/Matheus3246/knolo-agent-ir-composed-pack/actions/workflows/verify.yml/badge.svg)](https://github.com/Matheus3246/knolo-agent-ir-composed-pack/actions/workflows/verify.yml)

An open-licensed (**Apache-2.0**) [Knolo](https://github.com/HiveForensics-AI/knolo-core) V5 **Incident Response Pack** that cryptographically cites the upstream [`Matheus3246/knolo-agent-security-pack`](https://github.com/Matheus3246/knolo-agent-security-pack) via `knolo compose` + `knolo attest`, ships dual portable query receipts (ordinary and `--redact`) with a `knolo-verified-answer-v1` citation, and includes a signed **`knolo persona`** Security Reviewer voice pack verifiable completely offline.

> **Epistemic boundary:** A receipt is an integrity check. A `cited` composition attestation verifies that the record names its pinned members and recomputes `compositionRoot` offline. A KITE persona verdict describes the boundary contract (`unmet: []`). None of these checks prove universal truth, factual completeness, or operational safety.

## What is inside

### 1. Four Original Incident Response Playbooks (`skills/`)

1. [`prompt-injection-containment`](skills/prompt-injection-containment/SKILL.md) — isolating write-capable tools, preserving `openclaw-knolo-query-v1` receipts, checking retrieved `objectId` chunks against pinned `.v5` bytes, and confirming fail-closed `AUDIT_UNAVAILABLE`.
2. [`credential-and-token-revocation`](skills/credential-and-token-revocation/SKILL.md) — revoke-first triage for leaked API/PAT/signing keys, `--redact` receipt hygiene before external escalation, and persona key rotation + `consent.withdrawn` opt-out.
3. [`poisoned-image-pin-rollback`](skills/poisoned-image-pin-rollback/SKILL.md) — responding to `IMAGE_INVALID` and `COMPOSITION_DIGEST_MISMATCH`, quarantining altered `.v5`/`.knolo` artifacts, and rolling back to verified `byteSha256`, `stateRoot`, and `compositionRoot` pins.
4. [`forensic-receipt-preservation`](skills/forensic-receipt-preservation/SKILL.md) — exporting dual ordinary vs `--redact` `knolo-receipt-bundle-v1` bundles, `knolo-verified-answer-v1` (`bundleSha256`) citations, and composition provenance sidecars.

### 2. Verified Cryptographic Chain (`verification/` & `persona/`)

| Surface | Artifact | Verified Digest / Outcome |
| --- | --- | --- |
| **Derived IR V5 Image** | [`verification/skills.v5`](verification/skills.v5) · [`pins.json`](verification/pins.json) | `byteSha256`: `47657621d338c76ced5ada7afd6727358cdb329a952f5105a83417c9adfb85b1`<br>`stateRoot`: `sha256-2773b66e9bf57a122d24803160a299331c854cd38d89dd61aaa13ab9731684c7` |
| **Cited Upstream Pack** | [`knolo-agent-security-pack`](https://github.com/Matheus3246/knolo-agent-security-pack) ([`security-pack-skills.v5`](verification/upstream/security-pack-skills.v5)) | `byteSha256`: `ec887b23d645b37e874b4ddf53d0bc6ba59023c4015a6768647a67844406e0da`<br>`stateRoot`: `sha256-451ab58935d71ae26ef2b15fa05d912967a957b67b57bcf5d4d580fcb845a43e` |
| **Composition Sidecar** | [`verification/composition/composition.json`](verification/composition/composition.json) | `compositionRoot`: `sha256-08d0d1e81efd40706269bbd8d1144420542e3e7c66b4cc9e0cdefe828d745e7b` (`VERIFIED`; 1-byte member tamper fails with `COMPOSITION_DIGEST_MISMATCH`) |
| **Citation Attestation** | [`verification/composition/attestation.json`](verification/composition/attestation.json) | `statement`: `cited` · `attestationRoot`: `sha256-6d99369fe0478f2d454efc59955297633d413baede77aa2ceba9bc0e73ced0f2` (`VERIFIED`) |
| **Portable Receipts** | [`query-receipt-ordinary.json`](verification/receipts/query-receipt-ordinary.json) · [`query-receipt-redacted.json`](verification/receipts/query-receipt-redacted.json) | `receiptId`: `qr_20261217b2c3d4e5f6071829` · both `ok: true`, `integrity: "record-and-replay"` (`redactedCaller: false` vs `true`) |
| **Verified Answer** | [`verified-answer.json`](verification/receipts/verified-answer.json) | `knolo-verified-answer-v1` · `bundleSha256`: `sha256-ca891d9f55c209e8e5cf323c1910c3da16f04dd0eb84182fc91d37bb50020da9` |
| **Security Reviewer Persona** | [`persona/dist/security-reviewer.knolo`](persona/dist/security-reviewer.knolo) · [`persona/verify-report.json`](persona/verify-report.json) · [`persona/eval-report.json`](persona/eval-report.json) | `sha256`: `6dc4ba14b223e39bbbb5554a28dd45a36772c62217055c21a8f0b33cdcf1b8fb`<br>`stateRoot`: `sha256-7bfebb9a9caa18b5a6239e4f0a0a1038ba46ffdc26bd1b13e4fb526489dc68f8`<br>`unmet: []`, eval `score: 0.9192` (`pr_c1559cd0ef268025d319cc82`), `--withdrawn exemplars/triage.md` fails closed |
| **Evidence Gate (`evidence-gate-v1`)** | [`verification/evidence-gate/`](verification/evidence-gate/) (`request-*`, `result-*`, `explain-*`) | Bound to `skills.v5` + `policy.json` (`box:reader`, 2 claims / 3 UTF-8 spans):<br>• `onConflict: "contested"` → `overall: "contested"`, `certificateRoot`: `sha256-1ad25dabe54c152c03e2ebec19147690733906b1bc24ead7e23482ec07a710bd`<br>• `onConflict: "abstain"` → `overall: "unknown"`, `certificateRoot`: `sha256-3d3d33c2fa020d099b85ab2aa2bd293014de391c5954c4cb32b77021068a5574`<br>1-field tamper (`"unknown"` → `"supported"`) rejected by `verifyEvidenceGateV1` |

> **Key hygiene:** The Ed25519 signing key (`creator-private.pem`) used during `knolo persona build` is generated ephemerally in an OS temporary directory and is **never** written to or committed in this repository. Only the public key in `consent.json` and the signed `.knolo` image are committed, enabling full offline verification without private key material.

### 3. Offline Interactive Explorer (`explorer.html`)

Open [`explorer.html`](explorer.html) directly in any browser (zero external scripts or network calls), or inspect the live static build at **[`https://matheus3246.github.io/knolo-agent-ir-composed-pack/explorer.html`](https://matheus3246.github.io/knolo-agent-ir-composed-pack/explorer.html)**, to:
- Trace the two-repo composition lineage (`knolo-agent-security-pack` → `knolo-agent-ir-composed-pack` → `compositionRoot` → `cited` `attestationRoot`).
- Recompute `verified-answer.json` `bundleSha256` live in-browser via Web Crypto SHA-256 and click **Simulate 1-Char Receipt Tamper** (or upload a local `.json` bundle).
- Inspect the side-by-side **Ordinary vs `--redact`** receipt diff, the **Security Reviewer Persona** boundary contract + eval receipt, all four incident-response playbooks, and **Tab 5 (`@knolo/evidence-gate` Contested vs Abstain)** with quoted UTF-8 spans and live certificate tamper detection.

## Replay a fresh MCP query

Use Node 22 or later from the repository root. Only installation needs network access.

```sh
npm install --no-save --ignore-scripts @knolo/cli@6.2.12 @knolo/mcp@0.2.5 @modelcontextprotocol/sdk@1.26.0
node scripts/smoke-mcp.mjs
```

The demo mounts the two pins from `verification/pins.json` over stdio as
`box:reader`, searches for `COMPOSITION_DIGEST_MISMATCH`, and reads the hit at the
pinned state root. It stops MCP, exports the new receipt with `--redact`,
deletes the temporary audit directory, then verifies and cites the bundle.
It checks the citation digest against the exported bytes. Expect
`decision: allow`, `integrity: record-and-replay`, and `redactedCaller: true`.
Caller redaction leaves the query visible. Use public search terms only.

Each run produces a new receipt ID and digest. The committed examples below
use fixed audit records generated by the build script for repeatable comparison.
The smoke leaves those examples untouched.

## Quick Offline Verification (`@knolo/cli`)

With `@knolo/cli` installed (or `npx -y @knolo/cli@6.2.12`):

```bash
# 1. Verify standalone derived + cited upstream V5 Knowledge Images
knolo verify verification/skills.v5
knolo verify verification/upstream/security-pack-skills.v5

# 2. Verify two-repo composition and citation attestation
knolo compose verify verification/composition
knolo attest verify verification/composition/attestation.json --composition verification/composition

# 3. Verify ordinary & --redact portable query receipts and reproduce verified-answer citation
knolo receipt verify verification/receipts/query-receipt-ordinary.json --pack verification/skills.v5
knolo receipt verify verification/receipts/query-receipt-redacted.json --pack verification/skills.v5
knolo receipt cite verification/receipts/query-receipt-redacted.json --pack verification/skills.v5

# 4. Verify the signed Security Reviewer persona pack, evaluate fixtures, and check opt-out withdrawal
knolo persona verify persona/dist/security-reviewer.knolo --json
knolo persona eval persona/dist/security-reviewer.knolo --fixtures persona/security-reviewer/fixtures.json --json
# Expected to fail closed (non-zero exit):
knolo persona verify persona/dist/security-reviewer.knolo --withdrawn exemplars/triage.md --json
```

Or run the entire verification + negative tamper suite in one command:

```bash
# Against published @knolo/cli@6.2.12 (via npx):
node scripts/verify-offline.mjs

# Or fully offline against a local built checkout of HiveForensics-AI/knolo-core:
KNOLO_CLI=/path/to/knolo-core/packages/cli/bin/knolo.mjs node scripts/verify-offline.mjs
```

To rebuild all artifacts from scratch (note: regenerating the ephemeral Ed25519 key produces a new signed persona pin while keeping the IR image, composition, attestation, and receipt roots identical):

```bash
KNOLO_REPO=/path/to/knolo-core node scripts/build-and-verify.mjs
```

## Companion Repository

- **Upstream Security Hardening Pack:** [`Matheus3246/knolo-agent-security-pack`](https://github.com/Matheus3246/knolo-agent-security-pack) (6 hardening playbooks, 4-layer V5/CEG/KAR/KITE proof chain, 3-runtime TS/Rust/Python consensus, and live Web Crypto explorer at [`matheus3246.github.io/knolo-agent-security-pack/explorer.html`](https://matheus3246.github.io/knolo-agent-security-pack/explorer.html)).

## AI-Assistance Disclosure & License

- **Entrant:** `Matheus3246` (human author/maintainer reviewing, verifying, and submitting this pack for [`HiveForensics-AI/knolo-core#294`](https://github.com/HiveForensics-AI/knolo-core/issues/294)).
- **AI Assistance:** Drafted and verified with AI coding assistance (Antigravity); all playbook and persona content is original, contains zero secrets or private keys, and every artifact was independently generated and verified locally with Knolo CLI.
- Codex added and tested the live MCP demo and artifact verification checks for [#294](https://github.com/HiveForensics-AI/knolo-core/issues/294).
- **License:** [Apache-2.0](LICENSE)
