import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const file = process.argv[2];
if (!file) throw new Error('Usage: node dev/twcore-bp/check-absence-report.mjs absence-report.json');
const report = JSON.parse(readFileSync(file, 'utf8'));
assert.equal(report.resourceType, 'Bundle');
const outcomes = report.entry?.map(entry => entry.resource) ?? [];
assert.equal(outcomes.length, 4, 'use the four inputs in the documented order');
const errors = outcomes.map(outcome => {
  assert.equal(outcome?.resourceType, 'OperationOutcome');
  assert.ok(Array.isArray(outcome.issue));
  return outcome.issue.filter(issue => ['error', 'fatal'].includes(issue.severity));
});
const detail = issue => issue.details?.text ?? issue.diagnostics ?? '';
const profile = 'https://twcore.mohw.gov.tw/ig/twcore/StructureDefinition/Observation-bloodPressure-twcore|1.0.0';
assert.equal(errors[0].length, 0, 'the complete control must have no errors');
assert.ok(errors[1].some(issue => detail(issue).includes('DiastolicBP') && detail(issue).includes(profile)),
  'the dropped component must fail the TW Core DiastolicBP rule');
assert.ok(errors[2].some(issue => detail(issue).includes('vs-3') && issue.expression?.includes('Observation.component[1]')),
  'the code-only diastolic component must fail vs-3');
assert.equal(errors[3].length, 0, 'the explained absence must have no errors');
console.log('PASS controls and diastolic absence cases');
