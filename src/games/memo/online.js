// 📝 필기 노트 대개편 1단계 — 오른쪽 위 'N명 온라인 · 자리 비움 M' (docs/dev/memo.md 9장, 12/17 사용자)
//  - 페이지를 열면 저절로 연결(공유 창 없음) · 손님도 셈 · 채널 `pingpong-memo-ONLINE`(라이어 방 채널과 따로)
//  - 🟢 온라인 = 이 창이 앞에 있고 탭이 보임 · 🌙 자리 비움 = 다른 창·탭을 쓴 지 30초 넘음(분할 화면 옆 창을 눌러도) · 돌아오면 바로 온라인
//  - 같은 계정 창 여러 개 = 한 명(하나라도 온라인이면 온라인) · 누르면 표(이름·상태·마지막) — 누가 어느 방인지는 안 보임(위장)
//  - 명단 정보(track)는 net.js가 4초 간격으로 묶어 보냄 → 상태가 바뀔 때만 고침
import { joinMemo } from '../../net.js';
import { whoAmI, myNick, myId } from './share.js';

const AWAY_MS = 30e3;
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const str = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');

let link = null, me = null, list = [], awayT = 0, popOpen = false;
const listeners = [];

// 지금 이 창을 쓰고 있나
const looking = () => document.visibilityState === 'visible' && document.hasFocus();

function setSt(st) {
  if (!me || me.st === st) return;
  me = { ...me, st, since: Date.now() };
  link?.track(me);
  onList(null);
}
function watch() {
  clearTimeout(awayT);
  if (looking()) { awayT = 0; setSt('on'); }
  else if (me?.st === 'on') awayT = setTimeout(() => { if (!looking()) setSt('away'); }, AWAY_MS);
}

// 같은 사람(로그인 = 닉네임, 손님 = 창 id) 하나로 묶기
function people() {
  const m = new Map();
  for (const p of list) {
    const k = p.li ? 'n:' + p.nick.toLowerCase() : 'i:' + p.id;
    const o = m.get(k);
    if (!o) m.set(k, { ...p, me: p.id === me?.id });
    else {
      if (p.st === 'on' && o.st !== 'on') { o.st = 'on'; o.since = p.since; }
      else if (p.st === o.st && p.since > o.since) o.since = p.since;
      if (p.id === me?.id) o.me = true;
    }
  }
  return [...m.values()].sort((a, b) => (a.st === b.st ? 0 : a.st === 'on' ? -1 : 1) || (b.me - a.me) || a.nick.localeCompare(b.nick, 'ko'));
}

function onList(raw) {
  if (raw) {
    list = [];
    for (const m of raw) {
      if (!m || typeof m.id !== 'string' || !m.id || m.id.length > 16 || m.id === me?.id) continue;
      list.push({ id: m.id, nick: str(m.nick, 10) || '손님', li: m.li ? 1 : 0, st: m.st === 'away' ? 'away' : 'on', since: Number.isFinite(+m.since) ? Math.min(+m.since, Date.now()) : Date.now() });
    }
  } else list = list.filter((p) => p.id !== me?.id);
  if (me) list.push({ ...me });
  render();
  listeners.forEach((f) => f());
}

const ago = (t) => { const m = Math.floor((Date.now() - t) / 60e3); return m < 1 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`; };

function render() {
  const el = $('online');
  if (!el) return;
  const ps = people(), on = ps.filter((p) => p.st === 'on').length, aw = ps.length - on;
  el.innerHTML = `<span class="dot"></span>${on}명 온라인${aw ? ` · 자리 비움 ${aw}` : ''}`;
  const pop = $('pop');
  pop.hidden = !popOpen;
  if (!popOpen) return;
  pop.innerHTML = `<table class="t"><tr><th>이름</th><th style="width:70px">상태</th><th style="width:62px" class="tc">마지막</th></tr>
    ${ps.map((p) => `<tr${p.st === 'away' ? ' class="off"' : ''}${p.me ? ' data-me="1"' : ''}><td>${esc(p.nick)}${p.me ? ' (나)' : ''}</td><td>${p.st === 'on' ? '온라인' : '자리 비움'}</td><td class="n">${p.st === 'on' ? '지금' : ago(p.since)}</td></tr>`).join('')}
  </table><div class="pop-ft">이 창을 보고 있으면 온라인, 다른 창을 쓰면 30초 뒤 자리 비움이에요.</div>`;
}

export const online = {
  get people() { return people(); },
  get mine() { return me; }, // 내 상태 { st: 'on'|'away', since } — 방 명단에도 실어 보냄(share.js, 자리 비움 1분 = 관전)
  on(fn) { listeners.push(fn); },
};

export async function initOnline() {
  const acc = await whoAmI();
  me = { id: myId, nick: acc || myNick() || '손님', li: acc ? 1 : 0, st: looking() ? 'on' : 'away', since: Date.now() };
  link = joinMemo('ONLINE', onList, null);
  link.track(me);
  onList([]);
  for (const ev of ['focus', 'blur']) addEventListener(ev, watch);
  document.addEventListener('visibilitychange', watch);
  watch();
  addEventListener('beforeunload', () => { link?.untrack(); link?.leave(); });
  $('online').onclick = (e) => { e.stopPropagation(); popOpen = !popOpen; render(); };
  document.addEventListener('click', (e) => { if (popOpen && !e.target.closest('#pop')) { popOpen = false; render(); } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && popOpen) { popOpen = false; render(); e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  setInterval(() => { if (popOpen) render(); }, 30e3); // 'N분 전' 고치기
}
