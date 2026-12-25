// 🧭 숨은 단골들 — 광장 (docs/dev/npc.md 4·5·7장). 내 화면에만 있음(네트워크 0건), 진행·보상은 서버(159)가 정함
//  · 위치 힌트 없음(12/25 사용자 확정): 소리·이름표·지도 표시·채팅 소식 X. 아주 가까이 서야만 E 글쇠가 뜸
//  · 김제빵은 원래 서 있는 사람(plazaView.js kim)에게 말만 걸 수 있게 함 — 탁구대를 누르면 혼자 하기는 그대로
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { account, npcClaim, npcMe, npcMeet, npcTake } from '../../account.js';
import { initAudio, playUI } from '../../audio.js';
import { hud } from '../../ui/hud.js';
import { renderMe } from '../../ui/login.js';
import { addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { talkBubble } from '../village/kid.js';
import { NPC, OPEN, fmt } from './data.js';
import { npcDoneToast } from './done.js';
import { createNpc } from './people.js';
import { PICS } from './pics.js';
import { bookHtml, talkHtml } from './talkUi.js';

const { hypot, atan2, exp, min, max } = Math, PI = Math.PI, K = PLAZA.kim.chef;
// 자리: at = 서 있는 곳 · near = 여기서 r(m) 안에 서야 말을 걸 수 있음 · hide = 평소 내려앉은 깊이(말을 걸면 일어남) · cam = 말할 때 카메라 [자리, 보는 곳]
const SPOT = {
  baker: { at: [K[0], K[1]], near: [K[0], K[1]], r: 1.9, h: 1.86, cam: [[K[0] - 2.35, 1.5, K[1] + 0.75], [K[0], 0.92, K[1]]] },
  late: { at: [-31.15, 18.62], y: 0.12, hide: 0.74, yaw: PI, near: [-31.2, 16.35], r: 1.15, h: 1.66, cam: [[-30.35, 1.75, 15.35], [-31.15, 0.98, 18.62]] },
};
const people = {}; // 내가 세운 사람 { npc, up(0 숨음 ~ 1 일어섬) }
let ui = null, pin = null, bub = null, talk = null, book = null, nearId = '', askT = 0, last = 0;
const v = new THREE.Vector3();

function build() {
  ui = document.createElement('div'); ui.id = 'npc-ui';
  pin = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin', innerHTML: `${IS_MOBILE ? '' : '<kbd>E</kbd>'}<span>말 걸기</span>` });
  document.body.append(ui, pin); bub = talkBubble(); bub.s.visible = false; plazaApi.view.root.add(bub.s);
  pin.addEventListener('click', () => nearId && open(nearId));
  ui.addEventListener('pointerdown', (e) => e.stopPropagation());
  ui.addEventListener('click', (e) => {
    const one = e.target.closest('.nb-one'); if (one && book) { playUI('click'); book.sel = one.dataset.npc; drawBook(); return; }
    const a = e.target.closest('[data-act]')?.dataset.act; if (!a) return;
    if (a === 'next') next(); else if (a === 'book') { playUI('click'); openBook(talk?.id); } else if (book) closeBook(); else close();
  });
  const size = () => { const s = min(1.25, max(0.5, min(innerWidth / 1600, innerHeight / 900))); for (const el of [ui, pin]) el.style.setProperty('--s', s); };
  addEventListener('resize', size); size();
}
const mine = (id) => account.npc?.[id] || null;

/* ── 말하기 ── */
async function open(id) {
  if (talk || book || !ui) return;
  initAudio(); playUI('click'); document.body.classList.add('trip-on'); // 광장 단추 숨김 (home.css)
  const n = NPC[id]; talk = { id, stage: '', hello: 0, line: '', btn: '', busy: false, got: null };
  if (!account.loggedIn) return set({ stage: 'guest', line: n.hello[0], btn: '닫기', got: ['손님이에요', '로그인하면 부탁을 들을 수 있어요', '']});
  if (!mine(id)) {
    set({ stage: 'hello', line: n.hello[0], btn: '듣기' });
    const r = await npcMeet(id); if (talk?.id !== id) return;
    if (r.status !== 'ok') { close(); return fail(); }
    if (r.got) { playUI('coin'); renderMe(); set({ got: ['숨은 단골을 찾았어요', `<b>${fmt(r.got.coins)}</b>코인`, ''] }); }
    return;
  }
  now();
  const t = talk; if (mine(id).on) { const r = await npcMe(); if (talk === t && !t.busy && r.status === 'ok' && t.stage === 'doing') now(); } // 진행을 다시 셈
}
// 지금 진행에 맞는 말
function now() {
  const n = NPC[talk.id], m = mine(talk.id), q = n.quests[m.step], subs = account.npc?.baker ? [['book', '수첩 보기']] : [];
  if (m.step >= 5) set({ stage: 'end', line: n.idle, btn: '또 올게요', got: null, subs });
  else if (!m.on) set({ stage: 'offer', line: q[3], btn: '들어줄게요', got: null, subs: [['close', '나중에']] });
  else if (m.n >= m.goal) set({ stage: 'done', line: q[4], btn: '보상 받기', got: null, subs: [] });
  else set({ stage: 'doing', line: n.idle, btn: '더 하고 올게요', got: null, subs });
}
function set(o) { const line = talk.line; Object.assign(talk, o); if (talk.line !== line || !bub.s.visible) bub.set(talk.line); draw(); }
function draw() {
  if (book) return; const m = talk && mine(talk.id);
  ui.innerHTML = talk ? talkHtml({ npc: NPC[talk.id], step: m ? m.step : null, prog: m ? min(m.n, m.goal || m.n) : 0, ...talk }) : '';
}
const fail = () => hud.toast('지금은 이야기할 수 없어요. 잠시 뒤 다시 와 주세요', 2600);
async function next() {
  if (!talk || talk.busy || book) return; const t = talk, n = NPC[t.id]; playUI('click');
  if (t.stage === 'hello') {
    if (t.hello < n.hello.length - 1) { t.hello++; return set({ line: n.hello[t.hello], btn: t.hello < n.hello.length - 1 ? '듣기' : '어떤 부탁인데요?', got: null }); }
    return mine(t.id) ? now() : null; // 아직 서버 대답을 기다리는 중
  }
  if (t.stage === 'offer') {
    set({ busy: true }); const r = await npcTake(t.id); if (talk !== t) return; t.busy = false;
    if (r.status !== 'ok') { close(); return fail(); }
    close(); hud.toast(`부탁을 받았어요. ${n.quests[mine(t.id).step][0]}`, 3400); return;
  }
  if (t.stage === 'done') {
    set({ busy: true }); const r = await npcClaim(t.id); if (talk !== t) return; t.busy = false;
    if (r.status !== 'ok' || !r.got) { if (r.status === 'not_yet') return now(); close(); return fail(); }
    playUI(r.got.item || r.got.title ? 'legend' : 'rare'); setTimeout(() => playUI('coin'), 400); renderMe();
    const L = [`<b>${fmt(r.got.coins)}</b>코인`]; if (r.got.free) L.push(`무료 뽑기 <b>${r.got.free}</b>회`);
    const slot = r.got.item?.startsWith('head') ? 'head' : r.got.item ? 'body' : ''; if (slot) L.push(n.items[slot]); if (r.got.title) L.push(`칭호 ‘${n.title}’`);
    return set({ stage: 'got', btn: r.got.step < 5 ? '다음 부탁 듣기' : '고마워요', got: ['받았어요', L.join(', '), slot ? '꾸미기의 옷장에서 입을 수 있어요' : r.got.title ? '꾸미기의 칭호에서 달 수 있어요' : ''] });
  }
  if (t.stage === 'got' && mine(t.id).step < 5) return now();
  close();
}
function close() {
  if (!talk) return; talk = null; if (bub) bub.s.visible = false; if (ui && !book) ui.innerHTML = '';
  document.body.classList.remove('trip-on');
}

/* ── 단골 수첩 (메뉴 '단골 수첩' · 이야기 중 '수첩 보기') ── */
export const hasBook = () => !!account.npc && Object.keys(account.npc).length > 0;
export async function openBook(sel) {
  if (!ui || !hasBook()) return; book = { sel: sel || 'baker' }; if (bub) bub.s.visible = false; drawBook();
  const b = book, r = await npcMe(); if (book === b && r.status === 'ok') drawBook();
}
function drawBook() { ui.innerHTML = bookHtml(Object.fromEntries(Object.values(account.npc || {}).map((m) => [m.id, { found: 1, step: m.step, on: m.on, prog: m.n }])), PICS, book.sel, OPEN); }
function closeBook() { book = null; playUI('click'); if (talk) { bub.set(talk.line); draw(); } else ui.innerHTML = ''; }

/* ── 매 프레임 ── */
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
addEventListener('keydown', (e) => {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
  if (book || talk) {
    if (!['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) return;
    if ((e.code === 'Enter' || e.code === 'Space') && ui.contains(document.activeElement)) return; // 초점이 있는 단추가 스스로 눌림
    e.preventDefault(); e.stopImmediatePropagation();
    if (e.code === 'Escape') { if (book) closeBook(); else close(); } else if (!book) next();
  } else if (e.code === 'KeyE' && nearId) { e.preventDefault(); open(nearId); }
}, true);

const free = () => !talk && !book && !plazaApi.seat?.() && !plazaApi.busy?.() && !plazaApi.inBubble?.() && !document.querySelector('.howto-pop:not(.hidden)') && !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro') && !addons().some((a) => a.id !== 'npc' && a.takesOver?.());
function frame(_, p) {
  const view = plazaApi.view; if (!view) return; if (!ui) build();
  const rt = performance.now() / 1000, dt = min(0.05, rt - (last || rt)); last = rt;
  if (account.loggedIn && account.npc === null && rt > askT) { askT = rt + 60; npcMe().then((r) => r.status === 'ok' && npcDoneToast()); }
  const off = account.loggedIn && account.npc === false; // 서버에 아직 없음 (SQL 실행 전) → 아무도 없는 것처럼
  for (const id of OPEN) {
    const S = SPOT[id]; if (id === 'baker' || !S) continue; const d = hypot(p[0] - S.at[0], p[1] - S.at[1]); let o = people[id];
    if (!o && !off && d < 26) { const n = createNpc(id); n.root.position.set(S.at[0], S.y - S.hide, S.at[1]); n.root.rotation.y = S.yaw; view.root.add(n.root); o = people[id] = { n, up: 0 }; }
    if (!o) continue;
    const on = talk?.id === id; o.up += ((on ? 1 : 0) - o.up) * (1 - exp(-dt * (on ? 9 : 4))); o.n.root.visible = !off && d < 30; if (!o.n.root.visible) continue;
    o.n.root.position.y = S.y - S.hide * (1 - o.up); if (on) o.n.root.rotation.y = atan2(S.cam[0][0] - S.at[0], S.cam[0][2] - S.at[1]);
    o.n.tick(rt, dt, on && !['doing', 'end'].includes(talk.stage)); // 다 듣고 나면 다시 졸면서 말함
  }
  nearId = ''; if (!off && free()) for (const id of OPEN) { const S = SPOT[id]; if (S && hypot(p[0] - S.near[0], p[1] - S.near[1]) < S.r) nearId = id; }
  pin.classList.toggle('on', !!nearId);
  if (nearId) {
    const S = SPOT[nearId], s = parseFloat(pin.style.getPropertyValue('--s')) || 1; v.set(S.at[0], (S.y || 0) + 1.2, S.at[1]); view.root.localToWorld(v).project(world.camera);
    const nx = v.x, ok = v.z < 1, ny = v.y; v.set(p[0], 1.2, p[1]); view.root.localToWorld(v).project(world.camera); // 내 캐릭터 반대쪽에 (이름표와 안 겹치게)
    const x = ok ? (nx * 0.5 + 0.5) * innerWidth + (v.x > nx ? -46 * s - pin.offsetWidth : 46 * s) : innerWidth / 2, y = ok ? (0.5 - ny * 0.5) * innerHeight : innerHeight * 0.6;
    pin.style.transform = `translate(${max(16, min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${max(120 * s, min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
  }
  if (talk && bub.s.visible) { const S = SPOT[talk.id]; bub.s.position.set(S.at[0], S.h, S.at[1]); bub.fit(world.camera, dt); }
  if (!talk) npcDoneToast();
}
function hidden() { nearId = ''; pin?.classList.remove('on'); if (talk) close(); if (book) { book = null; ui.innerHTML = ''; } }

registerAddon({
  id: 'npc',
  takesOver: () => !!talk, noWalk: () => !!book,
  camera: () => (talk && SPOT[talk.id] ? { pos: SPOT[talk.id].cam[0], look: SPOT[talk.id].cam[1], dur: 0.6 } : null),
  yieldTo: () => { if (book) { book = null; ui.innerHTML = ''; } close(); }, // ⚡ 이야기 중에 빠른 매치가 잡힘
  frame, hidden,
});
export const npcDebug = { SPOT, people, open, next, close, openBook, get talk() { return talk; }, get near() { return nearId; } };
