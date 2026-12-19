import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
const html = readFileSync(process.argv[2] ?? 'cards/first-week-care.html', 'utf8');
const shareUrl = 'https://telemed.tw/tools/first-week-care';
assert.match(html, /<button id="copy" type="button" hidden>複製這頁連結<\/button>/);
assert.match(html, /<div id="fallback"><label for="page-link">[^<]*長按[^<]*<\/label><input id="page-link" readonly value="([^"]+)">/);
assert.equal(html.match(/<input id="page-link" readonly value="([^"]+)">/)[1], shareUrl);
const script = html.match(/<script>\s*"use strict";([\s\S]*?link\.select\(\);[\s\S]*?)<\/script>/)?.[1];
assert.ok(script);
for (const mode of ['ok', 'denied', 'unavailable']) {
  let copied, click; let focused=false, selected=false;
  const copy={hidden:true, addEventListener(type,handler){assert.equal(type,'click');click=handler;}};
  const fallback={hidden:false}, status={textContent:''};
  const link={value:shareUrl,focus(){focused=true;},select(){selected=true;}};
  const nodes={copy,fallback,'page-link':link,status};
  const navigator=mode==='unavailable'?{}:{clipboard:{async writeText(value){if(mode==='denied')throw Error('denied');copied=value;}}};
  runInNewContext(script,{document:{getElementById(id){return nodes[id];}},navigator});
  assert.equal(copy.hidden,false);
  assert.equal(fallback.hidden,true);
  await click();
  assert.equal(copied,mode==='ok'?shareUrl:undefined);
  assert.equal(fallback.hidden,mode==='ok');
  assert.equal(focused,mode!=='ok');
  assert.equal(selected,mode!=='ok');
}
console.log('PASS hub share: no-JS markup, copy and denied/unavailable fallback');
