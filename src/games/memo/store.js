// 📝 필기 노트 저장 (docs/dev/memo.md 2장) — 이 브라우저(localStorage)에만. 서버로 안 보냄 (12/16 사용자 확정)
//  한 키에 문서 전부: { v:1, cur, docs:[{ id, t(제목), h(본문 HTML), u(고친 시각) }] }
//  저장할 때마다 새로 읽어서 '지금 문서'만 바꿔 씀 → 탭 두 개에서 서로 다른 문서를 써도 덮어쓰지 않음
const KEY = 'memo-docs', PREF = 'memo-prefs';
export const UNTITLED = '제목 없는 문서';
export const MAX_DOCS = 100;

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const blank = () => ({ id: newId(), t: '', h: '', u: Date.now() });

// 저장된 그대로 (문서가 0개일 수도 있음) — 저장 함수들은 이걸로 읽어야 빈 문서가 덤으로 생기지 않음
function readRaw() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { s = null; }
  if (!s || !Array.isArray(s.docs)) s = { v: 1, cur: null, docs: [] };
  s.docs = s.docs.filter((d) => d && typeof d.id === 'string').map((d) => ({ id: d.id, t: String(d.t || '').slice(0, 100), h: String(d.h || ''), u: +d.u || 0 }));
  return s;
}
// 화면용: 문서가 하나도 없으면 빈 문서 하나(아직 저장 안 함)
export function loadAll() {
  const s = readRaw();
  if (!s.docs.length) s.docs.push(blank());
  if (!s.docs.some((d) => d.id === s.cur)) s.cur = byRecent(s.docs)[0].id;
  return s;
}

// 저장: 실패(저장 공간 꽉 참 등)면 false
function write(s) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch { return false; }
}

export const byRecent = (docs) => docs.slice().sort((a, b) => b.u - a.u);

// 문서 하나 고쳐 쓰기 (다른 탭에서 바뀐 다른 문서는 그대로 둠)
export function saveDoc(doc, makeCur = true) {
  const s = readRaw();
  const i = s.docs.findIndex((d) => d.id === doc.id);
  const d = { id: doc.id, t: String(doc.t || '').slice(0, 100), h: String(doc.h || ''), u: Date.now() };
  if (i >= 0) s.docs[i] = d; else s.docs.push(d);
  if (makeCur) s.cur = d.id;
  doc.u = d.u;
  return write(s);
}

export function setCur(id) { const s = readRaw(); if (s.docs.some((d) => d.id === id)) { s.cur = id; write(s); } }

export function createDoc(from) {
  const s = readRaw();
  if (s.docs.length >= MAX_DOCS) return { ok: false, why: 'many' };
  const d = blank();
  if (from) { d.t = (from.t || UNTITLED) + '의 사본'; d.h = from.h; }
  s.docs.push(d); s.cur = d.id;
  return write(s) ? { ok: true, doc: d } : { ok: false, why: 'full' };
}

export function deleteDoc(id) {
  const s = readRaw();
  s.docs = s.docs.filter((d) => d.id !== id);
  if (!s.docs.length) s.docs.push(blank());
  s.cur = byRecent(s.docs)[0].id;
  write(s);
  return s;
}

export function loadPrefs() {
  try { const p = JSON.parse(localStorage.getItem(PREF) || '{}'); return { zoom: [90, 100, 125, 150].includes(p.zoom) ? p.zoom : 100, font: ['sans', 'serif', 'gulim', 'mono'].includes(p.font) ? p.font : 'sans' }; } catch { return { zoom: 100, font: 'sans' }; }
}
export function savePrefs(p) { try { localStorage.setItem(PREF, JSON.stringify(p)); } catch { /* 보기 설정은 못 저장해도 괜찮음 */ } }

// ── 본문 HTML 청소: 쓸 수 있는 태그만 남기고 속성은 모두 뺌 (붙여넣기·다른 탭·손으로 고친 저장값 대비) ──
const KEEP = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'H1', 'H2', 'H3', 'P', 'DIV', 'BR', 'UL', 'OL', 'LI', 'HR', 'BLOCKQUOTE']);
const DROP = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'LINK', 'META', 'TEMPLATE', 'SVG', 'MATH', 'IMG', 'VIDEO', 'AUDIO', 'CANVAS', 'FORM', 'INPUT', 'BUTTON', 'TEXTAREA', 'SELECT', 'TITLE', 'HEAD']);
export function cleanHtml(html) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walk = (el) => {
    for (const n of [...el.childNodes]) {
      if (n.nodeType === 3) continue;
      if (n.nodeType !== 1) { n.remove(); continue; }
      if (DROP.has(n.tagName)) { n.remove(); continue; }
      walk(n);
      if (!KEEP.has(n.tagName)) { n.replaceWith(...n.childNodes); continue; }
      for (const a of [...n.attributes]) n.removeAttribute(a.name);
    }
  };
  walk(doc.body);
  return doc.body.innerHTML;
}
