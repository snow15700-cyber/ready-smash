// 🏓 가상 탁구대 (docs/dev/modes.md 6-1장): 광장에 자리가 없는 곳에서 하는 사람 대결
//  · ⚡ 빠른 매치에서 탁구 입구(/pingpong/) 사람이 끼었거나 광장 탁구대가 꽉 찼을 때 · 친구 초대 링크(/pingpong/?room=코드)
//  · 작은 대기 채널(pingpong-duo-코드) 하나에 그 판 사람만 들어옴. 모두 준비하면 지금 경기 채널(ui/room.js enterTable)로 → 끝나면 여기로 돌아와 '한 판 더'
//  · 명단(presence) = 이름·꾸미기·들어온 때, 메시지 'st' = 준비·다음 경기 채널 코드(방장 것). 모든 PC가 같은 규칙으로 시작함(서버 없음)
import { account, myEquip, myTitle, srvNow } from '../account.js';
import { titleText } from '../achievements.js';
import { playUI } from '../audio.js';
import { applyLook } from '../items.js';
import { prepHeavy, prepStart } from '../matchPrep.js';
import { joinDuo, makeCode } from '../net.js';
import { CHAR_Z } from '../scene.js';
import { SOLO } from '../solo/flag.js';
import { coinsHTML, hud } from './hud.js';
import { addon, plazaApi, registerAddon } from './plazaAddons.js';
import { enterTable, h2hOf, leaveRoom, myId, room } from './room.js';
import { holdPose } from './stage.js';
import { $, IS_MOBILE, esc, game, myNemesis, myNick, world } from './state.js';

const HOLD = 300, STALE = 15000; // 모두 준비하고 이만큼 뒤 시작 · 빠른 매치 상대가 이만큼 안 오면 그만
const AFK = 60000, AFK_INVITE = 600000; // 아무것도 안 하면 나감 (친구를 부르는 동안은 10분)
// d: { code, p: 자리별 id(빠른 매치) | null(초대), mode, open, link, list, st, at, rdy, mc, readyAt, openAt, act, after, known, look }
let d = null, el = null, html = '';
export const duoOn = () => !!d?.open;
export const duoLook = () => (d?.open ? d.look : null); // 탁구 입구: 경기 뒤에도 그 경기장 그대로 (배경을 다시 짓지 않게)

const str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
const CODE = /^[A-Z0-9]{4}$/;
const info = () => ({ id: myId, nick: myNick(), pid: account.loggedIn ? account.player?.id ?? null : null, look: myEquip(), title: myTitle(), titleX: myNemesis(), at: d.at, mob: IS_MOBILE });
const say = () => d?.link?.send({ k: 'st', id: myId, rdy: d.rdy, mc: d.mc });

function join(o) {
  close();
  d = { code: o.code, p: o.p || null, mode: o.mode || '1v1', open: false, list: [], st: new Map(), at: Math.round(srvNow()), rdy: false, mc: makeCode(), readyAt: 0, openAt: 0, act: Date.now(), after: null, known: new Set(), look: null, sayT: 0 };
  const me = d;
  d.link = joinDuo(o.code, (list) => { if (d === me) onList(list); }, (m) => { if (d === me) onMsg(m); }, () => { if (d === me) say(); });
  d.link.track(info());
}
function onList(list) {
  const by = new Map();
  for (const m of list) {
    if (!m || typeof m.id !== 'string' || !m.id || m.id.length > 16 || !Number.isFinite(m.at)) continue;
    if (d.p && !d.p.includes(m.id)) continue; // 이 판 사람만
    by.set(m.id, { id: m.id, nick: str(m.nick, 10) || '플레이어', pid: typeof m.pid === 'string' && m.pid.length <= 64 ? m.pid : null, look: m.look && typeof m.look === 'object' ? m.look : {}, title: titleText(str(m.title, 40) || null, str(m.titleX, 10)), at: m.at });
  }
  d.list = [...by.values()].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  if (!d.p && d.list.findIndex((m) => m.id === myId) >= 2) { close(); hud.toast('이 방은 두 사람이 다 찼어요', 2800); return; }
  const fresh = d.list.filter((m) => m.id !== myId && !d.known.has(m.id));
  if (fresh.length) {
    setTimeout(say, 250); // 메시지는 들어오기 전 것을 못 받으니 내 준비를 다시
    if (d.open && !d.p && !room) { playUI('turn'); hud.toast(`${fresh[0].nick}님이 들어왔어요`, 2400); }
  }
  d.known = new Set(d.list.map((m) => m.id));
  for (const id of d.st.keys()) if (!d.known.has(id)) d.st.delete(id);
  tick();
}
function onMsg(m) {
  if (m?.k !== 'st' || typeof m.id !== 'string' || m.id === myId || m.id.length > 16) return;
  if (d.p ? !d.p.includes(m.id) : d.st.size > 8) return;
  d.st.set(m.id, { rdy: m.rdy === true, mc: CODE.test(m.mc) ? m.mc : null });
  tick();
}
// 자리 0~3 (1대1 = 0칸 vs 2칸). 없는 사람은 null
function seats() {
  const of = (id) => d.list.find((m) => m.id === id) || null;
  return d.p ? d.p.map((id) => (id ? of(id) : null)) : [d.list[0] || null, null, d.list[1] || null, null];
}
const need = () => (d.p ? d.p.filter(Boolean).length : 2);
const isRdy = (m) => (m.id === myId ? d.rdy : !!d.st.get(m.id)?.rdy);

