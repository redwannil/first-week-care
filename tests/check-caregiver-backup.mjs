import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html=readFileSync(process.argv[2] ?? new URL('../cards/caregiver-backup.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]+?)<\/script>/)[1];
const details=[...html.matchAll(/<details([^>]*)>([\s\S]*?)<\/details>/g)];
assert.equal(details.length,7);
const replyIds=['reply-yes','reply-time','reply-no'];
const replyText=[
  /^我可以接。我會在＿＿月＿＿日＿＿點負責＿＿。[\s\S]*先跟你說。$/,
  /^原本＿＿月＿＿日＿＿點，我沒辦法接＿＿。[\s\S]*改在＿＿月＿＿日＿＿點[\s\S]*待確認[\s\S]*等你回覆再定。$/,
  /^這次＿＿月＿＿日＿＿點的＿＿，我沒辦法接。[\s\S]*請另外找人，不用等我。$/,
];
const reply=html.match(/<section id="handoff-reply"[^>]*>([\s\S]*?)<\/section>/)?.[1];
assert.ok(reply,'missing the recipient side of the handoff');
assert.doesNotMatch(reply,/<(?:form|input|iframe|script)\b|line\.me|mailto:|contenteditable/i);
const choices=[...reply.matchAll(/<details>([\s\S]*?)<\/details>/g)];
assert.equal(choices.length,3);
for(const [i,[,body]] of choices.entries()){
  assert.ok(body.includes('<label for="'+replyIds[i]+'">'));
  const field=body.match(/<textarea id="([^"]+)" rows="\d+" readonly>([^<]+)<\/textarea>/);
  assert.equal(field?.[1],replyIds[i]);
  assert.match(field[2],replyText[i]);
  assert.match(body,/<summary>[^<]+<\/summary>/);
  assert.match(body,/<button type="button" hidden>複製[^<]+<\/button><p role="status"><\/p>/);
}
function simulate(hash, mode, write){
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
    navigator:mode==='missing'?{}:{clipboard:{async writeText(t){if(write)return write(t);if(mode==='denied')throw Error('denied');copied=t;}}}
  });
  return {panels,copied:()=>copied,navigate(h){win.location.hash=h;hashchange();}};
}
assert.match(html,/<details id="rest-shift" open>[\s\S]*?<textarea id="rest"[^>]*readonly>/);
assert.match(html,/<noscript>[^]*?手動選取並複製/);
for(const mode of ['ok','denied','missing']){
  const app=simulate('#rest-shift',mode);
  assert.equal(app.copied(),undefined,'nothing is copied on page load');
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
  // Change choice after copying a reply: a failed copy must select only that reply.
  const receiver=simulate('#handoff-reply',mode);
  assert.equal(receiver.copied(),undefined);
  for(const i of [1,0,2]){
    const choice=receiver.panels[4+i];
    choice.open=true;
    await choice.button.click();
    assert.match(choice.template.value,replyText[i]);
    assert.deepEqual(receiver.panels.filter(p=>p.status.textContent),[choice], 'do not leave a stale confirmation on a different reply');
    if(mode==='ok') assert.match(receiver.copied(),replyText[i]);
    else {
      assert.equal(receiver.copied(),undefined);
      assert.equal(choice.template.selected,true);
    }
    choice.open=false;
  }
  app.navigate('#help-relay');
  assert.equal(app.panels.find(p=>p.id==='help-relay').open,true);
}
// A late failure from a previous choice must not select the wrong message.
let rejectEarlier;
const delayed = simulate('#handoff-reply','ok',text=>text.startsWith('我可以接')
  ? new Promise((resolve,reject)=>{rejectEarlier=reject;}) : Promise.resolve());
const lateClick = delayed.panels[4].button.click();
await delayed.panels[6].button.click();
rejectEarlier(new Error('late rejection'));
await lateClick;
assert.equal(delayed.panels[4].template.focused,undefined);
assert.equal(delayed.panels[4].status.textContent,'');
assert.match(delayed.panels[6].status.textContent,/已複製/);
const initial=simulate('','ok');
assert.equal(initial.panels.find(p=>p.id==='rest-shift').open,false);
initial.navigate('#rest-shift');
assert.equal(initial.panels.find(p=>p.id==='rest-shift').open,true);
console.log('PASS four invitations and three recipient replies: anchor, simulated copy, rejection and missing clipboard');
