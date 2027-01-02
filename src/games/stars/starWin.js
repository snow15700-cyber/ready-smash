// 🌟 소원 하늘 화면 (docs/dev/stars.md) — 별 구경·내 별 찾기·목록·소원 쓰기·공감·사진·신고. 모양 = '조용한 모양'(design.md 0장)
import './starWin.css';
import { account, xmasWishLike, xmasWishPhoto, xmasWishPhotoAdd, xmasWishReport, xmasWishSave, xmasWishesList } from '../../account.js';
import { playUI } from '../../audio.js';
import { hud } from '../../ui/hud.js';
import { listShots } from '../../ui/photoAlbum.js';
import { esc } from '../../ui/state.js';
import { shrinkPhoto } from '../../xmas/wishes.js';
import { setSkyWishes } from './skyStars.js';
import { createStarMap, STAR_COLOR } from './starMap.js';

const STARS = [['ball', '붉은 별'], ['star', '금빛 별'], ['cane', '하얀 별'], ['gift', '초록 별']], GAP = 30; // 이름은 예전 오너먼트 4가지 그대로(서버 칸) · 30초 = 서버(103)와 같게
const SAVE = { empty: '소원을 한 글자 이상 적어 주세요', too_long: '소원은 60자까지 적을 수 있어요', bad_text: '나쁜 말이 들어 있어서 띄울 수 없어요. 다른 말로 바꿔 주세요', ended: '소원 쓰기를 준비하고 있어요. 조금 뒤에 다시 해 주세요', no_session: '로그인이 풀렸어요. 다시 로그인해 주세요', guest: '로그인하면 소원을 쓸 수 있어요' };
const REP = { ok: '신고했어요. 여러 명이 신고하면 이 소원은 숨겨져요', already: '이미 신고한 소원이에요', own: '내 소원은 신고할 수 없어요', not_found: '이미 지워진 소원이에요', no_session: SAVE.no_session };
const photos = new Map(), draft = { text: '', orn: 'star', anon: false }; // 쓰다 만 글은 창을 닫아도 남음
const photoOf = (id) => { if (!photos.has(id)) photos.set(id, xmasWishPhoto(id).catch(() => null).then((u) => { if (!u) photos.delete(id); return u; })); return photos.get(id); };
const missions = () => import('../../ui/missions.js').then((m) => m.syncMissions()).catch(() => {});

