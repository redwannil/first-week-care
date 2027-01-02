import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

for (const path of process.argv.slice(2).length ? process.argv.slice(2) : ['cards/discharge-60.html','cards/first-follow-up.html']) {
  const html=readFileSync(path,'utf8');
  assert.match(html,/<button class="primary" id="copy" type="button" hidden>/);
  assert.match(html,/<button id="print" type="button" hidden>/);
  assert.match(html,/<p id="card-controls-fallback" class="foot screen-only">[^<]*瀏覽器選單選「列印」/);
  assert.match(html,/@media print\{[^}]*\}[^\n]*\.screen-only\{display:none!important\}/);
  const script=html.match(/<script>\s*"use strict";([\s\S]*?document\.getElementById\("card-controls-fallback"\)\.hidden = true;)/)?.[1];
  assert.ok(script);
  let copied, printed=false;
  const handlers={}, status={};
  const control = id=>({hidden:true,addEventListener(type,fn){assert.equal(type,'click');handlers[id]=fn;}});
  const nodes={copy:control('copy'),print:control('print'),'card-controls-fallback':{hidden:false},status,'manual-copy':{}};
  const list=html.match(/<ol class="questions">([\s\S]*?)<\/ol>/)?.[1];
  assert.ok(list);
  const questions=[...list.matchAll(/<h2>([^<]+)<\/h2><p class="q">([^<]+)<\/p>/g)];
  const urgent=html.match(/<p class="urgent" id="urgent">([^<]+)<\/p>/)?.[1];
  if(path.endsWith('discharge-60.html')){
    assert.equal(questions.length,5);
    assert.ok(questions.some(([,h])=>h==='用藥'));
    assert.match(urgent,/119/);
    nodes.urgent={textContent:urgent};
  } else assert.equal(questions.length,4);
  runInNewContext(script,{
    document:{getElementById:id=>nodes[id],querySelectorAll:()=>questions.map(([,heading,body])=>({querySelector:s=>({textContent:s==='h2'?heading:body})}))},
    window:{print(){printed=true;}},navigator:{clipboard:{async writeText(t){copied=t;}}},
  });
  assert.equal(nodes.copy.hidden,false);
  assert.equal(nodes.print.hidden,false);
  assert.equal(nodes['card-controls-fallback'].hidden,true);
  handlers.print();
  assert.equal(printed,true);
  await handlers.copy();
  assert.deepEqual(copied.split('\n').slice(1),questions.map(([,h,q],i)=>`${i+1}. ${h}：${q}`).concat(urgent??[]));
}
console.log('PASS two cards: no-script instructions, all copy prompts, medication and 119 and print handler');
