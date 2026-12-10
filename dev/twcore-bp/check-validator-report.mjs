import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const path = process.argv[2];
if (!path) throw new Error('Usage: node dev/twcore-bp/check-validator-report.mjs bp-report.json');

const report = JSON.parse(readFileSync(path, 'utf8'));
assert.equal(report.resourceType, 'Bundle', 'expected the two-fixture Validator Bundle');
const outcomes = report.entry?.map(x => x.resource) || [];
assert.equal(outcomes.length, 2, 'expected two outcomes in the documented input order');
for (const outcome of outcomes) {
  assert.equal(outcome?.resourceType, 'OperationOutcome');
  assert.ok(Array.isArray(outcome.issue));
}
const errors = outcome => outcome.issue.filter(i => ['error', 'fatal'].includes(i.severity));
const ok = errors(outcomes[0]);
const missing = errors(outcomes[1]);
assert.equal(ok.length, 0, 'the complete fixture must have no error/fatal issues');
const profile = 'https://twcore.mohw.gov.tw/ig/twcore/StructureDefinition/Observation-bloodPressure-twcore|1.0.0';
assert.ok(missing.some(i => {
  const detail = i.details?.text ?? i.diagnostics ?? '';
  return detail.includes('Observation.component:DiastolicBP') && detail.includes(profile);
}), 'the negative fixture must specifically fail the TW Core diastolic slice');
console.log('PASS complete.json: no error/fatal issues');
console.log('EXPECTED REJECTION missing-diastolic.json: TW Core DiastolicBP slice missing');