function tick() {
  if (!d) return;
  if (!room && !game) {
    const s = seats(), ppl = s.filter(Boolean), full = ppl.length === need() && ppl.some((m) => m.id === myId), now = Date.now();
    const host = d.p ? ppl.find((m) => m.id === d.p.find(Boolean)) : ppl[0];
    if (full && d.open) prep(s, host);
    const mc = host && (host.id === myId ? d.mc : d.st.get(host.id)?.mc);
    if (full && d.open && mc && ppl.every(isRdy)) {
      if (!d.readyAt) d.readyAt = now;
      else if (now - d.readyAt >= HOLD) { d.readyAt = 0; play(s, host, mc); }
    } else d.readyAt = 0;
    if (d.open && ppl.length > 1 && now - d.sayT > 5000) { d.sayT = now; say(); } // 놓친 소식 메우기
    if (d.open && d.p && !d.after && !full && now - d.openAt > STALE) { leave('상대가 오지 않았어요 · 다시 빠른 매치를 눌러 주세요'); return; }
    if (d.open && now - d.act > (d.p ? AFK : AFK_INVITE)) { leave('오래 움직임이 없어서 나왔어요'); return; }
  }
  draw();
}
const roster = (s) => s.map((m, i) => m && { id: m.id, side: i < 2 ? 0 : 1, slot: d.mode === '2v2' ? i % 2 : 0, me: m.id === myId }).filter(Boolean);
function prep(s, host) { // 🎒 상대가 있는 동안 경기장을 미리 지어 둠 (matchPrep.js — 같은 판이면 한 번만)
  const me = d, looks = new Map(s.filter(Boolean).map((m) => [m.id, m.id === myId ? myEquip() : m.look]));
  d.look = looks.get(host.id);
  if (document.hidden) return;
  if (prepStart({ players: roster(s), looks, hostId: host.id, mode: d.mode, keep: () => d === me })) prepHeavy();
}
function play(s, host, mc) {
  const players = roster(s).map(({ id, side, slot }) => ({ id, side, slot })), h2h = {};
  const opp = d.mode === '1v1' && s.find((m) => m && m.id !== myId), v = opp ? h2hOf(opp.pid) : undefined;
  if (v) h2h[opp.pid] = v;
  enterTable(mc, host.id === myId, d.mode, null, players, h2h);
}

