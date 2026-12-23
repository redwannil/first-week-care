import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html = readFileSync(process.argv[2] ?? new URL('../cards/care-log.html', import.meta.url), 'utf8');
assert.match(html, /Content-Security-Policy" content="default-src 'none';/, 'page must not be able to send records out');
assert.doesNotMatch(html, /connect-src|<script[^>]+src=/, 'no outbound requests or external scripts');
const core = html.match(/<script id="care-log-core">([\s\S]*?)<\/script>/)[1];
const c = runInNewContext(core + ';({FIELDS, STAGES, LOG, emptyRecord, parseRecord, stageText, fullText})', {});
const same = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

for (const stage of c.STAGES) for (const [, keys] of stage.sections)
  for (const key of keys) assert.ok(key === c.LOG || c.FIELDS[key], 'unknown field ' + key);

const record = c.emptyRecord();
for (const stage of c.STAGES) assert.equal(c.stageText(record, stage.id), '', 'nothing filled, nothing to send');
record.fields = {who: '媽媽', meds: '新藥\n睡前', day: '虛構窗口', ask: '能再示範一次嗎？'};
record.log = [{at: '2026-01-02T03:04:00.000Z', text: '走路要人扶'}];
const home = c.stageText(record, 'home');
assert.match(home, /^照顧紀錄｜媽媽｜剛回到家\n/);
assert.match(home, /新藥\n睡前[\s\S]*走路要人扶[\s\S]*白天窗口：虛構窗口[\s\S]*119/);
assert.doesNotMatch(home, /最想問|夜間/, 'other stages and blanks stay out');
assert.match(c.stageText(record, 'ward'), /新藥/, 'medication carries across stages');
for (const value of ['媽媽', '新藥', '虛構窗口', '能再示範一次嗎？', '走路要人扶']) assert.ok(c.fullText(record).includes(value));

record.draft = '打到一半';
assert.doesNotMatch(c.stageText(record, 'home'), /打到一半/, 'unfinished note is kept but not sent');
same(c.parseRecord(JSON.stringify(record)), JSON.parse(JSON.stringify(record)));
for (const bad of ['', '{', 'null', '[]', '{"version":2,"fields":{},"log":[]}', '{"version":1,"fields":{}}']) assert.equal(c.parseRecord(bad), null);
const cleaned = c.parseRecord('{"version":1,"stage":"x","fields":{"meds":5,"day":"a","zzz":"b"},"log":[{"text":"no time"},null]}');
same(cleaned.fields, {day: 'a'});
same(cleaned.log, []);
assert.equal(cleaned.stage, 'ward');
console.log('PASS care log: no outbound access, carried fields, share text, print text, backup validation');
