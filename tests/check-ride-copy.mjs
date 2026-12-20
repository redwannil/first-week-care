import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html = readFileSync(process.argv[2] || new URL('../cards/discharge-ride.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]+?)<\/script>/)[1];
const el = () => ({hidden:true, parentElement:{hidden:true}, addEventListener(_type, fn) {this.click = fn;}, focus(){this.focused=true;}, select(){this.selected=true;}});
const ids = ['ride-note','pickup-pending','pickup-confirmed'];
for (const mode of ['ok','denied','missing']) {
  const nodes = Object.fromEntries([...ids,'status','copy','controls','print','pickup-pending-status','pickup-confirmed-status'].map(id=>[id,el()]));
  for (const id of ids) nodes[id].value = html.match(new RegExp('<textarea id="'+id+'"[^>]*readonly>([^<]+)</textarea>'))[1];
  const buttons = ids.slice(1).map(copyFor=>({...el(),dataset:{copyFor}}));
  let saved = '', printed = 0;
  const navigator = mode === 'missing' ? {} : {clipboard:{async writeText(t){if(mode==='denied') throw Error(); saved=t;}}};
  vm.runInNewContext(script,{navigator,window:{print(){printed++;}},document:{getElementById:id=>nodes[id],querySelectorAll:()=>buttons}});
  for (const [i,id] of ids.entries()) {
    const btn = i ? buttons[i-1] : nodes.copy;
    const status = nodes[i ? id+'-status' : 'status'];
    assert.equal(i ? btn.parentElement.hidden : nodes.controls.hidden,false);
    await btn.click();
    if(mode==='ok') {assert.equal(saved,nodes[id].value); assert.match(status.textContent,/已複製/);}
    else {assert.ok(nodes[id].focused && nodes[id].selected);assert.match(status.textContent,/全選/);}
  }
  assert.equal(nodes['ride-note'].value.split('\n').length,7);
  nodes.print.click();
  assert.equal(printed,1);
}
console.log('PASS three pickup copy targets, denied/missing clipboard fallback, and print handler');
