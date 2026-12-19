// 📝 필기 노트 1단계 (docs/dev/memo.md 2장·8장 1번) — A 문서 편집기 모양, 게임 없이 노트만
//  - 이 브라우저(localStorage)에만 저장 · 쓰고 0.7초 뒤 저절로 · 문서 여러 개(파일 메뉴)
//  - 붙여넣기는 글자만(남의 웹 페이지 서식·그림이 딸려 오지 않게) · 📋 전체 복사 · ⬇️ .txt 내려받기
//  - 브라우저 탭 = 문서 제목 + 평범한 문서 아이콘 (게임처럼 안 보이게)
//  - 2단계: 공유 문서(방)·오른쪽 댓글 칸·Esc 숨기기 → share.js / 3단계: 라이어 게임
import './memo.css';
import { initShare } from './share.js';
import { initLiar } from './liar.js';
import { initTele } from './tele.js';
import { initOnline } from './online.js';
import { loadAll, saveDoc, setCur, createDoc, deleteDoc, byRecent, cleanHtml, loadPrefs, savePrefs, UNTITLED, MAX_DOCS } from './store.js';

const $ = (id) => document.getElementById(id);
const ed = $('ed'), titleEl = $('title'), savedEl = $('saved'), page = $('page');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const exec = (cmd, val = null) => { restoreSel(); document.execCommand(cmd, false, val); onSel(); };
try { document.execCommand('styleWithCSS', false, false); document.execCommand('defaultParagraphSeparator', false, 'div'); } catch { /* 오래된 브라우저 */ }

// ── 지금 문서 ──
let doc = null, timer = 0;
function open(d) {
  doc = { ...d };
  ed.innerHTML = cleanHtml(doc.h);
  markBlank();
  titleEl.value = doc.t;
  showTitle();
  setSaved('ok');
  ed.focus({ preventScroll: true });
  placeCaretEnd();
}
function showTitle() { document.title = (titleEl.value.trim() || UNTITLED); fitTitle(); }
// 제목 칸 너비 = 글자 길이만큼 ('저장됨' 글씨가 제목 바로 옆에 오게)
const meas = document.createElement('canvas').getContext('2d');
function fitTitle() {
  const cs = getComputedStyle(titleEl);
  meas.font = `${cs.fontSize} ${cs.fontFamily}`;
  titleEl.style.width = Math.ceil(meas.measureText(titleEl.value || titleEl.placeholder).width) + 16 + 'px';
}
addEventListener('resize', fitTitle);
function setSaved(st) {
  savedEl.classList.toggle('bad', st === 'bad');
  savedEl.textContent = st === 'busy' ? '저장 중…' : st === 'bad' ? '저장 못 함 — 저장 공간이 꽉 찼어요 (안 쓰는 문서를 지워 주세요)' : '모든 변경사항이 저장됨';
}
function flush() {
  if (!timer) return;
  clearTimeout(timer); timer = 0;
  doc.t = titleEl.value.trim();
  doc.h = cleanHtml(ed.innerHTML);
  setSaved(saveDoc(doc) ? 'ok' : 'bad');
}
function dirty() { setSaved('busy'); clearTimeout(timer); timer = setTimeout(() => { timer = 1; flush(); }, 700); }

// 회색 안내: 글자가 하나도 없으면(빈 줄만 남아도) 다시 보이게 — 목록·구분선·인용이 있으면 숨김 (12/16 사용자)
function markBlank() { ed.classList.toggle('blank', !ed.textContent.trim() && !ed.querySelector('li,hr,blockquote')); }
ed.addEventListener('input', () => { markBlank(); dirty(); });
titleEl.addEventListener('input', () => { showTitle(); dirty(); });
titleEl.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ed.focus({ preventScroll: true }); } });
addEventListener('beforeunload', flush);
document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });

