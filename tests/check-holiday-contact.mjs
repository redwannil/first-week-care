// Runs on static public output with an isolated clipboard. No patient information,
// clinic queries, phone calls, or actual device clipboard reads/writes.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const page=readFileSync(process.argv[2] ?? new URL('../cards/handoff-example.html',import.meta.url),'utf8');
const panel=page.match(/<section class="card handoff-copy" id="holiday-contact"[^>]*>([\s\S]*?)<\/section>/)?.[1];
assert.ok(panel);
assert.doesNotMatch(panel,/<(?:form|input|iframe|script)\b|contenteditable|mailto:|tel:|line\.me/);
assert.match(panel,/<label for="holiday-text">/);
assert.match(panel,/<button id="holiday-copy" type="button" hidden>複製假日聯絡小抄<\/button>/);
assert.match(panel,/長按文字全選複製[\s\S]+只私下分享必要資訊/);
const blank=panel.match(/<textarea id="holiday-text"[^>]*readonly>([^<]+)<\/textarea>/)?.[1];
assert.deepEqual(blank?.split('\n'),[
  '假日窗口：＿＿　電話／分機：＿＿',
  '接聽時段：＿＿　沒接通時院方交代的做法：＿＿',
  '門診日期：＿＿　院所／科別：＿＿',
  '確認結果：＿＿　掛號截止：＿＿　報到地點：＿＿',
  '尚待確認的事／誰再問／何時：＿＿',
  '情況緊急時，直接打 119，不用等回電。'
]);
const script=[...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(m=>m[1].includes('getElementById("holiday-copy")'))?.[1];
assert.ok(script);
for (const mode of ['ok','denied','missing']) {
  let calls=0, focused=false, selected=false;
  const field={defaultValue:blank,value:'虛構改動，不可複製',focus(){focused=true;},select(){assert.ok(focused);selected=true;}};
  const button={hidden:true,addEventListener(type,fn){assert.equal(type,'click');this.click=fn;}};
  const status={textContent:''};
  const nodes={'holiday-text':field,'holiday-copy':button,'holiday-status':status};
  const clipboard={async writeText(s){calls++;assert.equal(s,blank);if(mode==='denied')throw Error('blocked');}};
  runInNewContext(script,{document:{getElementById:id=>nodes[id]},navigator:mode==='missing'?{}:{clipboard}});
  assert.equal(button.hidden,false);
  assert.equal(calls,0);
  await button.click();
  assert.equal(calls,mode==='missing'?0:1);
  assert.equal(selected,mode!=='ok');
  assert.match(status.textContent,mode==='ok'?/已複製空白小抄/:/無法自動複製.*長按/);
}
console.log('PASS holiday card: six fixed lines, no-script markup, simulated copy, denial and missing clipboard');
