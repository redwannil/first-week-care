import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html=readFileSync(process.argv[2] || new URL('../cards/discharge-60.html',import.meta.url),'utf8');
const text=html.match(/<textarea id="remote-reply-text"[^>]*readonly>([^<]+)<\/textarea>/)[1];
assert.deepEqual(text.split('\n'), ['代問的問題：＿＿','醫護已確認：＿＿','還待確認：＿＿','誰再詢問／何時：＿＿']);
const script=html.match(/<script>[\s\S]*?(const remoteReply =[\s\S]*?remoteReplyCopy.hidden = false;)\s*<\/script>/)[1];
for (const mode of ['success','denied','unavailable']) {
  let copied, clicked, focused=false, selected=false;
  const area={value:text,focus(){focused=true;},select(){selected=true;}};
  const button={hidden:true,addEventListener(event,fn){assert.equal(event,'click');clicked=fn;}};
  const status={textContent:''};
  const nodes={'remote-reply-text':area,'remote-reply-copy':button,'remote-reply-status':status};
  const navigator=mode==='unavailable'?{}:{clipboard:{async writeText(value){if(mode==='denied')throw Error();copied=value;}}};
  runInNewContext(script,{navigator,document:{getElementById:id=>nodes[id]}});
  assert.equal(button.hidden,false);
  await clicked();
  if(mode==='success'){assert.equal(copied,text);assert.match(status.textContent,/已複製/);}
  else {assert.ok(focused&&selected);assert.match(status.textContent,/手動選取/);}
}
console.log('PASS remote reply copy, denied and unavailable clipboard fallback');