// 다른 탭에서 바뀌면: 지금 문서가 지워졌으면 다른 문서로, 고쳐졌으면(내가 안 쓰는 중일 때만) 다시 읽기
addEventListener('storage', (e) => {
  if (e.key !== 'memo-docs') return;
  const s = loadAll(), mine = s.docs.find((d) => d.id === doc.id);
  if (!mine) { open(s.docs.find((d) => d.id === s.cur)); return; }
  if (mine.u > doc.u && !timer && document.activeElement !== ed && document.activeElement !== titleEl) {
    doc = { ...mine }; ed.innerHTML = cleanHtml(doc.h); markBlank(); titleEl.value = doc.t; showTitle();
  }
});

// ── 붙여넣기·끌어놓기: 글자만 ──
ed.addEventListener('paste', (e) => {
  e.preventDefault();
  const t = (e.clipboardData || window.clipboardData).getData('text/plain');
  if (t) document.execCommand('insertText', false, t.replace(/\r\n?/g, '\n'));
});
ed.addEventListener('drop', (e) => {
  const dt = e.dataTransfer;
  if (!dt || [...dt.types].includes('Files') || ![...dt.types].includes('text/plain')) { e.preventDefault(); return; }
  if ([...dt.types].includes('text/html') && !ed.contains(window.getSelection().anchorNode)) {
    // 바깥에서 끌어온 글: 서식 빼고 놓기
    e.preventDefault();
    const r = document.caretRangeFromPoint?.(e.clientX, e.clientY);
    if (r) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); }
    document.execCommand('insertText', false, dt.getData('text/plain'));
  }
});

// ── 선택 기억 (도구 줄 select를 누르면 글 선택이 풀리므로) ──
let lastRange = null;
function inEd(node) { return node && ed.contains(node.nodeType === 1 ? node : node.parentNode); }
document.addEventListener('selectionchange', () => {
  const s = window.getSelection();
  if (s.rangeCount && inEd(s.anchorNode)) { lastRange = s.getRangeAt(0).cloneRange(); onSel(); }
});
function restoreSel() {
  if (document.activeElement === ed) return;
  ed.focus({ preventScroll: true });
  if (lastRange) { const s = window.getSelection(); s.removeAllRanges(); s.addRange(lastRange); }
}
function placeCaretEnd() {
  const r = document.createRange(); r.selectNodeContents(ed); r.collapse(false);
  const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
}

// ── 도구 줄 ──
const tools = $('tools');
tools.addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); }); // 글 선택 유지
tools.addEventListener('click', (e) => { const b = e.target.closest('button[data-c]'); if (b) exec(b.dataset.c); });
const blockSel = $('block'), zoomSel = $('zoom'), fontSel = $('font');
blockSel.onchange = () => exec('formatBlock', blockSel.value);
function onSel() {
  for (const b of tools.querySelectorAll('button[data-c]')) {
    const c = b.dataset.c;
    if (['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList'].includes(c)) {
      let on = false; try { on = document.queryCommandState(c); } catch { /* */ }
      b.classList.toggle('on', on);
    }
  }
  let v = ''; try { v = String(document.queryCommandValue('formatBlock') || '').toLowerCase(); } catch { /* */ }
  blockSel.value = ['h1', 'h2', 'h3'].includes(v) ? v : 'div';
}

// 보기 설정(확대·글꼴)은 이 브라우저에 기억
const prefs = loadPrefs();
function applyPrefs() {
  page.style.zoom = prefs.zoom / 100;
  document.body.classList.remove('f-serif', 'f-gulim', 'f-mono');
  if (prefs.font !== 'sans') document.body.classList.add('f-' + prefs.font);
  zoomSel.value = String(prefs.zoom); fontSel.value = prefs.font;
  savePrefs(prefs);
}
zoomSel.onchange = () => { prefs.zoom = +zoomSel.value; applyPrefs(); restoreSel(); };
fontSel.onchange = () => { prefs.font = fontSel.value; applyPrefs(); restoreSel(); };

