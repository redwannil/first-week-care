import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(process.argv[2] ?? 'cards/first-follow-up.html', 'utf8');
const code = html.match(/<script id="home-note-copy-script">([\s\S]*?)<\/script>/)?.[1];
const value = html.match(/<textarea id="home-note-text"[^>]*readonly>([^<]+)<\/textarea>/)?.[1];
assert.ok(code);
assert.equal(value, '大約什麼時候：＿＿\n我看到的變化：＿＿\n回診最想問：＿＿');
assert.match(html, /<div class="home-note screen-only" id="home-note">[\s\S]*?<button id="copy-home-note" type="button" hidden>複製三行觀察範本<\/button>/);
for (const mode of ['success', 'denied', 'missing']) {
  let click, copied, focus = false, selected = false;
  const button = { hidden: true, addEventListener(type, fn) { assert.equal(type, 'click'); click = fn; } };
  const area = { value, focus() { focus = true; }, select() { selected = true; } };
  const status = { textContent: '' };
  const elements = { 'copy-home-note': button, 'home-note-text': area, 'home-note-status': status };
  const navigator = mode === 'missing' ? {} : { clipboard: { async writeText(text) {
    if (mode === 'denied') throw Error('denied');
    copied = text;
  } } };
  runInNewContext(code, { document: { getElementById: id => elements[id] }, navigator });
  assert.equal(button.hidden, false);
  await click();
  assert.equal(copied, mode === 'success' ? value : undefined);
  assert.equal(focus, mode !== 'success');
  assert.equal(selected, mode !== 'success');
  assert.match(status.textContent, mode === 'success' ? /已複製三行/ : /手動複製/);
}
console.log('PASS home note: exact three lines, clipboard success, denied and missing');
