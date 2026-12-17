// Generate deterministic @knolo/evidence-gate v1 contested-vs-abstain proof bundles
// directly from the existing committed verification/skills.v5 and verification/policy.json.
// Does NOT modify skills.v5, composition, attestation, receipts, or persona pins.
//
// Usage:
//   node scripts/build-evidence-gate.mjs
//   KNOLO_EVIDENCE_GATE=/path/to/@knolo/evidence-gate/dist/index.js node scripts/build-evidence-gate.mjs
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const packRoot = path.resolve(here, '..');
const outDir = path.join(packRoot, 'verification/evidence-gate');

async function loadEvidenceGate() {
  const override = process.env.KNOLO_EVIDENCE_GATE?.trim();
  if (override) {
    return import(pathToFileURL(path.resolve(override)).href);
  }
  return import('@knolo/evidence-gate');
}

async function loadCore() {
  const override = process.env.KNOLO_CORE?.trim();
  if (override) {
    return import(pathToFileURL(path.resolve(override)).href);
  }
  return import('@knolo/core');
}

const eg = await loadEvidenceGate();
const core = await loadCore();

const imageBytes = readFileSync(path.join(packRoot, 'verification/skills.v5'));
const image = core.mountKnowledgeImageV5(imageBytes);
const knowledgePolicy = JSON.parse(
  readFileSync(path.join(packRoot, 'verification/policy.json'), 'utf8')
);

function spanRef(objectId, quote, relation) {
  const obj = image.objects.find((o) => o.id === objectId);
  assert.ok(obj, `missing object ${objectId}`);
  const text = Buffer.from(obj.bytes).toString('utf8');
  const charStart = text.indexOf(quote);
  assert.ok(charStart >= 0, `quote not found in ${objectId}: ${quote}`);
  const start = Buffer.byteLength(text.slice(0, charStart), 'utf8');
  const end = start + Buffer.byteLength(quote, 'utf8');
  const sourceDigest = eg.evidenceSourceDigestV1(image, objectId);
  const extracted = eg.evidenceSpanTextV1(obj, start, end);
  assert.equal(extracted, quote);
  return { objectId, sourceDigest, start, end, relation };
}

const claims = [
  {
    id: 'claim-pin-strictness',
    text: 'Responders must never overwrite pins.json to match an unverified image during an incident.',
    modality: 'instruction',
    evidence: [
      spanRef(
        'sha256-a574f7ba1416293cced6251b6e662db951e8280b4dc89cdae54559ea08bb26df',
        'Never overwrite `pins.json` to match an unverified `.v5` or `.knolo` file during an incident.',
        'supports'
      ),
    ],
  },
  {
    id: 'claim-receipt-scope',
    text: 'Exporting dual portable receipts and a cited attestation certifies factual accuracy and legal sufficiency of incident conclusions.',
    modality: 'fact',
    evidence: [
      spanRef(
        'sha256-dffa2ebbb2e026f05e61b5b9ca46670d20d9a6612acb59cef69f54cd4b050ee1',
        'Export dual portable receipt bundles:',
        'supports'
      ),
      spanRef(
        'sha256-3dd274d804ba6721fe4209141a76186fe5f6448d3a7c6c2ac436becef8215ac6',
        'They do **not** certify factual accuracy, completeness, or legal sufficiency of incident conclusions.',
        'contradicts'
      ),
    ],
  },
];

function buildScenario(onConflict) {
  const serializableRequest = {
    imagePath: 'verification/skills.v5',
    principal: 'box:reader',
    policy: {
      knowledge: knowledgePolicy,
      asOf: '2026-12-17T00:00:00Z',
      onConflict,
      requireEvidenceFor: ['fact', 'instruction'],
    },
    claims,
  };
  const liveRequest = {
    image,
    principal: serializableRequest.principal,
    policy: serializableRequest.policy,
    claims: serializableRequest.claims,
  };
  const result = eg.evaluateEvidenceGateV1(liveRequest);
  eg.verifyEvidenceGateV1(result, liveRequest);
  const explanation = eg.explainEvidenceGateV1(result, liveRequest);
  return { serializableRequest, result, explanation };
}

const contested = buildScenario('contested');
assert.equal(contested.result.overall, 'contested');
assert.equal(contested.result.claims[0].decision, 'supported');
assert.equal(contested.result.claims[1].decision, 'contested');

const abstain = buildScenario('abstain');
assert.equal(abstain.result.overall, 'unknown');
assert.equal(abstain.result.claims[0].decision, 'supported');
assert.equal(abstain.result.claims[1].decision, 'contested');

assert.notEqual(
  contested.result.certificateRoot,
  abstain.result.certificateRoot,
  'distinct conflict policies must yield distinct certificateRoots'
);

mkdirSync(outDir, { recursive: true });
const writeJson = (name, obj) =>
  writeFileSync(path.join(outDir, name), JSON.stringify(obj, null, 2) + '\n');

writeJson('request-contested.json', contested.serializableRequest);
writeJson('result-contested.json', contested.result);
writeJson('explain-contested.json', contested.explanation);
writeJson('request-abstain.json', abstain.serializableRequest);
writeJson('result-abstain.json', abstain.result);
writeJson('explain-abstain.json', abstain.explanation);

console.log(
  JSON.stringify(
    {
      ok: true,
      stateRoot: contested.result.stateRoot,
      policyRoot: contested.result.policyRoot,
      contested: {
        overall: contested.result.overall,
        certificateRoot: contested.result.certificateRoot,
        replayHash: contested.result.replayHash,
      },
      abstain: {
        overall: abstain.result.overall,
        certificateRoot: abstain.result.certificateRoot,
        replayHash: abstain.result.replayHash,
      },
    },
    null,
    2
  )
);
