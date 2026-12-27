import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html = readFileSync(process.argv[2] ?? new URL('../cards/care-log.html', import.meta.url), 'utf8');
assert.match(html, /Content-Security-Policy" content="default-src 'none';/, 'page starts from no access');
assert.deepEqual(html.match(/connect-src [^;]*/g), ['connect-src https://www.googleapis.com'], 'only Google Drive may be contacted');
assert.doesNotMatch(html, /<script[^>]+src=/, 'no external scripts');
assert.equal(html.match(/googleapis\.com\/auth\/[\w.]+/g).join(), 'googleapis.com/auth/drive.file', 'request only per-file access');
const lineWarning = html.match(/<section[^>]+id="line-warning"[^>]*>([\s\S]+?)<\/section>/)?.[1];
assert.ok(lineWarning, 'LINE warning exists');
assert.match(lineWarning, /外開不會自動帶著這裡的紀錄[\s\S]*已經填過[\s\S]*href="#local-backup"[\s\S]*確認 JSON 已在手機的「檔案／下載」中，再外開[\s\S]*先保留原頁[\s\S]*id="open-external"[\s\S]*有既有紀錄先不要覆蓋/);
assert.match(html, /id="local-backup"[\s\S]*id="backup"[\s\S]*id="restore"/);
const core = html.match(/<script id="care-log-core">([\s\S]*?)<\/script>/)[1];
const c = runInNewContext(core + ';({FIELDS, STAGES, LOG, emptyRecord, parseRecord, stageText, fullText, contentKey, docText, parseAuth, multipart})', {URLSearchParams});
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
// Unknown v1 fields and missing optional metadata stay compatible; damaged known content is rejected.
const cleaned = c.parseRecord('{"version":1,"stage":"x","fields":{"day":"a","zzz":"b"},"log":[]}');
same(cleaned.fields, {day: 'a'});
same(cleaned.log, []);
assert.equal(cleaned.stage, 'ward');
for (const damaged of [
  {...record,fields:[]},
  {...record,fields:{day:"a",meds:5}},
  {...record,log:[...record.log,{text:"no time"}]},
  {...record,log:[null]},
  {...record,draft:42},
]) assert.equal(c.parseRecord(JSON.stringify(damaged)), null, "never silently discard damaged known content");
const other = c.parseRecord(JSON.stringify({...record, stage: 'after', savedAt: '2026-01-03T00:00:00.000Z'}));
assert.equal(c.contentKey(record), c.contentKey(other), 'time and stage are not content');
other.fields.meds = '不同';
assert.notEqual(c.contentKey(record), c.contentKey(other));
assert.match(c.docText(record), /請不要直接修改[\s\S]*新藥[\s\S]*走路要人扶/);

const scope = 'https://www.googleapis.com/auth/drive.file';
assert.equal(c.parseAuth('', 's'), null);
assert.equal(c.parseAuth('#privacy', 's'), null);
same(c.parseAuth(`#access_token=t&expires_in=3599&scope=${encodeURIComponent(scope)}&state=s`, 's'), {token: 't', seconds: 3599});
assert.equal(c.parseAuth(`#access_token=t&scope=${scope}&state=x`, 's').error, 'state');
assert.equal(c.parseAuth(`#access_token=t&scope=${scope}&state=s`, null).error, 'state');
assert.equal(c.parseAuth('#access_token=t&scope=openid&state=s', 's').error, 'scope');
assert.equal(c.parseAuth('#error=access_denied&state=s', 's').error, 'access_denied');
assert.equal(c.multipart({name: 'a'}, 'text/plain', '內容', 'b'),
  '--b\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n{"name":"a"}\r\n--b\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n內容\r\n--b--\r\n');
console.log('PASS care log: Drive-only access, sign-in checks, carried fields, share text, print text, backup validation');
