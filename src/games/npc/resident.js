// 🏠 이사 온 단골의 집 안 (docs/dev/npc.md 11장): 사람 · 그 집 소품 · 놀거리 하나. 내 화면에만 있음(네트워크 0건). homeView.js가 부르고 말하기는 talk.js 그대로
//  E 안내 = 'np:이름'(말 걸기) · 'rs:이름'(그 집 놀거리). 가구 자리 = homes.js
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { playAlarmClock, playUI } from '../../audio.js';
import { talkBubble } from '../village/kid.js';
import { createNpc } from './people.js';
import { nextSay } from './neighbor.js';
import { KID_FURN, PENGUIN_FURN } from './neighborFurnVillage.js';
import { ANGLER_FURN, BUTLER_FURN, TOWER_TOP } from './neighborFurnPlaza.js';
import { BAKER_FURN, STAR_FURN, bakeryRoom } from './neighborFurnLast.js';
import { account, fishDex } from '../../account.js';
import { CAT_NAME } from '../cats/rules.js';
import { makeZzz } from '../cats/models.js';
import { makeNewCat } from '../cats/newCat.js';
import { FISH } from '../fishing/data.js';
import * as T from './talk.js';
import { hushVoice, speak } from '../residents/voice.js';

const { PI, sin, cos, min, max, exp, atan2, hypot } = Math, F = 0.05; // F = 마루 윗면

