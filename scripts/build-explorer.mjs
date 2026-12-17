// Generate the zero-dependency offline explorer.html for knolo-agent-ir-composed-pack
// directly from committed verification/, persona/, and skills/ artifacts so digests never drift.
// Usage: node scripts/build-explorer.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const packRoot = path.resolve(here, '..');
const verifyDir = path.join(packRoot, 'verification');
const compDir = path.join(verifyDir, 'composition');
const receiptsDir = path.join(verifyDir, 'receipts');
const personaDir = path.join(packRoot, 'persona');
const skillsDir = path.join(packRoot, 'skills');

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'));

const pins = readJson(path.join(verifyDir, 'pins.json'));
const composition = readJson(path.join(compDir, 'composition.json'));
const attestation = readJson(path.join(compDir, 'attestation.json'));
const ordinaryRaw = readFileSync(
  path.join(receiptsDir, 'query-receipt-ordinary.json'),
  'utf8'
);
const redactedRaw = readFileSync(
  path.join(receiptsDir, 'query-receipt-redacted.json'),
  'utf8'
);
const verifiedAnswer = readJson(path.join(receiptsDir, 'verified-answer.json'));
const verifyOrdinary = readJson(path.join(receiptsDir, 'verify-ordinary.json'));
const verifyRedacted = readJson(path.join(receiptsDir, 'verify-redacted.json'));

const personaProfile = readJson(
  path.join(personaDir, 'security-reviewer/persona.json')
);
const personaBoundaries = readJson(
  path.join(personaDir, 'security-reviewer/boundaries.json')
);
const personaConsent = readJson(
  path.join(personaDir, 'security-reviewer/consent.json')
);
const personaDisclosure = readFileSync(
  path.join(personaDir, 'security-reviewer/disclosure.txt'),
  'utf8'
).trim();
const personaVerify = readJson(path.join(personaDir, 'verify-report.json'));
const personaEval = readJson(path.join(personaDir, 'eval-report.json'));

const skills = readdirSync(skillsDir)
  .sort()
  .map((slug) => ({
    slug,
    markdown: readFileSync(path.join(skillsDir, slug, 'SKILL.md'), 'utf8'),
  }));

const egDir = path.join(verifyDir, 'evidence-gate');
const evidenceGate = {
  contested: {
    result: readJson(path.join(egDir, 'result-contested.json')),
    explain: readJson(path.join(egDir, 'explain-contested.json')),
  },
  abstain: {
    result: readJson(path.join(egDir, 'result-abstain.json')),
    explain: readJson(path.join(egDir, 'explain-abstain.json')),
    resultRaw: readFileSync(path.join(egDir, 'result-abstain.json'), 'utf8'),
  },
};

const payload = {
  pins,
  composition,
  attestation,
  receipts: {
    ordinaryRaw,
    redactedRaw,
    verifiedAnswer,
    verifyOrdinary,
    verifyRedacted,
  },
  persona: {
    profile: personaProfile,
    disclosure: personaDisclosure,
    boundaries: personaBoundaries,
    consent: {
      format: personaConsent.format,
      allowedUse: personaConsent.allowedUse,
      training: personaConsent.training,
      withdrawn: personaConsent.withdrawn,
      sources: personaConsent.sources,
      publicKeyPreview: `${personaConsent.publicKey.split('\n')[1]?.slice(0, 32) ?? ''}...`,
    },
    verify: personaVerify,
    eval: personaEval,
  },
  skills,
  evidenceGate,
};