// ───── 여는 쪽 ─────
// ⚡ 빠른 매치가 잡힘 (ui/randomMatch.js): 3·2·1 동안 미리 붙고(duoJoin) → 모두 붙었나 보고(duoAll) → GO에 보이기(duoShow)
export const duoJoin = (m) => join({ code: m.c, p: m.p, mode: m.p.filter(Boolean).length === 2 ? '1v1' : '2v2' });
export const duoAll = () => !!d?.p && seats().filter(Boolean).length === need();
export const duoDrop = () => { if (d && !d.open) close(); };
export function duoShow() { if (!d) return false; d.rdy = true; open(); return true; }
// 친구 초대: 방을 만들거나(코드 없음) 링크로 들어옴(바로 준비 완료 — 상대가 [시작하기]를 누르면 시작)
export const duoCode = () => { const c = new URLSearchParams(location.search).get('room')?.toUpperCase(); return c && /^[A-Z0-9]{6}$/.test(c) ? c : null; };
export function duoInvite(code = null) {
  const c = code || (makeCode() + makeCode()).slice(0, 6);
  join({ code: c }); d.rdy = !!code; url(c); open(); // 주소에도 적어 둠: 카톡에 다녀오는 사이 휴대폰이 화면을 새로 열어도 같은 방으로
}
function url(c) { const u = new URL(location.href); if (c) u.searchParams.set('room', c); else if (u.searchParams.has('room')) u.searchParams.delete('room'); else return; history.replaceState(history.state, '', u); }
function open() { d.open = true; d.openAt = d.act = Date.now(); if (d.p) d.look = null; say(); tick(); }
function close() {
  if (!d) return;
  d.link.leave(); d = null; if (SOLO) url(null);
  draw();
}
function leave(msg = '') {
  if (room && !room.inGame) leaveRoom();
  close();
  if (msg) hud.toast(msg, 3000);
}

