// 🧭 숨은 단골들 — 겨울 마을 셋 (docs/dev/npc.md 4·7장): 가짜 펭귄(얼음 클럽 무리를 따라다님) · 눈사람 아이 · 별 보는 사람
//  내 화면에만 있음(네트워크 0건). E 글쇠는 마을의 가까운 것 안내('np:이름', homeView.js lookNear)를 그대로 씀. 말하기·수첩 = talk.js
import * as THREE from 'three';
import { srvNow } from '../../account.js';
import { hud } from '../../ui/hud.js';
import { nowPlaying, beatAt } from '../village/clubDance.js';
import { WALKERS, canStand, planOf, walkAt } from '../village/clubWalk.js';
import { SHOPS, walkY } from '../village/map.js';
import { slopeAt } from '../village/sledRide.js';
import { npcDid, waiting, wants } from './did.js';
import { npcDoneToast } from './done.js';
import { warmFine } from './fine/index.js';
import { createNpc } from './people.js';
import { isNeighbor, nextSay } from './neighbor.js';
import { createStars } from './stars.js';
import { createStroll } from './stroll.js';
import * as T from './talk.js';

const { hypot, atan2, exp, min, max, sin, cos, PI } = Math;
// at = 서 있는 곳 [x, z] · yaw = 평소 보는 쪽 · r = 이만큼 가까이 서야 말을 걸 수 있음(m) · see = 말할 때 카메라가 서면 좋은 쪽(각도, 사람에서 봄) · 위치 힌트는 없음
export const VSPOT = {
  penguin: { r: 1.15 },
  snowkid: { at: [67.1, 44.4], yaw: 1.4, r: 0.9, see: 1.4 },
  star: { at: [-2.2, -125.3], yaw: PI, r: 0.95, see: PI * 0.8 },
};
const wrap = (a) => atan2(sin(a), cos(a));