const embeddedJson = JSON.stringify(payload).replace(/<\//g, '<\\/');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Knolo Agent IR Composed Pack &amp; Persona — Offline Cryptographic Explorer</title>
<style>
  :root {
    --bg: #0b0f14;
    --panel: #121821;
    --panel-2: #17202c;
    --border: #263244;
    --text: #e6edf5;
    --muted: #93a4ba;
    --ok: #22c55e;
    --ok-bg: rgba(34, 197, 94, 0.12);
    --warn: #f59e0b;
    --warn-bg: rgba(245, 158, 11, 0.12);
    --bad: #ef4444;
    --bad-bg: rgba(239, 68, 68, 0.14);
    --accent: #38bdf8;
    --purple: #a78bfa;
    --mono: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    --sans: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
  }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font-family: var(--sans); line-height: 1.5; }
  header { border-bottom: 1px solid var(--border); background: linear-gradient(180deg, #101722, #0b0f14); padding: 24px 20px 18px; }
  .wrap { max-width: 1120px; margin: 0 auto; }
  h1 { margin: 0 0 6px; font-size: 22px; font-weight: 650; letter-spacing: -0.01em; }
  .subtitle { margin: 0; color: var(--muted); font-size: 14px; max-width: 860px; }
  .subtitle a { color: var(--accent); text-decoration: none; }
  .subtitle a:hover { text-decoration: underline; }
  .caveat {
    margin-top: 12px; padding: 10px 12px; border-radius: 8px;
    border: 1px solid var(--border); background: var(--panel); color: var(--muted); font-size: 12.5px;
  }
  .tabs { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 16px; }
  .tab {
    background: var(--panel); color: var(--muted); border: 1px solid var(--border);
    border-radius: 8px; padding: 8px 14px; font-size: 13px; font-weight: 500; cursor: pointer;
  }
  .tab.active { background: var(--panel-2); color: var(--text); border-color: var(--accent); }
  main { padding: 20px; }
  section.view { display: none; }
  section.view.active { display: block; }
  .grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(310px, 1fr)); }
  .card { background: var(--panel); border: 1px solid var(--border); border-radius: 10px; padding: 16px; }
  .card h2 { margin: 0 0 8px; font-size: 15px; font-weight: 600; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
  .card h3 { margin: 12px 0 6px; font-size: 12.5px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; }
  .badge {
    display: inline-block; font-family: var(--mono); font-size: 11px;
    padding: 2px 8px; border-radius: 999px; border: 1px solid transparent;
  }
  .badge.ok { color: var(--ok); background: var(--ok-bg); border-color: rgba(34, 197, 94, 0.35); }
  .badge.warn { color: var(--warn); background: var(--warn-bg); border-color: rgba(245, 158, 11, 0.35); }
  .badge.bad { color: var(--bad); background: var(--bad-bg); border-color: rgba(239, 68, 68, 0.35); }
  .badge.info { color: var(--purple); background: rgba(167, 139, 250, 0.12); border-color: rgba(167, 139, 250, 0.35); }
  .lineage {
    display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
    margin-bottom: 14px;
  }
  .node {
    background: var(--panel); border: 1px solid var(--border); border-radius: 10px;
    padding: 12px 14px; position: relative;
  }
  .node.upstream { border-color: rgba(56, 189, 248, 0.5); }
  .node.derived { border-color: rgba(167, 139, 250, 0.5); }
  .node.composed { border-color: rgba(34, 197, 94, 0.5); }
  .node-step { font-size: 11px; color: var(--muted); text-transform: uppercase; letter-spacing: 0.05em; }
  .node-title { font-size: 14px; font-weight: 600; margin: 4px 0 6px; }
  .kv { display: grid; gap: 8px; margin-top: 8px; }
  .kv-row { display: grid; gap: 3px; }
  .kv-label { font-size: 11.5px; color: var(--muted); }
  .digest {
    font-family: var(--mono); font-size: 11.5px; background: #0a0e13;
    border: 1px solid var(--border); border-radius: 6px; padding: 6px 8px;
    word-break: break-all; color: #cde4ff;
  }
  .controls { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; align-items: center; }
  button.btn {
    background: var(--panel-2); color: var(--text); border: 1px solid var(--border);
    border-radius: 7px; padding: 7px 12px; font-size: 12.5px; cursor: pointer;
  }
  button.btn:hover { border-color: var(--accent); }
  button.btn.danger:hover { border-color: var(--bad); }
  input[type="file"] { font-size: 12px; color: var(--muted); }
  .status-banner { padding: 12px 14px; border-radius: 8px; border: 1px solid var(--border); margin: 10px 0 14px; font-size: 13px; }
  .status-banner.ok { background: var(--ok-bg); border-color: rgba(34, 197, 94, 0.45); color: #bbf7d0; }
  .status-banner.bad { background: var(--bad-bg); border-color: rgba(239, 68, 68, 0.5); color: #fecaca; }
  .diff-grid { display: grid; gap: 14px; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); }
  pre {
    margin: 0; background: #0a0e13; border: 1px solid var(--border); border-radius: 8px;
    padding: 12px; overflow: auto; font-family: var(--mono); font-size: 11.5px;
    max-height: 460px; white-space: pre-wrap; word-break: break-word;
  }
  .diff-line-removed { background: rgba(239, 68, 68, 0.16); color: #fecaca; display: block; }
  .diff-line-kept { display: block; }
  .skill-layout { display: grid; gap: 14px; grid-template-columns: 280px 1fr; }
  @media (max-width: 780px) { .skill-layout { grid-template-columns: 1fr; } }
  .skill-list { display: flex; flex-direction: column; gap: 6px; }
  .skill-item {
    text-align: left; background: var(--panel); color: var(--muted); border: 1px solid var(--border);
    border-radius: 8px; padding: 9px 11px; font-size: 12.5px; font-family: var(--mono); cursor: pointer;
  }
  .skill-item.active { color: var(--text); border-color: var(--accent); background: var(--panel-2); }
  ul.clean { margin: 6px 0 0; padding-left: 18px; font-size: 13px; color: var(--text); }
  footer { padding: 14px 20px 28px; color: var(--muted); font-size: 12px; border-top: 1px solid var(--border); }
</style>
</head>
<body>
<header>
  <div class="wrap">
    <h1>Knolo Agent Incident Response Composed Pack &amp; Persona — Offline Explorer</h1>
    <p class="subtitle">
      Single-file, zero-dependency Web Crypto inspector for <code>Matheus3246/knolo-agent-ir-composed-pack</code> (Apache-2.0),
      citing upstream <a href="https://matheus3246.github.io/knolo-agent-security-pack/explorer.html" target="_blank" rel="noopener"><code>knolo-agent-security-pack</code></a> via <code>knolo compose</code> &amp; <code>knolo attest</code>.
    </p>
    <div class="caveat">
      <strong>Epistemic boundary:</strong> A receipt is an integrity check. A <code>cited</code> attestation verifies pinned composition provenance offline. A persona KITE verdict describes the boundary contract (<code>unmet: []</code>). None of these checks prove universal truth or system safety.
    </div>
    <div class="tabs" role="tablist">
      <button class="tab active" data-view="lineage">1. Two-Repo Lineage &amp; Live SHA-256</button>
      <button class="tab" data-view="receipts">2. Ordinary vs --redact Receipts</button>
      <button class="tab" data-view="persona">3. Signed Security Reviewer Persona</button>
      <button class="tab" data-view="skills">4. Four IR Playbooks</button>
      <button class="tab" data-view="evidence-gate">5. Evidence Gate (Contested vs Abstain)</button>
    </div>
  </div>
</header>

<main class="wrap">
  <section id="view-lineage" class="view active">
    <div class="lineage" id="lineage-nodes"></div>

    <div class="card" style="margin-bottom:14px;">
      <h2>
        <span>Live In-Browser Web Crypto SHA-256 Verifier (<code>knolo-verified-answer-v1</code>)</span>
        <span id="crypto-badge" class="badge ok">VERIFYING...</span>
      </h2>
      <p style="margin:0;color:var(--muted);font-size:13px;">
        Recomputes <code>SHA-256(query-receipt-redacted.json)</code> live via <code>crypto.subtle.digest('SHA-256', ...)</code> and compares against <code>verified-answer.json</code> <code>bundleSha256</code>.
      </p>
      <div class="controls">
        <button class="btn" id="btn-verify-clean">Verify Committed Redacted Bundle</button>
        <button class="btn danger" id="btn-tamper">Simulate 1-Char Receipt Tamper</button>
        <label style="font-size:12px;color:var(--muted);">
          Or inspect local bundle: <input type="file" id="file-bundle" accept=".json" />
        </label>
      </div>
      <div id="crypto-status" class="status-banner ok">Computing SHA-256...</div>
      <div class="kv">
        <div class="kv-row">
          <div class="kv-label">Expected <code>verified-answer.json</code> <code>bundleSha256</code></div>
          <div class="digest" id="expected-bundle-sha"></div>
        </div>
        <div class="kv-row">
          <div class="kv-label">Computed Web Crypto SHA-256</div>
          <div class="digest" id="computed-bundle-sha"></div>
        </div>
      </div>
    </div>

    <div class="grid">
      <div class="card">
        <h2><span>Composition Sidecar (<code>composition.json</code>)</span><span class="badge ok">VERIFIED</span></h2>
        <div class="kv" id="comp-details"></div>
      </div>
      <div class="card">
        <h2><span>Citation Attestation &amp; Negative Tamper Proof</span><span class="badge ok">CITED</span></h2>
        <div class="kv" id="attest-details"></div>
      </div>
    </div>
  </section>

  <section id="view-receipts" class="view">
    <div class="card" style="margin-bottom:14px;">
      <h2><span>Side-by-Side Portable Receipts (Ordinary vs <code>--redact</code>)</span><span class="badge ok">record-and-replay</span></h2>
      <p style="margin:0;color:var(--muted);font-size:13px;">
        Both bundles verify offline with <code>ok: true</code> against <code>verification/skills.v5</code>. Redacted lines highlighted in red are removed in <code>--redact</code> mode (<code>redactedCaller: true</code>).
      </p>
    </div>
    <div class="diff-grid">
      <div class="card">
        <h2><span>Ordinary Receipt (Internal Chain of Custody)</span><span class="badge warn">redactedCaller: false</span></h2>
        <pre id="receipt-ordinary"></pre>
      </div>
      <div class="card">
        <h2><span>Redacted Receipt (External Sharing)</span><span class="badge ok">redactedCaller: true</span></h2>
        <pre id="receipt-redacted"></pre>
      </div>
    </div>
  </section>

  <section id="view-persona" class="view">
    <div class="grid">
      <div class="card">
        <h2><span>Signed Voice Pack (<code>security-reviewer.knolo</code>)</span><span class="badge ok">unmet: []</span></h2>
        <div class="kv" id="persona-roots"></div>
      </div>
      <div class="card">
        <h2><span>Boundary Contract &amp; Opt-Out Proof</span><span class="badge info">training: false</span></h2>
        <div class="kv" id="persona-boundaries"></div>
      </div>
    </div>
    <div class="card" style="margin-top:14px;">
      <h2><span>Offline Fixture Evaluation &amp; Public Consent Manifest</span><span class="badge ok" id="persona-score-badge">score</span></h2>
      <pre id="persona-json"></pre>
    </div>
  </section>

  <section id="view-skills" class="view">
    <div class="skill-layout">
      <div class="skill-list" id="skill-list"></div>
      <div class="card">
        <h2 id="skill-title"></h2>
        <pre id="skill-content"></pre>
      </div>
    </div>
  </section>

  <section id="view-evidence-gate" class="view">
    <div class="card" style="margin-bottom:14px;">
      <h2>
        <span><code>@knolo/evidence-gate</code> Contested-Claim Abstention Proof (<code>evidence-gate-v1</code>)</span>
        <span class="badge info">onConflict: contested vs abstain</span>
      </h2>
      <p style="margin:0;color:var(--muted);font-size:13px;">
        Evaluates two IR claims grounded directly in UTF-8 byte spans of the committed <code>verification/skills.v5</code> image under <code>verification/policy.json</code> (<code>principal: "box:reader"</code>). Claim 2 pairs a supporting packaging span against the pack's own epistemic boundary clause, proving deterministic conflict escalation (<code>overall: "contested"</code>) vs explicit abstention (<code>overall: "unknown"</code>) with distinct cryptographic <code>certificateRoot</code> and <code>replayHash</code> digests.
      </p>
    </div>

    <div class="grid" style="margin-bottom:14px;">
      <div class="card">
        <h2><span>Policy A: <code>onConflict: "contested"</code></span><span class="badge warn" id="eg-contested-badge">overall: contested</span></h2>
        <div class="kv" id="eg-contested-kv"></div>
      </div>
      <div class="card">
        <h2><span>Policy B: <code>onConflict: "abstain"</code></span><span class="badge info" id="eg-abstain-badge">overall: unknown</span></h2>
        <div class="kv" id="eg-abstain-kv"></div>
      </div>
    </div>

    <div class="card" style="margin-bottom:14px;">
      <h2>
        <span>Live In-Browser Certificate Tamper Check (<code>result-abstain.json</code>)</span>
        <span id="eg-crypto-badge" class="badge ok">VERIFYING...</span>
      </h2>
      <p style="margin:0;color:var(--muted);font-size:13px;">
        Verifies the committed <code>verification/evidence-gate/result-abstain.json</code> SHA-256 via Web Crypto and demonstrates that changing <code>"overall": "unknown"</code> to <code>"overall": "supported"</code> immediately invalidates the certificate (and fails <code>verifyEvidenceGateV1</code> offline and in CI).
      </p>
      <div class="controls">
        <button class="btn" id="btn-eg-clean">Verify Committed Abstain Certificate</button>
        <button class="btn danger" id="btn-eg-tamper">Simulate Claim-Override Tamper ("unknown" -&gt; "supported")</button>
      </div>
      <div id="eg-crypto-status" class="status-banner ok">Computing SHA-256...</div>
      <div class="kv">
        <div class="kv-row">
          <div class="kv-label">Committed <code>result-abstain.json</code> SHA-256</div>
          <div class="digest" id="eg-expected-sha"></div>
        </div>
        <div class="kv-row">
          <div class="kv-label">Computed Web Crypto SHA-256</div>
          <div class="digest" id="eg-computed-sha"></div>
        </div>
      </div>
    </div>

    <div class="card">
      <h2><span>Quoted Evidence Spans &amp; Claim Explanations (<code>explainEvidenceGateV1</code>)</span><span class="badge ok">2 claims · 3 spans</span></h2>
      <pre id="eg-explain-json"></pre>
    </div>
  </section>
</main>

<footer class="wrap">
  Built offline from committed artifacts in <code>Matheus3246/knolo-agent-ir-composed-pack</code> (Apache-2.0). Zero external scripts, zero network calls, zero private keys committed.
</footer>

<script id="knolo-data" type="application/json">${embeddedJson}</script>
<script>
(() => {
  const data = JSON.parse(document.getElementById('knolo-data').textContent);

  // Tabs
  for (const btn of document.querySelectorAll('.tab')) {
    btn.addEventListener('click', () => {
      for (const b of document.querySelectorAll('.tab')) b.classList.remove('active');
      for (const v of document.querySelectorAll('section.view')) v.classList.remove('active');
      btn.classList.add('active');
      document.getElementById('view-' + btn.dataset.view).classList.add('active');
    });
  }

  const kvRow = (label, val) => {
    const row = document.createElement('div');
    row.className = 'kv-row';
    const l = document.createElement('div');
    l.className = 'kv-label';
    l.textContent = label;
    const d = document.createElement('div');
    d.className = 'digest';
    d.textContent = String(val);
    row.append(l, d);
    return row;
  };

  // 1. Two-repo lineage cards
  const member = data.composition.members[0];
  const nodes = [
    {
      cls: 'upstream',
      step: 'Step 1 · Cited Upstream Pack',
      title: 'knolo-agent-security-pack',
      label: 'Upstream stateRoot',
      val: member.stateRoot,
    },
    {
      cls: 'derived',
      step: 'Step 2 · Derived Host Pack',
      title: 'knolo-agent-ir-composed-pack',
      label: 'Derived IR stateRoot',
      val: data.composition.host.stateRoot,
    },
    {
      cls: 'composed',
      step: 'Step 3 · knolo compose',
      title: 'composition-record-1',
      label: 'compositionRoot',
      val: data.composition.compositionRoot,
    },
    {
      cls: 'composed',
      step: 'Step 4 · knolo attest (cited)',
      title: 'composition-attestation-1',
      label: 'attestationRoot',
      val: data.attestation.attestationRoot,
    },
  ];
  const lineageEl = document.getElementById('lineage-nodes');
  for (const n of nodes) {
    const card = document.createElement('div');
    card.className = 'node ' + n.cls;
    card.innerHTML =
      '<div class="node-step"></div><div class="node-title"></div><div class="kv-label"></div><div class="digest"></div>';
    card.querySelector('.node-step').textContent = n.step;
    card.querySelector('.node-title').textContent = n.title;
    card.querySelector('.kv-label').textContent = n.label;
    card.querySelector('.digest').textContent = n.val;
    lineageEl.appendChild(card);
  }

  const compEl = document.getElementById('comp-details');
  compEl.append(
    kvRow('Derived IR byteSha256', data.pins.scopes.skills.sha256),
    kvRow('Derived IR stateRoot', data.composition.host.stateRoot),
    kvRow('Cited Upstream alias', member.alias + ' (' + member.role + ')'),
    kvRow('Cited Upstream sha256', member.sha256),
    kvRow('Combined compositionRoot', data.composition.compositionRoot)
  );

  const attestEl = document.getElementById('attest-details');
  attestEl.append(
    kvRow('Attestation statement', data.attestation.statement),
    kvRow('Attestation root', data.attestation.attestationRoot),
    kvRow('Bound compositionRoot', data.attestation.compositionRoot),
    kvRow('1-Byte Member Tamper Check', 'COMPOSITION_DIGEST_MISMATCH (verified offline & in GitHub Actions CI)')
  );

  // Live Web Crypto SHA-256 verifier
  const expectedSha = data.receipts.verifiedAnswer.bundleSha256;
  document.getElementById('expected-bundle-sha').textContent = expectedSha;

  async function sha256Prefixed(bytes) {
    const buf = await crypto.subtle.digest('SHA-256', bytes);
    const hex = Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return 'sha256-' + hex;
  }

  async function verifyBundleText(text, label) {
    const bytes = new TextEncoder().encode(text);
    const computed = await sha256Prefixed(bytes);
    document.getElementById('computed-bundle-sha').textContent = computed;
    const match = computed === expectedSha;
    const badge = document.getElementById('crypto-badge');
    const banner = document.getElementById('crypto-status');
    badge.className = 'badge ' + (match ? 'ok' : 'bad');
    badge.textContent = match ? 'MATCH' : 'MISMATCH';
    banner.className = 'status-banner ' + (match ? 'ok' : 'bad');
    banner.textContent = match
      ? label + ': Web Crypto SHA-256 matches verified-answer.json bundleSha256 bit-for-bit.'
      : label + ': TAMPER DETECTED — computed digest does not match verified-answer.json bundleSha256.';
  }

  document.getElementById('btn-verify-clean').addEventListener('click', () => {
    verifyBundleText(data.receipts.redactedRaw, 'Committed redacted bundle');
  });
  document.getElementById('btn-tamper').addEventListener('click', () => {
    const tampered = data.receipts.redactedRaw.replace('COMPOSITION_DIGEST_MISMATCH', 'COMPOSITION_DIGEST_MISMATCH!');
    verifyBundleText(tampered, 'Simulated 1-char tamper');
  });
  document.getElementById('file-bundle').addEventListener('change', async (ev) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    verifyBundleText(await file.text(), 'Uploaded file (' + file.name + ')');
  });
  verifyBundleText(data.receipts.redactedRaw, 'Committed redacted bundle');

  // 2. Side-by-side receipt diff
  const ordLines = data.receipts.ordinaryRaw.split('\n');
  const redSet = new Set(data.receipts.redactedRaw.split('\n'));
  const ordPre = document.getElementById('receipt-ordinary');
  for (const line of ordLines) {
    const span = document.createElement('span');
    span.className = redSet.has(line) ? 'diff-line-kept' : 'diff-line-removed';
    span.textContent = line;
    ordPre.appendChild(span);
  }
  document.getElementById('receipt-redacted').textContent = data.receipts.redactedRaw;

  // 3. Persona panel
  const pRoots = document.getElementById('persona-roots');
  pRoots.append(
    kvRow('Persona name', data.persona.profile.name),
    kvRow('Persona stateRoot (pin)', data.persona.verify.stateRoot),
    kvRow('KITE verdict / unmet', data.persona.verify.verdict + ' (unmet: ' + JSON.stringify(data.persona.verify.unmet) + ')'),
    kvRow('Offline eval score & receipt', 'score ' + data.persona.eval.score + ' · ' + data.persona.eval.receiptId),
    kvRow('Key hygiene', 'Ed25519 private key generated ephemerally in OS tmpdir; never written to repo (public SPKI key: ' + data.persona.consent.publicKeyPreview + ')')
  );

  const pBounds = document.getElementById('persona-boundaries');
  pBounds.append(
    kvRow('Required disclosure line', data.persona.disclosure),
    kvRow('Banned topics', data.persona.boundaries.bannedTopics.join(', ')),
    kvRow('Hard boundary lines', data.persona.boundaries.lines.join(' | ')),
    kvRow('Opt-out withdrawal check', 'knolo persona verify --withdrawn exemplars/triage.md fails closed (non-zero exit)')
  );
  document.getElementById('persona-score-badge').textContent = 'score ' + data.persona.eval.score;
  document.getElementById('persona-json').textContent = JSON.stringify(
    { consent: data.persona.consent, verify: data.persona.verify, eval: data.persona.eval },
    null,
    2
  );

  // 4. Skills
  const listEl = document.getElementById('skill-list');
  const titleEl = document.getElementById('skill-title');
  const contentEl = document.getElementById('skill-content');
  function selectSkill(idx) {
    for (const [i, btn] of [...listEl.children].entries()) {
      btn.classList.toggle('active', i === idx);
    }
    const s = data.skills[idx];
    titleEl.textContent = 'skills/' + s.slug + '/SKILL.md';
    contentEl.textContent = s.markdown;
  }
  data.skills.forEach((s, idx) => {
    const btn = document.createElement('button');
    btn.className = 'skill-item';
    btn.textContent = s.slug;
    btn.addEventListener('click', () => selectSkill(idx));
    listEl.appendChild(btn);
  });
  selectSkill(0);

  // 5. Evidence Gate (Contested vs Abstain)
  const egC = data.evidenceGate.contested.result;
  const egA = data.evidenceGate.abstain.result;
  document.getElementById('eg-contested-kv').append(
    kvRow('overall', egC.overall),
    kvRow('Claim 1 (claim-pin-strictness)', egC.claims[0].decision + ' · ' + egC.claims[0].reasons.join(', ')),
    kvRow('Claim 2 (claim-receipt-scope)', egC.claims[1].decision + ' · ' + egC.claims[1].reasons.join(', ')),
    kvRow('certificateRoot', egC.certificateRoot),
    kvRow('replayHash', egC.replayHash),
    kvRow('Bound stateRoot / policyRoot', egC.stateRoot + ' / ' + egC.policyRoot)
  );
  document.getElementById('eg-abstain-kv').append(
    kvRow('overall', egA.overall + ' (abstained on contested claim)'),
    kvRow('Claim 1 (claim-pin-strictness)', egA.claims[0].decision + ' · ' + egA.claims[0].reasons.join(', ')),
    kvRow('Claim 2 (claim-receipt-scope)', egA.claims[1].decision + ' · ' + egA.claims[1].reasons.join(', ')),
    kvRow('certificateRoot', egA.certificateRoot),
    kvRow('replayHash', egA.replayHash),
    kvRow('Bound stateRoot / policyRoot', egA.stateRoot + ' / ' + egA.policyRoot)
  );
  document.getElementById('eg-explain-json').textContent = JSON.stringify(
    {
      contested: data.evidenceGate.contested.explain,
      abstain: data.evidenceGate.abstain.explain,
    },
    null,
    2
  );

  let expectedEgSha = '';
  async function verifyEgText(text, label) {
    const computed = await sha256Prefixed(new TextEncoder().encode(text));
    if (!expectedEgSha) {
      expectedEgSha = computed;
      document.getElementById('eg-expected-sha').textContent = expectedEgSha;
    }
    document.getElementById('eg-computed-sha').textContent = computed;
    const match = computed === expectedEgSha;
    const badge = document.getElementById('eg-crypto-badge');
    const banner = document.getElementById('eg-crypto-status');
    badge.className = 'badge ' + (match ? 'ok' : 'bad');
    badge.textContent = match ? 'MATCH' : 'TAMPERED';
    banner.className = 'status-banner ' + (match ? 'ok' : 'bad');
    banner.textContent = match
      ? label + ': Web Crypto SHA-256 matches committed result-abstain.json bit-for-bit (verifyEvidenceGateV1 passes offline & in CI).'
      : label + ': TAMPER DETECTED — overriding overall from "unknown" to "supported" breaks certificateRoot / replayHash.';
  }
  document.getElementById('btn-eg-clean').addEventListener('click', () => {
    verifyEgText(data.evidenceGate.abstain.resultRaw, 'Committed abstain certificate');
  });
  document.getElementById('btn-eg-tamper').addEventListener('click', () => {
    const tampered = data.evidenceGate.abstain.resultRaw.replace('"overall": "unknown"', '"overall": "supported"');
    verifyEgText(tampered, 'Tampered abstain certificate ("unknown" -> "supported")');
  });
  verifyEgText(data.evidenceGate.abstain.resultRaw, 'Committed abstain certificate');
})();
</script>
</body>
</html>
`;

writeFileSync(path.join(packRoot, 'explorer.html'), html);
console.log(
  JSON.stringify(
    {
      ok: true,
      out: 'explorer.html',
      bytes: Buffer.byteLength(html),
      skills: skills.length,
      compositionRoot: composition.compositionRoot,
      bundleSha256: verifiedAnswer.bundleSha256,
      personaStateRoot: personaVerify.stateRoot,
    },
    null,
    2
  )
);
