import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(process.argv[2] ?? new URL('../cards/caregiver-backup.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]+?)<\/script>/)[1];
const details=[...html.matchAll(/<details([^>]*)>([\s\S]*?)<\/details>/g)];
assert.equal(details.length,4);
function simulate(hash, mode){
  let copied, hashchange;
  const panels=details.map(([,attrs,body])=>{
    const id=attrs.match(/id="([^"]+)"/)?.[1];
    const value=body.match(/<textarea[^>]*readonly>([\s\S]+?)<\/textarea>/)[1];
    const template={value,focus(){this.focused=true;},select(){this.selected=true;}};
    const status={textContent:''};
    const button={hidden:true,addEventListener(type,fn){assert.equal(type,'click');this.click=fn;}};
    return {id,open:attrs.includes('open'),template,status,button,querySelector(sel){
      return {'textarea':template,'[role=status]':status,'button':button}[sel];
    }};
  });
  const win={location:{hash},addEventListener(t,f){assert.equal(t,'hashchange');hashchange=f;}};
  runInNewContext(script,{
    document:{getElementById:id=>panels.find(p=>p.id===id),querySelectorAll:()=>panels},
    window:win,
    navigator:mode==='missing'?{}:{clipboard:{async writeText(t){if(mode==='denied')throw Error('denied');copied=t;}}}
  });
  return {panels,copied:()=>copied,navigate(h){win.location.hash=h;hashchange();}};
}
assert.match(html,/<details id="rest-shift" open>[\s\S]*?<textarea id="rest"[^>]*readonly>/);
assert.match(html,/<noscript>[^]*?手動選取並複製/);
for(const mode of ['ok','denied','missing']){
  const app=simulate('#rest-shift',mode);
  assert.equal(app.panels.find(p=>p.id==='rest-shift').open,true);
  assert.equal(app.panels.find(p=>p.id==='help-relay').open,false);
  for(const p of app.panels){
    assert.equal(p.button.hidden,false);
    await p.button.click();
    if(mode==='ok'){
      assert.equal(app.copied(),p.template.value);
      assert.match(p.status.textContent,/已複製/);
    }else{
      assert.equal(p.template.focused,true);
      assert.equal(p.template.selected,true);
      assert.match(p.status.textContent,/無法自動複製/);
    }
  }
  app.navigate('#help-relay');
  assert.equal(app.panels.find(p=>p.id==='help-relay').open,true);
}
const initial=simulate('','ok');
assert.equal(initial.panels.find(p=>p.id==='rest-shift').open,false);
initial.navigate('#rest-shift');
assert.equal(initial.panels.find(p=>p.id==='rest-shift').open,true);
console.log('PASS four caregiver invitation templates: anchor, simulated copy, rejection and missing clipboard');
