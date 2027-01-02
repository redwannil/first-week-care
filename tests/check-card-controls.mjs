import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

for (const path of process.argv.slice(2).length ? process.argv.slice(2) : ['cards/discharge-60.html','cards/first-follow-up.html']) {
  const html=readFileSync(path,'utf8');
  assert.match(html,/<button class="primary" id="copy" type="button" hidden>/);
  assert.match(html,/<button id="print" type="button" hidden>/);
  const fallback=html.match(/<p id="card-controls-fallback" class="foot screen-only">([\s\S]*?)<\/p>/)?.[1];
  assert.match(fallback,/瀏覽器選單選「列印」/);
  assert.match(html,/@media print\{[^}]*\}[^\n]*\.screen-only\{display:none!important\}/);
  const script=html.match(/<script>\s*"use strict";([\s\S]*?document\.getElementById\("card-controls-fallback"\)\.hidden = true;)/)?.[1];
  assert.ok(script);
  let copied, printed=false, denied=false;
  const handlers={}, status={};
  const control = id=>({hidden:true,addEventListener(type,fn){assert.equal(type,'click');handlers[id]=fn;}});
  const nodes={copy:control('copy'),print:control('print'),'card-controls-fallback':{hidden:false},status,'manual-copy':{hidden:false,open:false}};
  const list=html.match(/<ol class="questions">([\s\S]*?)<\/ol>/)?.[1];
  assert.ok(list);
  const questions=[...list.matchAll(/<h2>([^<]+)<\/h2><p class="q">([^<]+)<\/p>/g)];
  const urgent=html.match(/<p class="urgent" id="urgent">([^<]+)<\/p>/)?.[1];
  if(path.endsWith('discharge-60.html')){
    assert.equal(questions.length,5);
    assert.ok(questions.some(([,h])=>h==='用藥'));
    assert.match(urgent,/119/);
    nodes.urgent={textContent:urgent};
    assert.match(fallback, /<a href="#all-questions">五題總覽<\/a>[\s\S]*手動複製全部五題/);
    assert.equal([...html.matchAll(/\bid="all-questions"/g)].length,1);
    const manual=html.match(/<details id="manual-copy" class="screen-only">([\s\S]*?)<\/details>/)?.[1];
    assert.match(manual, /<summary>手動複製全部五題<\/summary>/);
    assert.match(manual, /<label for="copy-text">[^<]*全選[^<]*119/);
    const initial=manual.match(/<textarea id="copy-text" readonly rows="7">([^<]+)<\/textarea>/)?.[1];
    const fullText=['出院前 60 秒', ...questions.map(([,h,q],i)=>`${i+1}. ${h}：${q}`),urgent].join('\n');
    assert.equal(initial,fullText,'no-script manual text must contain all prompts and the urgent reminder');
    nodes['copy-text']={defaultValue:initial,value:initial,focus(){this.focused=true;},select(){this.selected=true;}};
  } else assert.equal(questions.length,4);
  const clipboard={async writeText(t){if(denied) throw Error('denied');copied=t;}};
  const navigator={clipboard};
  runInNewContext(script,{
    document:{getElementById:id=>nodes[id],querySelectorAll:()=>questions.map(([,heading,body])=>({querySelector:s=>({textContent:s==='h2'?heading:body})}))},
    window:{print(){printed=true;}},navigator,
  });
  assert.equal(nodes.copy.hidden,false);
  assert.equal(nodes.print.hidden,false);
  assert.equal(nodes['card-controls-fallback'].hidden,true);
  if (nodes.urgent) assert.equal(nodes['manual-copy'].hidden,false);
  handlers.print();
  assert.equal(printed,true);
  await handlers.copy();
  assert.deepEqual(copied.split('\n').slice(1),questions.map(([,h,q],i)=>`${i+1}. ${h}：${q}`).concat(urgent??[]));
  if (nodes.urgent) {
    const field=nodes['copy-text'], panel=nodes['manual-copy'];
    assert.equal(copied,field.defaultValue);
    assert.equal(panel.hidden,false);
    assert.match(status.textContent,/若貼上後是空白/);
    for (const scenario of ['denied','unavailable']) {
      field.value='';
      field.focused=field.selected=panel.open=false;
      denied=scenario==='denied';
      navigator.clipboard=denied ? clipboard : undefined;
      await handlers.copy();
      assert.equal(panel.hidden,false);
      assert.equal(panel.open,true);
      assert.ok(field.focused && field.selected);
      assert.equal(field.value,copied);
      denied=false;
      navigator.clipboard=clipboard;
      await handlers.copy();
      assert.equal(panel.hidden,false);
      assert.equal(panel.open,false);
    }
  }
}
console.log('PASS card controls: no-script text, all prompts, 119, clipboard failure/retry and print handler');
