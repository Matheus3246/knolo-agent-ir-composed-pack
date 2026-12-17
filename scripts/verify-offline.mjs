// Offline-only verification of all committed artifacts in knolo-agent-ir-composed-pack.
// Requires zero private keys and zero network access when KNOLO_CLI is set
// (or uses `npx -y @knolo/cli@6.2.12` when KNOLO_CLI is omitted).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const packRoot = path.resolve(here, '..');

async function loadEvidenceGate() {
  const override = process.env.KNOLO_EVIDENCE_GATE?.trim();
  if (override) {
    return import(pathToFileURL(path.resolve(override)).href);
  }
  return import('@knolo/evidence-gate');
}

function runKnolo(args, { allowFail = false } = {}) {
  const customCli = process.env.KNOLO_CLI?.trim();
  const cmd = customCli ? process.execPath : 'npx';
  const fullArgs = customCli
    ? [customCli, ...args]
    : ['-y', '@knolo/cli@6.2.12', ...args];
  const res = spawnSync(cmd, fullArgs, {
    cwd: packRoot,
    encoding: 'utf8',
    env: process.env,
  });
  if (!allowFail && res.status !== 0) {
    process.stdout.write(res.stdout || '');
    process.stderr.write(res.stderr || '');
    throw new Error(`knolo ${args.join(' ')} exited ${res.status}`);
  }
  return res;
}

const derivedV5 = path.join(packRoot, 'verification/skills.v5');
const upstreamV5 = path.join(
  packRoot,
  'verification/upstream/security-pack-skills.v5'
);
const compositionDir = path.join(packRoot, 'verification/composition');
const attestationPath = path.join(compositionDir, 'attestation.json');
const ordinaryReceipt = path.join(
  packRoot,
  'verification/receipts/query-receipt-ordinary.json'
);
const redactedReceipt = path.join(
  packRoot,
  'verification/receipts/query-receipt-redacted.json'
);
const verifiedAnswerPath = path.join(
  packRoot,
  'verification/receipts/verified-answer.json'
);
const personaImage = path.join(packRoot, 'persona/dist/security-reviewer.knolo');
const personaFixtures = path.join(
  packRoot,
  'persona/security-reviewer/fixtures.json'
);

function compareReport(relativePath, live) {
  const saved = JSON.parse(readFileSync(path.join(packRoot, relativePath), 'utf8'));
  assert.deepEqual(saved, live, `${relativePath} differs from replay`);
}

// 1. Verify standalone derived + upstream V5 images.
const { sha256, stateRoot } = JSON.parse(
  readFileSync(path.join(packRoot, 'verification/pins.json'), 'utf8')
).scopes.skills;
assert.equal(
  crypto.createHash('sha256').update(readFileSync(derivedV5)).digest('hex'),
  sha256,
  'derived image must match pins.json'
);
runKnolo(['verify', derivedV5]);
runKnolo(['verify', upstreamV5]);
const upstreamSha = crypto
  .createHash('sha256')
  .update(readFileSync(upstreamV5))
  .digest('hex');
assert.equal(
  upstreamSha,
  'ec887b23d645b37e874b4ddf53d0bc6ba59023c4015a6768647a67844406e0da',
  'upstream byteSha256 must match Matheus3246/knolo-agent-security-pack'
);

// 2. Verify composition + cited attestation + negative tamper check.
assert.match(runKnolo(['compose', 'verify', compositionDir]).stdout, /VERIFIED/);
assert.match(
  runKnolo(['attest', 'verify', attestationPath, '--composition', compositionDir])
    .stdout,
  /VERIFIED/
);

