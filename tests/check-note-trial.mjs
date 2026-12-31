// Check the published instructions against the blank note, never a user's notes.
// Only fictional edits in memory. No clipboard, native app, storage or device access.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const marker = '誰拿空白表（演練）';
const action = '整理空白紙／小安／今晚（演練）';
const label = '下一件事／誰接手／什麼時候：';
const pending = '還待確認：';
const finalHeading = '04｜回診後｜照顧交接';

export function checkNoteTrial(hub, trial, blank) {
  const panel = trial.match(/<section aria-labelledby="note-trial">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(panel, 'missing same-note trial');
  assert.equal(panel.match(/<li>/g)?.length, 3);
  assert.doesNotMatch(panel, /<(?:form|input|textarea|script|iframe)\b/i);
  for (const name of ['複製四段空白範本','看完整範本或手動複製']) {
    assert.ok(hub.includes('>'+name+'<') && panel.includes('「'+name+'」'), 'trial control: '+name);
  }
  for (const phrase of [marker, action, finalHeading, label.slice(0,-1), '01 有記號','04 有新安排',
    '02「回家第一晚」的同名欄位仍是空白','不要回 LINE 或重開網頁','不要附筆記內容、檔案或截圖']) {
    assert.ok(panel.includes(phrase), 'trial instruction: '+phrase);
  }
  const original = blank.trimEnd().split('\n\n');
  assert.equal(original.length,6);
  assert.ok(original[1].includes(pending+'＿＿'));
  assert.ok(original[2].startsWith('02｜回家第一晚｜'));
  assert.ok(original[4].startsWith(finalHeading+'\n'));
  for (const i of [2,4]) assert.ok(original[i].includes(label+'＿＿'));
  assert.equal(blank.split(label).length-1,2);
  assert.ok(!blank.includes(marker) && !blank.includes(action), 'do not prefill blank notes');

  // Catch a naive first-match edit in 02 even though the field label is identical.
  function result(text) {
    const parts = text.split('\n\n');
    if (!parts[1]?.includes(pending+marker)) return 'missing original marker';
    if (parts[2] !== original[2]) return 'edited first night';
    if (!parts[4]?.includes(label+action)) return 'missing follow-up';
    return 'complete';
  }
  const started = original.join('\n\n').replace(pending+'＿＿',pending+marker);
  const last = started.split('\n\n');
  last[4] = last[4].replace(label+'＿＿',label+action);
  const done = last.join('\n\n');
  assert.equal(result(done),'complete');
  assert.equal(result(started),'missing follow-up');
  assert.equal(result(done.replace(marker,'')),'missing original marker');
  assert.equal(result(started.replace(label+'＿＿',label+action)),'edited first night');
  assert.equal(result(done.replace(label+'＿＿',label+action)),'edited first night');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = name => readFileSync(new URL('../cards/'+name, import.meta.url),'utf8');
  checkNoteTrial(file('first-week-care.html'),file('try-first-week.html'),file('first-week-note.txt'));
  console.log('PASS same-note trial instructions and fictional text checks only; no phone test');
}
