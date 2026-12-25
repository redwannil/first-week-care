import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const html = readFileSync(process.argv[2] ?? new URL('../cards/care-log.html', import.meta.url), 'utf8');
const core = html.match(/<script id="care-log-core">([\s\S]*?)<\/script>/)[1];
const renderDrive = html.match(/function renderDrive\(message\) \{[\s\S]*?\n\}(?=\nfunction signIn)/)[0];
const syncDrive = html.match(/async function syncDrive\(\) \{[\s\S]*?\n\}(?=\n\$\("drive-connect"\))/)[0];
// Synthetic in-memory browser and Drive responses only; no Google credentials or requests.
const prior = {version:1,stage:'ward',fields:{pending:'本機虛構'},log:[],draft:'',savedAt:'2026-01-01T00:00:00Z'};
const remote = {...prior,stage:'home',fields:{pending:'雲端虛構'}};
function scenario({failLocal=false,docError=0,answer='drive',dataError=0}={}) {
  let saved = JSON.stringify(prior);
  let link = {dataId:'json-id',rev:'old-rev',docId:'doc-id',docUrl:'https://example.invalid/fictional-doc',dirty:true};
  let token = 'synthetic';
  let remoteRev = 'remote-rev', remoteBody = JSON.stringify(remote), failDoc = docError, revision = 0;
  const nodes = new Map(), writes = [];
  const ctx = runInNewContext(core + '\n' + renderDrive + '\n' + syncDrive + '\n' + `
    let record = parseRecord(initial);
    let blocked = false, writeFailed = false, changes = 0, syncing = false, syncTimer;
    const GOOGLE_CLIENT_ID = 'synthetic', IN_LINE = false, DRIVE = 'mock:', TOKEN_KEY = 'token';
    const store = {save: persist};
    const warn = message => { $('storage-warning').textContent = message; };
    const showStatus = () => {};
    const render = () => {};
    class DriveError extends Error { constructor(status) { super('Drive ' + status); this.status = status; } }
    ({syncDrive, renderDrive, current:()=>JSON.stringify(record)})
  `, {
    initial:saved, URLSearchParams,
    $:id=>{ if(!nodes.has(id)) nodes.set(id,{}); return nodes.get(id); },
    getLink:()=>link ? structuredClone(link) : null,
    setLink:l=>{link=l ? structuredClone(l) : null;}, getToken:()=>token,
    clearTimeout(){},setTimeout(){},
    sessionStorage:{removeItem(){token=null;}},
    persist:r=>{if(failLocal) throw Error('synthetic local quota'); saved=JSON.stringify(r);},
    choose:async()=>answer,
    drive:async url=> url.endsWith('alt=media') ? {text:async()=>remoteBody} :
      {json:async()=>({id:'json-id',headRevisionId:remoteRev,trashed:false})},
    put:async(id,meta,type,body)=>{
      const kind=meta.appProperties.careLog;
      writes.push({id,kind,body});
      if(kind==='data') {
        if(dataError) throw Object.assign(Error('synthetic data'),{status:dataError});
        remoteBody=body;remoteRev='new-rev-'+ ++revision;
        return {id:'json-id',headRevisionId:remoteRev};
      }
      if(failDoc) throw Object.assign(Error('synthetic doc'),{status:failDoc});
      return {id:'doc-id',webViewLink:'https://example.invalid/fictional-doc'};
    }
  });
  return {ctx,writes,link:()=>link,saved:()=>JSON.parse(saved),receipt:()=>nodes.get('drive-status')?.textContent,
    clearDocFailure:()=>{failDoc=0;}, token:()=>token};
}
const success=scenario(); await success.ctx.syncDrive();
assert.equal(success.saved().fields.pending,'雲端虛構');
assert.deepEqual(success.writes.map(x=>x.kind),['data','doc']);
assert.equal(success.link().dirty,false);
assert.match(success.receipt(),/已存到 Google Drive/);
const cancel=scenario({answer:''}); await cancel.ctx.syncDrive();
assert.deepEqual(cancel.saved(),prior);
assert.equal(cancel.writes.length,0);
assert.match(cancel.receipt(),/兩邊都沒有更動/);
const blocked=scenario({failLocal:true}); await blocked.ctx.syncDrive();
assert.deepEqual(blocked.saved(),prior);
assert.equal(JSON.parse(blocked.ctx.current()).fields.pending,'本機虛構');
assert.equal(blocked.writes.length,0);
assert.equal(blocked.link().rev,'old-rev');
assert.match(blocked.receipt(),/無法儲存到這個瀏覽器/);
assert.doesNotMatch(blocked.receipt(),/確認網路/);
for (const status of [404,401,503]) {
  const partial=scenario({docError:status}); await partial.ctx.syncDrive();
  assert.deepEqual(partial.writes.map(x=>x.kind),['data','doc']);
  assert.equal(partial.link()?.dataId,'json-id');
  assert.equal(partial.link()?.rev,'new-rev-1');
  assert.equal(partial.link()?.dirty,true);
  assert.equal(partial.link()?.docPending,true);
  assert.match(partial.receipt(),/還原資料已存到 Google Drive[\s\S]*閱讀文件/);
  if(status===401) assert.equal(partial.token(),null);
  if(status===404) { assert.equal(partial.link().docId,'doc-id'); assert.equal(partial.link().docUrl,null); }
  partial.ctx.renderDrive();
  assert.match(partial.receipt(),/上次的還原資料已存[\s\S]*閱讀文件尚未更新/);
  if(status===503) {
    partial.clearDocFailure(); await partial.ctx.syncDrive();
    assert.equal(partial.link().dirty,false);
    assert.equal(partial.link().docPending,false);
  }
}
const noBackup=scenario({dataError:503}); await noBackup.ctx.syncDrive();
assert.equal(noBackup.writes.length,1);
assert.equal(noBackup.link().rev,'old-rev');
assert.doesNotMatch(noBackup.receipt(),/還原資料已存到 Google Drive/);
console.log('PASS synthetic Drive sync: success, cancel, local write failure, JSON-only success (404/401/503), retry and failed JSON');
