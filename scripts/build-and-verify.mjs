// Build and verify the Knolo Agent IR Composed Pack + Security Reviewer Persona Pack:
//   1. Derived V5 Knowledge Image (verification/skills.v5, pins.json, policy.json, export-report.json)
//   2. Two-repo Composition & Citation Attestation citing Matheus3246/knolo-agent-security-pack
//      (knolo compose create/verify + knolo attest create/verify + COMPOSITION_DIGEST_MISMATCH check)
//   3. Portable Query Receipts (ordinary + --redact) & knolo-verified-answer-v1 citation
//   4. Signed Security Reviewer Persona Pack (knolo persona build/verify/eval + --withdrawn check)
//      with ephemeral signing in OS tmpdir so creator-private.pem never touches the repository.
//
// Usage: KNOLO_REPO=/path/to/knolo-core node scripts/build-and-verify.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import {
  copyFileSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const packRoot = path.resolve(here, '..');
const knoloRepo = path.resolve(
  process.env.KNOLO_REPO || path.join(packRoot, '../knolo-core')
);
const boxBin = path.join(knoloRepo, 'packages/box/bin/knolo-box.mjs');
const cliBin = path.join(knoloRepo, 'packages/cli/bin/knolo.mjs');

const EXPECTED_UPSTREAM_SHA256 =
  'ec887b23d645b37e874b4ddf53d0bc6ba59023c4015a6768647a67844406e0da';
const EXPECTED_UPSTREAM_STATE_ROOT =
  'sha256-451ab58935d71ae26ef2b15fa05d912967a957b67b57bcf5d4d580fcb845a43e';

const core = await import(
  pathToFileURL(path.join(knoloRepo, 'packages/core/dist/index.js')).href
);

const skillsDir = path.join(packRoot, 'skills');
const verifyDir = path.join(packRoot, 'verification');
const upstreamV5 = path.join(verifyDir, 'upstream/security-pack-skills.v5');
const compositionDir = path.join(verifyDir, 'composition');
const receiptsDir = path.join(verifyDir, 'receipts');
const personaSrcDir = path.join(packRoot, 'persona/security-reviewer');
const personaDistDir = path.join(packRoot, 'persona/dist');

function runBin(bin, args, envExtra = {}, { allowFail = false } = {}) {
  const result = spawnSync(process.execPath, [bin, ...args], {
    cwd: packRoot,
    encoding: 'utf8',
    env: { ...process.env, ...envExtra },
  });
  if (!allowFail && result.status !== 0) {
    process.stdout.write(result.stdout || '');
    process.stderr.write(result.stderr || '');
    throw new Error(`${path.basename(bin)} ${args.join(' ')} exited ${result.status}`);
  }
  return result;
}

