// Shared by offline copy tests and live journey checks. This reads blank templates only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source = readFileSync(new URL('../cards/first-week-note.txt', import.meta.url), 'utf8');
export function verifyWeekNote(hub, discharge, handoff, followUp, download = source) {
  assert.equal(download, source, 'download must match the public editable source');
  const card = hub.match(/<section id="week-note"[\s\S]*?<\/section>/)?.[0];
  assert.ok(card, 'missing four-stage note');
  assert.match(card, /<button id="week-copy" type="button" hidden>複製四段空白範本<\/button>/);
  assert.match(card, /<details id="week-preview">[\s\S]*<label for="week-text">長按文字/);
  assert.match(card, /<p id="week-status" role="status">/);
  assert.match(card, /這頁不會替你保存筆記/);
  assert.doesNotMatch(card, /<form\b|<input\b|<iframe\b|<script\b|line\.me/i);
  const note = card.match(/<textarea id="week-text" readonly rows="10">([^<]+)<\/textarea>/)?.[1];
  assert.equal(note + '\n', source, 'read-only text must match TXT');
  const stages = [
    [discharge, 'remote-reply-text', '01｜離院前，請家人代問或自己問\n'],
    [handoff, 'handoff-text', '02｜'],
    [followUp, 'home-note-text', '03｜回診前，記一件在家的變化\n'],
    [followUp, 'after-visit-text', '04｜'],
  ];
  const expected = stages.map(([html, id, title]) => {
    const field = html.match(new RegExp('<textarea id="' + id + '"[^>]*readonly>([^<]+)</textarea>'))?.[1];
    assert.ok(field, 'missing single-card template: ' + id);
    return title + field;
  });
  const groups = note.split('\n\n');
  assert.equal(groups.length, 6);
  assert.deepEqual(groups.slice(1, 5), expected, 'four blanks must match the original cards in order');
  assert.match(groups[0], /待確認[\s\S]*不代替醫囑/);
  assert.match(groups[5], /請勿公開整份筆記[\s\S]*CC BY 4\.0/);
  return note;
}
