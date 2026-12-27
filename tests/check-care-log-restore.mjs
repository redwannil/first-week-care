import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const html = readFileSync(process.argv[2] ?? new URL('../cards/care-log.html', import.meta.url), 'utf8');
const core = html.match(/<script id="care-log-core">([\s\S]*?)<\/script>/)[1];
const ui = html.match(/<script>\s*([\s\S]*?)\/\/ ---- Google Drive/)[1];
// Run the actual local UI handlers, not the Google sign-in or sync code.
function page(storage, options = {}) {
  const handlers = {};
  const nodes = new Map();
  const element = () => ({
    append() {}, replaceChildren() {}, setAttribute() {}, focus() {}, click() {},
    addEventListener() {},
  });
  const getNode = id => {
    if (!nodes.has(id)) nodes.set(id, {...element(), hidden: false, textContent: '', value: '',
      addEventListener(event, fn) { handlers[id + ':' + event] = fn; }});
    return nodes.get(id);
  };
  let file;
  let dirtyCount = 0;
  let confirmCount = 0;
  const c = runInNewContext(core + '\n' + ui + `
    function markDriveChanged() { noteDirty(); }
    function setLink() {}
    function renderDrive() {}
    load(); render();
    ({current: () => JSON.stringify(record), setRecord: raw => {record = parseRecord(raw); return save();},
      render, save})
  `, {
    URLSearchParams, Blob,
    URL: {createObjectURL(blob) {file = blob; return 'blob:synthetic';}, revokeObjectURL() {}},
    setTimeout() {},
    navigator: {userAgent: 'desktop test'},
    document: {getElementById: getNode, createElement: element},
    window: {addEventListener() {}},
    localStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem(key, value) { if (options.failWrite) throw Error('quota'); storage.set(key, value); },
      removeItem: key => storage.delete(key),
    },
    confirm: () => {confirmCount++; return options.confirm ?? true;},
    noteDirty: () => dirtyCount++,
  });
  return {c, status: () => getNode('save-status').textContent, receipt: () => getNode('backup-message').textContent,
    warning: () => getNode('storage-warning').textContent, dirty: () => dirtyCount, confirmations: () => confirmCount,
    async backup() {handlers['backup:click'](); return file && file.text();},
    async restore(file) { await handlers['restore-file:change']({target: {files: [file], value: 'synthetic'}}); }};
}
const key = 'telemed-care-log';
const oldStore = new Map(), newStore = new Map();
const old = page(oldStore);
const fixture = readFileSync(new URL('./fixtures/care-log-fictional.json', import.meta.url), 'utf8');
const synthetic = JSON.parse(fixture);
// Use the exact published sample as an import into a fresh, isolated store.
const sampleStore = new Map(), sample = page(sampleStore);
await sample.restore({text: async () => fixture});
assert.match(sample.receipt(), /已還原並儲存/);
const sampleReload = JSON.parse(page(sampleStore).c.current());
for (const field of ['stage','fields','log','draft']) assert.deepEqual(sampleReload[field], synthetic[field]);
assert.equal(old.c.setRecord(JSON.stringify(synthetic)), true);
const backup = await old.backup();
const fresh = page(newStore);
assert.equal(JSON.parse(fresh.c.current()).fields.who, undefined, 'new origin starts empty');
await fresh.restore({text: async () => backup});
assert.match(fresh.receipt(), /已還原並儲存/);
assert.match(fresh.status(), /已存在這支手機/);
const restarted = page(newStore);
const saved = JSON.parse(restarted.c.current());
for (const field of ['stage','fields','log','draft']) assert.deepEqual(saved[field], synthetic[field]);
const before = newStore.get(key);
assert.notEqual(oldStore, newStore);
assert.equal(JSON.parse(oldStore.get(key)).draft, synthetic.draft);

// Read and parse failures do not replace existing local records or mark Drive dirty.
const bad = page(newStore);
await bad.restore({text: async () => {throw Error('unreadable');}});
assert.match(bad.receipt(), /讀不到備份檔/);
await bad.restore({text: async () => '{'});
assert.match(bad.receipt(), /不是照顧隨身夾的備份/);
assert.equal(newStore.get(key), before);
assert.equal(bad.dirty(), 0);
// A partly damaged file must not import only its surviving pieces or prompt to replace data.
for (const damaged of [
  {...synthetic,fields:[]},
  {...synthetic,fields:{...synthetic.fields,pending:99}},
  {...synthetic,log:[...synthetic.log,{text:'虛構缺少時間'}]},
  {...synthetic,draft:7},
]) {
  await bad.restore({text: async () => JSON.stringify(damaged)});
  assert.match(bad.receipt(), /內容格式有誤.*沒有更動.*保留原檔/);
  assert.equal(newStore.get(key), before);
  assert.equal(bad.dirty(), 0);
  assert.equal(bad.confirmations(), 0);
}
const unreadableStore = new Map([[key,'{broken']]);
const unreadable = page(unreadableStore,{confirm:false});
await unreadable.restore({text: async () => backup});
assert.equal(unreadable.confirmations(), 1, 'unreadable previous record still requires confirmation');
assert.equal(unreadableStore.get(key),'{broken');
assert.equal(unreadable.dirty(),0);
const cancel = page(newStore,{confirm:false});
await cancel.restore({text: async () => backup});
assert.equal(newStore.get(key), before);
assert.equal(cancel.dirty(), 0);

// A failed import leaves the previous record untouched and never reports success.
const failOptions = {failWrite:true};
const failed = page(newStore,failOptions);
const previous = failed.c.current();
const different = JSON.stringify({...synthetic,fields:{who:'另一個虛構人物'}});
await failed.restore({text: async () => different});
assert.equal(failed.c.current(), previous);
assert.equal(newStore.get(key), before);
assert.match(failed.receipt(), /沒有還原.*請保留備份檔/);
assert.match(failed.status(), /沒有自動儲存/);
assert.match(failed.warning(), /儲存失敗/);
assert.equal(failed.dirty(), 0);
failOptions.failWrite = false;
await failed.restore({text: async () => different});
assert.match(failed.receipt(), /已還原並儲存/);
assert.match(failed.status(), /已存在這支手機/);
assert.equal(JSON.parse(newStore.get(key)).fields.who, "另一個虛構人物");
assert.equal(failed.warning(), "");
const emptyFailStore = new Map(), emptyFail = page(emptyFailStore,{failWrite:true});
await emptyFail.restore({text: async () => backup});
assert.equal(emptyFailStore.has(key), false);
assert.match(emptyFail.receipt(), /沒有還原/);
assert.match(emptyFail.status(), /沒有自動儲存/);
emptyFail.c.render();
assert.match(emptyFail.status(), /沒有自動儲存/);
console.log('PASS care log export, isolated storage restore, reload, bad file, cancellation, failed persist and previous record preserved');