const tmp = mkdtempSync(path.join(os.tmpdir(), 'knolo-ir-verify-'));
try {
  const tamperedComp = path.join(tmp, 'composition');
  cpSync(compositionDir, tamperedComp, { recursive: true });
  const member = path.join(
    tamperedComp,
    'members/security-hardening-upstream.knolo'
  );
  const bytes = readFileSync(member);
  bytes[bytes.length - 1] ^= 1;
  writeFileSync(member, bytes);
  const tamperRes = runKnolo(['compose', 'verify', tamperedComp], {
    allowFail: true,
  });
  assert.notEqual(tamperRes.status, 0);
  assert.match(
    `${tamperRes.stdout}\n${tamperRes.stderr}`,
    /COMPOSITION_DIGEST_MISMATCH/
  );
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// 3. Verify ordinary + --redact receipts & exact verified-answer bundleSha256.
const ordOut = JSON.parse(
  runKnolo(['receipt', 'verify', ordinaryReceipt, '--pack', derivedV5]).stdout
);
const redOut = JSON.parse(
  runKnolo(['receipt', 'verify', redactedReceipt, '--pack', derivedV5]).stdout
);
compareReport('verification/receipts/verify-ordinary.json', ordOut);
compareReport('verification/receipts/verify-redacted.json', redOut);
assert.equal(ordOut.ok, true);
assert.equal(ordOut.redactedCaller, false);
assert.equal(redOut.ok, true);
assert.equal(redOut.redactedCaller, true);

const cited = JSON.parse(
  runKnolo(['receipt', 'cite', redactedReceipt, '--pack', derivedV5]).stdout
);
const expectedAnswer = JSON.parse(readFileSync(verifiedAnswerPath, 'utf8'));
assert.deepEqual(cited.pack, { byteSha256: sha256, stateRoot });
assert.deepEqual(cited, expectedAnswer, 'committed citation must match receipt cite');

// 4. Verify Security Reviewer persona pack, eval fixtures, and --withdrawn fail-closed check.
const personaVerify = JSON.parse(
  runKnolo(['persona', 'verify', personaImage, '--json']).stdout
);
compareReport('persona/verify-report.json', personaVerify);
assert.equal(personaVerify.ok, true);
assert.deepEqual(personaVerify.unmet, []);

const personaEval = JSON.parse(
  runKnolo(['persona', 'eval', personaImage, '--fixtures', personaFixtures, '--json'])
    .stdout
);
compareReport('persona/eval-report.json', personaEval);
assert.equal(personaEval.ok, true);

const withdrawnRes = runKnolo(
  ['persona', 'verify', personaImage, '--withdrawn', 'exemplars/triage.md', '--json'],
  { allowFail: true }
);
assert.notEqual(withdrawnRes.status, 0);

// 5. Verify @knolo/evidence-gate contested vs abstain certificates & 1-field tamper check.
const eg = await loadEvidenceGate();
const egDir = path.join(packRoot, 'verification/evidence-gate');
const derivedBytes = readFileSync(derivedV5);
const egSummary = {};
for (const mode of ['contested', 'abstain']) {
  const reqJson = JSON.parse(
    readFileSync(path.join(egDir, `request-${mode}.json`), 'utf8')
  );
  const resJson = JSON.parse(
    readFileSync(path.join(egDir, `result-${mode}.json`), 'utf8')
  );
  assert.equal(reqJson.imagePath, 'verification/skills.v5');
  assert.equal(reqJson.policy.onConflict, mode);
  compareReport('verification/policy.json', reqJson.policy.knowledge);
  const liveReq = {
    image: derivedBytes,
    principal: reqJson.principal,
    policy: reqJson.policy,
    claims: reqJson.claims,
  };
  eg.verifyEvidenceGateV1(resJson, liveReq);
  const replayed = eg.evaluateEvidenceGateV1(liveReq);
  assert.deepEqual(replayed, resJson, `replayed ${mode} result must match committed file`);
  assert.equal(resJson.overall, mode === 'contested' ? 'contested' : 'unknown');

  // These quotes are displayed in the explorer separately from the certificate.
  compareReport(
    `verification/evidence-gate/explain-${mode}.json`,
    eg.explainEvidenceGateV1(replayed, liveReq)
  );

  const tampered = structuredClone(resJson);
  tampered.overall = 'supported';
  assert.throws(
    () => eg.verifyEvidenceGateV1(tampered, liveReq),
    /certificate or replay hash mismatch/i
  );
  egSummary[mode] = {
    overall: resJson.overall,
    certificateRoot: resJson.certificateRoot,
    replayHash: resJson.replayHash,
  };
}

console.log(
  JSON.stringify(
    {
      ok: true,
      derivedV5Verified: true,
      upstreamV5MatchesSecurityPack: true,
      compositionVerified: true,
      attestationVerified: true,
      tamperCheck: 'COMPOSITION_DIGEST_MISMATCH',
      receiptsVerified: true,
      bundleSha256: cited.bundleSha256,
      personaStateRoot: personaVerify.stateRoot,
      personaVerdict: personaVerify.verdict,
      personaWithdrawnFailedClosed: true,
      evidenceGate: egSummary,
      evidenceGateTamperRejected: true,
    },
    null,
    2
  )
);
