import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const file = process.argv[2] ?? new URL('../cards/handoff-example.html', import.meta.url);
const page = await readFile(file, 'utf8');
const field = page.match(/<textarea id="handoff-text"[^>]*readonly>([^<]+)<\/textarea>/)?.[1];
assert.deepEqual(field?.split('\n'), [
  '回家第一晚｜照顧交接', '已完成：＿＿', '下一件事／誰接手／什麼時候：＿＿',
  '下一次用藥（照出院說明或藥袋）／何時：＿＿', '還要向醫護確認：＿＿',
  '何時聯絡院方（依出院說明）：＿＿', '情況緊急時，直接打 119，不用先找窗口。', '白天窗口／電話：＿＿', '夜間或假日窗口／電話：＿＿',
]);
const script = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('getElementById("select-handoff")'))?.[1];
assert.ok(script);
assert.match(page, /<button id="select-handoff" type="button" hidden>手動選取文字<\/button>/);
for (const mode of ['success', 'denied', 'no-api', 'manual']) {
  let focused = false, selected = false, attempts = 0, copied = '';
  const control = () => ({hidden:true, addEventListener(event, callback) { assert.equal(event,'click'); this.click=callback; }});
  const ids = {'handoff-text':{value:field,focus(){focused=true;},select(){assert.ok(focused);selected=true;}},
    'copy-button':control(),'select-handoff':control(),'copy-status':{}};
  const clipboard = {async writeText(value){attempts++;if(mode==='denied')throw Error('simulated denial');copied=value;}};
  vm.runInNewContext(script,{document:{getElementById(id){assert.ok(ids[id],id);return ids[id];}},
    navigator:mode==='no-api'?{}:{clipboard}});
  assert.equal(ids['copy-button'].hidden,false);
  assert.equal(ids['select-handoff'].hidden,false);
  await ids[mode==='manual'?'select-handoff':'copy-button'].click();
  assert.equal(attempts,mode==='success'||mode==='denied'?1:0);
  assert.equal(selected,mode!=='success');
  assert.equal(copied,mode==='success'?field:'');
  assert.match(ids['copy-status'].textContent,mode==='success'?/已複製/:/若文字沒有反白/);
}
console.log('PASS first-night copy: exact nine lines, success, denied, no API, explicit selection');