// o = { scene, st(내 자리), rules(걷기), party(), crew() → 🚂 내 기차가 몇 명인가, free() → 말을 걸 수 있는 때인가, onTalk(on), camera, homes() → 이사 온 단골의 문 앞 [{ id, at }] }
export function createVillageNpc(o) {
  const people = {}, stars = createStars(o.scene, 'village', walkY, (k, a, b) => (k === 'sled' ? slopeAt(a, b) : SHOPS[k]?.front)), P = VSPOT;
  const shadeG = new THREE.CircleGeometry(0.34, 16).rotateX(-PI / 2), shadeM = new THREE.MeshBasicMaterial({ color: 0x24406e, transparent: true, opacity: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  let shot = null, k = 0, near = '', bird = null; // shot = 말할 때 카메라 { pos, q } · bird = 가짜 펭귄 자리 { x, z, yaw, v }
  const here = () => { const t = T.talkNow(); return t && t === mineTalk ? t : null; }; let mineTalk = null;
  const shadeOf = () => { const m = new THREE.Mesh(shadeG, shadeM); m.renderOrder = 2; return m; };
  const walk = createStroll({ scene: o.scene, rules: o.rules, st: o.st, homes: o.homes || (() => []), shade: shadeOf, face: () => shot?.a, skip: (id) => !!people[id]?.n.root.visible }); // 🚶 이사 온 단골의 산책
  const who = (id) => (walk.on(id) && walk.people[id]) || people[id];
  const pos = (id) => (walk.on(id) ? walk.pos(id) : id === 'penguin' ? bird && [bird.x, bird.z] : P[id].at);
  const H = { root: o.scene, camera: () => o.camera, at: (id) => { const [x, z] = pos(id); return [x, walkY(x, z) + who(id).n.h + 0.16, z]; }, onTalk: (on) => { if (!on) mineTalk = null; o.onTalk?.(on); } };

  // 🐧 어른 펭귄 무리 옆을 같이 다님: 무리 가운데에서 1.7m 고리로 끌리고, 펭귄·나와는 안 겹치게 밀림
  function follow(dt) {
    const { song, sec, seed } = nowPlaying(srvNow()), plan = planOf(song, seed), b = beatAt(song, sec), L = WALKERS.map((w, i) => ({ ...walkAt(plan, i, b), s: w.s, baby: w.baby })), A = L.filter((w) => !w.baby);
    const cx = A.reduce((t, w) => t + w.x, 0) / A.length, cz = A.reduce((t, w) => t + w.z, 0) / A.length;
    if (!bird || hypot(bird.x - cx, bird.z - cz) > 9) bird = { x: cx - 1.4, z: cz - 1, yaw: 0, v: 0 };
    let dx = bird.x - cx, dz = bird.z - cz, d = hypot(dx, dz) || 0.01, vx = ((dx / d) * 1.75 - dx) * 2.2, vz = ((dz / d) * 1.75 - dz) * 2.2;
    for (const q of [...L.map((w) => [w.x, w.z, 0.55 + w.s * 0.42]), [o.st.x, o.st.z, 0.8]]) { const ex = bird.x - q[0], ez = bird.z - q[1], l = hypot(ex, ez) || 0.01; if (l < q[2]) { const f = ((q[2] - l) / l) * 7; vx += ex * f - ez * f * 0.4; vz += ez * f + ex * f * 0.4; } }
    const v = hypot(vx, vz), m = min(1, 3.4 / (v || 1)), nx = bird.x + vx * m * dt, nz = bird.z + vz * m * dt; if (canStand(nx, nz)) { bird.x = nx; bird.z = nz; }
    bird.v += (min(v, 3.4) - bird.v) * (1 - exp(-dt * 4)); const to = bird.v > 0.7 ? atan2(vx, vz) : atan2(cx - bird.x, cz - bird.z) + sin(srvNow() / 5200) * 0.7; bird.yaw += wrap(to - bird.yaw) * (1 - exp(-dt * 4));
  }
  // 📷 온몸이 다 보이는 쪽을 고름: 나를 비켜서(55도 넘게), 사이에 건물이 없고, see 쪽에 가까운 곳
  function aim(id) {
    const [x, z] = pos(id), y = walkY(x, z), h = who(id).n.h, mine = atan2(o.st.x - x, o.st.z - z), want = (walk.on(id) ? null : P[id].see) ?? mine + 1.2, D = 3.3; let best = want, bs = 1e9;
    for (let i = 0; i < 24; i++) { const a = (i / 24) * PI * 2; let s = Math.abs(wrap(a - want)); const c = Math.abs(wrap(a - mine)); if (c < 0.95) s += 6 - c * 3; for (let q = 0.4; q <= D + 0.3; q += 0.3) { const px = x + sin(a) * q, pz = z + cos(a) * q; if (o.rules.boxAt(px, pz, 0.12)) s += 4; if (walkY(px, pz) > y + 0.7) s += 4; } if (s < bs) { bs = s; best = a; } }
    const e = new THREE.Vector3(x + sin(best) * D, max(y + 1.35, walkY(x + sin(best) * D, z + cos(best) * D) + 0.6), z + cos(best) * D), m = new THREE.Matrix4().lookAt(e, new THREE.Vector3(x, y + h * 0.52, z), new THREE.Vector3(0, 1, 0));
    shot = { pos: e, q: new THREE.Quaternion().setFromRotationMatrix(m), a: best };
  }
  // 🕺 춤 부탁 세기: 1분(합쳐) · 노래 한 곡 끝까지
  let sec0 = 0, full = '', told = '', clock = 0;
  function dance() {
    const c = performance.now() / 1000, dt = min(1, c - (clock || c)); clock = c; // 진짜 흐른 시간 (느린 컴퓨터에서도 1분은 1분)
    const on = !!o.party()?.on, M = wants('dance'), S = wants('song');
    if (M && on) sec0 += dt; if (M ? sec0 >= 10 || (!on && sec0 >= 1) || sec0 + M.n >= M.goal : (sec0 = 0)) { const n = Math.floor(sec0); if (n > 0 && npcDid('dance', n)) sec0 -= n; }
    if (!S) { full = told = ''; return; }
    const { song, sec, i, seed } = nowPlaying(srvNow()), id = `${i}:${seed}`;
    if (full && full !== id) { if (on) npcDid('song'); full = ''; told = ''; return; } // 노래가 넘어갈 때까지 계속 춤
    if (full && !on) { full = ''; told = id; hud.toast('춤이 끊겼어요. 다음 노래부터 다시 세요', 2600); return; }
    if (!full && on && sec < 6) { full = id; hud.toast(`새 노래 ‘${song.name}’. 끝날 때까지 춤추면 돼요`, 3000); }
    else if (!full && on && told !== id) { told = id; hud.toast(`다음 노래부터 세요. ${Math.max(1, Math.ceil(song.len - sec))}초 뒤에 시작해요`, 3000); }
  }
  // 🚂 기차 부탁: 내가 낀 기차가 지금까지보다 길어지면 알림 (나까지 셈, 맨 앞이든 뒤든)
  function crew() { const M = wants('train'); if (!M) return; const v = min(M.goal, o.crew?.() || 1); if (v > 1 && v > M.n && !waiting('train', v)) npcDid('train', v); }
  let warmed = false, goals = []; // 🏒 최근 1분 안에 내가 넣은 때

  return {
    get talking() { return !!here(); }, get noWalk() { return !!here() || !!T.bookNow(); }, people, stars, get bird() { return bird; }, walk, walkers: () => walk.walkers(), get near() { return near; },
    pin(id) { const q = pos(id); return q && [q[0], walkY(...q) + 0.95, q[1]]; },
    talk(id) { if (!who(id)) return; o.st.path = []; T.open(id, walk.on(id) ? { ...H, say: () => nextSay(id, 'walk') } : H); mineTalk = T.talkNow(); if (mineTalk) aim(id); },
    goal() { npcDid('goal'); if (!wants('rush')) { goals = []; return; } const t = performance.now(); goals = [...goals.filter((q) => t - q < 60000), t]; npcDid('rush', min(4, goals.length)); },
    push(q) { npcDid('push', q > 75 ? 1 : 0); }, ride() { npcDid('sled'); }, made() { npcDid('snowman'); }, // 🛷 '완벽한 출발!'과 같은 기준 · ⛄
    // 🐧 얼음 클럽 펭귄이 비켜 줄 것 (가짜 펭귄 자리 + 말하는 동안 카메라 앞)
    dodge() { if (!bird || !people.penguin?.n.root.visible) return []; const L = [{ x: bird.x, z: bird.z, r: 0.42 }]; if (here()?.id === 'penguin' && shot) for (const q of [0.35, 0.65, 0.95]) L.push({ x: bird.x + (shot.pos.x - bird.x) * q, z: bird.z + (shot.pos.z - bird.z) * q, r: 0.65 }); return L; },
    tick(t, dt) {
      T.ask(); const off = T.off(), ids = T.opened(), now = here(); near = '';
      if (!warmed && !off && ids.length) { warmed = true; warmFine(ids.filter((id) => P[id])); } // 👗 들어오는 로딩 창 뒤에서 옷을 한 벌씩 미리 만듦
      for (const id of Object.keys(P)) {
        if (off || !ids.includes(id)) { if (people[id]) people[id].n.root.visible = people[id].shade.visible = false; continue; }
        if (walk.on(id)) { if (people[id]) people[id].n.root.visible = people[id].shade.visible = false; continue; } // 🚶 산책 중이면 stroll.js가 그림
        const talking = now?.id === id; if (id === 'penguin' && hypot(o.st.x, o.st.z) < 60 && !talking) follow(dt);
        const q = pos(id); if (!q) continue; const d = hypot(o.st.x - q[0], o.st.z - q[1]); let u = people[id];
        if (isNeighbor(id) && !talking && !(u?.n.root.visible && d < 14)) { if (u) u.n.root.visible = u.shade.visible = false; continue; } // 🏠 마을 집으로 이사 감 (막 끝낸 날은 내가 떠날 때까지 있음)
        if (!u) { if (d > 34) continue; const n = createNpc(id), shade = shadeOf(); o.scene.add(n.root, shade); u = people[id] = { n, shade, yaw: P[id].yaw || 0 }; }
        const v = d < 45; u.n.root.visible = u.shade.visible = v; if (!v) continue;
        const base = id === 'penguin' ? bird.yaw : P[id].yaw, y = walkY(...q); u.yaw += wrap((talking && shot ? shot.a : base) - u.yaw) * (1 - exp(-dt * (talking ? 8 : 5)));
        u.n.root.position.set(q[0], y + 0.02, q[1]); u.n.root.rotation.y = u.yaw; u.shade.position.set(q[0], y + 0.035, q[1]); u.n.tick(t, dt, talking && !['doing', 'end'].includes(now.stage));
        if (!T.busy() && o.free() && d < P[id].r) near = id;
      }
      const w = walk.tick(t, dt, now?.id); if (w && !near && !T.busy() && o.free()) near = w;
      dance(); crew(); stars.tick(t, dt, [o.st.x, o.st.z], !off && o.free() && !T.busy());
      if (now) T.tickBubble(dt); else if (!T.busy()) npcDoneToast();
    },
    // 평소 카메라가 정해진 뒤에 부름 → 말하는 동안 그 사람 앞으로 (0.5초)
    cam(camera, dt) {
      k = max(0, min(1, k + (here() ? dt / 0.55 : -dt / 0.4))); if (!k || !shot) return; const e = k * k * (3 - 2 * k);
      camera.position.lerp(shot.pos, e); camera.quaternion.slerp(shot.q, e);
    },
    leave() { if (here()) { T.closeBook(true); T.close(); } walk.leave(); k = 0; shot = null; near = ''; stars.clear(); full = ''; for (const u of Object.values(people)) u.n.root.visible = u.shade.visible = false; },
  };
}