// ── 알림·작은 창 ──
let toastT = 0;
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.append(t); }
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200);
}
function modal(title, bodyHtml, btns) {
  return new Promise((res) => {
    const bg = document.createElement('div');
    bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal" role="dialog"><h3>${esc(title)}</h3>${bodyHtml}<div class="btns">${btns.map((b, i) => `<button data-i="${i}" class="${b.cls || ''}">${esc(b.l)}</button>`).join('')}</div></div>`;
    const done = (v) => { bg.remove(); removeEventListener('keydown', key, true); res(v); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); done(null); } }; // Enter = 지금 고른 단추 (삭제 창은 '취소'가 먼저 골라져 있음)
    bg.addEventListener('click', (e) => { if (e.target === bg) done(null); const b = e.target.closest('button[data-i]'); if (b) done(btns[+b.dataset.i].v); });
    addEventListener('keydown', key, true);
    document.body.append(bg);
    bg.querySelector(btns.some((b) => b.cls === 'danger') ? '.btns button:first-child' : '.btns button:last-child').focus();
  });
}

// ── 동작들 ──
const fileName = () => (titleEl.value.trim() || UNTITLED).replace(/[\\/:*?"<>|]/g, '_').slice(0, 80);
const plainText = () => `${titleEl.value.trim() || UNTITLED}\n\n${ed.innerText.replace(/\n{3,}/g, '\n\n').trim()}\n`;

async function copyAll() {
  flush();
  const text = plainText();
  const html = `<h1>${esc(titleEl.value.trim() || UNTITLED)}</h1>${cleanHtml(ed.innerHTML)}`;
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([new ClipboardItem({ 'text/plain': new Blob([text], { type: 'text/plain' }), 'text/html': new Blob([html], { type: 'text/html' }) })]);
    } else await navigator.clipboard.writeText(text);
    toast('클립보드에 복사됨 — 다른 곳에 붙여넣기(Ctrl+V) 하세요');
  } catch {
    // 권한이 막힌 브라우저: 전체 선택 후 복사
    const r = document.createRange(); r.selectNodeContents(ed);
    const s = window.getSelection(); s.removeAllRanges(); s.addRange(r);
    toast(document.execCommand('copy') ? '클립보드에 복사됨' : '본문을 선택해 두었어요 — Ctrl+C로 복사하세요');
  }
}
function download() {
  flush();
  const blob = new Blob(['﻿' + plainText().replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' }); // 윈도우 메모장에서도 한글 안 깨지게
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = fileName() + '.txt';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function newDoc(from) {
  flush();
  const r = createDoc(from ? { t: titleEl.value.trim(), h: cleanHtml(ed.innerHTML) } : null);
  if (!r.ok) { toast(r.why === 'many' ? `문서는 ${MAX_DOCS}개까지 만들 수 있어요 — 안 쓰는 문서를 지워 주세요` : '저장 공간이 꽉 찼어요 — 안 쓰는 문서를 지워 주세요'); return; }
  open(r.doc);
  if (!from) { titleEl.focus(); }
}
function openDoc(id) {
  flush();
  setCur(id);
  const s = loadAll();
  open(s.docs.find((d) => d.id === s.cur));
}
async function delDoc() {
  const name = titleEl.value.trim() || UNTITLED;
  const ok = await modal('문서를 삭제할까요?', `<p>‘${esc(name)}’ 문서를 지웁니다. 되돌릴 수 없어요.</p>`, [{ l: '취소', v: false }, { l: '삭제', v: true, cls: 'danger' }]);
  if (!ok) return;
  clearTimeout(timer); timer = 0;
  const s = deleteDoc(doc.id);
  open(s.docs.find((d) => d.id === s.cur));
  toast('문서를 삭제했어요');
}
function countWords() {
  const t = ed.innerText.replace(/\n+$/, '');
  const rows = [['글자 수 (공백 포함)', t.replace(/\n/g, '').length], ['글자 수 (공백 제외)', t.replace(/\s/g, '').length], ['단어', (t.match(/\S+/g) || []).length], ['줄', t ? t.split('\n').filter((l) => l.trim()).length : 0]];
  modal('글자 수', `<table>${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b.toLocaleString()}</td></tr>`).join('')}</table>`, [{ l: '확인', v: true, cls: 'pri' }]);
}
const two = (n) => String(n).padStart(2, '0');
function insertDate() { const d = new Date(); exec('insertText', `${d.getFullYear()}. ${d.getMonth() + 1}. ${d.getDate()}.(${'일월화수목금토'[d.getDay()]})`); }
function insertTime() { const d = new Date(); exec('insertText', `${two(d.getHours())}:${two(d.getMinutes())}`); }
function whenText(u) {
  const d = new Date(u), n = new Date();
  return d.toDateString() === n.toDateString() ? `${two(d.getHours())}:${two(d.getMinutes())}` : `${d.getMonth() + 1}/${d.getDate()}`;
}

// ── 펼침 메뉴 ──
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
const K = (k) => (isMac ? '⌘' : 'Ctrl+') + k;
const FONTS = [['sans', '맑은 고딕'], ['serif', '바탕'], ['gulim', '굴림'], ['mono', '고정폭']];
const MENUS = {
  file: () => {
    const docs = byRecent(loadAll().docs);
    return [
      { l: '새 문서', fn: () => newDoc() },
      { l: '사본 만들기', fn: () => newDoc(true) },
      { l: '이름 바꾸기', fn: () => { titleEl.focus(); titleEl.select(); } },
      'hr',
      { l: '전체 복사', fn: copyAll },
      { l: '텍스트 파일로 내려받기 (.txt)', fn: download },
      { l: '인쇄', k: K('P'), fn: () => { flush(); print(); } },
      'hr',
      { l: '이 문서 삭제', fn: delDoc },
      'hr',
      { hd: `문서 열기 (${docs.length})` },
      ...docs.slice(0, 40).map((d) => ({ l: d.id === doc.id ? (titleEl.value.trim() || UNTITLED) : (d.t || UNTITLED), ck: d.id === doc.id, when: whenText(d.id === doc.id ? Date.now() : d.u), fn: () => { if (d.id !== doc.id) openDoc(d.id); } })),
    ];
  },
  edit: () => [
    { l: '실행 취소', k: K('Z'), fn: () => exec('undo') },
    { l: '다시 실행', k: K('Y'), fn: () => exec('redo') },
    'hr',
    { l: '모두 선택', k: K('A'), fn: () => { ed.focus({ preventScroll: true }); exec('selectAll'); } },
    { l: '전체 복사', fn: copyAll },
  ],
  view: () => [
    { hd: '확대/축소' }, ...[90, 100, 125, 150].map((z) => ({ l: z + '%', ck: prefs.zoom === z, fn: () => { prefs.zoom = z; applyPrefs(); } })),
    'hr', { hd: '글꼴' }, ...FONTS.map(([f, n]) => ({ l: n, ck: prefs.font === f, fn: () => { prefs.font = f; applyPrefs(); } })),
    'hr', { l: '글자 수 세기', fn: countWords }, // 반쪽 창에선 서식·도구 메뉴가 숨으므로 여기에도
  ],
  insert: () => [
    { l: '오늘 날짜', fn: insertDate },
    { l: '지금 시각', fn: insertTime },
    { l: '구분선', fn: () => exec('insertHorizontalRule') },
    { l: '인용', fn: () => exec('formatBlock', 'blockquote') },
  ],
  format: () => [
    { l: '굵게', k: K('B'), fn: () => exec('bold') },
    { l: '기울임꼴', k: K('I'), fn: () => exec('italic') },
    { l: '밑줄', k: K('U'), fn: () => exec('underline') },
    { l: '취소선', fn: () => exec('strikeThrough') },
    'hr',
    { l: '제목', fn: () => exec('formatBlock', 'h1') },
    { l: '제목 2', fn: () => exec('formatBlock', 'h2') },
    { l: '제목 3', fn: () => exec('formatBlock', 'h3') },
    { l: '본문', fn: () => exec('formatBlock', 'div') },
    'hr',
    { l: '글머리 목록', fn: () => exec('insertUnorderedList') },
    { l: '번호 목록', fn: () => exec('insertOrderedList') },
    { l: '서식 지우기', fn: () => exec('removeFormat') },
    'hr',
    { hd: '글꼴' },
    ...FONTS.map(([f, n]) => ({ l: n, ck: prefs.font === f, fn: () => { prefs.font = f; applyPrefs(); } })),
  ],
  tools: () => [{ l: '글자 수 세기', fn: countWords }],
};
const menuBar = $('menu');
let dd = null, ddFor = null;
function closeMenu() { if (dd) dd.remove(); dd = null; if (ddFor) ddFor.classList.remove('open'); ddFor = null; }
function openMenu(btn) {
  closeMenu();
  const items = MENUS[btn.dataset.m]();
  dd = document.createElement('div');
  dd.className = 'dd';
  items.forEach((it) => {
    if (it === 'hr') { dd.append(document.createElement('hr')); return; }
    if (it.hd) { const h = document.createElement('div'); h.className = 'hd'; h.textContent = it.hd; dd.append(h); return; }
    const b = document.createElement('button');
    b.innerHTML = `<span class="ck">${it.ck ? '✓' : ''}</span><span class="lb">${esc(it.l)}</span>${it.k ? `<span class="kb">${esc(it.k)}</span>` : ''}${it.when ? `<span class="when">${esc(it.when)}</span>` : ''}`;
    b.addEventListener('mousedown', (e) => e.preventDefault());
    b.onclick = () => { closeMenu(); it.fn(); };
    dd.append(b);
  });
  document.body.append(dd);
  const r = btn.getBoundingClientRect();
  dd.style.top = r.bottom + 2 + 'px';
  dd.style.left = Math.max(4, Math.min(r.left, innerWidth - dd.offsetWidth - 4)) + 'px';
  btn.classList.add('open'); ddFor = btn;
}
menuBar.addEventListener('mousedown', (e) => e.preventDefault()); // 글 선택 유지
menuBar.addEventListener('click', (e) => { const b = e.target.closest('button[data-m]'); if (!b) return; if (ddFor === b) closeMenu(); else openMenu(b); });
menuBar.addEventListener('mouseover', (e) => { const b = e.target.closest('button[data-m]'); if (b && dd && ddFor !== b) openMenu(b); });
document.addEventListener('mousedown', (e) => { if (dd && !dd.contains(e.target) && !menuBar.contains(e.target)) closeMenu(); });
addEventListener('resize', closeMenu);

// ── 단축키 ──
addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (mod && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); timer = timer || 1; flush(); toast('저장됨'); return; }
  if (e.key === 'Escape') { if (dd) { e.preventDefault(); closeMenu(); return; } } // 메뉴가 열려 있으면 메뉴만 닫음 (댓글 칸 숨기기는 share.js)
  if (e.key === 'Tab' && document.activeElement === ed) {
    e.preventDefault();
    let inList = false; try { inList = document.queryCommandState('insertUnorderedList') || document.queryCommandState('insertOrderedList'); } catch { /* */ }
    if (inList) document.execCommand(e.shiftKey ? 'outdent' : 'indent');
    else if (!e.shiftKey) document.execCommand('insertText', false, '    ');
  }
});

// ── 오른쪽 위 'N명 온라인'(online.js) · 💬 채팅 칸·Esc(share.js) · 라이어 게임(liar.js) — 대개편 1단계(12/17) ──
initShare({ toast, modal });
initLiar();
initTele();
initOnline();

// 시작
applyPrefs();
{ const s = loadAll(); open(s.docs.find((d) => d.id === s.cur)); if (!localStorage.getItem('memo-docs')) saveDoc(doc); }
window.__memo = { flush, get doc() { return doc; } }; // 점검용
