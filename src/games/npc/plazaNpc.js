// 🧭 숨은 단골들 — 광장 (docs/dev/npc.md 4·5·7장). 내 화면에만 있음(네트워크 0건), 진행·보상은 서버(159·161·163)가 정함. 말하기·수첩은 talk.js(마을과 같이 씀), 별 조각·수수께끼는 stars.js
//  · 위치 힌트 없음(12/25 사용자 확정): 소리·이름표·지도 표시·채팅 소식 X. 아주 가까이 서야만 E 글쇠가 뜸
//  · '쉿, 낚시 금지' 작전 중에는 모두 숨기고 E도 안 됨 (docs/dev/stealth-fishing.md 2장 '다른 사람·손님')
//  · 김제빵은 원래 서 있는 사람(plazaView.js kim)에게 말만 걸 수 있게 함 — 사람을 누르거나 E = 부탁·수다(talkKim), 탁구대를 누르면 챌린지
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { playUI } from '../../audio.js';
import { ISLE } from '../island/flag.js';
import { inGame } from '../stealth/plazaStealth.js';
import { IS_MOBILE, world } from '../../ui/state.js';
import { addons, plazaApi, registerAddon } from '../../ui/plazaAddons.js';
import { npcDoneToast } from './done.js';
import { isMoved } from './neighbor.js';
import { warmFine } from './fine/index.js';
import { createNpc } from './people.js';
import { endParty, partyCam, partyDebug, partyKey, partyOn, playParty, tickParty } from './party.js';
import { createStars } from './stars.js';
import * as T from './talk.js';

export { hasBook, openBook } from './talk.js';
const { hypot, atan2, exp, min, max, sin, cos } = Math, PI = Math.PI, K = PLAZA.kim.chef;
// 자리: at = 평소 있는 곳 [x, y, z] · near = 여기서 r(m) 안에 서야 말을 걸 수 있음 · out = 말할 때 서는 곳(없으면 at 그대로) — 온몸이 다 보이는 자리(12/25 사용자)
//       cam = 말할 때 카메라 [자리, 보는 곳] · h = 말풍선 높이 · hop = 나올 때 뛰어오르는 높이 · pin = E 글쇠 자리(없으면 at) · rock = 앉은 갯바위 · lie = 누워 있음(at = 발 자리, 머리는 yaw 반대쪽) · lean = 숨어 있을 때 앞으로 숙인 각도(집사: 몸은 잎 속, 얼굴만 밖)
const SPOT = {
  baker: { at: [K[0], 0, K[1]], near: [K[0], K[1]], r: 1.9, h: 1.86, cam: [[K[0] - 2.35, 1.5, K[1] + 0.75], [K[0], 0.92, K[1]]] },
  ...(ISLE ? { // 새 광장 섬 (docs/dev/npc.md 4장)
    late: { at: [-35.6, 0.42, 16.85], pin: [-36.4, 1.2, 16.85], lie: true, out: [-35, 0, 14], hop: 0.4, yaw: PI / 2, near: [-37, 14.55], r: 1.15, h: 1.66, cam: [[-38.6, 1.5, 14.8], [-35, 0.66, 14]] },
    angler: { at: [-60.9, -1.75, -47.65], yaw: -2.03, near: [-56.6, -46.5], pin: [-56.6, 1.2, -46.5], r: 0.7, h: 1.7, rock: 1.5, cam: [[-64.6, -0.1, -48.15], [-60.9, -0.98, -47.65]] },
    butler: { at: [38.2, 2.4, 34.9], lean: 0.75, out: [36.6, 0, 34.6], hop: 0.4, yaw: 3.4, near: [37.4, 35.8], pin: [37.4, 1.2, 35.8], r: 0.7, h: 1.72, cam: [[33.6, 1.5, 33.2], [36.6, 0.68, 34.6]] },
  } : {
    late: { at: [-29.8, 0.42, 18.65], pin: [-30.6, 1.2, 18.65], lie: true, out: [-29.2, 0, 15.8], hop: 0.4, yaw: PI / 2, near: [-31.2, 16.35], r: 1.15, h: 1.66, cam: [[-30.2, 1.5, 12.2], [-29.2, 0.66, 15.8]] },
    angler: { at: [-61.6, -4.75, -13.2], yaw: -2.4, near: [-58.6, -9.95], pin: [-58.6, 1.2, -9.95], r: 0.7, h: 1.7, rock: 1.5, cam: [[-64.6, -3.1, -16.4], [-61.6, -3.98, -13.2]] },
    butler: { at: [30.36, 2.75, 35.845], lean: 0.25, out: [28.9, 0, 34.9], hop: 0.4, yaw: 3.4, near: [30.7, 36.1], pin: [30.7, 1.2, 36.1], r: 0.7, h: 1.72, cam: [[27.6, 1.5, 31.4], [28.9, 0.68, 34.9]] },
  }),
};
const people = {}; // 내가 세운 사람 { npc, up(0 숨음 ~ 1 일어섬) }
let pin = null, nearId = '', last = 0, stars = null;
const v = new THREE.Vector3();