// 자명종 (앞 = +z, 높이 약 0.22m): 몸통(시계마다 다른 색) + 숫자판·바늘·종(같은 색, 꼭짓점 색) → 두 번에 모두 그림
const bodyGeo = () => new THREE.CylinderGeometry(0.085, 0.085, 0.06, 20).rotateX(PI / 2).translate(0, 0.11, 0);
function faceGeo() {
  const L = [], put = (g, c, x, y, z, rx = 0, rz = 0) => { g = g.index ? g.toNonIndexed() : g; g.rotateX(rx).rotateZ(rz).translate(x, y, z); const k = new THREE.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([k.r, k.g, k.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); L.push(g); };
  put(new THREE.CylinderGeometry(0.07, 0.07, 0.012, 20), '#fff8e8', 0, 0.11, 0.029, PI / 2);
  put(new THREE.BoxGeometry(0.01, 0.045, 0.006), '#3a3f55', 0, 0.13, 0.038); put(new THREE.BoxGeometry(0.01, 0.035, 0.006), '#3a3f55', 0.014, 0.103, 0.038, 0, 1.1);
  for (const s of [-1, 1]) { put(new THREE.SphereGeometry(0.036, 12, 8, 0, PI * 2, 0, PI / 2), '#f0c24a', s * 0.052, 0.185, 0, 0, -s * 0.5); put(new THREE.CylinderGeometry(0.008, 0.01, 0.05, 6), '#8d6a45', s * 0.052, 0.025, 0, 0, s * 0.4); }
  put(new THREE.TorusGeometry(0.022, 0.005, 5, 10, PI), '#f0c24a', 0, 0.212, 0); const g = mergeGeometries(L); L.forEach((q) => q.dispose()); return g;
}

const ROOM = {
  // 🚗 지각 대리: 침대에서 자고, 자명종이 방 안 가득. 큰 자명종을 울리면 모두 울리고 벌떡 일어났다가 다시 잠
  late: {
    at: [2, 0.83, -0.72], yaw: 0, out: [1.95, 0.6, -1.25], hop: 0.35, h: 1.66, near: [1.25, -1.25], r: 1.2, pin: [1.7, 1.15, -1.35], bed: 'bed', // at = 누운 발 자리(머리는 −z) · out = 일어서는 곳(침대 위)
    cam: [[-0.95, 1.75, 0.35], [1.95, 1.32, -1.25]], toy: { at: [-2.25, -0.75], r: 1.25, pin: [-2.1, 1.35, -0.75], text: '자명종 울리기' }, wake: ['헉! 지각이다!', '아, 나 이사 왔지…'],
    clocks: [ // [x, y, z, 방향, 크기, 색] 첫째 = 울리는 큰 자명종
      [-2.22, 0.9, -0.75, PI / 2, 1.75, '#ef6f5e'], [1.25, 0.9, -2.2, 0.1, 1.1, '#7fc4b4'], [-0.82, 0.67, -2.2, 0.3, 1, '#f2c14e'], [0.35, F, -2.2, -0.2, 1.1, '#8fb7e6'], [1.36, F, -0.3, -0.5, 1.2, '#f39ab0'],
      [2.25, F, -0.2, -0.3, 1, '#7fc4b4'], [1.95, F, 1.0, -0.9, 1.25, '#ef6f5e'], [0.35, 0.08, 0.85, 0.5, 1.1, '#f2c14e'], [-0.3, 0.08, 0.25, -0.3, 0.9, '#8fb7e6'], [-2.25, F, 0.35, 1.3, 1.1, '#b79be0'],
      [-1.9, F, 2.25, 2.4, 1.3, '#7fc4b4'], [-1.35, F, 2.3, 2.9, 1, '#f39ab0'], [0.9, F, 2.25, -2.9, 1.15, '#8fb7e6'], [1.5, F, 2.2, -2.6, 0.95, '#f2c14e'],
    ],
  },
  // 🐧 가짜 펭귄: 깔개 옆에서 몸을 흔들고, 미러볼을 켜면 같이 춤. 여벌 펭귄 옷. props = [만드는 것, x, y, z, 방향, 크기, 부딪히는 반지름]
  penguin: {
    stand: [-0.55, F, 0.45], yaw: PI - 0.3, near: [-0.55, 0.45], r: 1.25, pin: [-0.55, 1.05, 0.45], cam: [[0.5, 1.45, -2.0], [-0.6, 0.85, 0.45]], // 문이 뒤쪽(−z) 벽
    toy: { at: [0.75, -0.1], r: 0.95, pin: [0.65, 1.75, 0.15], text: '미러볼 켜기' }, len: 12, wake: ['이 노래 알죠?', '꽥! 아무도 안 볼 때가 제일 신나요!'],
    props: [[PENGUIN_FURN.A, 0.65, F, 0.15], [PENGUIN_FURN.B, -1.95, F, 1.15, PI * 0.75, 1, 0.42]],
  },
  // 🎣 낚시 영감: 벽난로 앞 낚시 의자에 앉아 대야에 드리움. 양동이를 들여다보면 내가 잡은 가장 큰 물고기 이야기
  angler: {
    stand: [-1.59, F + 0.26, 0.9], yaw: 2.3, sit: true, near: [-1.3, 0.55], r: 1.15, pin: [-1.5, 1.25, 0.85], cam: [[0.75, 1.55, -1.25], [-1.4, 1.02, 0.75]], // 문이 뒤쪽(−z) 벽
    toy: { at: [0.25, 0.15], r: 1, pin: [0.35, 0.85, 0.45], text: '양동이 들여다보기' }, len: 6, wake: () => bigFish(),
    props: [[ANGLER_FURN.B, 0.35, F + 0.03, 0.45, -2.6, 1.1, 0.24], [ANGLER_FURN.A, -1.5, F, 0.82, 2.3, 1, 0.4]],
  },
  // 🐱 고양이 집사: 고양이들이 소파·캣타워·깔개를 다 차지하고 집사는 서 있음. 밥상을 열면 깔개 위 셋이 냠냠
  butler: {
    stand: [-1.3, F, -0.75], yaw: -PI / 2 + 0.3, near: [-1.3, -0.75], r: 1.25, pin: [-1.3, 1.1, -0.75], cam: [[-3.75, 1.5, 0.35], [-1.35, 0.85, -0.6]], // 문이 왼쪽(−x) 벽
    toy: { at: [-2.45, 0.55], r: 1.05, pin: [-1.75, 0.75, 1], text: '밥상 열기' }, len: 5, wake: () => bestPal(),
    props: [[BUTLER_FURN.B, -1.75, F + 0.03, 1, -PI / 2, 1.1, 0.24], [BUTLER_FURN.A, 0.5, F, 1.55, -PI / 2, 1, 0.34]],
    cats: [['cheese', -2.25, F + 0.03, 1.35, 2.2, 'sit', 1], ['tuxedo', -1.7, F + 0.03, 1.72, PI, 'loaf', 1], ['calico', -1.2, F + 0.03, 1.2, -1.9, 'groom', 1], ['siamese', 0.5, F + TOWER_TOP, 1.55, -1.3, 'sleep'], ['mackerel', -2.8, F + 0.46, -1.95, 0.3, 'loaf'], ['black', -2.15, F + 0.46, -1.95, -0.3, 'sleep']], // [누구, x, y, z, 방향, 몸짓, 밥상에 모임]
  },
  // 🍞 김제빵: 광장 빵집 안. 계산대 뒤에 서 있고, 오븐을 열면 갓 구운 빵
  baker: {
    stand: [0.75, F, -1.5], yaw: 0, near: [0.75, 0.0], r: 1.25, pin: [0.75, 1.55, -1.5], cam: [[-0.35, 1.55, 1.35], [0.7, 1.12, -1.4]],
    toy: { at: [-1.5, -0.95], r: 0.95, pin: [-1.55, 1.75, -1.7], text: '오븐 열기' }, len: 6.4, wake: ['아, 조심해요! 뜨거워요.', '오늘 첫 빵은 늘 당신 거예요.'],
    props: [[BAKER_FURN.A, -1.55, F + 0.8, -1.95, 0, 1.75], [BAKER_FURN.B, 1.55, F, 1.55, -0.6, 1, 0.45], [bakeryRoom, 0, F, 0]],
    solid: [[-1.95, -2.0, 0.6], [-1.2, -2.0, 0.6], [-0.1, -0.75, 0.42], [0.35, -0.75, 0.42], [0.8, -0.75, 0.42], [1.25, -0.75, 0.42], [1.65, -0.75, 0.42], [2.15, 0.35, 0.34], [-0.35, -1.5, 0.5], [2.2, -0.8, 0.5]], // 계산대·오븐·바구니
  },
  // 🔭 별 보는 사람: 깔개 옆에서 올려다봄. 등을 켜면 밤하늘이 떠오르고 망원경 위로 별똥별
  star: {
    stand: [0.75, F, 0.35], yaw: PI - 0.25, near: [0.75, 0.35], r: 1.15, pin: [0.75, 1.1, 0.35], cam: [[0.3, 1.5, -2.0], [0.7, 0.92, 0.35]], // 문이 뒤쪽(−z) 벽
    toy: { at: [-0.55, -0.15], r: 1, pin: [-0.5, 0.85, 0.25], text: '밤하늘 켜기' }, len: 12, wake: ['하나, 둘, 셋… 저기 별똥별!', '봤어요? 소원은 제가 세어 둘게요.'], then: [1, 1.2],
    props: [[STAR_FURN.A, -0.5, F + 0.03, 0.25, 0, 1.25, 0.24], [STAR_FURN.B, -1.75, F, -0.55, PI - 0.4, 1, 0.34]],
  },
  // ⛄ 눈사람 아이: 난로 없는 방, 작은 눈사람들. 큰 눈사람을 누르면 모두 표정을 바꿈
  snowkid: {
    stand: [0.75, F, -0.05], yaw: 0.1, near: [0.75, -0.05], r: 1.2, pin: [0.75, 0.95, -0.05], cam: [[-0.25, 1.35, 2.4], [0.75, 0.75, -0.05]],
    toy: { at: [-0.95, -0.15], r: 1.15, pin: [-0.95, 1.05, -0.45], text: '눈사람 콕 찌르기' }, len: 3.6, wake: ['봤죠? 방금 움직였죠!', '에취! …나는 아니에요.'],
    props: [[KID_FURN.A, -0.95, F, -0.45, 0.25, 1.75, 0.34], [KID_FURN.A, -1.55, F, -1.75, 0.5, 1.1, 0.25], [KID_FURN.A, -0.55, F, -2.05, 0.1, 0.9, 0.22], [KID_FURN.A, -2.15, F, -0.75, 1.1, 1, 0.22], [KID_FURN.A, 2.1, F, 0.55, -0.5, 1.15, 0.25], [KID_FURN.A, 1.5, F, 1.95, -2.6, 0.9, 0.22], [KID_FURN.B, 2.05, F, 1.35, -0.5, 1, 0.28]],
  },
};


// 내가 잡은 가장 큰 물고기 (집에 들어올 때 한 번 물어봄) · 나와 가장 친한 고양이
let big = null;
const askFish = () => { big = null; fishDex().then((r) => { const e = (r?.dex || []).filter((q) => FISH[q.id] && q.best > 0).sort((a, b) => b.best - a.best)[0]; if (e) big = `${FISH[e.id].name} ${(+e.best).toFixed(1).replace(/\.0$/, '')}cm`; }).catch(() => {}); };
const bigFish = () => (big ? [`자네 기록이 ${big}였지.`, '나도 그런 놈은 몇 번 못 봤네.'] : ['아직 기록이 없구먼.', '한 마리 잡거든 들르게. 적어 두지.']);
const bestPal = () => { const e = Object.entries(account.cats || {}).filter(([id, c]) => CAT_NAME[id] && c.pts > 0).sort((a, b) => b[1].pts - a[1].pts)[0]; return e ? ['식사 시간입니다.', `${CAT_NAME[e[0]]} 님은 당신을 제일 기다리십니다.`] : ['식사 시간입니다.', '광장에서 먼저 쓰다듬어 보시지요.']; };

/* ── 놀거리: play(시작) · tick(t, dt, 시작하고 지난 초 | -1) · stop · dispose ── */
// 자명종 여러 개가 같이 울림
function clockToy(o, R) {
  const V = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
  const clocks = [[bodyGeo(), false], [faceGeo(), true]].map(([g, vertexColors]) => { const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors }), R.clocks.length); m.castShadow = true; o.scene.add(m); return m; });
  const lay = (t = 0, a = 0) => { R.clocks.forEach(([x, y, z, yaw, s], i) => { const w = a * sin(t * 62 + i * 1.7); M.compose(V.set(x, y + Math.abs(w) * 0.02, z), Q.setFromEuler(E.set(0, yaw + w * 0.12, w * 0.2)), new THREE.Vector3(s, s, s)); for (const m of clocks) m.setMatrixAt(i, M); }); for (const m of clocks) m.instanceMatrix.needsUpdate = true; };
  R.clocks.forEach((c, i) => clocks[0].setColorAt(i, new THREE.Color(c[5]))); lay(); for (const m of clocks) m.computeBoundingSphere();
  return { play: playAlarmClock, tick: (t, dt, k) => { if (k >= 0) lay(k, k < 2.4 ? 1 : 0); }, stop: () => lay(), dispose() { for (const m of clocks) { m.removeFromParent(); m.dispose(); m.geometry.dispose(); m.material.dispose(); } } };
}
// 그 단골의 가구들을 놓고, 첫째 것(눈사람은 모두)을 누름
function propToy(o, R) {
  const L = R.props.map(([make, x, y, z, yaw = 0, s = 1], i) => { const g = new THREE.Group(); make(g, i % 5); g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(s); g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; }); o.scene.add(g); return { g, make }; });
  if (o.id === 'penguin') L[0].g.userData.box = { x0: -2.5 - R.props[0][1], x1: 2.5 - R.props[0][1], z0: -2.25 - R.props[0][3], z1: 2.25 - R.props[0][3], h: 2.3, cam: o.camera };
  const same = L.filter((q) => q.make === L[0].make); let wait = [];
  const cats = (R.cats || []).map(([id, x, y, z, yaw, pose, eat], i) => { const g = makeNewCat(id), zz = pose === 'sleep' ? makeZzz() : null; g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(0.75); g.traverse((m) => { if (m.isMesh) m.raycast = () => {}; }); o.scene.add(g); if (zz) { zz.scale.multiplyScalar(0.75); zz.position.set(x, y + 0.42, z); o.scene.add(zz); } return { g, zz, pose, eat, i, y }; });
  if (o.id === 'angler') askFish();
  return {
    play() { playUI(o.id === 'penguin' ? 'rare' : 'click'); wait = same.map((q, i) => ({ q, at: i * 0.13 })); if (R.then) wait.push({ q: L[R.then[0]], at: R.then[1] }); }, // 가까운 것부터 차례로
    tick(t, dt, k) { wait = wait.filter((w) => (k >= w.at ? (w.q.g.userData.tap(), false) : true)); for (const q of L) q.g.userData.tick(t); for (const c of cats) { c.g.userData.anim(t + c.i * 1.7, c.eat && k > 0.4 && k < 4.2 ? 'eat' : c.pose); if (c.zz) c.zz.position.y = c.y + 0.42 + sin(t * 1.5 + c.i) * 0.03; } },
    stop() { wait = []; },
    dispose() { for (const c of cats) { c.g.removeFromParent(); if (c.zz) { c.zz.removeFromParent(); c.zz.material.map?.dispose(); c.zz.material.dispose(); } } for (const { g } of L) { g.removeFromParent(); g.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); if (m.isInstancedMesh) m.dispose(); for (const a of [].concat(m.material)) if (!a.userData.common) { a.map?.dispose(); a.dispose(); } }); } },
  };
}

