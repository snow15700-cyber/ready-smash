// 🎉 숨은 단골들 — 겨울 잔치 · 완전 정복 장면 (docs/dev/npc.md 10장). 내 화면에만(네트워크 0건): 해 질 녘 김제빵 탁구대에 일곱 단골 + 나
//  · 시작·끝은 까만 화면으로 가려서 하늘(skyHold)·광장 사람 숨김이 바뀌는 순간이 안 보임. 보상은 이미 받은 뒤 부름(중간에 닫아도 안 잃음)
//  · 순서: 넓게(한 명씩 도착할 때마다 전구가 켜짐, 정복 때는 이미 모여 있음) → 한 사람씩 한마디 → 다 같이 → 보상 판
import * as THREE from 'three';
import { myEquip } from '../../account.js';
import { PLAZA } from '../../arena-plaza.js';
import { playCrowd, playGacha, playKeyHome, playUI } from '../../audio.js';
import { applyLook } from '../../items.js';
import { skyHold } from '../../plazaSky.js';
import { makeCharacter } from '../../scene.js';
import { pillHtml, world } from '../../ui/state.js';
import { TOON } from '../../outfits.js';
import { hidePaddle } from '../fishing/world.js';
import { talkBubble } from '../village/kid.js';
import { NPC, PARTIES } from './data.js';
import { createNpc } from './people.js';
import { hushVoice, speak } from '../residents/voice.js';

const { sin, cos, PI, max, min, abs, exp, atan2, hypot } = Math, K = PLAZA.kim, TOP = 0.765, ease = (x) => { x = min(1, max(0, x)); return x * x * (3 - 2 * x); };
// 앉은 자리 (탁구대 가운데에서 [x, z]) — 카메라가 남쪽에 있어 남쪽은 비움. 도착하는 차례 = 적힌 차례
const SEATS = [['baker', 2.12, 0.42], ['late', 1.16, -1.3], ['angler', -1.44, -1.16], ['butler', 0.5, -1.36], ['penguin', -0.8, -1.34], ['snowkid', -0.16, -1.24], ['star', 1.84, -1.0]], ME = [-2.08, 0.3];
const TINT = ['#ffd36b', '#ff8f6b', '#8fd8ff', '#ffb3d1', '#a8e6a1', '#ffffff', '#c9b3ff'], ARRIVE = 0.62, SAY = 3.3;
const C = new Map(), toon = (c) => { if (!C.has(c)) C.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: TOON })); return C.get(c); };
let softTex = null;
const soft = () => { if (softTex) return softTex; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.3, '#ffffff80'); q.addColorStop(1, '#ffffff00'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return (softTex = new THREE.CanvasTexture(c)); };
const glowMat = (color, opacity = 1) => new THREE.SpriteMaterial({ map: soft(), color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false });
const put = (g, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, typeof m === 'string' ? toon(m) : m); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };

/* ── 상 차림 ── */
function food(g, lit) {
  const cyl = (a, b, h, c, x, y, z, n = 28) => put(g, new THREE.CylinderGeometry(a, b, h, n), c, x, y, z), T = TOP;
  // 큰 케이크: 세 단 + 크림 방울 + 딸기 + 초
  const X = 0, Z = 0, table = g, CK = [0.62, 0.12, 0.76]; g = new THREE.Group(); g.position.set(CK[0], T, CK[1]); g.scale.setScalar(CK[2]); table.add(g); let y = 0.02; cyl(0.36, 0.36, 0.02, '#f3ead8', X, 0.01, Z, 36);
  [[0.3, 0.17, '#fff4e2'], [0.215, 0.15, '#f7c9cf'], [0.13, 0.13, '#fff4e2']].forEach(([r, h, c], i) => {
    cyl(r, r, h, c, X, y + h / 2, Z, 36); const n = 14 - i * 3; for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2; put(g, new THREE.SphereGeometry(0.03 - i * 0.004, 10, 8), i === 1 ? '#fff4e2' : '#ffffff', X + sin(a) * r * 0.93, y + h, Z + cos(a) * r * 0.93); if (i < 2 && k % 2) put(g, new THREE.ConeGeometry(0.024, 0.045, 10), '#e2433f', X + sin(a) * r * 0.86, y + h + 0.035, Z + cos(a) * r * 0.86); } y += h;
  });
  for (let k = 0; k < 7; k++) { const a = (k / 7) * PI * 2, q = k ? 0.085 : 0, x = X + sin(a) * q, z = Z + cos(a) * q; cyl(0.009, 0.009, 0.09, TINT[k], x, y + 0.045, z, 8); const f = put(g, new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe08a' }), x, y + 0.108, z); f.scale.y = 1.7; f.castShadow = false; }
  lit.push([CK[0], T + (y + 0.12) * CK[2], CK[1], '#ffc45e', 0.6]); g = table;
  // 크루아상 접시 · 바게트 바구니 · 식빵 · 둥근 빵
  const crois = (x, h, z, r) => { const o = new THREE.Group(); o.position.set(x, h, z); o.rotation.y = r; g.add(o); for (let i = -3; i <= 3; i++) { const a = i * 0.36, s = put(o, new THREE.SphereGeometry(0.047 - abs(i) * 0.008, 12, 9), i % 2 ? '#d98f3e' : '#e7a653', sin(a) * 0.09, 0.03, cos(a) * 0.09 - 0.09); s.scale.set(1, 0.85, 1.15); } };
  cyl(0.24, 0.2, 0.025, '#fbf7ee', -0.42, T + 0.013, 0.32); for (const [x, h, z, r] of [[-0.52, 0.025, 0.36, 0.2], [-0.34, 0.025, 0.36, -0.5], [-0.43, 0.025, 0.22, 2.9], [-0.43, 0.085, 0.31, 0.9]]) crois(x, T + h, z, r);
  cyl(0.19, 0.15, 0.15, '#b07a42', -1.02, T + 0.075, -0.1, 18); cyl(0.2, 0.2, 0.025, '#c8955a', -1.02, T + 0.15, -0.1, 18); for (let i = 0; i < 5; i++) { const b = put(g, new THREE.CapsuleGeometry(0.036, 0.3, 5, 10), i % 2 ? '#d9994e' : '#e8b264', -1.02 + (i - 2) * 0.055, T + 0.27, -0.1 + (i % 2 ? 0.05 : -0.04)); b.rotation.set(0.16 * (i % 2 ? 1 : -1), 0, (2 - i) * 0.17); }
  for (let i = 0; i < 4; i++) put(g, new THREE.SphereGeometry(0.075, 16, 10), i % 2 ? '#dd9a4f' : '#c97f38', 1.12 + (i % 2) * 0.13, T + 0.045, 0.28 + (i >> 1) * 0.13 - 0.02).scale.y = 0.72;
  const loaf = put(g, new THREE.CapsuleGeometry(0.075, 0.2, 6, 14), '#cf8a42', -0.6, T + 0.07, -0.38); loaf.rotation.z = PI / 2; loaf.scale.z = 1.15; for (let i = -1; i < 2; i++) { const s = put(g, new THREE.TorusGeometry(0.078, 0.008, 6, 14, PI), '#f3cf96', -0.6 + i * 0.08, T + 0.07, -0.38); s.rotation.y = PI / 2; }
  // 영감이 가져온 물고기 · 컵
  const f = new THREE.Group(); f.position.set(-0.98, T + 0.03, 0.42); f.rotation.y = 0.35; g.add(f); const pl = put(f, new THREE.CylinderGeometry(0.27, 0.23, 0.022, 28), '#dfeaf2', 0, -0.018, 0); pl.scale.z = 0.62; const b = put(f, new THREE.SphereGeometry(0.17, 18, 12), '#6d93b8', 0, 0.045, 0); b.scale.set(1.12, 0.36, 0.46); const t = put(f, new THREE.ConeGeometry(0.075, 0.12, 4), '#547a9f', 0.23, 0.045, 0); t.rotation.z = PI / 2; t.scale.z = 0.35; put(f, new THREE.SphereGeometry(0.013, 8, 6), '#1c2430', -0.13, 0.085, 0.055);
  const mug = (x, z, c) => { cyl(0.04, 0.034, 0.09, c, x, T + 0.045, z, 16); cyl(0.034, 0.034, 0.006, '#7a4a2c', x, T + 0.09, z, 14); const h = put(g, new THREE.TorusGeometry(0.024, 0.007, 6, 12), c, x + 0.045, T + 0.047, z); h.castShadow = false; };
  [[1.2, -0.35, '#e8685c'], [0.98, -0.6, '#f6f1e6'], [0.08, -0.6, '#f0b94a'], [-0.25, -0.6, '#6aa7e7'], [-1.2, -0.56, '#8cc08a'], [-1.24, 0.12, '#f6f1e6'], [0.2, 0.46, '#c9b3ff']].forEach((m) => mug(...m));
  for (const [x, z] of [[-0.16, 0.55], [1.26, 0.02], [-1.28, 0.62]]) { cyl(0.045, 0.05, 0.012, '#c9a45c', x, T + 0.006, z, 18); cyl(0.022, 0.022, 0.1, '#fff6e2', x, T + 0.06, z, 12); const q = put(g, new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffe08a' }), x, T + 0.128, z); q.scale.y = 1.8; q.castShadow = false; lit.push([x, T + 0.13, z, '#ffb648', 0.42]); }
}
/* ── 줄전구: 기둥 넷 + 일곱 색 묶음(한 명 도착할 때마다 한 묶음씩 켜짐) ── */
function lights(g) {
  const P = [[-3.1, -2.35], [3.25, -2.35], [3.25, 1.75], [-3.1, 1.75]], H = 2.95, on = new Array(7).fill(0), bulbs = [], pts = [];
  for (const [x, z] of P) { put(g, new THREE.CylinderGeometry(0.035, 0.05, H, 10), '#5b4334', x, H / 2, z); put(g, new THREE.SphereGeometry(0.075, 12, 9), '#efe0c2', x, H + 0.04, z); }
  const line = (a, b, sag) => { let q = null; for (let i = 0; i <= 18; i++) { const u = i / 18, p = [a[0] + (b[0] - a[0]) * u, H - 4 * sag * u * (1 - u), a[1] + (b[1] - a[1]) * u]; if (q) pts.push(...q, ...p); q = p; if (i % 2 && i < 18) bulbs.push(p); } };
  line(P[0], P[1], 0.42); line(P[1], P[2], 0.3); line(P[3], P[0], 0.3); line(P[0], P[2], 0.5); line(P[1], P[3], 0.5); // 앞(남쪽) 줄은 카메라를 가려서 안 맴
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#2a2230' })));
  const geo = new THREE.SphereGeometry(0.055, 10, 8), mats = TINT.map((c) => new THREE.MeshBasicMaterial({ color: c })), glows = TINT.map((c) => glowMat(c, 0)), dark = new THREE.Color('#4a4250'), col = TINT.map((c) => new THREE.Color(c));
  bulbs.forEach((p, i) => { const k = i % 7, b = new THREE.Mesh(geo, mats[k]); b.position.set(p[0], p[1] - 0.075, p[2]); b.scale.y = 1.25; g.add(b); const s = new THREE.Sprite(glows[k]); s.position.copy(b.position); s.scale.setScalar(0.62); g.add(s); });
  return { on, tick(t, dt) { for (let k = 0; k < 7; k++) { const w = (this.lv[k] += (on[k] - this.lv[k]) * (1 - exp(-dt * 7))), f = w * (0.86 + 0.14 * sin(t * 2.3 + k * 1.9)); mats[k].color.copy(dark).lerp(col[k], f); glows[k].opacity = f * 0.75; } }, lv: new Array(7).fill(0) };
}
/* ── 일곱 별 별자리 (정복 때): 한마디 할 때마다 그 사람 머리에서 별이 올라가 이어짐 ── */
const SKY = [[2.3, 3.0], [1.6, 3.5], [0.85, 3.32], [0.1, 3.72], [-0.65, 3.44], [-1.35, 3.8], [-2.1, 3.15]];
function constellation(g) {
  const L = SKY.map(([x, y], i) => { const s = new THREE.Sprite(glowMat(TINT[i], 0)), c = new THREE.Sprite(glowMat('#fff6d8', 0)); s.scale.setScalar(0.85); c.scale.setScalar(0.34); g.add(s, c); return { at: new THREE.Vector3(x, y, -2.1), from: new THREE.Vector3(), t: -1, s, c }; });
  const m = new THREE.MeshBasicMaterial({ color: '#e6e4ff', transparent: true, opacity: 0.9, fog: false, toneMapped: false }), geo = new THREE.CylinderGeometry(0.011, 0.011, 1, 6).translate(0, 0.5, 0), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  const lines = L.slice(1).map((B, i) => { const A = L[i], o = new THREE.Mesh(geo, m); dir.subVectors(B.at, A.at); o.position.copy(A.at); o.quaternion.setFromUnitVectors(up, dir.clone().normalize()); o.visible = false; g.add(o); return { A, B, o, len: dir.length() }; });
  return {
    go(i, from) { const S = L[i]; if (!S || S.t >= 0) return; S.t = 0; S.from.copy(from); }, all() { L.forEach((S) => { if (S.t < 0) { S.from.copy(S.at); S.t = 1; } }); },
    tick(t, dt) {
      L.forEach((S, i) => { if (S.t < 0) return; S.t += dt; const u = ease(S.t / 1.3); S.s.position.lerpVectors(S.from, S.at, u); S.s.position.y += sin(u * PI) * 0.35; S.c.position.copy(S.s.position); S.c.position.z += 0.01; const k = min(1, S.t * 3) * (0.8 + 0.2 * sin(t * 2.6 + i * 1.7)); S.s.material.opacity = k * 0.9; S.c.material.opacity = k; });
      for (const q of lines) { const u = q.A.t >= 0 && q.B.t >= 0 ? ease((min(q.A.t, q.B.t) - 1.2) / 0.6) : 0; q.o.visible = u > 0; q.o.scale.y = max(0.001, u * q.len); }
    },
  };
}
// 눈 + 마지막 꽃가루
function flakes(g) {
  const N = 240, M = 160, P = new Float32Array(N * 3), Q = new Float32Array(M * 3).fill(-99), QC = new Float32Array(M * 3), V = new Float32Array(M * 3), c = new THREE.Color();
  for (let i = 0; i < N; i++) P.set([(Math.random() - 0.5) * 11, Math.random() * 5, (Math.random() - 0.5) * 9], i * 3);
  for (let i = 0; i < M; i++) c.set(TINT[i % 7]).toArray(QC, i * 3);
  const mk = (a, m) => { const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(a, 3)); const p = new THREE.Points(o, m); p.frustumCulled = false; g.add(p); return p; };
  const sn = mk(P, new THREE.PointsMaterial({ map: soft(), color: '#ffffff', size: 0.075, transparent: true, depthWrite: false, opacity: 0.95 })), pa = mk(Q, new THREE.PointsMaterial({ size: 0.055, vertexColors: true, toneMapped: false })); pa.geometry.setAttribute('color', new THREE.BufferAttribute(QC, 3)); let hot = 0;
  return {
    pop() { hot = 6; for (let i = 0; i < M; i++) { const s = i % 2 ? 1 : -1, a = Math.random() * 2 - 1; Q.set([s * 2.6, 1.6, -1.6 + Math.random() * 0.4], i * 3); V.set([-s * (0.4 + Math.random() * 2.6), 3.2 + Math.random() * 2.6, a * 1.4 + 0.9], i * 3); } },
    tick(t, dt) {
      for (let i = 0; i < N; i++) { P[i * 3 + 1] -= dt * (0.42 + (i % 5) * 0.05); P[i * 3] += sin(t * 0.7 + i) * dt * 0.12; if (P[i * 3 + 1] < 0) P[i * 3 + 1] = 5; } sn.geometry.attributes.position.needsUpdate = true;
      if (hot > 0) { hot -= dt; for (let i = 0; i < M; i++) { const j = i * 3; V[j + 1] -= dt * 4.2; if (V[j + 1] < -0.9) V[j + 1] = -0.9; V[j] *= 1 - dt * 1.1; V[j + 2] *= 1 - dt * 1.1; Q[j] += (V[j] + sin(t * 5 + i) * 0.25) * dt; Q[j + 1] = max(0.02, Q[j + 1] + V[j + 1] * dt); Q[j + 2] += V[j + 2] * dt; } pa.geometry.attributes.position.needsUpdate = true; }
    },
  };
}

let cur = null;
export const partyOn = () => !!cur, partyCam = () => cur?.cam || null, partyKey = (code) => cur?.key(code);
// 시작: kind 'party' | 'master' · got = 방금 받은 보상(다시 보기면 null) · view = 광장 화면 · done() = 끝나고 광장으로 돌아올 때
export function playParty(kind, got, view, done) {
  if (cur) return; const E = PARTIES[kind], root = new THREE.Group(), stage = new THREE.Group(), ui = document.createElement('div'), lit = []; root.add(stage); stage.position.set(K.x, 0, K.z);
  ui.id = 'npc-party'; ui.innerHTML = '<div class="np-dark"></div><div class="np-cap"></div><div class="np-foot"></div>'; document.body.append(ui); document.body.classList.add('trip-on');
  const $ = (s) => ui.querySelector(s), dark = $('.np-dark'), cap = $('.np-cap'), foot = $('.np-foot'), size = () => ui.style.setProperty('--s', min(1.25, max(0.5, min(innerWidth / 1600, innerHeight / 900)))); size(); addEventListener('resize', size);
  const S = cur = { kind, cam: null, stage: 'in', t: 0, i: -1, key };
  let L = null, F = null, X = null, bub = null, me = null, folk = [], last = performance.now() / 1000, gone = false;
  const v = new THREE.Vector3(), tid = [];
  const later = (f, ms) => tid.push(setTimeout(() => !gone && f(), ms));
  const wide = (u = 0) => ({ pos: [K.x - 1.1 + u * 1.2, 2.5 - u * 0.25, K.z + 5.3 - u * 0.8], look: [K.x + 0.05, 1.22, K.z - 0.6], rate: 5, dur: 0.5 });

  function build() { // 까만 화면 뒤에서
    if (gone) return; skyHold('party'); view.setPlazaBits(false); view.setFilter((f, p) => f.me || hypot(p[0] - K.x, p[1] - K.z) > 7);
    food(stage, lit); L = lights(stage); F = flakes(stage); if (kind === 'master') X = constellation(stage);
    S.glow = lit.map(([x, y, z, c, s]) => { const o = new THREE.Sprite(glowMat(c, 0.8)); o.position.set(x, y, z); o.scale.setScalar(s); stage.add(o); return o; });
    const pool = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshBasicMaterial({ map: soft(), color: '#ffb45e', transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); pool.rotation.x = -PI / 2; pool.position.y = 0.03; stage.add(pool); S.pool = pool; // 땅에 번진 불빛
    folk = SEATS.map(([id, x, z], i) => { const n = createNpc(id, id === 'angler'), yaw = atan2(-x * 0.55 + 0.1, 2.6 - z); stage.add(n.root); const a = atan2(x, z - 0.2), far = kind === 'party' && i ? 4.2 : 0; return { id, n, x, z, yaw, fx: x + sin(a) * far, fz: z + cos(a) * far, at: i ? 1.5 + (i - 1) * ARRIVE : 0, here: !far, k: 0 }; });
    const c = makeCharacter('#e0333c'); hidePaddle(c); applyLook(c, { ...myEquip(), paddle: undefined }); hidePaddle(c); me = { c, root: new THREE.Group() }; me.root.add(c.group); c.group.rotation.y = PI; me.root.position.set(ME[0], 0, ME[1]); me.root.rotation.y = 1.15; stage.add(me.root);
    if (kind === 'master') L.on.fill(1); else L.on[0] = 1;
    bub = talkBubble(); bub.s.visible = false; root.add(bub.s); view.root.add(root); S.cam = wide();
    const go = () => { if (gone || S.stage !== 'in') return; S.stage = 'open'; S.t = 0; dark.classList.remove('on'); cap.textContent = E.name; cap.classList.add('on'); playGacha('ting'); if (kind === 'party') playKeyHome('lamp', 0); foot.innerHTML = '<button class="nq-sub" data-act="skip">건너뛰기</button>'; };
    later(go, 1500); world.renderer.compileAsync?.(root, world.camera, world.scene).then(() => later(go, 700), () => {}); // 셰이더를 미리 준비해 첫 장면이 안 멈칫하게
  }
  function say(i) { // i번째 한마디
    S.i = i; S.t = 0; cap.classList.remove('on'); if (i >= E.say.length) return cheer(); const [id, line] = E.say[i], o = folk.find((x) => x.id === id); S.who = o; S.stage = 'say'; bub.set(line); speak('party', id, line);
    const lastOne = i === E.say.length - 1, y = o.n.h, s = 1 + (o.x > 1.6 ? -0.35 : 0); // 얼굴 쪽으로: 남쪽에서 조금 옆으로
    if (X && id === 'star') { S.cam = { pos: [K.x + 0.5, 1.45, K.z + 4.4], look: [K.x + 0.35, 2.2, K.z - 1], rate: 2.4, dur: 0.5 }; L.on.fill(0.12); } // 별자리가 다 이어지는 순간: 전구를 낮추고 올려다봄
    else if (!lastOne) S.cam = { pos: [K.x + o.x * 0.82 - 0.5 * s, y * 0.72 + 0.62, K.z + o.z + 2.75], look: [K.x + o.x * 0.97, y * 0.6 + 0.1, K.z + o.z], rate: 3.2, dur: 0.5 }; else S.cam = { ...wide(1), rate: 2.4 };
    playUI('click'); if (X) { v.set(o.x, y + 0.2, o.z); X.go(lastOne ? -1 : i, v); if (!lastOne) playKeyHome('lamp', i % 5); }
    foot.innerHTML = `<button class="nq-main" data-act="next"><kbd>E</kbd>${lastOne ? '다 같이!' : '다음'}</button><button class="nq-sub" data-act="skip">건너뛰기</button>`;
  }
  function cheer() { hushVoice('party'); S.stage = 'cheer'; S.t = 0; bub.s.visible = false; S.cam = { ...wide(1), rate: 2 }; F.pop(); L.on.fill(1); playCrowd('roar', 0.9, null, 7); playGacha('upLegend'); foot.innerHTML = ''; later(prize, 2600); }
  function skip() { if (S.stage === 'prize' || S.stage === 'out') return; if (S.stage === 'in') return; tid.splice(0).forEach(clearTimeout); folk.forEach((o) => { o.here = true; }); X?.all(); if (S.stage !== 'cheer') { cheer(); tid.splice(0).forEach(clearTimeout); later(prize, 900); } else prize(); }
  function prize() {
    if (!got) return out(); if (S.stage === 'prize') return; S.stage = 'prize'; cap.classList.remove('on'); playUI('legend'); later(() => playUI('coin'), 400);
    foot.innerHTML = `<div class="nq-talk np-prize"><div class="nq-who"><h2>${E.name}</h2></div><div class="nq-ask"><small>받았어요</small><strong>무료 뽑기 <b>${got.free}</b>회</strong><p class="np-title">${pillHtml('npc_' + kind, E.title)}</p><p>특별한 칭호예요. 꾸미기의 칭호에서 달 수 있어요</p></div><div class="nq-acts"><button class="nq-main" data-act="next"><kbd>E</kbd>고마워요</button></div></div>`;
  }
  function out() { if (S.stage === 'out') return; S.stage = 'out'; foot.innerHTML = ''; dark.classList.add('on'); later(end, 620); }
  function end() { hushVoice('party'); // 광장으로 (바로 부르면 까만 화면 없이 바로 끝남: 빠른 매치가 잡혔을 때)
    if (gone) return; gone = true; tid.splice(0).forEach(clearTimeout); cur = null; removeEventListener('resize', size); skyHold(null); view.setPlazaBits(true); view.setFilter(null);
    root.removeFromParent(); bub?.dispose(); const shared = new Set(C.values()); root.traverse((o) => { if (o.isSprite) { o.material.dispose(); return; } if (!o.isMesh && !o.isPoints && !o.isLine) return; let p = o; while (p && p !== stage) { if (p === me?.root || folk.some((f) => f.n.root === p)) return; p = p.parent; } o.geometry?.dispose(); if (o.material && !shared.has(o.material)) o.material.dispose?.(); }); // 사람은 여럿이 같이 쓰는 그림이 있어 그대로 둠
    document.body.classList.remove('trip-on'); dark.classList.remove('on'); foot.innerHTML = ''; cap.textContent = ''; setTimeout(() => ui.remove(), 700); done?.();
  }
  function next() { if (S.stage === 'open') { folk.forEach((o) => { o.here = true; }); L.on.fill(1); say(0); } else if (S.stage === 'say') say(S.i + 1); else if (S.stage === 'prize') { playUI('click'); out(); } }
  function key(code) { if (code === 'Escape') { if (S.stage === 'prize') out(); else skip(); } else next(); }
  ui.addEventListener('pointerdown', (e) => e.stopPropagation()); ui.addEventListener('click', (e) => { const a = e.target.closest('[data-act]')?.dataset.act; if (a === 'skip') skip(); else if (a === 'next' || e.target === dark) next(); });

  S.tick = () => {
    const t = performance.now() / 1000, dt = min(0.05, t - last), real = min(0.25, t - last); last = t; if (!L) return; S.t += real;
    if (S.stage === 'open') { S.cam = wide(ease(S.t / 7)); if (S.t > (kind === 'party' ? 1.5 + 5 * ARRIVE + 1.7 : 2.6)) say(0); } else if (S.stage === 'say' && S.t > SAY + min(1.2, E.say[S.i][1].length * 0.03)) say(S.i + 1);
    const wild = S.stage === 'cheer' || S.stage === 'prize', open = S.stage !== 'in';
    folk.forEach((o, i) => {
      if (!o.here && open) { o.k = min(1, max(0, (S.t - o.at) / 1.15)); if (o.k >= 1) o.here = true; } const k = o.here ? 1 : ease(o.k); if (k > 0.75 && !L.on[i]) { L.on[i] = 1; playKeyHome('lamp', i); }
      const run = o.here ? 0 : sin(o.k * PI), hop = abs(sin(t * 11 + i)) * 0.11 * min(1, run * 2) + (wild ? max(0, sin(t * 7.5 + i * 0.9)) * 0.17 : 0), talk = S.stage === 'say' && S.who === o;
      o.n.root.visible = o.here || o.k > 0; o.n.root.position.set(o.fx + (o.x - o.fx) * k, hop, o.fz + (o.z - o.fz) * k); o.n.root.rotation.y = talk && S.cam ? atan2(S.cam.pos[0] - K.x - o.x, S.cam.pos[2] - K.z - o.z) * 0.8 + o.yaw * 0.2 : o.yaw; o.n.tick(t, dt, talk || wild || o.id === 'late' || !o.here);
    });
    if (me) { me.root.position.y = wild ? max(0, sin(t * 7.5 + 4)) * 0.17 : 0; me.c.body.position.y = abs(sin(t * 2.4)) * 0.012; me.c.tickOutfit(t, dt); me.c.hands?.sway(t); }
    if (S.stage === 'say' && bub.s.visible) { const o = S.who; bub.s.position.set(K.x + o.x, o.n.h + 0.12, K.z + o.z); bub.fit(world.camera, dt); }
    L.tick(t, dt); F.tick(t, dt); X?.tick(t, real); S.glow.forEach((o, i) => { o.material.opacity = 0.7 + 0.14 * sin(t * 8.3 + i * 2) * sin(t * 5.1 + i); }); const lv = L.lv.reduce((a, b) => a + b, 0) / 7; S.pool.material.opacity = 0.1 + lv * 0.34;
  };
  S.end = end; S.next = next; S.skip = skip;
  requestAnimationFrame(() => dark.classList.add('on')); later(build, 480);
}
export const tickParty = () => cur?.tick?.(), endParty = () => cur?.end?.();
export const partyDebug = { get cur() { return cur; } };