// ───── 화면 (모양 styles/duo.css) ─────
const link = () => `${location.origin}/pingpong/?room=${d.code}`;
function again() { const k = d.mode === '2v2' ? 'double' : 'single'; leave(); addon('quickMatch')?.again?.(k); }
async function share() {
  const u = link();
  if (IS_MOBILE && navigator.share) {
    try { await navigator.share({ title: '준비하시고, 스매시!', text: `${myNick()}님이 탁구 한 판 하재요`, url: u }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(u); hud.toast('링크를 복사했어요 · 친구에게 붙여 넣어 보내 주세요', 2800); } catch { const i = el.querySelector('input'); i?.focus(); i?.select(); hud.toast('아래 주소를 길게 눌러 복사해 주세요', 2800); }
}
function view() {
  const s = seats(), ppl = s.filter(Boolean), full = ppl.length === need(), r = d.after, busy = !!room, out = SOLO ? '처음 화면으로' : '광장으로';
  const who = (m, i) => (m ? `<div class="du-p${isRdy(m) ? ' rdy' : ''}"><b>${esc(m.nick)}</b><small>${[m.id === myId ? '나' : '', m.title ? esc(m.title) : '', isRdy(m) || busy ? '준비 완료' : ''].filter(Boolean).join(' · ') || '준비 전'}</small></div>`
    : d.p && !d.p[i] ? '' : `<div class="du-p none"><b>${d.p ? (d.after ? '나갔어요' : '들어오는 중') : '친구 자리'}</b><small>${d.p ? '' : '아직 안 왔어요'}</small></div>`);
  const side = (a, b) => `<div class="du-side">${who(s[a], a)}${d.mode === '2v2' ? who(s[b], b) : ''}</div>`;
  const back = !SOLO && !busy && /마을|집/.exec(addon('home')?.afterBtn?.(null, true) || '')?.[0];
  const b = (a, t, c = 'rim', dis = false) => `<button type="button" class="du-${c}" data-a="${a}"${dis ? ' disabled' : ''}>${t}</button>`;
  let main, rest = '', tip = '';
  if (busy || (d.p && !r && full && d.rdy)) main = b('', '곧 시작해요', 'go', true);
  else if (!full) {
    main = !d.p ? b('share', IS_MOBILE && navigator.share ? '친구에게 링크 보내기' : '초대 링크 복사하기', 'go') : r ? b('again', '다시 빠른 매치', 'go') : b('', '상대를 기다리는 중', 'go', true);
    if (!d.p) { rest = `<input readonly value="${esc(link())}" aria-label="초대 링크">`; tip = '친구가 링크를 누르면 바로 이 방으로 들어와요. 가입하지 않아도 칠 수 있어요.'; }
  } else {
    main = d.rdy ? b('rdy', '준비 완료<small>누르면 취소</small>', 'go on') : b('rdy', r ? '한 판 더' : '시작하기', 'go');
    if (d.p) rest = b('again', '다시 빠른 매치');
    tip = d.rdy ? '상대가 준비하면 바로 시작해요.' : '';
  }
  if (!account.loggedIn && !r && !d.p) tip += `${tip ? '<br>' : ''}${IS_MOBILE ? '공이 왔을 때 화면을 누르면 쳐요. 누른 채 옆으로 밀면 휘어요.' : '공이 왔을 때 누르면 쳐요. 누르면서 옆으로 밀면 휘어요.'}`;
  const res = r ? `<p class="du-res">${esc((r.result || '경기가 끝났어요').replace(/^\p{Extended_Pictographic}\uFE0F?\s*/u, ''))}</p><p class="du-coin">${r.result ? coinsHTML(r) : ''}</p>` : '';
  return `<div class="du-in"><h2>${d.p ? '빠른 매치' : '친구와 한 판'}</h2>${res}<div class="du-vs">${side(0, 1)}<i>VS</i>${side(2, 3)}</div><div class="du-acts">${main}${rest}${back ? b('back', `${back}으로 돌아가기`) : ''}${b('leave', out)}</div>${tip ? `<p class="du-tip">${tip}</p>` : ''}</div>`;
}
function draw() {
  const on = !!d?.open && !room?.inGame && !game;
  if (!el) {
    if (!on) return;
    el = Object.assign(document.createElement('div'), { id: 'duo' }); document.body.append(el);
    el.addEventListener('click', (e) => {
      const a = e.target.closest('button')?.dataset.a; if (!a || !d) return;
      playUI('click'); d.act = Date.now();
      if (a === 'rdy') { d.rdy = !d.rdy; say(); tick(); } else if (a === 'share') share(); else if (a === 'again') again();
      else if (a === 'leave') leave(); else if (a === 'back') { leave(); addon('home')?.panelClick?.('back'); }
    });
    el.addEventListener('focusin', (e) => e.target.select?.());
    for (const t of ['pointerdown', 'wheel']) el.addEventListener(t, (e) => { if (d) d.act = Date.now(); e.stopPropagation(); }, { passive: true }); // 광장 바닥으로 안 새게
  }
  el.hidden = !on;
  document.documentElement.classList.toggle('duo-on', on);
  const h = on ? view() : '';
  if (h !== html) { html = h; el.innerHTML = h; }
}
setInterval(tick, 200);

// 탁구 입구: 이 화면 뒤에 탁구대를 사이에 두고 선 두 사람 (main.js, 카메라는 solo/home.js soloCam)
export function duoStage(now) {
  if (!duoOn()) return false;
  const s = seats(), meI = Math.max(0, s.findIndex((m) => m?.id === myId)), mine = meI < 2 ? 0 : 1;
  for (const k of [0, 1]) for (const j of [0, 1]) {
    const c = world.team[k][j], m = j ? null : s[((k ^ mine) * 2)]; // 내가 늘 앞쪽
    c.group.visible = !!m; if (!m) continue;
    c.group.position.set(0, 0, k ? -CHAR_Z : CHAR_Z); c.setOpacity(1, 1); c.setTag(null);
    applyLook(c, m.id === myId ? myEquip() : m.look); holdPose(c, now, k);
  }
  world.setBall([0, -9, 0], false); world.ring.visible = false; world.aim.visible = false; world.setFocus(0);
  return true;
}

registerAddon({
  id: 'duo',
  noWalk: duoOn, noKeys: duoOn,
  beforeSit: () => (duoOn() ? '지금은 다른 경기에 있어요' : ''),
  // 경기 채널이 끝남 (ui/plaza.js roomHooks.onEnd)
  roomEnd(r, why) {
    if (!d || r.pt != null) return;
    d.rdy = false; d.mc = makeCode(); d.act = d.openAt = Date.now();
    if (why === 'end' || why === 'gone') { if (r.inGame || r.result) d.after = r; d.look = r.hostM?.look || d.look; }
    if (why === 'quit' || why === 'error') { close(); return; }
    say(); tick();
  },
});
export const duoDebug = { get d() { return d; }, invite: duoInvite, leave };
