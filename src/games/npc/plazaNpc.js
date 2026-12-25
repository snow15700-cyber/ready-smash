// 🧭 숨은 단골들 — 광장 (docs/dev/npc.md 4·5·7장). 내 화면에만 있음(네트워크 0건), 진행·보상은 서버(159·161)가 정함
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

const { hypot, atan2, exp, min, max, sin, cos } = Math, PI = Math.PI, K = PLAZA.kim.chef;
// 자리: at = 평소 있는 곳 [x, y, z] · near = 여기서 r(m) 안에 서야 말을 걸 수 있음 · out = 말할 때 서는 곳(없으면 at 그대로) — 온몸이 다 보이는 자리(12/25 사용자)
//       cam = 말할 때 카메라 [자리, 보는 곳] · h = 말풍선 높이 · hop = 나올 때 뛰어오르는 높이 · pin = E 글쇠 자리(없으면 at) · rock = 앉은 갯바위 · lie = 누워 있음(at = 발 자리, 머리는 yaw 반대쪽) · lean = 숨어 있을 때 앞으로 숙인 각도(집사: 몸은 잎 속, 얼굴만 밖)
const SPOT = {
  baker: { at: [K[0], 0, K[1]], near: [K[0], K[1]], r: 1.9, h: 1.86, cam: [[K[0] - 2.35, 1.5, K[1] + 0.75], [K[0], 0.92, K[1]]] },
  late: { at: [-30.5, 0.2, 19.6], pin: [-31.2, 1.2, 19.6], lie: true, out: [-29.2, 0, 15.8], hop: 0.4, yaw: PI / 2, near: [-31.2, 16.35], r: 1.15, h: 1.66, cam: [[-30.2, 1.5, 12.2], [-29.2, 0.66, 15.8]] },
  angler: { at: [-61.6, -4.75, -13.2], yaw: -2.4, near: [-58.6, -9.95], pin: [-58.6, 1.2, -9.95], r: 0.7, h: 1.7, rock: 1.5, cam: [[-64.6, -3.1, -16.4], [-61.6, -3.98, -13.2]] },
  butler: { at: [30.36, 2.75, 35.845], lean: 0.25, out: [28.9, 0, 34.9], hop: 0.4, yaw: 3.4, near: [30.7, 36.1], pin: [30.7, 1.2, 36.1], r: 0.7, h: 1.72, cam: [[27.6, 1.5, 31.4], [28.9, 0.68, 34.9]] },
};
const people = {}; // 내가 세운 사람 { npc, up(0 숨음 ~ 1 일어섬) }
let ui = null, pin = null, bub = null, talk = null, book = null, nearId = '', askT = 0, last = 0;
const v = new THREE.Vector3();

const seaRock = (S) => { // 영감이 앉은 갯바위 (멀면 안 그림)
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(S.rock, 1), new THREE.MeshLambertMaterial({ color: 0x8a877d, flatShading: true }));
  m.position.set(S.at[0], S.at[1] - S.rock * 0.68, S.at[2]); m.scale.set(1.15, 0.7, 1.05); m.receiveShadow = true; return m;
};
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
const opened = () => (account.loggedIn && account.npcOpen ? OPEN.filter((id) => account.npcOpen.includes(id)) : OPEN);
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
  ui.innerHTML = talk ? talkHtml({ npc: NPC[talk.id], step: m ? m.step : null, prog: m ? min(m.n, m.goal || m.n) : 0, big: m?.big, ...talk }) : '';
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
function drawBook() { ui.innerHTML = bookHtml(Object.fromEntries(Object.values(account.npc || {}).map((m) => [m.id, { found: 1, step: m.step, on: m.on, prog: m.n, big: m.big }])), PICS, book.sel, opened()); }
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
  const ids = opened();
  for (const id of ids) {
    const S = SPOT[id]; if (id === 'baker' || !S) continue; const d = hypot(p[0] - S.at[0], p[1] - S.at[2]); let o = people[id];
    if (!o && !off && d < 26) { const n = createNpc(id); n.root.rotation.order = 'YXZ'; n.root.rotation.y = S.yaw; view.root.add(n.root); if (S.rock) view.root.add((n.rock = seaRock(S))); o = people[id] = { n, up: 0 }; }
    if (!o) continue;
    const on = talk?.id === id; o.up += ((on ? 1 : 0) - o.up) * (1 - exp(-dt * (on ? 9 : 4))); o.n.root.visible = !off && d < 30; if (o.n.rock) o.n.rock.visible = o.n.root.visible; if (!o.n.root.visible) continue;
    const A = S.at, B = S.out || A, u = o.up; o.n.root.position.set(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u + (S.hop || 0) * 4 * u * (1 - u), A[2] + (B[2] - A[2]) * u);
    const ty = atan2(S.cam[0][0] - B[0], S.cam[0][2] - B[2]) - S.yaw; o.n.root.rotation.y = S.yaw + atan2(sin(ty), cos(ty)) * u; // 숨은 방향 → 카메라 보기
    if (S.lean) { const c = o.n.char, out = u > 0.12; o.n.root.rotation.x = S.lean * (1 - u); c.arm.visible = out; c.hands.setShown(out); } // 숨어 있을 땐 손·방울 막대도 감춤
    if (S.lie) { o.n.root.rotation.x = (u - 1) * PI / 2; if (o.n.char.bag) o.n.char.bag.position.z = 0.02 - 0.14 * (1 - u); }
    o.n.tick(rt, dt, on && !['doing', 'end'].includes(talk.stage)); // 다 듣고 나면 다시 졸면서 말함
  }
  nearId = ''; if (!off && free()) for (const id of ids) { const S = SPOT[id]; if (S && hypot(p[0] - S.near[0], p[1] - S.near[1]) < S.r) nearId = id; }
  pin.classList.toggle('on', !!nearId);
  if (nearId) {
    const S = SPOT[nearId], s = parseFloat(pin.style.getPropertyValue('--s')) || 1; v.fromArray(S.pin || [S.at[0], 1.2, S.at[2]]); view.root.localToWorld(v).project(world.camera);
    const nx = v.x, ok = v.z < 1, ny = v.y; v.set(p[0], 1.2, p[1]); view.root.localToWorld(v).project(world.camera); // 내 캐릭터 반대쪽에 (이름표와 안 겹치게)
    const x = ok ? (nx * 0.5 + 0.5) * innerWidth + (v.x > nx ? -46 * s - pin.offsetWidth : 46 * s) : innerWidth / 2, y = ok ? (0.5 - ny * 0.5) * innerHeight : innerHeight * 0.6;
    pin.style.transform = `translate(${max(16, min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${max(120 * s, min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
  }
  if (talk && bub.s.visible) { const S = SPOT[talk.id]; const B = S.out || S.at; bub.s.position.set(B[0], B[1] + S.h, B[2]); bub.fit(world.camera, dt); }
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
