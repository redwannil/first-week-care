import { checkNoteTrial } from './check-note-trial.mjs';
import assert from 'node:assert/strict';
import { verifyWeekNote } from './week-note.mjs';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';

const paths = {
  hub: '/tools/first-week-care',
  discharge: '/tools/discharge-60',
  ride: '/tools/discharge-ride',
  handoff: '/tools/handoff-example',
  followUp: '/tools/first-follow-up',
  trial: '/tools/try-first-week',
  backup: '/tools/caregiver-backup',
  pdf: '/tools/first-night-handoff.pdf',
  guide: '/tools/first-week-guide.pdf',
  share: '/assets/first-week-share-v1.jpg',
};
const absolute = (value, base) => new URL(value, base);

export async function verifyJourney(base = 'https://telemed.tw/', fetcher = fetch) {
  const origin = new URL(base).origin;
  const read = async (path, type) => {
    const target = absolute(path, origin);
    assert.equal(target.origin, origin, 'only check the selected Site');
    const r = await fetcher(target.href, {method: 'GET', redirect: 'error', signal: AbortSignal.timeout(12_000)});
    assert.equal(r.status, 200, target.pathname + ' must return HTTP 200');
    const actualType = r.headers.get('content-type')?.split(';')[0];
    assert.equal(actualType, type, target.pathname + ' Content-Type');
    return type === 'text/html' ? r.text() : Buffer.from(await r.arrayBuffer());
  };
  const [hub, discharge, ride, handoff, followUp, trial, backup, pdf, guide] = await Promise.all([
    read(paths.hub, 'text/html'), read(paths.discharge, 'text/html'), read(paths.ride, 'text/html'),
    read(paths.handoff, 'text/html'), read(paths.followUp, 'text/html'),
    read(paths.trial, 'text/html'), read(paths.backup, 'text/html'),
    read(paths.pdf, 'application/pdf'),
    read(paths.guide, 'application/pdf'),
  ]);
  function hasLink(html, pagePath, wanted) {
    const found = [...html.matchAll(/<a\b[^>]*?\shref="([^"]+)"/gi)]
      .some(m => absolute(m[1], absolute(pagePath, origin)).href === absolute(wanted, origin).href);
    assert.ok(found, pagePath + ' missing link to ' + wanted);
  }
  function hasId(html, id) {
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]);
    assert.equal(ids.filter(v => v === id).length, 1, 'expected one #' + id);
  }
  hasLink(hub, paths.hub, paths.discharge);
  // Each large-print question is the original list item, not a second copy.
  hasLink(hub, paths.hub, paths.discharge + '#ask-1');
  hasId(discharge, 'all-questions');
  hasId(discharge, 'offline-questions');
  const offlinePath = '/tools/discharge-cards.pdf';
  const offline = discharge.match(/<div class="screen-only" id="offline-questions">([\s\S]+?)<\/div>/)?.[1];
  assert.ok(offline, 'offline cards must not add a second print layout');
  hasLink(hub, paths.hub, offlinePath);
  hasLink(offline, paths.discharge, offlinePath);
  assert.match(offline, /download="discharge-cards.pdf"[\s\S]*先存到手機[\s\S]*直接翻頁[\s\S]*列印這個網頁/);
  const deck = await read(offlinePath, 'application/pdf');
  assert.ok(deck.equals(readFileSync(new URL('../print/discharge-cards.pdf', import.meta.url))),
    'offline question cards differ from the public PDF');
  const fallback = discharge.match(/<p id="card-controls-fallback" class="foot screen-only">([\s\S]*?)<\/p>/)?.[1];
  assert.ok(fallback, 'instructions must be visible without JavaScript');
  hasLink(fallback, paths.discharge, paths.discharge + '#all-questions');
  const manualCard = discharge.match(/<details id="manual-copy" class="screen-only">[\s\S]*?<\/details>/)?.[0];
  assert.ok(manualCard && readFileSync(new URL('../cards/discharge-60.html', import.meta.url), 'utf8').includes(manualCard),
    'the no-script text must match the open-source discharge card');
  hasId(discharge, 'handoff-title');
  assert.match(discharge, /class="ask-start screen-only" href="#ask-1">大字逐題看/);
  const list = discharge.match(/<ol class="questions">([\s\S]*?)<\/ol>/)?.[1];
  const prompts = [...list.matchAll(/<li id="ask-(\d+)" tabindex="-1">([\s\S]*?)<\/li>/g)];
  const names = ['離院前', '回家第一晚', '用藥', '遇到問題時', '只有我一個人時'];
  assert.equal(prompts.length, names.length);
  for (const [i, [, index, item]] of prompts.entries()) {
    const n = i + 1;
    assert.equal(Number(index), n);
    hasId(discharge, 'ask-' + n);
    assert.ok(item.includes('aria-label="放大第 ' + n + ' 題：' + names[i] + '"'));
    assert.ok(item.includes('第 ' + n + ' 題／共 5 題'));
    assert.ok(item.includes('<h2>' + names[i] + '</h2><p class="q">'));
    assert.ok(item.includes('<div class="notes" aria-hidden="true"><span></span><span></span></div>'));
    hasLink(item, paths.discharge, paths.discharge + '#ask-' + n);
    const nav = item.match(/<nav class="ask-nav screen-only"[^>]*>(.*?)<\/nav>/)?.[1];
    assert.ok(nav);
    const expected = [['#all-questions', '看全部']];
    if (n > 1) expected.unshift(['#ask-' + (n - 1), '上一題']);
    expected.push(n < 5 ? ['#ask-' + (n + 1), '下一題'] : ['#handoff-title', '接著看交接']);
    assert.deepEqual([...nav.matchAll(/<a href="([^"]+)">([^<]+)<\/a>/g)].map(m => m.slice(1)), expected);
  }
  const screenRules = discharge.match(/@media screen\{([\s\S]*?)\n\}/)?.[1];
  assert.match(screenRules, /\.questions>li:target \.q\{[^}]*font-size:clamp\(1\.65rem/);
  assert.match(screenRules, /\.questions:has\(>li:target\)>li:not\(:target\)\{display:none\}/);
  assert.doesNotMatch(discharge.split('@media print').at(-1).split('</style>')[0], /:target/);
  assert.match(discharge, /<p class="urgent" id="urgent">[^<]*119/);
  hasLink(hub, paths.hub, paths.discharge + "#remote-questions");
  hasLink(hub, paths.hub, paths.followUp);
  hasLink(hub, paths.hub, paths.followUp + '#home-note');
  hasLink(hub, paths.hub, paths.handoff + '#copy-handoff');
  hasLink(hub, paths.hub, paths.followUp + '#after-visit');
  hasLink(hub, paths.hub, paths.trial);
  hasLink(hub, paths.hub, paths.guide);
  hasId(hub, 'week-note');
  hasLink(hub, paths.hub, paths.hub + '#week-note');
  const weekPath = '/tools/first-week-note.txt';
  hasLink(hub, paths.hub, weekPath);
  const weekDownload = await read(weekPath, 'text/plain');
  verifyWeekNote(hub, discharge, handoff, followUp, weekDownload.toString('utf8'));
  checkNoteTrial(hub, trial, weekDownload.toString('utf8'));
  const noteTrial = trial.match(/<section aria-labelledby="note-trial">([\s\S]+?)<\/section>/)?.[1];
  hasLink(hub, paths.hub, paths.trial + '#note-trial');
  hasLink(noteTrial, paths.trial, paths.hub + '#week-note');
  hasLink(noteTrial, paths.trial, weekPath);
  hasLink(noteTrial, paths.trial, paths.trial + '#feedback');
  const nav = trial.match(/<nav class="routes"[^>]*>([\s\S]+?)<\/nav>/)?.[1];
  assert.ok(nav, 'missing trial navigation');
  for (const id of ['walk','note-trial','journey','remote-trial','line-check','print-trial','backup-trial','line-transfer-trial']) {
    hasId(trial, id);
    hasLink(nav, paths.trial, paths.trial + '#' + id);
  }
  hasId(hub, 'print-pack');
  const packPath='/tools/first-week-print-pack.pdf';
  hasLink(hub, paths.hub, packPath);
  const pack=await read(packPath,'application/pdf');
  assert.ok(pack.equals(readFileSync(new URL('../print/first-week-print-pack.pdf',import.meta.url))), 'published print pack must equal the open-source PDF');
  const storePrint = hub.match(/<details id="store-print"[\s\S]+?<\/details>/)?.[0];
  assert.ok(storePrint, 'store printing guidance must be accessible without JavaScript');
  for (const path of [paths.guide, '/tools/first-night-handoff.pdf', '/tools/caregiver-week-plan.pdf']) {
    hasLink(storePrint, paths.hub, path);
  }
  for (const url of ['https://www.ibon.com.tw/printscan_ie.aspx', 'https://www.family.com.tw/Marketing/zh/Convenience/Photographic']) {
    assert.ok(storePrint.includes(`href="${url}" rel="noreferrer" referrerpolicy="no-referrer"`));
  }
  assert.match(storePrint, /只上傳公開空白表[\s\S]*已填寫的表單、病歷、照顧隨身夾備份都不要上傳/);
  assert.doesNotMatch(storePrint, /<form\b|<input\b|<script\b|<iframe\b/i);
  hasId(hub, 'reuse');
  hasId(hub, 'share-intro');
  const shareIntro = hub.match(/<section id="share-intro"[\s\S]+?<\/section>/)?.[0];
  assert.ok(shareIntro);
  const lineHref = shareIntro.match(/id="share-line" href="([^"]+)" rel="noreferrer" referrerpolicy="no-referrer"/)?.[1];
  const fixedShare = shareIntro.match(/<textarea id="share-note" readonly rows="6">([\s\S]+?)<\/textarea>/)?.[1];
  assert.ok(fixedShare && lineHref);
  assert.equal(fixedShare.split('\n').at(-1), 'https://telemed.tw/tools/first-week-care');
  assert.equal(lineHref, 'https://line.me/R/share?text='+encodeURIComponent(fixedShare));
  const phoneShare = shareIntro.match(/<details id="phone-share">[\s\S]+?<\/details>/)?.[0];
  assert.ok(phoneShare);
  hasLink(phoneShare, paths.hub, paths.hub+'#share-intro');
  assert.match(phoneShare, /<svg id="share-qr-code"[^>]+aria-labelledby="share-qr-title"[^>]+>[\s\S]*<title id="share-qr-title">掃碼開啟照顧第一週分享區<\/title>[\s\S]*<path fill="#000"/);
  assert.match(shareIntro, /<textarea id="share-note" readonly[\s\S]*免費、免登入[\s\S]*https:\/\/telemed.tw\/tools\/first-week-care<\/textarea>[\s\S]*複製介紹和連結[\s\S]*不含病人資料/);
  const reuse = hub.match(/<section[^>]*aria-labelledby="reuse">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(reuse, 'missing the reuse guide');
  hasLink(reuse, paths.hub, paths.guide);
  const editable = '/tools/first-night-handoff.txt';
  hasLink(reuse, paths.hub, editable);
  const editableText = (await read(editable, 'text/plain')).toString('utf8');
  assert.match(editableText, /^回家第一晚｜交接單（空白文字版）[\s\S]*白天｜窗口／電話：＿＿[\s\S]*夜間／假日｜窗口／電話：＿＿[\s\S]*請勿公開[\s\S]*Telemed.tw／redwannil[\s\S]*CC BY 4.0/);
  hasLink(reuse, paths.hub, 'https://github.com/redwannil/first-week-care');
  hasLink(reuse, paths.hub, 'https://github.com/redwannil/first-week-care/blob/main/cards/first-night.md');
  hasLink(reuse, paths.hub, 'https://github.com/redwannil/first-week-care/blob/main/print/build-first-week-guide.py');
  assert.match(reuse, /第一晚交接單文字[\s\S]*A4 入口卡產生程式（Python）/);
  hasLink(reuse, paths.hub, 'https://creativecommons.org/licenses/by/4.0/deed.zh-hant');
  hasLink(reuse, paths.hub, paths.hub);
  hasLink(reuse, paths.hub, 'https://github.com/redwannil/first-week-care/issues/new?template=tool-reuse.md');
  assert.match(reuse, /公開 GitHub，需帳號[\s\S]*不要上傳填過的表單或截圖/);
  assert.match(reuse, /不想公開回報？[\s\S]*私訊回那位邀請人[\s\S]*不用 GitHub 帳號[\s\S]*工具｜做到哪一步｜第一個卡點[\s\S]*已列印｜無[\s\S]*請勿附填過的表單、姓名、病歷或截圖/);
  assert.match(reuse, /署名範例[\s\S]*Telemed.tw／redwannil[\s\S]*修改：＿＿[\s\S]*只放空白版/);
  hasLink(hub, paths.hub, paths.backup);
  hasId(backup, 'outside-help');
  hasLink(backup, paths.backup, 'https://1966.gov.tw/LTC/cp-6455-86147-207.html');
  hasId(backup, 'help-relay');
  hasId(backup, 'rest-shift');
  hasId(backup, 'handoff-reply');
  hasId(backup, 'reply-title');
  const replies = backup.match(/<section id="handoff-reply"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(replies, 'missing handoff recipient replies');
  const notePanel = hub.match(/<section id="week-note"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  hasLink(notePanel, paths.hub, paths.backup + '#handoff-reply');
  hasLink(backup, paths.backup, paths.backup + '#handoff-reply');
  hasLink(replies, paths.backup, paths.backup + '#help-relay');
  hasLink(replies, paths.backup, paths.hub + '#week-note');
  assert.match(replies, /只回「收到」[\s\S]*新時間要雙方都同意[\s\S]*不要貼整份筆記[\s\S]*第一晚用 02，回診後用 04/);
  const replySource = readFileSync(new URL('../cards/caregiver-backup.html',import.meta.url),'utf8');
  const sourceReplies=replySource.match(/<section id="handoff-reply"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(replies===sourceReplies,'public reply card and editable source differ');
  for (const id of ['reply-yes','reply-time','reply-no']) hasId(replies, id);
  hasId(backup, 'week-plan');
  hasId(backup, 'week-plan-example');
  hasLink(backup, paths.backup, paths.backup + '#week-plan-example');
  const weeklyExample = backup.match(/<div id="week-plan-example"[\s\S]+?(?=<\/section>)/)?.[0];
  assert.ok(weeklyExample, 'missing fictional weekly support example');
  assert.match(weeklyExample, /虛構示範[\s\S]*第一列｜已確認[\s\S]*小安（已答應）[\s\S]*第二列｜待確認[\s\S]*小林（尚未回覆）[\s\S]*週五 20:00 再確認[\s\S]*新時間記為待確認[\s\S]*雙方確認可行[\s\S]*全為虛構/);
  hasLink(weeklyExample, paths.backup, '/tools/caregiver-week-plan.pdf');
  hasLink(weeklyExample, paths.backup, paths.backup + '#rest-shift');
  assert.match(backup, /手機開啟 PDF 時，可以點頁底網址回到休息交班邀請範本/);
  const weekPlanPath = '/tools/caregiver-week-plan.pdf';
  hasLink(backup, paths.backup, weekPlanPath);
  const weekPlan = await read(weekPlanPath, 'application/pdf');
  assert.ok(weekPlan.equals(readFileSync(new URL('../print/caregiver-week-plan.pdf', import.meta.url))), 'published caregiver plan must equal the open-source PDF');
  hasLink(hub, paths.hub, paths.backup + '#rest-shift');
  const rest = backup.match(/<details id="rest-shift" open>([\s\S]+?)<\/details>/)?.[1];
  assert.ok(rest, 'missing no-script rest-shift panel');
  assert.match(rest, /<textarea id="rest" rows="9" readonly>[\s\S]*從＿＿點到＿＿點[\s\S]*結束時請跟我確認交回[\s\S]*能接／不能接／可改成＿＿[\s\S]*待確認[\s\S]*到場並確認交接/);
  hasLink(backup, paths.backup, paths.backup + '#rest-shift');
  hasId(backup, 'handoff-return');
  const relay = backup.match(/<details id="help-relay" open>([\s\S]+?)<\/details>/)?.[1];
  assert.ok(relay, 'missing expandable family coordination panel');
  assert.match(relay, /<textarea id="relay"[^>]*readonly>/);
  const back = backup.match(/<nav id="handoff-return"[^>]*>([\s\S]+?)<\/nav>/)?.[1];
  assert.ok(back, 'missing return links immediately after family coordination');
  hasLink(back, paths.backup, paths.handoff + '#copy-handoff');
  hasLink(back, paths.backup, paths.followUp + '#after-visit');
  for (const [html, path, id] of [
    [handoff, paths.handoff, 'copy-handoff'],
    [followUp, paths.followUp, 'after-visit'],
  ]) {
    const section = html.match(new RegExp('<section\\b[^>]*\\sid="' + id + '"[^>]*>([\\s\\S]+?)<\\/section>'))?.[1];
    assert.ok(section, 'missing template section #' + id);
    hasLink(section, path, paths.backup + '#help-relay');
    hasLink(section, path, paths.backup + '#handoff-reply');
    if (id === 'copy-handoff') {
      hasLink(section.split('<textarea')[0], path, paths.pdf);
    }
    hasId(html, 'confirm-handoff');
    assert.match(section, /還沒收到對方回覆？先寫<strong>「待確認」<\/strong>。等對方答應後，再填上誰接手、什麼時候接手。<\/p>[\s\S]*?<textarea\b/);
  }
  hasLink(discharge, paths.discharge, paths.handoff + '#copy-handoff');
  hasLink(discharge, paths.discharge, paths.pdf);
  hasLink(discharge, paths.discharge, paths.ride);
  hasId(discharge, 'remote-questions');
  hasId(discharge, 'remote-reply');
  assert.match(discharge, /<textarea id="remote-reply-text"[^>]*readonly>代問的問題：＿＿\s*醫護已確認：＿＿\s*還待確認：＿＿\s*誰再詢問／何時：＿＿<\/textarea>/);
  assert.match(discharge, /<button id="remote-reply-copy" type="button" hidden>複製代問回覆<\/button>/);
  const remote = discharge.match(/<section class="handoff screen-only" aria-labelledby="remote-questions">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(remote, 'remote questions are screen-only to preserve A4');
  hasLink(remote, paths.discharge, paths.handoff + '#copy-handoff');
  const afterReply = remote.split('id="remote-reply-status"')[1];
  assert.ok(afterReply, 'remote reply status exists');
  hasLink(afterReply, paths.discharge, paths.handoff + '#copy-handoff');
  hasLink(afterReply, paths.discharge, paths.pdf);
  assert.match(afterReply, /誰再問、何時問[\s\S]*還要向醫護確認/);
  assert.match(remote, /受照顧人的意願[\s\S]*待確認[\s\S]*再向醫護確認[\s\S]*不用在群組貼完整病歷或證件/);
  hasId(ride, 'ride-note');
  hasId(ride, 'pickup-change');
  assert.match(ride, /id="pickup-pending"[^>]*readonly>[^<]*接送取消/);
  assert.match(ride, /id="pickup-confirmed"[^>]*readonly>[^<]*原本＿＿的安排取消[^<]*接送時間：＿＿[^<]*碰面地點：＿＿[^<]*分別回覆/);
  assert.match(ride, /舊時間取消[\s\S]*新時間還沒定[\s\S]*分別回覆/);
  hasLink(ride, paths.ride, paths.discharge);
  hasLink(ride, paths.ride, paths.handoff + '#copy-handoff');
  hasId(handoff, 'copy-handoff');
  for(const [page,path] of [[hub,paths.hub],[discharge,paths.discharge],[handoff,paths.handoff]]) {
    hasLink(page, path, paths.handoff + '#holiday-contact');
  }
  hasId(handoff, 'holiday-contact');
  hasId(handoff, 'holiday-text');
  hasId(handoff, 'holiday-copy');
  const holiday = handoff.match(/<section class="card handoff-copy" id="holiday-contact"[^>]*>([\s\S]*?)<\/section>/)?.[1];
  assert.ok(holiday, 'missing holiday contact card');
  assert.ok(readFileSync(new URL('../cards/handoff-example.html', import.meta.url),'utf8').includes(holiday), 'holiday card differs from public source');
  assert.match(holiday, /直接打 119，不要等回電或查門診[\s\S]*出院說明[\s\S]*院所服務時段查詢[\s\S]*維護或查不到[\s\S]*打電話確認再出門/);
  assert.match(holiday, /<textarea id="holiday-text"[^>]*readonly>假日窗口[\s\S]*沒接通[\s\S]*掛號截止[\s\S]*誰再問[\s\S]*直接打 119/);
  const holidayPdf = '/tools/holiday-contact.pdf';
  hasLink(holiday, paths.handoff, holidayPdf);
  hasLink(storePrint, paths.hub, holidayPdf);
  const printPanel = hub.match(/<section class="notes" aria-labelledby="print-pack">([\s\S]*?)<details/)?.[1];
  assert.ok(printPanel, 'missing visible print options');
  hasLink(printPanel, paths.hub, holidayPdf);
  assert.match(printPanel, /沿虛線剪開[\s\S]*不在三張紙本包內/);
  assert.match(holiday, /最後確認時間[\s\S]*電話先留白[\s\S]*誰再問、何時問/);
  const twoCards = await read(holidayPdf, 'application/pdf');
  assert.ok(twoCards.equals(readFileSync(new URL('../print/holiday-contact.pdf', import.meta.url))),
    'both cut cards must match the public PDF');
  hasLink(holiday, paths.handoff, paths.handoff+'#copy-handoff');
  // Verify public destinations, but do not send clinic queries during a smoke test.
  const links = [...holiday.matchAll(/<a href="(https:[^"]+)" rel="noreferrer">/g)].map(m=>m[1].replaceAll('&amp;','&'));
  assert.deepEqual(links, [
    'https://www.nfa.gov.tw/cht/?code=list&ids=66',
    'https://www.nhi.gov.tw/ch/np-2926-1.html',
    'https://www.hcshb.gov.tw/News_Content.aspx?n=78&s=89505'
  ]);
  hasId(handoff, 'pending-example');
  const home = handoff.match(/<section class="card" aria-labelledby="home">([\s\S]+?)<\/section>/)?.[1];
  assert.match(home, /還沒回覆：[\s\S]*?接手人待確認[\s\S]*?阿青答應後：[\s\S]*?阿青｜明天 9 點前/);
  hasLink(home, paths.handoff, paths.handoff + '#copy-handoff');
  hasId(handoff, 'select-handoff');
  const nightText = handoff.match(/<textarea id="handoff-text"[^>]*readonly>([^<]+)<\/textarea>/)?.[1];
  const nightLines = nightText?.split('\n');
  assert.equal(nightLines?.length, 9, 'first-night handoff should retain nine lines');
  assert.equal(nightLines[2], '下一件事／誰接手／什麼時候：＿＿', 'first-night handoff should name the next owner');
  assert.equal(nightLines[3], '下一次用藥（照出院說明或藥袋）／何時：＿＿');
  assert.equal(nightLines[6], '情況緊急時，直接打 119，不用先找窗口。');
  assert.ok(editableText.includes('下一次用藥（照出院說明或藥袋）') && editableText.includes(nightLines[6]), 'plain-text download must include medication and the emergency reminder');
  hasId(handoff, 'example-after-visit');
  hasLink(handoff, paths.handoff, paths.followUp);
  hasLink(handoff, paths.handoff, paths.followUp + '#after-visit');
  hasLink(followUp, paths.followUp, paths.handoff + '#prepare-follow-up');
  hasId(handoff, 'prepare-follow-up');
  hasLink(handoff, paths.handoff, paths.handoff + '#prepare-follow-up');
  const prepExample = handoff.match(/<section[^>]*aria-labelledby="prepare-follow-up"[^>]*>([\s\S]+?)<\/section>/)?.[1];
  assert.match(prepExample, /大約什麼時候：[\s\S]*我看到的變化：[\s\S]*回診最想問：/);
  hasLink(prepExample, paths.handoff, paths.followUp + '#home-note');
  hasId(followUp, 'after-visit');
  hasId(followUp, 'handoff-change-example');
  assert.match(followUp, /<div class="print-only next">\s*<p class="next-row">[^\n]*回診後下一件事[^\n]*<\/p>\s*<p class="next-row">[^\n]*誰接手[^\n]*什麼時候[^\n]*<\/p>\s*<\/div>/, "print handoff should name the task, owner, and time");
  const afterVisitSection = followUp.match(/<section[^>]*id="after-visit"[^>]*>([\s\S]+?)<\/section>/)?.[1];
  assert.match(afterVisitSection, /對方答應後[\s\S]*?虛構例子：[\s\S]*?今晚 8 點[\s\S]*?原本 7 點的安排取消/);
  hasId(followUp, 'home-note');
  const fullTrial = trial.match(/<section aria-labelledby="journey">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(fullTrial, 'missing full journey trial');
  hasLink(fullTrial, paths.trial, paths.ride + '#pickup-change');
  const homeNoteSection = followUp.match(/<div class="home-note screen-only" id="home-note">([\s\S]+?)<\/li>/)?.[1];
  assert.ok(fullTrial && prepExample && homeNoteSection, 'missing pre-visit trial or destination section');
  for (const [label, destination] of [
    ['回診前：把一件事寫成三行', prepExample],
    ['使用三行空白範本', prepExample],
    ['複製三行觀察範本', homeNoteSection],
  ]) {
    assert.ok(fullTrial.includes('「' + label + '」') && destination.includes('>' + label + '<'),
      'full-journey instructions must match the destination label: ' + label);
  }
  assert.ok(!fullTrial.includes('下一步：開啟第一次回診準備卡'), 'obsolete follow-up label');
  hasId(trial, 'remote-trial');
  hasLink(trial, paths.trial, paths.trial + '#remote-trial');
  const remoteTrial = trial.match(/<section aria-labelledby="remote-trial">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(remoteTrial, 'missing remote handoff trial');
  hasLink(remoteTrial, paths.trial, paths.discharge + '#remote-reply');
  hasLink(remoteTrial, paths.trial, paths.trial + '#feedback');
  for (const label of ['複製代問回覆', '第一晚手機交接模板', '第一晚 A4 交接單']) {
    assert.ok(remoteTrial.includes('「' + label + '」') && discharge.includes('>' + label + '<'), 'remote trial control: ' + label);
  }
  assert.match(remoteTrial, /虛構練習[\s\S]*四行都在[\s\S]*夜間聯絡窗口待確認；阿青／離院前再問[\s\S]*還要向醫護確認[\s\S]*下一件事／誰接手／何時[\s\S]*代問交接＋完成/);
  hasLink(holiday, paths.handoff, paths.trial + '#holiday-trial');
  hasId(trial, 'holiday-trial');
  const holidayTrial = remoteTrial.match(/<div class="example" id="holiday-trial">([\s\S]*?)<\/div>/)?.[1];
  assert.ok(holidayTrial, 'holiday exercise belongs in the remote handoff trial');
  hasLink(holidayTrial, paths.trial, paths.handoff + '#holiday-contact');
  assert.match(holidayTrial, /虛構回覆[\s\S]*週六上午有門診[\s\S]*不用真的打電話[\s\S]*還不能確定出院後要找誰/);
  assert.doesNotMatch(holidayTrial, /<form|<input|tel:|<textarea/i);
  // Compare the answer with the actual mobile template, also shared by the four-stage note.
  const answer = holidayTrial.match(/<p>(還要向醫護確認：[^<]*)<br>([^<]*)<\/p>/);
  assert.ok(answer, 'missing two-line handoff example');
  assert.equal(nightLines[4], '還要向醫護確認：＿＿');
  assert.equal(nightLines[8], '夜間或假日窗口／電話：＿＿');
  assert.equal(answer[1], nightLines[4].replace('＿＿', '假日找誰？沒人接怎麼辦？阿青離院前再問。'));
  assert.equal(answer[2], nightLines[8], 'a clinic opening is not a confirmed discharge contact');
  assert.match(trial, /是不是九行[\s\S]*下一次用藥、119 緊急提醒/);
  hasId(trial, 'backup-trial');
  hasLink(trial, paths.trial, paths.trial + '#backup-trial');
  const backupTrial = trial.match(/<section aria-labelledby="backup-trial">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(backupTrial, 'missing backup trial');
  hasLink(backupTrial, paths.trial, 'https://redwannil.github.io/first-week-care/cards/care-log.html');
  hasLink(backupTrial, paths.trial, paths.trial + '#feedback');
  hasId(trial, 'line-backup');
  hasId(trial, 'drive-backup');
  hasId(trial, 'backup-sample');
  hasId(trial, 'backup-invalid');
  const invalid = trial.match(/<div id="backup-invalid" class="example">([\s\S]+?)<\/div>/)?.[1];
  assert.ok(invalid, 'missing malformed backup guidance');
  assert.match(invalid, /保留原本的紀錄和 JSON 檔[\s\S]*拒絕整份匯入[\s\S]*不要上傳 JSON[\s\S]*尚未完成實體手機選檔測試/);
  hasLink(invalid, paths.trial, 'https://github.com/redwannil/first-week-care/blob/main/tests/check-care-log-restore.mjs');
  const samplePath = '/tools/care-log-fictional.json';
  hasLink(backupTrial, paths.trial, samplePath);
  const sample = await read(samplePath, 'application/json');
  assert.deepEqual(sample, readFileSync(new URL('./fixtures/care-log-fictional.json', import.meta.url)));
  assert.match(backupTrial, /全新、沒有既有紀錄[\s\S]*虛構待確認：夜間窗口[\s\S]*虛構分工：待確認[\s\S]*虛構觀察（測試用）[\s\S]*虛構草稿（未送出）/);
  assert.match(backupTrial, /閱讀用 Google 文件與還原用 JSON 是兩個檔案[\s\S]*不代表還原資料也遺失[\s\S]*不要刪除雲端還原資料/);
  assert.match(backupTrial, /原本的 LINE 對話開舊頁[\s\S]*同一個 LINE 頁面按「存成備份檔」[\s\S]*「檔案／下載」，再用 Safari 或 Chrome[\s\S]*不會自動搬紀錄[\s\S]*先保留原頁[\s\S]*目前尚未用實體手機驗證/);
  assert.match(backupTrial, /先不要清除舊紀錄[\s\S]*兩個全新、互相獨立的瀏覽器設定檔[\s\S]*虛構待確認[\s\S]*先停止，不要確認覆蓋[\s\S]*重新整理頁面[\s\S]*不用提供檔案或畫面截圖/);
  hasId(trial, 'line-transfer-trial');
  hasLink(trial, paths.trial, paths.trial + '#line-transfer-trial');
  const deviceTrial = trial.match(/<section aria-labelledby="line-transfer-trial">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(deviceTrial, 'missing phone transfer trial');
  hasLink(deviceTrial, paths.trial, 'https://redwannil.github.io/first-week-care/cards/care-log.html');
  hasLink(deviceTrial, paths.trial, paths.trial + '#backup-sample');
  hasLink(deviceTrial, paths.trial, paths.trial + '#feedback');
  assert.match(deviceTrial, /沒有既有照顧紀錄[\s\S]*虛構 LINE 觀察[\s\S]*虛構 LINE 草稿[\s\S]*確認手機的「檔案／下載」[\s\S]*若出現覆蓋確認，停止[\s\S]*重新整理[\s\S]*不算 LINE 匯出成功/);
  assert.match(deviceTrial, /LINE 匯出：成功／失敗／未試[\s\S]*外部瀏覽器匯入：成功／失敗／未試[\s\S]*重新整理後[\s\S]*手機實測結果尚待回饋/);
  const feedback = trial.match(/<section aria-labelledby="feedback">([\s\S]+?)<\/section>/)?.[1];
  hasId(trial, 'print-trial');
  hasLink(hub, paths.hub, paths.trial + '#print-trial');
  hasLink(trial, paths.trial, paths.trial + '#print-trial');
  const printTrial = trial.match(/<section aria-labelledby="print-trial">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(printTrial);
  hasLink(printTrial, paths.trial, paths.guide);
  hasLink(printTrial, paths.trial, paths.hub + '#store-print');
  hasLink(printTrial, paths.trial, paths.trial + '#feedback');
  assert.match(printTrial, /掃紙上 QR[\s\S]*手動網址[\s\S]*請勿附表單、取件碼或照片[\s\S]*尚沒有實體列印與手機掃描結果/);
  hasId(trial, 'feedback');
  hasLink(fullTrial, paths.trial, paths.trial + '#feedback');
  assert.match(feedback, /第一晚三步／完整旅程／LINE[\s\S]*完整旅程，第 3 步[\s\S]*請勿附姓名、病歷、電話、備份檔或截圖/);
  hasLink(feedback, paths.trial, 'https://github.com/redwannil/first-week-care/issues');
  const observation = followUp.match(/<textarea id="home-note-text"[^>]*readonly>([^<]+)<\/textarea>/)?.[1];
  assert.deepEqual(observation?.split('\n'), ['大約什麼時候：＿＿', '我看到的變化：＿＿', '回診最想問：＿＿']);
  hasId(trial, 'feedback');
  hasId(trial, 'line-check');
  hasLink(trial, paths.trial, paths.trial + '#line-check');
  const lineTrial = trial.match(/<section aria-labelledby="line-check">([\s\S]+?)<\/section>/)?.[1];
  assert.ok(lineTrial, 'missing LINE trial instructions');
  hasLink(lineTrial, paths.trial, paths.hub);
  hasLink(lineTrial, paths.trial, paths.trial + '#feedback');
  hasId(lineTrial, 'line-pickup');
  hasLink(lineTrial, paths.trial, paths.ride + '#pickup-change');
  assert.match(lineTrial, /取消舊安排[^<]*不[用必]填寫或送給家人/);
  for (const [label, target] of [
    ['開啟手機文字版', hub], ['開啟回診後交接模板', hub],
    ['複製空白模板', handoff], ['複製回診後交接', followUp],
    ['複製「新時間待確認」', ride], ['複製「新時間已確定」', ride],
    ['手動選取文字', handoff], ['手動選取文字', followUp],
  ]) {
    assert.ok(lineTrial.includes(label) && target.includes(label), 'LINE trial label should match the live control: ' + label);
  }
  assert.ok(lineTrial.includes('未試複製'), 'LINE reports should distinguish navigation from copy problems');
  assert.ok(hub.includes('開啟回診後交接模板'), 'hub label mentioned in the LINE trial should remain current');
  assert.ok(followUp.includes('複製回診後交接'), 'copy label mentioned in the LINE trial should remain current');
  hasLink(trial, paths.trial, paths.followUp + '#after-visit');
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
  assert.equal(guide.subarray(0, 5).toString(), '%PDF-');
  const figure = handoff.match(/<figure\b[^>]*class="journey-art"[^>]*>([\s\S]+?)<\/figure>/)?.[1];
  const imageTag = figure?.match(/<img\b[^>]*>/)?.[0];
  const src = imageTag?.match(/\ssrc="([^"]+)"/)?.[1];
  assert.ok(src, 'handoff illustration has no source');
  assert.ok(imageTag.match(/\salt="([^"]+)"/)?.[1], 'handoff illustration has no alt text');
  const image = await read(src, 'image/webp');
  assert.equal(image.subarray(0, 4).toString(), 'RIFF');
  assert.equal(image.subarray(8, 12).toString(), 'WEBP');
  const og = name => hub.match(new RegExp('<meta property="og:' + name + '" content="([^"]+)"'))?.[1];
  assert.equal(og('image'), 'https://telemed.tw' + paths.share, 'share image must use the public absolute URL');
  assert.equal(og('image:type'), 'image/jpeg');
  assert.equal(og('image:width'), '1200');
  assert.equal(og('image:height'), '632');
  assert.ok(og('image:alt'), 'share image must have alternative text');
  const share = await read(paths.share, 'image/jpeg');
  assert.deepEqual([...share.subarray(0, 3)], [0xff, 0xd8, 0xff], 'share image must be JPEG');
  assert.ok(share.length < 200 * 1024, 'share image should stay under 200 KiB');
  return 'PASS seven public pages, handoff links, all PDF checks, WebP and share preview';
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {console.log(await verifyJourney(process.argv[2]));}
  catch (e) {console.error('FAIL: ' + e.message); process.exitCode = 1;}
}