// o = { id, scene, camera, st(내 자리), me(내 모습 그룹), blob, walkTo(x, z), onTalk(on) }
export function createResident(o) {
  const R = ROOM[o.id], n = createNpc(o.id, o.id === 'angler'), root = n.root, bub = talkBubble(), toy = (R.clocks ? clockToy : propToy)(o, R), len = R.len || 5, tall = R.h || n.h + 0.16;
  root.rotation.order = 'YXZ'; o.scene.add(root, bub.s); bub.s.visible = false; if (n.char.bag) n.char.bag.visible = false; // 집에서는 가방을 내려놓음
  const shot = (() => { const p = new THREE.Vector3(...R.cam[0]), m = new THREE.Matrix4().lookAt(p, new THREE.Vector3(...R.cam[1]), new THREE.Vector3(0, 1, 0)); return { p, q: new THREE.Quaternion().setFromRotationMatrix(m) }; })();
  const solid = [...(R.stand ? [[R.stand[0], R.stand[2], 0.45]] : []), ...(R.solid || []), ...(R.props || []).filter((p) => p[6]).map((p) => [p[1], p[3], p[6] + 0.14])]; // 내가 못 지나가는 둥근 자리
  let up = 0, k = 0, ring = -1, mineTalk = null, gone = false; // up 0 평소(누움) ~ 1 일어섬·나를 봄 · k = 말하는 카메라 · ring = 놀거리를 시작한 뒤 지난 시간(초)
  const end = () => { if (ring < 0) return; ring = -1; toy.stop(); bub.s.visible = false; };
  const head = () => [root.position.x, root.position.y + tall, root.position.z];
  const H = { root: o.scene, camera: () => o.camera, at: head, say: () => nextSay(o.id), onTalk: (on) => { if (!on) mineTalk = null; o.onTalk?.(on); } };
  const on = () => !!mineTalk && T.talkNow() === mineTalk, d = ([x, z]) => hypot(o.st.x - x, o.st.z - z);
  const talk = () => { if (T.busy() || gone) return; end(); o.st.path = []; T.open(o.id, H); mineTalk = T.talkNow(); };
  const cry = (t) => { bub.set(t); if (t) speak('wake', o.id, t); };
  let wake = []; const play = () => { if (ring >= 0 || T.busy()) return; ring = 0; wake = typeof R.wake === 'function' ? R.wake() : R.wake; toy.play(); };
  const turn = (to) => atan2(sin(to - R.yaw), cos(to - R.yaw)), look = R.out || R.stand;
  // 침대에서 자는 사람: 놀라면 벌떡 일어났다 다시 잠 · 서 있는 사람: 말하면 카메라를 보고, 놀 땐 들썩임
  function pose(t, dt) {
    const wake = R.bed ? ring > 0.4 && ring < 4.6 : false, want = on() || wake ? 1 : 0; up += (want - up) * (1 - exp(-dt * (want ? 9 : 4))); const u = up, yaw = R.yaw + turn(atan2(R.cam[0][0] - look[0], R.cam[0][2] - look[2])) * u, fun = ring >= 0 && !R.bed;
    if (R.bed) { const A = R.at, B = R.out; root.position.set(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u + R.hop * 4 * u * (1 - u), A[2] + (B[2] - A[2]) * u); root.rotation.x = ((u - 1) * PI) / 2; }
    else { const j = fun && o.id === 'snowkid' && ring < 1.6 ? Math.abs(sin(ring * 6)) * 0.12 : 0; root.position.set(R.stand[0], R.stand[1] + j, R.stand[2]); }
    root.rotation.y = (R.sit ? R.yaw : yaw) + (fun && o.id === 'penguin' ? sin(ring * 1.5) * 1.1 * min(1, ring, len - ring) : 0);
    if (n.char.userData) n.char.userData.wing = fun && o.id === 'penguin' ? 0.5 + 0.4 * sin(t * 12) : 0;
    n.tick(t, dt, (on() && !T.bookNow()) || (R.bed && ring > 0.4 && ring < 2.9)); if (R.bed) { const b = n.char.body.rotation; b.x *= u; b.z *= u; }
  }
  const api = {
    get talking() { return on(); }, get noWalk() { return on() || !!T.bookNow(); }, get up() { return up; }, get ringing() { return ring >= 0; }, talk, play,
    near() { if (T.busy()) return null; const a = d(R.near), b = d(R.toy.at), L = [a < R.r && { key: 'np:' + o.id, d: a }, b < R.toy.r && ring < 0 && { key: 'rs:' + o.id, d: b }].filter(Boolean).sort((p, q) => p.d - q.d); return L[0] || null; },
    text: () => R.toy.text, pin: (key) => (key.startsWith('np:') ? R.pin : R.toy.pin),
    // 누른 가구가 그 사람 것이면 대신 처리 → true (침대 = 말 걸기)
    tap(it) { if (!R.bed || it?.f !== R.bed) return false; if (d(R.near) < R.r) talk(); else o.walkTo(...R.near); return true; },
    tick(t, dt) {
      if (ring >= 0) { const was = ring; ring += dt; if (was < 0.5 && ring >= 0.5) cry(wake[0]); if (was < 2.9 && ring >= 2.9 && len > 3) cry(wake[1]); if (ring > 6 && bub.s.visible) bub.s.visible = false; if (ring > len) end(); }
      toy.tick(t, dt, ring); pose(t, dt);
      for (const [x, z, r] of solid) { const a = o.st.x - x, b = o.st.z - z, l = hypot(a, b) || 0.01; if (l < r) { o.st.x = x + (a / l) * r; o.st.z = z + (b / l) * r; } }
      if (on()) T.tickBubble(dt); else if (bub.s.visible) { bub.s.position.set(...head()); bub.fit(o.camera, dt); }
    },
    // 평소 카메라가 정해진 뒤에 부름 → 말하는 동안 그 사람 앞으로 (사이를 내 몸이 가리면 잠깐 숨김)
    cam(camera, dt) {
      k = max(0, min(1, k + (on() ? dt / 0.55 : -dt / 0.4))); if (!k) return; const e = k * k * (3 - 2 * k); camera.position.lerp(shot.p, e); camera.quaternion.slerp(shot.q, e);
      const [a, b] = R.cam, x = b[0] - a[0], z = b[2] - a[2], f = max(-0.3, min(1, ((o.st.x - a[0]) * x + (o.st.z - a[2]) * z) / (x * x + z * z))); if (k > 0.3 && hypot(o.st.x - a[0] - x * f, o.st.z - a[2] - z * f) < 0.75) o.me.visible = o.blob.visible = false;
    },
    dispose() { gone = true; hushVoice('wake'); if (on()) { T.closeBook(true); T.close(); } root.removeFromParent(); toy.dispose(); bub.s.removeFromParent(); bub.dispose(); },
  };
  return api;
}