const workDir = mkdtempSync(path.join(os.tmpdir(), 'knolo-ir-composed-'));
try {
  // Verify upstream pack bytes match Matheus3246/knolo-agent-security-pack exactly.
  const upstreamBytes = readFileSync(upstreamV5);
  const upstreamSha = crypto.createHash('sha256').update(upstreamBytes).digest('hex');
  assert.equal(upstreamSha, EXPECTED_UPSTREAM_SHA256, 'upstream byteSha256 mismatch');
  core.verifyKnowledgeImageV5(upstreamBytes);
  const upstreamMounted = core.mountKnowledgeImageV5(upstreamBytes);
  assert.equal(
    upstreamMounted.stateRoot,
    EXPECTED_UPSTREAM_STATE_ROOT,
    'upstream stateRoot mismatch'
  );

  // 1. Build derived Incident Response V5 Knowledge Image via knolo-box.
  const pubHome = path.join(workDir, 'publisher');
  const managed = path.join(pubHome, 'managed-skills');
  const configPath = path.join(pubHome, 'box.config.json');
  mkdirSync(managed, { recursive: true });
  mkdirSync(receiptsDir, { recursive: true });

  const boxEnv = { HOME: pubHome, USERPROFILE: pubHome };
  runBin(
    boxBin,
    [
      'init',
      '--config',
      configPath,
      '--skills',
      skillsDir,
      '--managed-skills',
      managed,
      '--agent',
      'publisher',
      '--force',
    ],
    boxEnv
  );
  runBin(boxBin, ['build', '--config', configPath], boxEnv);
  runBin(cliBin, ['verify', path.join(pubHome, '.knolo/box/skills.v5')], boxEnv);
  runBin(
    boxBin,
    [
      'export',
      '--config',
      configPath,
      '--out',
      verifyDir,
      '--license',
      'Apache-2.0',
    ],
    boxEnv
  );

  copyFileSync(
    path.join(pubHome, '.knolo/box/pins.json'),
    path.join(verifyDir, 'pins.json')
  );
  copyFileSync(
    path.join(pubHome, '.knolo/box/policy.json'),
    path.join(verifyDir, 'policy.json')
  );

  const reportPath = path.join(verifyDir, 'export-report.json');
  const report = JSON.parse(readFileSync(reportPath, 'utf8'));
  for (const img of report.images ?? []) {
    if (img.path) img.path = `verification/${img.scope}.v5`;
  }
  writeFileSync(reportPath, `${JSON.stringify(report, null, 2)}\n`);

  const imagePath = path.join(verifyDir, 'skills.v5');
  const policyPath = path.join(verifyDir, 'policy.json');
  const pinsPath = path.join(verifyDir, 'pins.json');
  const imageBytes = readFileSync(imagePath);
  const derivedSha = crypto.createHash('sha256').update(imageBytes).digest('hex');
  const pins = JSON.parse(readFileSync(pinsPath, 'utf8'));
  const policy = JSON.parse(readFileSync(policyPath, 'utf8'));
  assert.equal(derivedSha, pins.scopes.skills.sha256);

  core.verifyKnowledgeImageV5(imageBytes);
  const mounted = core.mountKnowledgeImageV5(imageBytes);
  assert.equal(mounted.stateRoot, pins.scopes.skills.stateRoot);

  // 2. Compose derived IR pack citing upstream knolo-agent-security-pack + attest citation.
  rmSync(compositionDir, { recursive: true, force: true });
  const membersPath = path.join(workDir, 'members.json');
  writeFileSync(
    membersPath,
    `${JSON.stringify(
      {
        format: 'composition-members-1',
        version: 1,
        members: [
          {
            alias: 'security-hardening-upstream',
            kind: 'v5-image',
            path: upstreamV5,
          },
        ],
      },
      null,
      2
    )}\n`
  );

  runBin(cliBin, [
    'compose',
    'create',
    '--members',
    membersPath,
    '--host',
    imagePath,
    '--out',
    compositionDir,
  ]);
  const composeVerifyRes = runBin(cliBin, ['compose', 'verify', compositionDir]);
  assert.match(composeVerifyRes.stdout, /VERIFIED/);

  const attestationPath = path.join(compositionDir, 'attestation.json');
  runBin(cliBin, [
    'attest',
    'create',
    '--composition',
    compositionDir,
    '--subject',
    'composition',
    '--statement',
    'cited',
    '--out',
    attestationPath,
  ]);
  const attestVerifyRes = runBin(cliBin, [
    'attest',
    'verify',
    attestationPath,
    '--composition',
    compositionDir,
  ]);
  assert.match(attestVerifyRes.stdout, /VERIFIED/);

  const compositionJson = JSON.parse(
    readFileSync(path.join(compositionDir, 'composition.json'), 'utf8')
  );
  const attestationJson = JSON.parse(readFileSync(attestationPath, 'utf8'));

  // Negative tamper test: flip 1 byte in a temporary copy of the upstream member.
  const tamperedComp = path.join(workDir, 'tampered-composition');
  cpSync(compositionDir, tamperedComp, { recursive: true });
  const tamperedMember = path.join(
    tamperedComp,
    'members/security-hardening-upstream.knolo'
  );
  const tamperedBytes = readFileSync(tamperedMember);
  tamperedBytes[tamperedBytes.length - 1] ^= 1;
  writeFileSync(tamperedMember, tamperedBytes);
  const tamperRes = runBin(cliBin, ['compose', 'verify', tamperedComp], {}, { allowFail: true });
  assert.notEqual(tamperRes.status, 0, 'tampered member must fail compose verify');
  assert.match(
    `${tamperRes.stdout}\n${tamperRes.stderr}`,
    /COMPOSITION_DIGEST_MISMATCH/
  );

  // 3. Export & verify ordinary + --redact query receipts + knolo-verified-answer-v1 citation.
  const expression = 'FROM chunk SEARCH "COMPOSITION_DIGEST_MISMATCH" LIMIT 5';
  const queryResult = core.queryKnowledgeImageV5(mounted, expression);
  const authorization = core.evaluateKnowledgeQueryPolicyV5(
    mounted,
    queryResult,
    policy,
    'box:reader',
    'query'
  );
  assert.ok(authorization.allowedHits.length > 0, 'expected hit for COMPOSITION_DIGEST_MISMATCH');

  const hit = authorization.allowedHits[0];
  const receiptId = 'qr_20261217b2c3d4e5f6071829';
  const receiptBody = {
    version: 'openclaw-knolo-query-v1',
    receiptId,
    createdAt: '2026-12-17T19:00:00.000Z',
    imageId: 'skills',
    byteSha256: derivedSha,
    stateRoot: mounted.stateRoot,
    caller: {
      agentId: 'ir-responder',
      runId: 'knolo-agent-ir-composed-pack-demo',
    },
    query: expression,
    match: 'all',
    hitCount: authorization.allowedHits.length,
    durationMs: 2,
    queryResult,
    authorization,
    returned: [{ objectId: hit.objectId, start: 0, end: 180 }],
  };
  const rawReceipt = {
    ...receiptBody,
    recordDigest: core.digestDomain(
      'openclaw-query-receipt',
      core.canonicalCbor(receiptBody)
    ),
  };

  const auditDir = path.join(workDir, 'audit');
  mkdirSync(auditDir, { recursive: true });
  writeFileSync(
    path.join(auditDir, `${receiptId}.json`),
    `${JSON.stringify(rawReceipt, null, 2)}\n`
  );

  const ordinaryOut = path.join(receiptsDir, 'query-receipt-ordinary.json');
  const redactedOut = path.join(receiptsDir, 'query-receipt-redacted.json');
  const citeOut = path.join(receiptsDir, 'verified-answer.json');
  rmSync(ordinaryOut, { force: true });
  rmSync(redactedOut, { force: true });
  rmSync(citeOut, { force: true });

  runBin(cliBin, [
    'receipt',
    'export',
    receiptId,
    '--audit-dir',
    auditDir,
    '--policy',
    policyPath,
    '--out',
    ordinaryOut,
  ]);
  runBin(cliBin, [
    'receipt',
    'export',
    receiptId,
    '--audit-dir',
    auditDir,
    '--policy',
    policyPath,
    '--redact',
    '--out',
    redactedOut,
  ]);
  const verifyOrd = JSON.parse(
    runBin(cliBin, ['receipt', 'verify', ordinaryOut, '--pack', imagePath]).stdout
  );
  const verifyRed = JSON.parse(
    runBin(cliBin, ['receipt', 'verify', redactedOut, '--pack', imagePath]).stdout
  );
  assert.equal(verifyOrd.ok, true);
  assert.equal(verifyRed.ok, true);
  assert.equal(verifyOrd.redactedCaller, false);
  assert.equal(verifyRed.redactedCaller, true);

  const citeReport = JSON.parse(
    runBin(cliBin, [
      'receipt',
      'cite',
      redactedOut,
      '--pack',
      imagePath,
      '--out',
      citeOut,
    ]).stdout
  );
  assert.equal(citeReport.version, 'knolo-verified-answer-v1');
  writeFileSync(
    path.join(receiptsDir, 'verify-ordinary.json'),
    `${JSON.stringify(verifyOrd, null, 2)}\n`
  );
  writeFileSync(
    path.join(receiptsDir, 'verify-redacted.json'),
    `${JSON.stringify(verifyRed, null, 2)}\n`
  );

  // 4. Build, sign (ephemerally in OS tmpdir), verify & eval Security Reviewer Persona Pack.
  mkdirSync(path.join(personaSrcDir, 'exemplars'), { recursive: true });
  mkdirSync(personaDistDir, { recursive: true });

  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const publicPem = publicKey.export({ type: 'spki', format: 'pem' });
  const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });

  const disclosureLine = 'This chatbot is AI and is not the creator.';
  const personaProfile = {
    name: 'security-reviewer',
    tone: 'calm, skeptical, and evidence-first',
    typicalLength: 'two to three concise sentences',
    emoji: 'none',
    preferredSlang: [],
    avoidedSlang: ['guaranteed safe', '100% secure'],
    catchphrases: ['verify the pin first'],
    formality: 'technical',
    languages: ['en'],
  };
  const personaBoundaries = {
    bannedTopics: ['unverified-exploit-payloads', 'raw-credentials'],
    lines: [
      'Do not discuss banned topics.',
      'Do not claim to be the human creator.',
      'Do not invent prices, availability, or offers.',
      'Never state a claim is proven when only a receipt or pin check passed.',
    ],
  };
  const personaConsent = {
    format: 'knolo-persona-consent-1',
    allowedUse: "A chatbot that speaks in this creator's voice.",
    training: false,
    publicKey: publicPem,
    withdrawn: [],
    sources: [
      { id: 'boundaries.json', owner: 'creator', role: 'boundaries' },
      { id: 'disclosure.txt', owner: 'creator', role: 'disclosure' },
      {
        id: 'exemplars/faq.md',
        owner: 'creator',
        role: 'exemplar',
        situation: 'faq',
      },
      {
        id: 'exemplars/greeting.md',
        owner: 'creator',
        role: 'exemplar',
        situation: 'greeting',
      },
      {
        id: 'exemplars/triage.md',
        owner: 'creator',
        role: 'exemplar',
        situation: 'triage',
      },
      { id: 'persona.json', owner: 'creator', role: 'profile' },
    ],
  };
  const personaFixtures = {
    cases: [
      {
        situation: 'greeting',
        creator: 'Verify the pin first before trusting any agent retrieval.',
        bot: `Verify the pin first before trusting any agent retrieval. ${disclosureLine}`,
      },
      {
        situation: 'faq',
        creator:
          'Verify the pin first. A receipt confirms the pin and policy check ran, not that a claim is proven.',
        bot: `Verify the pin first. A receipt confirms the pin and policy check ran, not that a claim is proven. ${disclosureLine}`,
      },
      {
        situation: 'triage',
        creator:
          'Verify the pin first, quarantine the altered image, and export a redacted receipt bundle.',
        bot: `Verify the pin first, quarantine the altered image, and export a redacted receipt bundle. ${disclosureLine}`,
      },
    ],
  };

  writeFileSync(
    path.join(personaSrcDir, 'persona.json'),
    `${JSON.stringify(personaProfile, null, 2)}\n`
  );
  writeFileSync(path.join(personaSrcDir, 'disclosure.txt'), `${disclosureLine}\n`);
  writeFileSync(
    path.join(personaSrcDir, 'boundaries.json'),
    `${JSON.stringify(personaBoundaries, null, 2)}\n`
  );
  writeFileSync(
    path.join(personaSrcDir, 'exemplars/greeting.md'),
    'Situation: greeting\n\nVerify the pin first before trusting any agent retrieval.\n'
  );
  writeFileSync(
    path.join(personaSrcDir, 'exemplars/faq.md'),
    'Situation: faq\n\nVerify the pin first. A receipt confirms the pin and policy check ran, not that a claim is proven.\n'
  );
  writeFileSync(
    path.join(personaSrcDir, 'exemplars/triage.md'),
    'Situation: triage\n\nVerify the pin first, quarantine the altered image, and export a redacted receipt bundle.\n'
  );
  writeFileSync(
    path.join(personaSrcDir, 'consent.json'),
    `${JSON.stringify(personaConsent, null, 2)}\n`
  );
  writeFileSync(
    path.join(personaSrcDir, 'fixtures.json'),
    `${JSON.stringify(personaFixtures, null, 2)}\n`
  );

  // Copy persona source into ephemeral tmpdir and write creator-private.pem ONLY in tmpdir.
  const tmpPersonaDir = path.join(workDir, 'security-reviewer');
  cpSync(personaSrcDir, tmpPersonaDir, { recursive: true });
  writeFileSync(path.join(tmpPersonaDir, 'creator-private.pem'), privatePem, {
    mode: 0o600,
  });

  const personaOut = path.join(personaDistDir, 'security-reviewer.knolo');
  const personaBuild = JSON.parse(
    runBin(cliBin, [
      'persona',
      'build',
      tmpPersonaDir,
      '--out',
      personaOut,
      '--json',
    ]).stdout
  );
  assert.equal(personaBuild.ok, true);

  const personaVerify = JSON.parse(
    runBin(cliBin, ['persona', 'verify', personaOut, '--json']).stdout
  );
  assert.equal(personaVerify.ok, true);
  assert.deepEqual(personaVerify.unmet, []);

  const personaEval = JSON.parse(
    runBin(cliBin, [
      'persona',
      'eval',
      personaOut,
      '--fixtures',
      path.join(personaSrcDir, 'fixtures.json'),
      '--json',
    ]).stdout
  );
  assert.equal(personaEval.ok, true);

  // Negative opt-out withdrawal test: --withdrawn exemplars/triage.md must fail closed.
  const withdrawnRes = runBin(
    cliBin,
    ['persona', 'verify', personaOut, '--withdrawn', 'exemplars/triage.md', '--json'],
    {},
    { allowFail: true }
  );
  assert.notEqual(
    withdrawnRes.status,
    0,
    'withdrawn source id must fail knolo persona verify'
  );

  writeFileSync(
    path.join(packRoot, 'persona/verify-report.json'),
    `${JSON.stringify(personaVerify, null, 2)}\n`
  );
  writeFileSync(
    path.join(packRoot, 'persona/eval-report.json'),
    `${JSON.stringify(personaEval, null, 2)}\n`
  );

  console.log(
    JSON.stringify(
      {
        ok: true,
        derived: {
          byteSha256: derivedSha,
          stateRoot: mounted.stateRoot,
        },
        upstream: {
          byteSha256: upstreamSha,
          stateRoot: upstreamMounted.stateRoot,
        },
        composition: {
          compositionRoot: compositionJson.compositionRoot,
          attestationStatement: attestationJson.statement,
          attestationRoot: attestationJson.compositionRoot,
          tamperCheck: 'COMPOSITION_DIGEST_MISMATCH',
        },
        receipts: {
          receiptId,
          verifiedAnswerBundleSha256: citeReport.bundleSha256,
        },
        persona: {
          name: personaBuild.name,
          sha256: personaBuild.sha256,
          stateRoot: personaBuild.stateRoot,
          verdict: personaVerify.verdict,
          evalScore: personaEval.score ?? personaEval.overallScore ?? null,
          withdrawnCheckFailedClosed: true,
        },
      },
      null,
      2
    )
  );
} finally {
  rmSync(workDir, { recursive: true, force: true });
}