const seaRock = (S) => { // 영감이 앉은 갯바위 (멀면 안 그림)
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(S.rock, 1), new THREE.MeshLambertMaterial({ color: 0x8a877d, flatShading: true }));
  m.position.set(S.at[0], S.at[1] - S.rock * 0.68, S.at[2]); m.scale.set(1.15, 0.7, 1.05); m.receiveShadow = true; return m;
};
let warmed = false;
function build() {
  pin = Object.assign(document.createElement('button'), { type: 'button', className: 'npc-pin', innerHTML: `${IS_MOBILE ? '' : '<kbd>E</kbd>'}<span>말 걸기</span>` });
  document.body.append(pin); pin.addEventListener('click', () => nearId && open(nearId));
  const size = () => pin.style.setProperty('--s', T.uiSize()); addEventListener('resize', size); size();
}
const H = { // 말하기 무대 (talk.js)
  get root() { return plazaApi.view.root; }, camera: () => world.camera,
  at: (id) => { const S = SPOT[id], B = S.out || S.at; return [B[0], B[1] + S.h, B[2]]; },
  onTalk: (on) => document.body.classList.toggle('trip-on', on), // 광장 단추 숨김 (home.css)
  party: (kind, got) => playParty(kind, got, plazaApi.view), // 🎉 겨울 잔치·완전 정복 장면
};
const here = () => { const t = T.talkNow(); return t && SPOT[t.id] ? t : null; }; // 광장 사람과 말하는 중
const open = (id) => T.open(id, H);
// 🍞 김제빵을 누름: 가까우면 바로, 멀면 옆으로 걸어가서 말 걸기. false = 말을 걸 수 없음(서버에 아직 없음) → 부른 쪽이 챌린지 창
function talkKim() {
  if (T.off() || !T.opened().includes('baker')) return false;
  const go = () => { if (free()) open('baker'); }, p = plazaApi.pos(), far = (q) => hypot(p[0] - q[0], p[1] - q[1]);
  if (far(K) < SPOT.baker.r) { go(); return true; }
  const to = [[K[0], K[1] + 1.3], [K[0], K[1] - 1.3], [K[0] + 1.3, K[1]]].filter(([x, z]) => !PLAZA.nav.solid(x, z)).sort((a, b) => far(a) - far(b))[0];
  if (!to) return false;
  playUI('click'); plazaApi.walkTo(to, { then: go }); return true;
}

/* ── 매 프레임 ── */
const typing = (t) => t && (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable);
addEventListener('keydown', (e) => {
  if (partyOn() && !e.ctrlKey && !e.metaKey && !e.altKey && ['KeyE', 'Escape', 'Enter', 'Space'].includes(e.code)) { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) partyKey(e.code); return; }
  if (e.code !== 'KeyE' || !nearId || T.busy() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
  e.preventDefault(); e.stopImmediatePropagation(); open(nearId);
}, true);

