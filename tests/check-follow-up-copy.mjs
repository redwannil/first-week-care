import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const file = process.argv[2] ?? new URL('../cards/first-follow-up.html', import.meta.url);
const html = await readFile(file, 'utf8');
const input = html.match(/<textarea id="after-visit-text"([^>]*)>([^<]*)<\/textarea>/);
assert.ok(input && /\breadonly\b/.test(input[1]), 'template field must be read-only');
const value = input[2];
assert.deepEqual(value.split('\n'), [
  '回診後｜照顧交接',
  '醫護這次交代（已確認）：＿＿',
  '下一件事／誰接手／什麼時候：＿＿',
  '還沒問清楚／要找哪個窗口：＿＿',
]);
const handler = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
  .map(match => match[1]).find(code => code.includes('copy-after-visit'));
assert.ok(handler, 'missing the copy handler');
assert.match(html, /<button id="select-after-visit" type="button" hidden>手動選取文字<\/button>/);
for (const mode of ['success', 'denied', 'no-api', 'manual']) {
  let writeCount = 0;
  let output = '';
  let focused = false;
  let selected = false;
  const clicks = {};
  const ids = Object.fromEntries(['status','copy','print','card-controls-fallback','copy-after-visit','select-after-visit','after-visit-text','after-visit-status']
    .map(id => [id,{hidden:true, addEventListener(event, fn) { assert.equal(event, 'click'); clicks[id]=fn; }}]));
  Object.assign(ids['after-visit-text'], {value, focus() {focused=true;}, select() {assert.ok(focused); selected=true;}});
  const navigator = mode === 'no-api' ? {} : {clipboard: {async writeText(text) {
    writeCount++;
    if (mode === 'denied') throw new Error('simulated clipboard rejection');
    output = text;
  }}};
  vm.runInNewContext(handler,{document:{getElementById(id) {assert.ok(ids[id], id); return ids[id];}},navigator});
  assert.equal(ids['copy-after-visit'].hidden,false,'auto copy button is visible with JS');
  assert.equal(ids['select-after-visit'].hidden,false,'manual select button is visible with JS');
  await clicks[mode === 'manual' ? 'select-after-visit' : 'copy-after-visit']();
  if (mode === 'success') {
    assert.equal(output,value);
    assert.equal(selected,false);
    assert.match(ids['after-visit-status'].textContent,/空白交接已複製/);
  } else {
    assert.ok(focused && selected, mode+' must select the whole field');
    assert.equal(output,'');
    assert.equal(ids['after-visit-text'].value,value);
    assert.match(ids['after-visit-status'].textContent,/若文字沒有反白/);
  }
  assert.equal(writeCount,mode === 'manual' || mode === 'no-api' ? 0 : 1);
}
console.log('PASS follow-up copy: success, denied, clipboard unavailable, and manual select');
