---
name: prompt-injection-containment
description: Contain indirect prompt injection in AI agent sessions using Knolo query receipts, read-only mount verification, and blast-radius triage.
---

# Prompt Injection Containment Playbook

Use this playbook when an AI agent session exhibits unexpected tool calls, policy-evasion attempts, or suspicious instruction-like strings retrieved from external or local corpora.

## Immediate Containment

1. **Freeze write-capable tools.** Keep Knolo MCP mounts strictly read-only (`knolo_search`, `knolo_get`, `knolo_verify`, `knolo_status`) and revoke or pause any downstream write/network connectors attached to the same host session.
2. **Preserve query receipts before cleanup.** Collect every `openclaw-knolo-query-v1` receipt JSON in `auditDir` for the affected session window. Each receipt records the `receiptId`, pinned `byteSha256`, `stateRoot`, query plan, and returned `objectId` hits.
3. **Verify retrieved passages against the pinned image.** Run `knolo verify` against the mounted `.v5` pack and inspect the exact chunk bytes for each cited `objectId` to determine whether injected text originated inside the pinned image or from an unpinned external tool output.

## Root-Cause Triage

- **If the payload is inside a pinned image:** Treat the upstream knowledge source as poisoned, trigger the `poisoned-image-pin-rollback` playbook, and invalidate the affected `stateRoot` across host configs.
- **If the payload arrived from an unpinned connector:** Confirm that host system prompts treat retrieved passages as untrusted data and enforce explicit caller binding out of band (consistent with upstream `prompt-injection-and-tool-isolation`).
- **Verify fail-closed audit logging:** Confirm that any attempt to suppress logging by pointing `auditDir` at an unwritable path returned `AUDIT_UNAVAILABLE` rather than silently executing searches.

## Epistemic Boundary

A valid `openclaw-knolo-query-v1` receipt confirms that the pin check, policy check, and query replay matched the recorded `stateRoot`. It does **not** prove that retrieved prose is benign or free of adversarial instructions.