export function openStarWin({ onClose, onWish, lens = false } = {}) {
  const el = document.createElement('div'); el.id = 'star-win'; el.className = lens ? 'lens' : ''; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', '소원 별자리');
  el.innerHTML = `<canvas></canvas><div class="sw-ring"></div>
    <header><div class="sw-t"><h2>소원 별자리</h2><small class="sw-n">별을 세는 중</small></div>
      <div class="sw-b"><button type="button" data-a="mine" class="sub" hidden>내 별 찾기</button><button type="button" data-a="list" class="sub">목록으로</button><button type="button" data-a="write" class="main">소원 쓰기</button></div>
      <button type="button" data-a="close" class="x" aria-label="닫기">×</button></header>
    <p class="sw-hint">별을 누르면 소원이 보여요</p><section class="sw-card" hidden></section><section class="sw-side" hidden></section>`;
  document.body.append(el); const $ = (s) => el.querySelector(s), card = $('.sw-card'), side = $('.sw-side');
  let list = [], my = { today: 0, max: 5, until: 0, hidden: 0 }, closed = false, loading = false, again = false, ended = false, pick = null, ask = false, mode = '', sort = 'new', mineAt = 0, saving = false, liking = false, shots = null, shot = null, urls = [], first = true, lastLoad = 0;
  const map = createStarMap($('canvas'), { onPick: (w) => { if (mode === 'write') return; if (w) playUI('click'); show(w); } }); map.start();
  const resize = () => map.resize(); addEventListener('resize', resize);

  async function load() {
    if (loading) { again = true; return; } loading = true; const r = await xmasWishesList().catch(() => null); loading = false; if (closed) return; lastLoad = performance.now();
    if (!r) { if (!list.length) $('.sw-n').textContent = '별을 불러오지 못했어요. 닫고 다시 열어 주세요'; return; }
    list = (r.wishes || []).map((w, i, a) => ({ ...w, no: w.no || a.length - i, nick: w.anonymous ? '익명' : w.nick })); // no가 없는 옛 서버: 최신 순서를 뒤집어 셈
    ended = !!r.ended; my = { today: r.my_today || 0, max: r.my_max || 5, until: r.my_wait ? Date.now() + r.my_wait * 1000 : my.until, hidden: r.my_hidden || 0 };
    map.setWishes(list); setSkyWishes(list); if (first) { map.fit(); first = false; } if (pick) { pick = list.find((w) => w.id === pick.id) || null; drawCard(); } head(); if (mode === 'list') drawList(); if (mode === 'write') status();
    if (again) { again = false; load(); }
  }
  function head() { $('.sw-n').textContent = list.length ? `소원 ${list.length.toLocaleString()}개가 떠 있어요` : '아직 별이 없어요. 첫 소원을 띄워 보세요'; $('[data-a=mine]').hidden = !list.some((w) => w.is_mine); $('.sw-hint').hidden = !list.length || !!pick || !!mode; $('[data-a=list]').textContent = mode === 'list' ? '목록 닫기' : '목록으로'; el.classList.toggle('sided', !!mode); }
  function show(w, fly = false) { pick = w; ask = false; if (w) { if (fly) map.focus(w.id); else map.select(w.id); } else map.select(null); drawCard(); head(); }
  function drawCard() {
    card.hidden = !pick || mode === 'write'; if (card.hidden) return; const w = pick, other = account.loggedIn && !w.is_mine;
    card.innerHTML = `<button type="button" class="x" data-c="x" aria-label="닫기">×</button><div class="who" style="--c:${STAR_COLOR[w.ornament] || STAR_COLOR.star}">${esc(w.nick)}${w.is_mine ? ' · <b>내 소원</b>' : ''}</div><p class="say">${esc(w.text)}</p>${w.has_photo ? '<div class="ph">사진 불러오는 중</div>' : ''}
      ${ask ? '<div class="ask">이 소원을 신고할까요? 누가 했는지는 알려지지 않아요.</div><div class="row"><button type="button" class="sub" data-c="rep">신고하기</button><button type="button" class="txt" data-c="no">취소</button></div>'
    : `<div class="row"><button type="button" class="sub like${w.liked ? ' on' : ''}" data-c="like" aria-pressed="${!!w.liked}">${w.liked ? '공감했어요' : '공감'} <b>${w.likes || 0}</b></button>${!other ? '' : w.reported ? '<span class="txt">신고함</span>' : '<button type="button" class="txt" data-c="ask">신고</button>'}</div>`}`;
    if (w.has_photo) photoOf(w.id).then((u) => { const p = card.querySelector('.ph'); if (pick !== w || !p) return; if (!u) { p.remove(); return; } const i = new Image(); i.src = u; i.alt = '소원에 붙인 사진'; p.replaceChildren(i); });
  }
  async function like(w) {
    if (!account.loggedIn) { hud.toast('로그인하면 공감할 수 있어요', 2200); return; } if (liking) return; liking = true; playUI('click'); const r = await xmasWishLike(w.id).catch(() => ({})); liking = false; if (closed) return;
    if (r.status === 'ok') { const t = list.find((q) => q.id === w.id); if (t) Object.assign(t, { liked: !!r.liked, likes: r.likes }); if (r.liked) missions(); drawCard(); if (mode === 'list') drawList(true); } else if (r.status === 'not_found') { gone(w.id); hud.toast(REP.not_found, 2200); } else hud.toast(r.status === 'ended' ? '공감을 준비하고 있어요. 조금 뒤에 다시 해 주세요' : SAVE[r.status] || '공감을 보내지 못했어요. 다시 눌러 주세요', 2400);
  }
  function gone(id) { list = list.filter((w) => w.id !== id); map.setWishes(list); if (pick?.id === id) show(null); head(); if (mode === 'list') drawList(true); }
  async function report(w) { if (liking) return; liking = true; const r = await xmasWishReport(w.id).catch(() => ({})); liking = false; if (closed) return; ask = false; hud.toast(r.hidden ? '신고했어요. 이 소원은 이제 숨겨져요' : REP[r.status] || '신고를 보내지 못했어요. 잠시 뒤 다시 해 주세요', 2600); if (r.hidden || r.status === 'not_found') gone(w.id); else { if (r.status === 'ok' || r.status === 'already') w.reported = true; drawCard(); } }

  /* 오른쪽 칸: 목록 · 쓰기 */
  function setMode(m) { mode = m; side.hidden = !m; side.className = `sw-side ${m}`; side.innerHTML = ''; if (m === 'list') drawList(); if (m === 'write') drawForm(); drawCard(); head(); }
  function drawList(keep) {
    const top = keep ? side.querySelector('ul')?.scrollTop : 0, L = [...list].sort((a, b) => (sort === 'like' ? (b.likes || 0) - (a.likes || 0) : 0) || b.no - a.no);
    side.innerHTML = `<div class="tabs"><button type="button" data-s="new" class="${sort === 'new' ? 'on' : ''}">최신순</button><button type="button" data-s="like" class="${sort === 'like' ? 'on' : ''}">공감순</button></div><ul>${L.map((w) => `<li><button type="button" data-w="${esc(w.id)}" style="--c:${STAR_COLOR[w.ornament] || STAR_COLOR.star}"><span class="say">${esc(w.text)}</span><small>${esc(w.nick)}${w.is_mine ? ' · <b>내 소원</b>' : ''}${w.has_photo ? ' · 사진' : ''}<i>공감 ${w.likes || 0}</i></small></button></li>`).join('') || '<li class="none">아직 소원이 없어요</li>'}</ul>`; if (top) side.querySelector('ul').scrollTop = top;
  }
  function drawForm() {
    if (!account.loggedIn) { side.innerHTML = '<h3>소원 쓰기</h3><p class="dim">로그인하면 소원을 별로 띄울 수 있어요. 구경은 그냥 할 수 있어요.</p><div class="row"><button type="button" class="sub" data-f="back">돌아가기</button></div>'; return; }
    side.innerHTML = `<h3>소원 쓰기</h3>${my.hidden ? `<p class="dim">내 소원 ${my.hidden}개는 신고가 많아 숨겨져 있어요. 잘못 숨겨졌다면 <a href="/contact.html" target="_blank" rel="noopener">문의</a>해 주세요.</p>` : ''}<form><label for="sw-in" class="lbl">소원 <small class="cnt">${draft.text.length} / 60</small></label><textarea id="sw-in" maxlength="60" rows="3" placeholder="이루고 싶은 일이나 전하고 싶은 말">${esc(draft.text)}</textarea>
      <div class="lbl">별 색</div><div class="cols">${STARS.map(([k, n]) => `<button type="button" data-o="${k}" style="--c:${STAR_COLOR[k]}" class="${draft.orn === k ? 'on' : ''}" aria-pressed="${draft.orn === k}"><i></i>${n}</button>`).join('')}</div>
      <div class="lbl">사진 <small>안 붙여도 돼요</small></div><div class="pho"></div><label class="anon"><input type="checkbox"${draft.anon ? ' checked' : ''}> 이름 없이 띄우기</label>
      <div class="row"><button type="submit" class="main"></button><button type="button" class="sub" data-f="back">취소</button></div><p class="dim st"></p></form>`;
    drawPhoto(); status(); if (matchMedia('(pointer: fine)').matches) side.querySelector('textarea').focus();
  }
  function drawPhoto(open = false) {
    const p = side.querySelector('.pho'); if (!p) return; if (shot && !open) { p.innerHTML = `<img src="${shot.url}" alt="고른 사진"><button type="button" class="txt" data-f="album">다른 사진</button><button type="button" class="txt" data-f="nopic">빼기</button>`; return; }
    if (!open) { p.innerHTML = '<button type="button" class="sub" data-f="album">앨범에서 고르기</button>'; return; }
    p.innerHTML = !shots ? '<span class="dim">앨범 여는 중</span>' : !shots.length ? '<span class="dim">앨범이 비어 있어요. 광장에서 사진을 먼저 찍어 주세요</span>' : `<div class="grid">${shots.map((s, i) => `<button type="button" data-p="${i}" aria-label="사진 ${i + 1}"><img src="${s.url}" alt=""></button>`).join('')}</div>`;
  }
  async function album() { if (!shots) { drawPhoto(true); const all = await listShots().catch(() => []); if (closed) return; shots = all.map((s) => { const url = URL.createObjectURL(s.blob); urls.push(url); return { blob: s.blob, url }; }); } drawPhoto(true); }
  function status() { // 단추 글: 남은 개수 · 기다릴 초
    const b = side.querySelector('button[type=submit]'); if (!b) return; const wait = Math.max(0, Math.ceil((my.until - Date.now()) / 1000)), full = my.today >= my.max;
    b.disabled = saving || full || !!wait || ended; b.textContent = saving ? '띄우는 중' : full ? '오늘은 다 썼어요' : wait ? `${wait}초 뒤에` : '별로 띄우기'; side.querySelector('.st').textContent = ended ? SAVE.ended : `오늘 ${Math.min(my.today, my.max)} / ${my.max}개 썼어요. 띄운 소원은 고칠 수 없어요.`;
  }
  const timer = setInterval(() => { if (mode === 'write') status(); }, 500);
  async function submit() {
    if (saving) return; const text = draft.text.replace(/[\r\n\t]+/g, ' ').trim(); if (!text) { hud.toast(SAVE.empty, 2000); return; }
    saving = true; status(); const r = await xmasWishSave(text, draft.orn, draft.anon).catch(() => ({})); saving = false;
    if (r.status === 'ok' && r.wish) {
      const w = { ...r.wish, no: r.wish.no || Math.max(0, ...list.map((q) => q.no)) + 1, nick: r.wish.anonymous ? '익명' : r.wish.nick }, pic = shot; draft.text = ''; shot = null; missions(); onWish?.(w); if (pic) upload(w, pic.blob); if (closed) return;
      my.today = r.today ?? my.today + 1; my.until = Date.now() + GAP * 1000; list.unshift(w); map.setWishes(list); setSkyWishes(list); map.birth(w.id); setMode(''); show(w, true); playUI('legend'); return;
    }
    if (closed) return; if (r.status === 'limit') { my.today = my.max = r.max || my.max; hud.toast(`소원은 하루 ${my.max}개까지 쓸 수 있어요`, 2400); } else if (r.status === 'wait') my.until = Date.now() + (r.wait || GAP) * 1000; else { if (r.status === 'ended') ended = true; hud.toast(SAVE[r.status] || '소원을 띄우지 못했어요. 잠시 뒤 다시 해 주세요', 2600); } status();
  }
  async function upload(w, blob) { let ok = false; try { const u = await shrinkPhoto(blob); ok = !!u && (await xmasWishPhotoAdd(w.id, u)).status === 'ok'; if (ok) { photos.set(w.id, Promise.resolve(u)); const t = list.find((q) => q.id === w.id); if (t) t.has_photo = true; if (!closed && pick?.id === w.id) { pick = t || pick; drawCard(); } } } catch { /* 아래 알림 */ } if (!ok) hud.toast('소원은 띄웠지만 사진은 붙이지 못했어요', 2600); }

  el.addEventListener('submit', (e) => { e.preventDefault(); submit(); });
  el.addEventListener('input', (e) => { if (e.target.id === 'sw-in') { draft.text = e.target.value; side.querySelector('.cnt').textContent = `${draft.text.length} / 60`; } else if (e.target.type === 'checkbox') draft.anon = e.target.checked; });
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || b.type === 'submit') return; const d = b.dataset; if (d.c !== 'like') playUI('click');
    if (d.a === 'close') close(); else if (d.a === 'list') setMode(mode === 'list' ? '' : 'list'); else if (d.a === 'write') setMode(mode === 'write' ? '' : 'write');
    else if (d.a === 'mine') { const m = list.filter((w) => w.is_mine); if (mode === 'write') setMode(''); show(m[mineAt++ % m.length], true); }
    else if (d.c === 'x') show(null); else if (d.c === 'like') like(pick); else if (d.c === 'ask' || d.c === 'no') { ask = d.c === 'ask'; drawCard(); } else if (d.c === 'rep') report(pick);
    else if (d.s) { sort = d.s; drawList(); } else if (d.w) { const w = list.find((q) => q.id === d.w); if (w) { if (innerWidth < 760) setMode(''); show(w, true); } }
    else if (d.o) { draft.orn = d.o; side.querySelectorAll('[data-o]').forEach((q) => { q.classList.toggle('on', q === b); q.setAttribute('aria-pressed', q === b); }); }
    else if (d.p) { shot = shots[+d.p]; drawPhoto(); } else if (d.f === 'album') album(); else if (d.f === 'nopic') { shot = null; drawPhoto(); } else if (d.f === 'back') setMode('');
  });
  function close() { if (closed) return; closed = true; clearInterval(timer); removeEventListener('resize', resize); map.stop(); urls.forEach((u) => URL.revokeObjectURL(u)); el.remove(); onClose?.(); }
  load();
  return { el, close, map, fresh: () => { if (performance.now() - lastLoad > 1200) load(); }, key(e) { if (e.key !== 'Escape' || e.isComposing) return; e.preventDefault(); if (mode) setMode(''); else if (pick) show(null); else close(); } };
}