const free = () => !inGame() && !T.busy() && !partyOn() && !plazaApi.seat?.() && !plazaApi.busy?.() && !plazaApi.inBubble?.() && !document.querySelector('.howto-pop:not(.hidden)') && !document.body.matches('.trip-on, .cover-on, .home-on, .photo-on, .intro') && !addons().some((a) => a.id !== 'npc' && a.takesOver?.());
function frame(_, p) {
  const view = plazaApi.view; if (!view) return; if (!pin) build();
  const rt = performance.now() / 1000, dt = min(0.05, rt - (last || rt)); last = rt;
  T.ask(); const off = T.off() || inGame(), talk = here(), ids = T.opened(); view.setKimTalk(talk?.id === 'baker');
  if (!warmed && !off && ids.length) { warmed = true; warmFine(ids.filter((id) => id === 'baker' || (SPOT[id] && !isMoved(id)))); } // 👗 들어오는 로딩 창 뒤에서 옷을 한 벌씩 미리 만듦
  for (const id of ids) {
    const S = SPOT[id]; if (id === 'baker' || !S) continue; const d = hypot(p[0] - S.at[0], p[1] - S.at[2]); let o = people[id];
    if (isMoved(id) && talk?.id !== id && !(o?.n.root.visible && d < 14)) { if (o) { o.n.root.visible = false; if (o.n.rock) o.n.rock.visible = false; } continue; } // 🏠 겨울 마을로 이사 감 (막 끝낸 날은 내가 떠날 때까지 있음)
    if (!o && !off && d < 26) { const n = createNpc(id); n.root.rotation.order = 'YXZ'; n.root.rotation.y = S.yaw; view.root.add(n.root); if (S.rock) view.root.add((n.rock = seaRock(S))); o = people[id] = { n, up: 0 }; }
    if (!o) continue;
    const on = talk?.id === id; o.up += ((on ? 1 : 0) - o.up) * (1 - exp(-dt * (on ? 9 : 4))); o.n.root.visible = !off && d < 30; if (o.n.rock) o.n.rock.visible = o.n.root.visible; if (!o.n.root.visible) continue;
    const A = S.at, B = S.out || A, u = o.up; o.n.root.position.set(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u + (S.hop || 0) * 4 * u * (1 - u), A[2] + (B[2] - A[2]) * u);
    const ty = atan2(S.cam[0][0] - B[0], S.cam[0][2] - B[2]) - S.yaw; o.n.root.rotation.y = S.yaw + atan2(sin(ty), cos(ty)) * u; // 숨은 방향 → 카메라 보기
    if (S.lean) { const c = o.n.char, out = u > 0.12; o.n.root.rotation.x = S.lean * (1 - u); c.arm.visible = out; c.hands.setShown(out); } // 숨어 있을 땐 손·방울 막대도 감춤
    if (S.lie) { o.n.root.rotation.x = (u - 1) * PI / 2; if (o.n.char.bag) o.n.char.bag.position.z = 0.02 + 0.18 * (1 - u); }
    o.n.tick(rt, dt, on && !['doing', 'end'].includes(talk.stage)); // 다 듣고 나면 다시 졸면서 말함
    if (S.lie) { const b = o.n.char.body.rotation; b.x *= u; b.z *= u; } // 누워 있을 땐 일자로 (서서 조는 기우뚱함 빼기)
  }
  nearId = ''; if (!off && free()) for (const id of ids) { const S = SPOT[id]; if (S && !(isMoved(id) && !people[id]?.n.root.visible) && hypot(p[0] - S.near[0], p[1] - S.near[1]) < S.r) nearId = id; }
  pin.classList.toggle('on', !!nearId);
  if (nearId) {
    const S = SPOT[nearId], s = parseFloat(pin.style.getPropertyValue('--s')) || 1; v.fromArray(S.pin || [S.at[0], 1.2, S.at[2]]); view.root.localToWorld(v).project(world.camera);
    const nx = v.x, ok = v.z < 1, ny = v.y; v.set(p[0], 1.2, p[1]); view.root.localToWorld(v).project(world.camera); // 내 캐릭터 반대쪽에 (이름표와 안 겹치게)
    const x = ok ? (nx * 0.5 + 0.5) * innerWidth + (v.x > nx ? -46 * s - pin.offsetWidth : 46 * s) : innerWidth / 2, y = ok ? (0.5 - ny * 0.5) * innerHeight : innerHeight * 0.6;
    pin.style.transform = `translate(${max(16, min(innerWidth - pin.offsetWidth - 16, x)).toFixed(1)}px, ${max(120 * s, min(innerHeight - 200 * s, y)).toFixed(1)}px)`;
  }
  if (partyOn()) tickParty(); else if (talk) T.tickBubble(dt); else if (!T.busy()) npcDoneToast();
  (stars ||= createStars(view.root, 'plaza', PLAZA.heightAt)).tick(rt, dt, p, !off && !T.busy());
}
const quit = () => { plazaApi.view?.setKimTalk(false); endParty(); T.closeBook(true); if (here()) T.close(); };
function hidden() { nearId = ''; pin?.classList.remove('on'); if (partyOn() || here() || (T.bookNow() && !document.body.classList.contains('home-on'))) quit(); } // 마을에서 연 수첩은 그대로

registerAddon({
  id: 'npc', talkKim,
  nearE: () => !!nearId,
  takesOver: () => !!here() || partyOn(), noWalk: () => !!T.bookNow(),
  camera: () => { if (partyOn()) return partyCam(); const S = SPOT[here()?.id]; return S ? { pos: S.cam[0], look: S.cam[1], dur: 0.6 } : null; },
  yieldTo: quit, // ⚡ 이야기 중에 빠른 매치가 잡힘
  frame, hidden,
});
export const npcDebug = { SPOT, people, open, next: T.next, close: T.close, openBook: T.openBook, get talk() { return T.talkNow(); }, get near() { return nearId; }, get stars() { return stars; }, playParty: (k, got = null) => playParty(k, got, plazaApi.view), party: partyDebug };
