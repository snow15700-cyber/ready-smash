// 🐋 대어잡이 3D: 배 한 척(boat.js, 2b 사용자 12/5)에 세 사람이 앞쪽(+z) 난간에 나란히 + 낚싯대·줄·찌
// 칸마다 카메라 하나(그 사람 앞에서) → 화면을 세로로 셋 나눠 그림(renderer 가위질). 옆 칸 사람도 같은 배에 보임.
// 초대어 = 물 위에 비치는 큰 그림자(칸 사이를 휙 오감) · 한 방 성공 때 그 막 물고기(models.js 참치·개복치·핑퐁 고래)가 솟구침.
import * as THREE from 'three';
import { SEA_U, makeSea } from '../../campusFx.js';
import { BOAT, makeFishingBoat } from './boat.js';
import { bakeChar } from '../../charBake.js';
import { makeBeatEnv } from './beatEnv.js';
import { makeCharacter } from '../../scene.js';
import { makeFace } from '../../faces.js';
import { makeRodFx } from '../fishing/rodFx.js';
import { dropGeo, makeBobber, makeLine, makeRod, makeSplashes, seaHeight } from '../fishing/world.js';
import { makeBigFish, makeMountRack, mountFishPose } from './models.js';
import { laneFov, laneRects } from './layout.js';
import { makeBuoy, makeDock } from './scenery.js';
import { BOSSES, dressBoss, undressBeard } from './boss.js';
import { applyLook, gearOf } from '../../items.js';
import { SEA_Y } from '../../campusLayout.js';
import { canvasTex } from '../../util.js';
import { TUNE } from './tune.js';
import { EMOTES, TIME, emoteCurve, emoteSfx, playEmote } from '../../emotes.js';
import { playEmoteSfx } from '../../audio.js';

const Z0 = 400; // 광장 섬에서 멀리 (바다 셰이더의 기슭 거품이 안 생기게)
export const LANE_X = [-2.6, 0, 2.6]; // 배 위 세 사람 자리 (뱃머리 = +x)
const BOW_Z = Z0 + 1.12, BOB_Z = Z0 + 4.6, DECK = BOAT.deck, JZ = BOB_Z - 0.6; // JZ = 초대어가 솟구치는 곳(찌 조금 뒤)
// 칸 카메라 (캐릭터 기준): 비스듬히 앞에서 — 낚싯대가 물 위로 휘는 게 보이게
export const CAM = { x: 0.4, y: 1.85, z: 10 }; // 12/5 사용자 '사람 15% 크게': 조금 뒤로 빼고 화각을 좁힘(망원) — 사람은 크게, 찌와 사람 사이는 좁게(위로 안 잘리게) // 2b: 조금 높이서 갑판·난간 너머 사람이 보이게 (겨냥 = 찌)
const WHITE = new THREE.Color(0xf4f9ff);
const FLASH_COL = new THREE.Color(0xeef5ff);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
// 🎬 막별 하늘·바다·빛 기승전결 (대원칙 2: 절대 어둡게 하지 않고 색과 날씨로 전환!)
//  1막: 맑은 오전 바다 · 2막: 황금·분홍빛 노을 바다 · 3막: 보라·코발트빛 폭풍전야 하늘(밝고 또렷하게 유지)
const ACT_THEMES = [
  {
    sky: [0xb4d6f8, 0xc3e0fa, 0xd0e8fc, 0xc0e4fa].map((c) => new THREE.Color(c)),
    skyTop: new THREE.Color(0x4b8fd8), skyHor: new THREE.Color(0xd2ebff),
    sunCol: new THREE.Color(0xfff4e0), sunDir: new THREE.Vector3(0.3, 0.6, 0.5).normalize(), sunK: 1.0,
    hemiTop: new THREE.Color(0xfffaf0), hemiBot: new THREE.Color(0x9fb7c8), hemiI: 1.55,
    sunLight: new THREE.Color(0xfff1dc), sunI: 1.8, seaNear: new THREE.Color(0x2f86c4), seaFar: new THREE.Color(0x2a78b0),
  },
  {
    sky: [0xf4b698, 0xf8c2a6, 0xfad0b2, 0xfce0be].map((c) => new THREE.Color(c)),
    skyTop: new THREE.Color(0xc476b6), skyHor: new THREE.Color(0xffd0a2),
    sunCol: new THREE.Color(0xffc982), sunDir: new THREE.Vector3(-0.52, 0.28, -0.81).normalize(), sunK: 1.25,
    hemiTop: new THREE.Color(0xffebd6), hemiBot: new THREE.Color(0xc595ae), hemiI: 1.65,
    sunLight: new THREE.Color(0xffd4a6), sunI: 1.9, seaNear: new THREE.Color(0x3c7cb8), seaFar: new THREE.Color(0x3a6fa6),
  },
  {
    sky: [0x889ce0, 0x94a8e8, 0xa0b4f0, 0xacc0f6].map((c) => new THREE.Color(c)),
    skyTop: new THREE.Color(0x5d72c8), skyHor: new THREE.Color(0xb2c4f6),
    sunCol: new THREE.Color(0xdce8ff), sunDir: new THREE.Vector3(0.25, 0.55, 0.7).normalize(), sunK: 0.78,
    hemiTop: new THREE.Color(0xe8efff), hemiBot: new THREE.Color(0x8e9ec8), hemiI: 1.75,
    sunLight: new THREE.Color(0xdce8ff), sunI: 1.68, seaNear: new THREE.Color(0x3070b8), seaFar: new THREE.Color(0x2b62a6),
  },
];
// 물 높이 (바다 판을 Z0로 옮겨 놓았으므로 판 기준 좌표로)
export const waterY = (x, z, t) => seaHeight(x, z - Z0, t, 1) - SEA_Y;

export function makeWorld(renderer, { me = 1, boss = null, gear = [] } = {}) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // ⚡ 최적화(12/8): 그림자는 해 기준이라 칸마다 같음 → 한 프레임에 한 번만 (render 맨 앞 needsUpdate)
  const scene = new THREE.Scene();
  // 심해로 나가도 어둡게 하지 않음(대원칙 2) — 막별 색·날씨 + 수심 단계로 전환
  scene.background = ACT_THEMES[0].sky[0].clone();
  scene.fog = new THREE.Fog(ACT_THEMES[0].sky[0].clone(), 60, 260);
  const hemi = new THREE.HemisphereLight(0xfffaf0, 0x9fb7c8, 1.6);
  const sun = new THREE.DirectionalLight(0xfff1dc, 1.8);
  sun.position.set(-10, 30, Z0 + 30); sun.target.position.set(0, 0, Z0); sun.castShadow = true; sun.shadow.mapSize.set(2048, 1024);
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 10, bottom: -10, far: 90 });
  scene.add(hemi, sun, sun.target);
  const sea = makeSea(0); sea.group.position.z = Z0; scene.add(sea.group);
  const seaNearMat = sea.group.children[0]?.material, seaFarMat = sea.group.children[1]?.material;
  const splash = makeSplashes(scene);

  // 🌧️⚡ 3막 폭풍전야 빗줄기 + 먼 번개 (화면은 밝고 또렷하게 유지)
  const RAIN_N = 150, rainPos = new Float32Array(RAIN_N * 6), rainSeed = [];
  for (let i = 0; i < RAIN_N; i++) rainSeed.push({ x: (Math.random() - 0.5) * 26, y: Math.random() * 14, z: Z0 + (Math.random() - 0.5) * 26 + 4, sp: 16 + Math.random() * 8 });
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xe4f3ff, transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
  const boltGeo = new THREE.BufferGeometry();
  const boltPos = new Float32Array(7 * 3);
  boltGeo.setAttribute('position', new THREE.BufferAttribute(boltPos, 3));
  const boltMat = new THREE.LineBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0, depthWrite: false });
  const bolt = new THREE.Line(boltGeo, boltMat); bolt.visible = false; bolt.frustumCulled = false; scene.add(bolt);
  let themeV = 0, boltT = -1, nextBolt = 4.5;
  const cTmp = new THREE.Color(), cTmp2 = new THREE.Color();

  // ── 배 한 척 (물결을 따라 천천히 들썩) — 캐릭터는 배에 붙어 같이 흔들림
  const { boat, flag, radar, fx: boatFx } = makeFishingBoat();
  const rack = makeMountRack(DECK); boat.add(rack); // 🏆 귀항·기념사진용 세로 거치대
  const holder = new THREE.Group(); holder.add(boat); holder.position.z = Z0; scene.add(holder);
  const beatEnv = makeBeatEnv(scene, holder, boat, boatFx, { Z0, BOB_Z, LANE_X, waterY, splash }); // 🎶 주변 환경 박자 연출
  // ── 칸마다: 캐릭터(낚싯대 쥠) + 줄 + 찌 + 카메라
  const lanes = LANE_X.map((x, i) => {
    const ch = makeCharacter('#e0333c');
    ch.handle.visible = false; ch.blade.visible = false;
    ch.group.rotation.y = Math.PI; // 앞(−z) → 바다(+z, 카메라 쪽)
    if (i === me) ch.setFace(makeFace('dots'));
    else dressBoss(ch, boss || 'a'); // 🍣 횟집 사장님(CPU) — A·B·C (boss.js), 판마다 dressBosses가 다시 입힘
    holder.add(ch.group);
    const line = makeLine(); scene.add(line.line);
    const cam = new THREE.PerspectiveCamera(46, 0.6, 0.1, 600);
    const L = { i, x, ch, zap: null, squash: 0, rod: null, line, bob: null, cam, bend: 0.3, kick: 0, wob: 0, tug: 0, dip: 0, pitchV: 0, pitch: -0.7, shake: 0 };
    gearUp(L, gear[i]);
    return L;
  });
  // 🎣 칸 L의 낚싯대·찌·효과를 만들거나 바꿈 (fishing/items.md — 혼자 낚시와 같은 모형, 효과는 세 칸 화면 모두에서 보임)
  function gearUp(L, g) {
    const rid = g?.rod || null, bid = g?.bob || null, key = `${rid}|${bid}`;
    if (L.gearKey === key) return;
    const old = L.rod, hold = !old || old.root.visible, bobOn = !L.bob || L.bob.visible;
    if (old) { old.ungrip(L.ch.hands); L.ch.group.remove(old.root); dropGeo(old.root); for (const o of L.gearObj) { scene.remove(o); dropGeo(o); } }
    L.gearKey = key;
    L.rod = makeRod(rid); L.rod.place(0); L.ch.group.add(L.rod.root); L.rod.root.visible = hold;
    if (hold) L.rod.grip(L.ch.hands);
    const had = new Set(scene.children);
    L.bob = makeBobber(bid); L.bob.visible = bobOn; scene.add(L.bob);
    L.zap = makeRodFx(scene, rid, L.cam, 0.6);
    L.gearObj = scene.children.filter((o) => !had.has(o));
    if (old) api.onGear?.(L.i, rid); // 🎼 낚싯대 소리도 (game.js)
  }

  // ── 초대어: 물 위 그림자(물고기 모양 그림) + 솟구칠 때 쓰는 진짜 모형
  const shTex = canvasTex(256, 128, (c) => {
    c.fillStyle = '#000';
    c.beginPath(); c.ellipse(140, 64, 92, 38, 0, 0, Math.PI * 2); c.fill(); // 몸
    c.beginPath(); c.moveTo(56, 64); c.lineTo(8, 26); c.lineTo(20, 64); c.lineTo(8, 102); c.closePath(); c.fill(); // 꼬리
    c.beginPath(); c.moveTo(130, 30); c.lineTo(168, 6); c.lineTo(176, 34); c.fill(); // 등지느러미
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ map: shTex, color: 0x1a2c52, transparent: true, opacity: 0.3, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.renderOrder = 3; scene.add(shadow);
  // 막마다 잡는 물고기(2a, models.js): 참치 · 개복치 · 핑퐁 고래 — setFish로 바꿈, 그림자 크기도 그 물고기만큼
  let fish = null, shK = 1;
  function setFish(id) {
    if (fish?.userData.id === id) return;
    if (fish) scene.remove(fish);
    fish = makeBigFish(id); fish.userData.id = id;
    { const sz = new THREE.Box3().setFromObject(fish).getSize(new THREE.Vector3()); fish.userData.len0 = sz.x; fish.userData.h0 = sz.y; } // 배율 1일 때 길이·높이 (철퍼덕 크기 맞춤)
    fish.scale.setScalar(fish.userData.size); fish.visible = false; scene.add(fish);
    shK = fish.userData.size / 2.5;
    F.land = null; F.jump = null; F.mount = null; rack.visible = false; for (const L of lanes) L.squash = 0;
    makeBabies(id);
  }
  const F = { x: LANE_X[1], to: LANE_X[1], z: BOB_Z + 1.4, vx: 0, jump: null, land: null, mount: null, vis: 1, face: 1 };
  // 🐟 새끼 물고기 떼 (3막 반격, 2c): 그 막 물고기를 작게 — 예고 때 칸마다 물속에서 다가와 반격 박에 난간으로 뛰어듦 → 막으면 튕겨 풍덩 · 뚫리면 갑판에 떨어져 파닥
  const BABY_N = 9, babies = [];
  let swarm = null;
  function makeBabies(id) {
    for (const b of babies) scene.remove(b.m);
    babies.length = 0;
    for (let k = 0; k < BABY_N; k++) { const m = makeBigFish(id); m.scale.setScalar(m.userData.size * 0.2); m.visible = false; scene.add(m); babies.push({ m, lane: k % 3, dx: ((k / 3) | 0) - 1 + (Math.sin(k * 7.3) * 0.3), dz: Math.cos(k * 3.1) * 0.8, dl: (Math.sin(k * 5.7) + 1) * 0.06 }); }
  }

  setFish('tuna');
  // 🕊️🌊🐳 3막 방해 (2e): 갈매기 · 물벼락(배 옆에서 큰 파도가 촤악) · 고래 물기둥(멀리서 뿜음 → 물안개)
  const GULL_N = 4, gulls = [];
  const gm = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  for (let k = 0; k < GULL_N; k++) {
    const g = new THREE.Group(), white = gm(0xffffff), grey = gm(0xb8c4d0);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), white); body.scale.set(1, 0.8, 1.8); g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), white); head.position.set(0, 0.12, 0.34); g.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.16, 5), gm(0xffa030)); beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.1, 0.5); g.add(beak);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.025, 5, 4), gm(0x1a1a22)); e.position.set(sx * 0.08, 0.17, 0.43); g.add(e); }
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.25, 4), grey); tail.rotation.x = -Math.PI / 2; tail.position.z = -0.42; g.add(tail);
    const wings = [-1, 1].map((sx) => { const w = new THREE.Group(), m = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.03, 0.26), grey); m.position.x = sx * 0.32; w.add(m); const tip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.2), gm(0x3a4250)); tip.position.x = sx * 0.6; w.add(tip); w.position.x = sx * 0.12; g.add(w); return w; });
    g.scale.setScalar(0.6); g.visible = false; scene.add(g); gulls.push({ g, wings, f: null });
  }
  const spoutM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.4, 1, 10, 1, true), spoutM); spout.visible = false; scene.add(spout);
  const spoutTop = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), spoutM); spout.add(spoutTop);
  let spoutT = -1, waveT = -1;
  function jamUpdate(dt) {
    for (const G of gulls) {
      const f = G.f; if (!f) continue; f.t += dt;
      const L = lanes[f.lane], flap = Math.sin(f.t * 16);
      let x, y, z, ry, wing = flap * 0.7;
      if (f.kind === 'cross') { // 칸 카메라 앞을 가로질러 휙 (가깝게 · 칸 하나를 지나는 데 약 1.6초)
        const k = f.t / f.dur; if (k >= 1) { f.done = true; }
        x = L.x + f.dir * (-3 + k * 6); y = 1.6 + Math.sin(k * Math.PI) * 0.3 + Math.sin(f.t * 5) * 0.1; z = BOW_Z + 3.2 - Math.sin(k * Math.PI) * 0.4; ry = f.dir * Math.PI / 2;
      } else { // 찌에 내려앉았다가(두 박쯤 갸웃) 날아감
        const a = 0.7, s_ = f.stay, k = f.t;
        const bx = L.bob.position.x, by = L.bob.position.y + 0.12, bz = BOB_Z;
        if (k < a) { const e = k / a; x = bx + f.dir * (1 - e) * 3; y = by + (1 - e) * 1.8; z = bz + (1 - e) * 1.2; ry = f.dir * -Math.PI / 2 * (1 - e); }
        else if (k < a + s_) { x = bx; y = by + Math.abs(Math.sin(k * 3)) * 0.03; z = bz; ry = Math.sin(k * 2.5) * 0.6; wing = -0.15; }
        else { const e = (k - a - s_) / 0.8; if (e >= 1) f.done = true; x = bx - f.dir * e * 3.5; y = by + e * 2.2; z = bz + e; ry = -f.dir * Math.PI / 2; }
      }
      G.g.position.set(x, y, z); G.g.rotation.set(0, ry, 0); G.wings[0].rotation.z = -wing; G.wings[1].rotation.z = wing;
      if (f.done) { G.f = null; G.g.visible = false; }
    }
    if (spoutT >= 0) { // 멀리 정면에서 물기둥 쏴아 → 위에서 퍼짐 → 사라짐
      spoutT += dt; const k = spoutT / 2.4;
      if (k >= 1) { spoutT = -1; spout.visible = false; }
      else { const up = Math.min(1, k / 0.25), h = 14 * up; spout.scale.set(1 + k, h, 1 + k); spout.position.set(0, waterY(1.5, Z0 - 18, t) + h / 2, Z0 - 18); spout.position.x = 1.5; spoutTop.scale.set((1.6 + k * 3) / (1 + k), (1.2 + k * 1.5) / h, (1.6 + k * 3) / (1 + k)); spoutTop.position.y = 0.5; spoutM.opacity = 0.85 * (1 - Math.max(0, (k - 0.5) / 0.5)); if (Math.random() < dt * 20) splash.burst(1.5 + (Math.random() - 0.5) * 3, waterY(1.5, Z0 - 18, t), Z0 - 18, 6, 1.5); }
    }
    if (waveT >= 0) { waveT += dt; if (waveT > 0.5) waveT = -1; else if (Math.random() < dt * 40) { const x = (Math.random() - 0.5) * 8; splash.burst(x, BOW_Z + 0.3, BOW_Z + 0.6, 10, 2.4); } }
  }
  // 😵 실패 B급 연출 (사용자 12/5 — 친구들이 놀릴 수 있게): 칸 L.fail = { kind, t }
  //  'hang' = '!' Good: 바다로 끌려가 난간에 배를 걸치고 다리 버둥 · 'fall' = '!' Miss: 바다에 풍덩! 머리만 동동 → 배로 폴짝 · 'knock' = 반격 뚫림: 붕 떠서 뒤로 한 바퀴 → 어질어질
  const FAIL_DUR = { hang: 1.4, fall: 2.1, knock: 1.6 };
  function failPose(L, dt) {
    const F_ = L.fail, g = L.ch.group, z0 = BOW_Z - Z0, y0 = DECK - 0.05; F_.t += dt;
    const T = F_.t, D = FAIL_DUR[F_.kind];
    if (T >= D) { L.fail = null; return; }
    const back = T > D - 0.35 ? (T - (D - 0.35)) / 0.35 : 0; // 마지막 0.35초 = 돌아오기
    if (F_.kind === 'hang') {
      const k = Math.min(1, T / 0.18) * (1 - back);
      g.position.set(L.x, y0 + k * 0.28, z0 + k * 0.42); g.rotation.set(k * 1.15, Math.PI, Math.sin(T * 18) * 0.12 * k);
    } else if (F_.kind === 'knock') {
      // 새끼 떼에 맞아 위로 붕 + 뒤로 한 바퀴 → 엉거주춤 뒤로 기운 채 어질어질 (난간 뒤로 숨지 않게 공중에서 보여 줌)
      if (T < 0.7) { const k = T / 0.7; g.position.set(L.x, y0 + Math.sin(k * Math.PI) * 1.3, z0 - k * 0.25); g.rotation.set(-k * Math.PI * 2, Math.PI, 0); }
      else { const k = (1 - back); g.position.set(L.x, y0, z0 - 0.25 * k); g.rotation.set(-0.45 * k, Math.PI + Math.sin(T * 9) * 0.35 * k, Math.sin(T * 7) * 0.25 * k); }
    } else { // fall: 0~0.5 날아가 풍덩 · 물속 동동 · 마지막 0.6 배로 폴짝
      const zw = z0 + 2.3, yw = waterY(L.x, Z0 + zw, t) - holder.position.y - 1.05; // 머리만 물 위로
      if (T < 0.5) { const k = T / 0.5; g.position.set(L.x, y0 + Math.sin(k * Math.PI) * 0.9 + (yw - y0) * k, z0 + (zw - z0) * k); g.rotation.set(k * 2.4, Math.PI, 0); if (!F_.sp && k > 0.85) { F_.sp = 1; splash.burst(L.x, waterY(L.x, Z0 + zw, t), Z0 + zw, 34, 1.6); } }
      else if (T < D - 0.6) { g.position.set(L.x + Math.sin(T * 3) * 0.05, yw + Math.sin(T * 7) * 0.06, zw); g.rotation.set(Math.sin(T * 5) * 0.15, Math.PI + Math.sin(T * 4) * 0.3, Math.sin(T * 6) * 0.15); if (Math.random() < dt * 4) splash.ring(L.x, waterY(L.x, Z0 + zw, t), Z0 + zw, 0.7); }
      else { const k = (T - (D - 0.6)) / 0.6; g.position.set(L.x, yw + (y0 - yw) * k + Math.sin(k * Math.PI) * 1.2, zw + (z0 - zw) * k); g.rotation.set(-0.3 * Math.sin(k * Math.PI), Math.PI, 0); if (!F_.sp2) { F_.sp2 = 1; splash.burst(L.x, waterY(L.x, Z0 + zw, t), Z0 + zw, 16, 0.9); } }
    }
  }
  const tipW = new THREE.Vector3(), lineTo = new THREE.Vector3(), tmp = new THREE.Vector3();
  let t = 0, depthK = 0, lastBeat = null, side = 1, goldLineT = 0, staggerT = 0;

  // ── 매 프레임 (dt = 연출 시간 — 한 방 성공 때 잠깐 멈춤은 game.js가 dt를 줄여서)
  function update(dt, st) {
    t += dt;
    sea.update(t);
    // 🎬 막별 하늘·바다·날씨 기승전결 (1막 오전 → 2막 황금·분홍 노을 → 3막 보라·코발트 폭풍전야, 밝게 유지!)
    let wantTheme = st.theme ?? st.act ?? 0;
    if (cine?.kind === 'deeper' && cine.next != null) {
      const q = ease(clamp((cine.t - 1.6) / Math.max(0.5, cine.dur - 2.0), 0, 1));
      wantTheme = (cine.next - 1) + q;
    }
    themeV += (wantTheme - themeV) * Math.min(1, dt * 2.2);
    const tv = clamp(themeV, 0, 2), ti = tv < 1 ? 0 : 1, tf = tv - ti;
    const TA = ACT_THEMES[ti], TB = ACT_THEMES[ti + 1];
    depthK += (st.depth - depthK) * Math.min(1, dt * 1.5);
    const k = clamp(depthK / 3, 0, 1), i0 = Math.min(2, Math.floor(depthK)), dk = depthK - i0;
    cTmp.copy(TA.sky[i0]).lerp(TA.sky[Math.min(3, i0 + 1)], dk);
    cTmp2.copy(TB.sky[i0]).lerp(TB.sky[Math.min(3, i0 + 1)], dk);
    const c = cTmp.lerp(cTmp2, tf);
    // 🌧️⚡ 3막 빗줄기 + 먼 번개 번쩍
    const storm = clamp((tv - 1.3) / 0.7, 0, 1);
    rain.visible = storm > 0.02;
    if (rain.visible) {
      rainMat.opacity = storm * 0.44;
      for (let i = 0; i < RAIN_N; i++) {
        const s = rainSeed[i];
        s.y -= s.sp * dt; s.x -= 2.4 * dt;
        if (s.y < 0) { s.y += 14; s.x = (Math.random() - 0.5) * 26; }
        const o = i * 6;
        rainPos[o] = s.x; rainPos[o + 1] = s.y; rainPos[o + 2] = s.z;
        rainPos[o + 3] = s.x + 0.14; rainPos[o + 4] = s.y + 0.85; rainPos[o + 5] = s.z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    let boltFlash = 0;
    if (storm > 0.45 && (!cine || cine.kind === 'deeper')) {
      nextBolt -= dt;
      if (nextBolt <= 0) {
        nextBolt = 6.2 + ((Math.sin(t * 17.3) + 1) * 0.5) * 3.8;
        boltT = 0;
        const bx = -24 + ((Math.sin(t * 9.1) + 1) * 0.5) * 48, bz = Z0 - 92;
        for (let j = 0; j < 7; j++) {
          boltPos[j * 3] = bx + (j % 2 ? 1 : -1) * (j === 0 || j === 6 ? 0 : 1.6 + (j % 3) * 0.8);
          boltPos[j * 3 + 1] = 28 - j * 4.2;
          boltPos[j * 3 + 2] = bz;
        }
        boltGeo.attributes.position.needsUpdate = true;
        api.onThunder?.();
      }
    }
    if (boltT >= 0) {
      boltT += dt;
      if (boltT > 0.36) { boltT = -1; bolt.visible = false; }
      else {
        const flick = boltT < 0.09 ? 1 : boltT < 0.16 ? 0.25 : boltT < 0.25 ? 0.85 : Math.max(0, 1 - (boltT - 0.25) / 0.11);
        bolt.visible = true; boltMat.opacity = flick * 0.9; boltFlash = flick * 0.24;
      }
    } else bolt.visible = false;
    if (boltFlash > 0) c.lerp(FLASH_COL, boltFlash);
    const mi = st.mist || 0; if (mi > 0) c.lerp(WHITE, mi * 0.6); // 🐳 물안개: 하늘·안개가 하얗게, 먼 바다가 뿌옇게
    scene.background.copy(c); scene.fog.color.copy(c); scene.fog.near = 60 - mi * 52; scene.fog.far = 260 - mi * 225;
    // 바다 셰이더 하늘 비춤·윤슬·색도 막 테마에 맞춰 자연스럽게 전환
    SEA_U.uSkyTop.value.copy(TA.skyTop).lerp(TB.skyTop, tf);
    SEA_U.uSkyHor.value.copy(TA.skyHor).lerp(TB.skyHor, tf);
    SEA_U.uSunCol.value.copy(TA.sunCol).lerp(TB.sunCol, tf);
    SEA_U.uSunDir.value.copy(TA.sunDir).lerp(TB.sunDir, tf).normalize();
    SEA_U.uSunK.value = TA.sunK + (TB.sunK - TA.sunK) * tf;
    if (seaNearMat) seaNearMat.color.copy(TA.seaNear).lerp(TB.seaNear, tf);
    if (seaFarMat) seaFarMat.color.copy(TA.seaFar).lerp(TB.seaFar, tf);
    hemi.color.copy(TA.hemiTop).lerp(TB.hemiTop, tf);
    hemi.groundColor.copy(TA.hemiBot).lerp(TB.hemiBot, tf);
    sun.color.copy(TA.sunLight).lerp(TB.sunLight, tf);
    // 🔥 열기(st.hype 0~1, 물고기가 가까워질수록): 빛이 조금 더 밝게 · 박마다 찌 둘레 물결(크게, 큰 박은 두 겹) · 열기 높으면 물보라
    const hy = st.hype || 0, envOn = !!TUNE.beatEnv;
    const baseHemi = TA.hemiI + (TB.hemiI - TA.hemiI) * tf, baseSun = TA.sunI + (TB.sunI - TA.sunI) * tf;
    const envPulseI = envOn ? (st.pulse || 0) * (st.accent ? 0.09 : 0.045) : 0;
    hemi.intensity = baseHemi + k * 0.25 + hy * 0.25 + (st.pulse || 0) * hy * 0.15 + envPulseI + boltFlash * 0.5;
    sun.intensity = baseSun + hy * 0.3 + boltFlash * 0.5;
    const newBeat = st.beat !== lastBeat;
    if (newBeat) {
      lastBeat = st.beat; side = -side;
      if (!envOn && st.beat != null && st.beat >= 0 && hy > 0.05) for (const L of lanes) {
        const wy = waterY(L.x, BOB_Z, t);
        splash.ring(L.x, wy, BOB_Z, 0.8 + hy * 2.2 * (st.accent ? 1.4 : 1));
        if (st.accent && hy > 0.45) splash.ring(L.x, wy, BOB_Z, 0.6 + hy * 1.4);
        if ((st.accent && hy > 0.45) || hy > 0.95) splash.burst(L.x, wy, BOB_Z, Math.round(4 + hy * 8), 0.5 + hy * 0.5);
      }
    }
    // 배: 물결을 반쯤만 따라감 (멀미 방지) · 누가 휘청이면 배도 살짝 흔들
    const wob = lanes.reduce((a, L) => a + L.wob, 0);
    // 멀미 줄임(사용자 12/5 '너무 요동'): 들썩 0.55 → 0.2배, 기울기 약 ⅓, 부드럽게 따라감
    const by0 = waterY(0, Z0, t) * 0.2 - 0.05, rz = (waterY(3, Z0, t) - waterY(-3, Z0, t)) * 0.007, rx = -(waterY(0, Z0 + 2, t) - waterY(0, Z0 - 2, t)) * 0.012;
    const sm = Math.min(1, dt * 3);
    holder.position.y += (by0 - holder.position.y) * sm;
    holder.rotation.z += (rz - holder.rotation.z) * sm; holder.rotation.x += (rx - holder.rotation.x) * sm;
    holder.rotation.z += Math.sin(t * 9) * wob * 0.004;
    if (!envOn) {
      flag.rotation.y = Math.sin(t * (6 + hy * 8)) * (0.3 + hy * 0.25);
      radar.rotation.y += dt * 1.5;
    }
    beatEnv.update(dt, t, st, { on: envOn, flag, radar, themeV: tv, cineKind: cine?.kind || null, side, newBeat });
    holder.updateMatrixWorld(true);
    for (const L of lanes) {
      // 캐릭터 (배 위 자리): 휘청(wob) = 좌우로 크게 흔들림 + 뒤로 기울어짐 · 응원(cheerFx) = 박수·주먹 불끈 껑충
      const w = L.wob, lunge = w > 0.6 ? (1 - w) / 0.4 : w / 0.6; // 0 → 1(가장 앞) → 0
      const chHop = L.cheerFx > 0 ? Math.sin(L.cheerFx * Math.PI) * 0.24 : 0;
      L.ch.group.position.set(L.x + Math.sin(t * 14) * w * 0.16, DECK - 0.05 + Math.abs(Math.sin(t * 16)) * w * 0.08 + chHop, BOW_Z - Z0 + lunge * 0.22);
      L.ch.group.rotation.set(lunge * 0.55 - (w > 0 ? Math.sin(t * 11) * w * 0.25 : 0) - L.tug * 0.12, Math.PI + Math.sin(t * 7) * w * 0.4, Math.sin(t * 12) * w * 0.5 + (L.cheerFx > 0 ? Math.sin(L.cheerFx * Math.PI * 2) * 0.14 : 0));
      if (L.fail) failPose(L, dt);
      // 깔림(마지막 한 방 '철퍼덕'): 납작 → 물고기가 내려가면 용수철처럼 쑥
      L.ch.group.scale.set(1 + L.squash * 0.35, 1 - L.squash * 0.62, 1 + L.squash * 0.35);
      const liveBeat = st.beat != null && st.beat >= 0;
      if (envOn && liveBeat && !cine && !L.fail) {
        const bp = (st.pulse || 0) * (st.accent ? 1.25 : 1);
        L.ch.body.position.y = -bp * 0.038 * (1 + hy * 1.45); // 박자마다 무릎 까딱
        L.ch.body.rotation.z = side * bp * (0.028 + 0.045 * hy); // 좌우 들썩
        L.ch.head.rotation.x = bp * (0.12 + 0.08 * hy); // 고개 까딱
      } else {
        L.ch.body.position.y = -st.pulse * 0.025 * (1 + hy * 2.5);
        L.ch.body.rotation.z = side * st.pulse * 0.06 * hy;
        if (!cine) L.ch.head.rotation.x = 0;
      }
      // 낚싯대: 당기면 휨(tug) · 버티면 휙 들어 올림(kick)
      const want = -0.72 + L.kick * 0.55 - L.tug * 0.25 - L.wob * 0.5 + (L.cheerFx > 0 ? Math.sin(L.cheerFx * Math.PI) * 0.35 : 0); // 놓치면 대가 물 쪽으로 푹
      L.pitchV += ((want - L.pitch) * 140 - L.pitchV * 11) * dt; L.pitch += L.pitchV * dt;
      L.bend += ((0.3 + L.tug * 0.75 - L.kick * 0.2) - L.bend) * Math.min(1, dt * 12);
      L.rod.pose(L.pitch, clamp(L.bend, -0.3, 1.3), Math.sin(t * 13) * L.wob, 0);
      L.rod.reelHandle.rotation.x -= dt * (4 + L.kick * 30 - L.wob * 25 - (L.strain ? 60 : 0)); // 줄 풀림(2막 꾹)이면 손잡이가 거꾸로 휙휙
      // 찌: 당기면 쏙 잠김
      L.dip += ((L.tug > 0.15 ? 1 : 0) - L.dip) * Math.min(1, dt * 14);
      const by = waterY(L.x, BOB_Z, t) - L.dip * 0.8;
      L.bob.position.set(L.x + Math.sin(t * 17) * L.tug * 0.1, by, BOB_Z);
      const g01 = L.kick > (L.kick0 || 0) + 0.3; L.kick0 = L.kick; if (g01) { L.rod.hit(L.kick > 1); L.bob.userData.hit?.(L.kick > 1); L.zap?.hit(L.bob.position, L.kick > 1); } // 맞춘 순간 (kick이 새로 튐)
      L.rod.tick(t, dt, { heat: hy * 3, pulse: st.pulse || 0 }); L.bob.userData.tick?.(t, dt, L.dip * 0.8); L.bob.userData.alert?.(L.tug > 0.15 || L.kick > 0.15);
      L.bob.userData.glow.material.opacity = 0.6 + 0.4 * Math.sin(t * 5);
      L.ch.group.updateMatrixWorld(true);
      L.rod.tip.getWorldPosition(tipW);
      lineTo.set(L.bob.position.x, by + 0.8, BOB_Z);
      L.line.set(tipW, lineTo, (1 - Math.min(1, 0.6 + L.tug)) * 0.6 + L.wob * 0.5, L.tug * 0.05, t);
      if (L.zap) { if (cine) L.zap.hide(); else L.zap.tick(t, dt, { from: tipW, to: lineTo, sag: (1 - Math.min(1, 0.6 + L.tug)) * 0.6 + L.wob * 0.5, sea: (x, z) => waterY(x, z, t) }); }
      if (L.line.mat) L.line.mat.color.setHex(goldLineT > 0 ? 0xffd23a : 0xffffff); // 💪 다 같이 영차! · 📣 응원 받아 끌어올리기: 금빛 낚싯줄
      // 줄어들기
      L.kick = Math.max(0, L.kick - dt * 3); L.wob = Math.max(0, L.wob - dt * 1.6); L.tug = Math.max(L.strain ? 0.9 : 0, L.tug - dt * 1.4);
      L.shake = Math.max(0, L.shake - dt * 30);
      if (L.cheerFx > 0) L.cheerFx = Math.max(0, L.cheerFx - dt * 2.4);
      // 카메라: 뱃머리 앞쪽 위에서 캐릭터·줄·물을 내려다봄 (박자마다 아주 살짝 다가감 · '!' 4박 주자 칸 부드러운 줌인 — 찌·원 위치 고정!)
      L.focus = (L.focus || 0) + ((L.i === st.focusLane ? 1 : 0) - (L.focus || 0)) * Math.min(1, dt * 3.5);
      const z = CAM.z - st.pulse * 0.06 * (st.accent ? 1.6 : 1) * (1 + hy * 2.5) - L.focus * 1.45;
      L.cam.position.set(L.x + CAM.x + (Math.random() - 0.5) * L.shake * 0.02, CAM.y - L.focus * 0.14 + (Math.random() - 0.5) * L.shake * 0.02, BOW_Z + z);
      // 찌(물에 뜬 자리)가 화면의 기본 원(칸 가운데 · 높이 60%, hud.js)에 오게: 찌를 바라본 뒤 그만큼 고개를 듦
      L.cam.lookAt(L.x, waterY(L.x, BOB_Z, t), BOB_Z);
      L.cam.rotateX(Math.atan((2 * TUNE.ringY - 1) * Math.tan((L.cam.fov * Math.PI) / 360))); // 찌 = 기본 원 높이(TUNE.ringY)
      // 철퍼덕 뒤(투표 중): 고개를 들어 깔린 사람 + 큰 물고기가 보이게
      L.up = (L.up || 0) + ((F.land && !F.rel ? 1 : 0) - (L.up || 0)) * Math.min(1, dt * 2.5);
      if (L.up > 0.001) L.cam.rotateX(L.up * 0.2);
    }
    if (goldLineT > 0) goldLineT = Math.max(0, goldLineT - dt);
    if (staggerT > 0) staggerT = Math.max(0, staggerT - dt);
    // 초대어 그림자: 다음 당길 칸으로 휙 (용수철) · 릴레이 전원 성공 시 휘청(staggerT)
    F.vx += ((F.to - F.x) * 60 - F.vx * 12) * dt; F.x += F.vx * dt;
    if (Math.abs(F.vx) > 2) F.face = Math.sign(F.vx);
    const stagX = staggerT > 0 ? Math.sin(t * 42) * staggerT * 0.45 : 0;
    shadow.position.set(F.x + stagX, waterY(F.x, F.z, t) + 0.04, F.z + Math.sin(t * 2.3) * 0.25);
    // 가까워질수록 그림자가 크고 진하게
    const near = st.hype || 0;
    shadow.scale.set(F.face * shK * (1 + near * 0.6), shK * (1 + near * 0.6), 1); shadow.rotation.z = Math.sin(t * (3 + near * 3)) * (0.08 + near * 0.06) + (staggerT > 0 ? Math.sin(t * 36) * staggerT * 0.35 : 0);
    shadow.material.opacity = F.jump || F.land ? 0.08 : 0.3 + near * 0.22;
    // 한 방 성공 (2c, 대원칙 3 '준비 → 멈춤 → 돌아오기'): '!' 4박 동안 그 칸 찌 둘레에 거품이 점점(brew) → 쾅 솟구침(game.js가 잠깐 멈춤) → 풍덩
    //  마지막 한 방 = 🎬 2단계 풀스크린 슬로우모션 솟구침 → 배 한가운데로 철퍼덕 (세 사람 단체 납작)
    if (F.jump) {
      const J = F.jump;
      J.t = J.last && J.t0 != null ? Math.max(0, performance.now() / 1000 - J.t0) : J.t + dt;
      const kk = Math.min(1, J.t / J.dur), wy = waterY(J.x, JZ, t);
      fish.visible = true;
      if (!J.last) {
        fish.position.set(J.x - 0.9 + kk * 0.6, wy - 0.5 + Math.sin(kk * Math.PI) * J.h, JZ);
        fish.rotation.set(0, 0.35, (0.5 - kk) * 2.2); // 옆모습으로 솟구쳤다가 머리부터 풍덩
        if (!J.down && kk > 0.82) { J.down = true; splash.burst(J.x - 0.4, wy, JZ, 26, 1.8); }
        if (kk >= 1) { F.jump = null; fish.visible = false; }
      } else { // 배 위로: 빠르게 솟구쳐 공중 정점에서 슬로우모션 → 배 한가운데로 쾅 철퍼덕!
        tmp.set(0, layY(), BOW_Z - Z0 - 0.1); holder.localToWorld(tmp);
        const e = kk < 0.28 ? (kk / 0.28) * 0.36 : kk < 0.72 ? 0.36 + ((kk - 0.28) / 0.44) * 0.28 : 0.64 + Math.pow((kk - 0.72) / 0.28, 1.35) * 0.36;
        fish.position.set(J.x - 0.6 + (tmp.x - J.x + 0.6) * e, wy - 0.5 + (tmp.y - wy + 0.5) * e + Math.sin(e * Math.PI) * J.h, JZ + (tmp.z - JZ) * e);
        fish.rotation.set(e * 0.2, 0.35 * (1 - e), (0.5 - e) * 2.4 + e * 0.1);
        if (kk >= 1) { F.jump = null; F.land = { lane: -1, t: 0 }; if (finalCam) finalCam.shake = 1.0; for (const M of lanes) { M.squash = 1; M.wob = 0.6; M.shake = 18; } for (const x of [-2.6, 0, 2.6]) splash.burst(x, tmp.y - 0.6, tmp.z + 0.3, 26, 1.8); splash.burst(0, waterY(0, BOW_Z + 1, t), BOW_Z + 1.4, 40, 3); api.onSplat?.(); }
      }
      fish.userData.anim?.(t);
    }
    if (F.land && !F.rel && !F.mount) { // 세 사람을 깔고 누운 채 파닥 (조금씩 통통) — 옆모습(얼굴)이 칸 카메라 쪽으로
      const Ld = F.land; Ld.t += dt;
      const flop = Math.max(0.25, 1 - Ld.t * 0.35), hop = Math.abs(Math.sin(Ld.t * 9)) * 0.16 * flop;
      tmp.set(0, layY() - 0.12 + hop, BOW_Z - Z0 - 0.1); holder.localToWorld(tmp);
      fish.position.copy(tmp); fish.rotation.set(0.12 + Math.sin(Ld.t * 14) * 0.08 * flop, 0.05, 0.06 + Math.sin(Ld.t * 11) * 0.12 * flop);
      fish.visible = true; fish.userData.anim?.(t * 1.6);
      for (const L of lanes) L.squash = 0.85 + Math.sin(Ld.t * 18 + L.i) * 0.08 * flop;
    } else if (F.mount) { // 🏆 귀항·기념사진: 배 위 거치대에 세로로 세워 거치 (선원들은 정상 키!)
      const M = F.mount;
      rack.visible = true; fish.visible = true;
      fish.scale.setScalar(M.scale);
      tmp.set(M.x, M.y, M.z); holder.localToWorld(tmp);
      fish.position.copy(tmp);
      fish.quaternion.copy(holder.quaternion).multiply(M.quat);
      fish.userData.anim?.(t * 1.15);
    }
    for (const L of lanes) if (!F.land || F.rel || F.mount) L.squash = Math.max(0, L.squash - dt * 4);
    if (finalCam && !cine) { // 🎬 마지막 한 방 풀스크린 철퍼덕 → 투표 동안 21:9 원샷 유지(배 위 대어에 깔린 선원들 B급 배경)
      finalCam.t = performance.now() / 1000 - finalCam.t0; finalCam.shake = Math.max(0, finalCam.shake - dt * 2.1);
      const sh = finalCam.shake * 0.36;
      const drift = !F.jump ? Math.sin(finalCam.t * 0.45) * 1.15 : 0;
      const ly = F.jump ? Math.max(1.2, Math.min(4.6, fish.position.y * 0.72)) : 1.4;
      const lx = F.jump ? fish.position.x * 0.35 : 0;
      wide.position.set(0.35 + drift + (Math.random() - 0.5) * sh, (F.jump ? 2.75 : 3.45 + Math.sin(finalCam.t * 0.65) * 0.14) + (Math.random() - 0.5) * sh, BOB_Z + (F.jump ? 10.6 : 9.8));
      wide.lookAt(lx, ly, Z0 + 1.15);
    }
    cineUpdate(dt);
    // '!' 4박 거품
    if (F.brew) { const B = F.brew; B.t -= dt; if (B.t <= 0) F.brew = null; else if (Math.random() < dt * (6 + B.k * 10)) splash.burst(LANE_X[B.lane] + (Math.random() - 0.5) * 0.8, waterY(LANE_X[B.lane], JZ, t), JZ + (Math.random() - 0.5) * 0.6, 2 + B.k, 0.25 + B.k * 0.12); }
    // 새끼 떼
    if (swarm) {
      const W = swarm; W.t += dt;
      for (const b of babies) {
        const L = lanes[b.lane], x0 = L.x + b.dx * 0.7, wy = waterY(x0, BOB_Z, t);
        const rail = BOW_Z + 0.45, tHit = W.dur - b.dl, leap = Math.min(0.75, W.dur * 0.45); // 반격 박에 난간에 닿음
        let p, rx = 0, ry = -Math.PI / 2 + (b.dx >= 0 ? 0.7 : -0.7); // 머리 = 배 쪽(−z), 옆모습이 보이게 비스듬히
        if (!W.end || W.t < tHit) {
          const k = W.t / tHit;
          if (W.t < tHit - leap) { const k2 = (W.t) / Math.max(0.01, tHit - leap); p = [x0 + Math.sin(W.t * 6 + b.dz) * 0.06, wy - 0.16 + Math.sin(W.t * 9 + b.dx) * 0.05, BOB_Z + 1.9 + b.dz * 0.5 - k2 * (0.9 + b.dz * 0.5)]; rx = 0; } // 물 위를 헤엄쳐 다가옴(반쯤 잠김)
          else { const k3 = Math.min(1, (W.t - (tHit - leap)) / leap); p = [x0, wy + Math.sin(k3 * Math.PI * 0.9) * 1.6 + k3 * 0.6, BOB_Z + 1.0 - k3 * (BOB_Z + 1.0 - rail)]; rx = -0.6 + k3 * 0.9; }
          b.m.visible = k >= 0 && W.t > b.dl * 2;
        } else if (W.blocked) { // 막음: 튕겨 나가 풍덩
          const k = (W.t - tHit) / 0.7; p = [x0, wy + 1.4 + Math.sin(Math.min(1, k) * Math.PI) * 0.8 - k * 1.8, rail + k * 2.4]; rx = k * 4;
          if (k >= 1 && b.m.visible) { b.m.visible = false; splash.burst(x0, wy, rail + 2.4, 6, 0.6); }
        } else { // 뚫림: 갑판에 떨어져 파닥
          const k = Math.min(1, (W.t - tHit) / 0.35);
          tmp.set(x0, DECK + 0.15 + (1 - k) * 0.9 + Math.abs(Math.sin(W.t * 12)) * 0.08, BOW_Z - Z0 - 0.6 + b.dz * 0.3); holder.localToWorld(tmp);
          p = [tmp.x, tmp.y, tmp.z]; rx = Math.PI / 2 + Math.sin(W.t * 15 + b.dx) * 0.4;
          if (W.t - tHit > 1.6) b.m.visible = false;
        }
        b.m.position.set(...p); b.m.rotation.set(rx, ry, 0); b.m.userData.anim?.(t * 1.5);
      }
      if (W.end && W.t > W.dur + 1.8) { swarm = null; for (const b of babies) b.m.visible = false; }
    }
    jamUpdate(dt);
    splash.update(dt);
  }

  // 철퍼덕 물고기가 누울 높이 (배 기준): 납작해진 사람 위에 물고기 몸 절반쯤
  const layY = () => DECK + 0.4 + fish.userData.h0 * fish.scale.y * 0.42;

  // ── 🎬 이어지는 장면 (사용자 12/5, bigfish.md 2f): 한 화면(넓은 카메라)으로
  //  out = 선착장에서 출항 · deeper = 잡은 물고기를 바다에 놓아주고 더 깊은 바다로 · home = 선착장으로 돌아옴(물고기를 깐 채로)
  //  배는 그대로 두고 부두·부표를 뒤로 흘려 '달리는' 느낌 (바다 판이 한정이라) + 뱃머리 물보라·뒤 물거품
  const wide = new THREE.PerspectiveCamera(40, 1, 0.1, 600);
  const dock = makeDock(); dock.visible = false; scene.add(dock);
  const DOCK_Z = Z0 - BOAT.half - 1.75; // 배 옆(먼 쪽)에 붙는 자리
  const buoys = [0xff7a2e, 0xffd23a, 0xff7a2e, 0x7fd0ff, 0xff7a2e].map((c, k) => { const b = makeBuoy(c); b.visible = false; scene.add(b); return { b, x0: -30 + k * 13 + (k % 2) * 4, z: k % 2 ? Z0 + 7 + k : Z0 - 9 - k * 2 }; });
  let cine = null, travel = 0, finalCam = null;
  const tags = { n: [], t: [] }; // 이름표 (📸 사진 동안 숨겼다가 다시)
  const ease = (k) => k * k * (3 - 2 * k);
  // 배가 +x로 간 거리(m) — 장면마다. 부두·부표는 그만큼 뒤(−x)로
  function travelAt(C) {
    const k = clamp(C.t / C.dur, 0, 1);
    if (C.kind === 'photo' || C.kind === 'encounter' || C.kind === 'fail') return 0; // 📸 선착장 · 🐋 조우 · 💥 실패 = 제자리
    if (C.kind === 'out') return k < 0.2 ? 0 : 46 * Math.pow((k - 0.2) / 0.8, 1.8); // 잠깐 서 있다가 점점 빨리
    if (C.kind === 'home') return -40 * (1 - ease(Math.min(1, k / 0.8))); // 부두가 앞(+x)에서 다가와 멈춤
    const k2 = clamp((C.t - 2.6) / (C.dur - 2.6), 0, 1); return 70 * k2 * k2; // deeper: 놓아준 뒤 출발
  }
  const splitCam = new THREE.PerspectiveCamera(40, 1, 0.1, 600);
  function cineUpdate(dt) {
    if (!cine) return;
    const C = cine; C.t = performance.now() / 1000 - C.t0; // 진짜 시간 (game.js 장면 시간과 맞게)
    const k = clamp(C.t / C.dur, 0, 1), tr = travelAt(C), v = (tr - travel) / Math.max(dt, 1e-3); travel = tr;
    dock.visible = C.kind === 'out' || C.kind === 'home' || C.kind === 'photo';
    const keepGear = C.kind === 'encounter' || (C.kind === 'fail' && C.t < 0.14);
    for (const L of lanes) { L.line.line.visible = keepGear; L.bob.visible = C.kind === 'encounter'; }
    if (C.kind !== 'deeper' && C.kind !== 'encounter' && C.kind !== 'fail') shadow.material.opacity = 0;
    else if (C.kind === 'deeper' && !F.rel?.splashed) shadow.material.opacity = 0;
    dock.position.set(-tr, 0, DOCK_Z);
    for (const B of buoys) { B.b.visible = C.kind !== 'encounter'; const x = ((((B.x0 - tr) % 80) + 120) % 80) - 40; B.b.position.set(x, waterY(x, B.z, t) - 0.1, B.z); B.b.rotation.z = Math.sin(t * 2 + B.x0) * 0.15; }
    // 달릴 때: 뱃머리 물보라 · 뒤 물거품 (빠를수록)
    const sp = Math.abs(v);
    if (sp > 1 && Math.random() < dt * (4 + sp * 0.6)) { for (const sz of [-1, 1]) splash.burst(4.6, waterY(4.6, Z0 + sz * 1.6, t), Z0 + sz * 1.7, Math.round(3 + sp * 0.3), 0.5 + sp * 0.04); splash.ring(-5, waterY(-5, Z0, t), Z0, 1 + sp * 0.08); }
    // 사람: 출항·놓아주기·귀항 = 신나서 통통 (귀항부터 정상 키 + 물고기 세로 거치, 조우·실패는 전용 동작)
    if (C.kind === 'out' || C.kind === 'deeper' || C.kind === 'home') for (const L of lanes) L.ch.group.position.y += Math.abs(Math.sin(t * 7 + L.i)) * 0.1;
    // 🐋 1단계 대어 첫 조우 컷 (~2.6초): 고요한 바다 밑으로 거대한 그림자 통과 → 세 사람 찌 동시 퍽! + 낚싯대 휨 → 1화면 → 3칸 분할
    if (C.kind === 'encounter') {
      const shK2 = clamp(C.t / 1.45, 0, 1);
      const sx = -8.5 + ease(shK2) * 16.5, sz = BOB_Z + 0.2 + Math.sin(shK2 * Math.PI) * 0.6;
      shadow.position.set(sx, waterY(sx, sz, t) + 0.04, sz);
      shadow.scale.set(shK * 2.15, shK * 2.15, 1);
      shadow.rotation.z = Math.sin(t * 4) * 0.06;
      shadow.material.opacity = C.t < 1.9 ? 0.52 * Math.sin(Math.min(1, C.t / 0.35) * Math.PI * 0.5) : 0.52 * (1 - clamp((C.t - 1.9) / 0.5, 0, 1));
      if (C.t >= 1.05 && !C.hit) {
        C.hit = true;
        for (const L of lanes) { L.tug = 1.25; L.dip = 1; L.shake = 10; splash.burst(L.x, waterY(L.x, BOB_Z, t), BOB_Z, 26, 1.5); splash.ring(L.x, waterY(L.x, BOB_Z, t), BOB_Z, 2.2); }
        api.onEncounterHit?.();
      }
      if (C.hit) { for (const L of lanes) { L.tug = Math.max(L.tug, 1.05); L.dip = 1; L.ch.group.rotation.x = -0.22; } }
    }
    // 💥 1단계 실패(줄 끊김) 컷 (~2.6초): 세 명 동시 뒤로 벌러덩 + 물 위 그림자가 유유히 사라짐
    if (C.kind === 'fail') {
      const z0 = BOW_Z - Z0, y0 = DECK - 0.05;
      if (!C.snapFx) { C.snapFx = true; for (const L of lanes) { L.tug = 0; L.wob = 0; splash.ring(L.x, waterY(L.x, BOB_Z, t), BOB_Z, 1.8); } }
      for (const L of lanes) {
        const g = L.ch.group, ph = clamp((C.t - L.i * 0.04) / 0.42, 0, 1);
        if (ph < 1) {
          g.position.set(L.x, y0 + Math.sin(ph * Math.PI) * 0.85, z0 - ph * 0.55);
          g.rotation.set(-ph * 1.48, Math.PI, Math.sin(ph * Math.PI) * (L.i - 1) * 0.25);
        } else {
          const fl = C.t - 0.42;
          g.position.set(L.x, y0 + 0.14 + Math.abs(Math.sin(fl * 4 + L.i)) * 0.03, z0 - 0.55);
          g.rotation.set(-1.48 + Math.sin(fl * 5 + L.i) * 0.05, Math.PI, (L.i - 1) * 0.12 + Math.sin(fl * 6 + L.i) * 0.08);
        }
        L.rod.pose(-0.15, -0.1, 0, 0);
      }
      const q = clamp(C.t / C.dur, 0, 1);
      const sx = -1.5 + q * 15, sz = BOB_Z + 1.4 + q * 7.5;
      shadow.position.set(sx, waterY(sx, sz, t) + 0.04, sz);
      shadow.scale.set(shK * 1.65, shK * 1.65, 1);
      shadow.rotation.z = -0.32 + Math.sin(t * 5) * 0.12;
      shadow.material.opacity = 0.44 * (1 - q * 0.85);
    }
    // 🐟 놓아주기 (deeper 0.5 ~ 1.9초): 영차 들어 올림 → 앞바다로 휙 → 풍덩 → 그림자가 멀어짐
    if (C.kind === 'deeper' && F.rel) {
      const R = F.rel, rt = C.t;
      tmp.set(0, layY(), BOW_Z - Z0 - 0.1); holder.localToWorld(tmp);
      const wx = 1.2, wz = BOB_Z + 1.5, wy = waterY(wx, wz, t);
      if (rt < 0.5) fish.position.copy(tmp);
      else if (rt < 1.1) { const q = ease((rt - 0.5) / 0.6); fish.position.set(tmp.x, tmp.y + q * 1.6, tmp.z); fish.rotation.z = Math.sin(t * 16) * 0.1; for (const L of lanes) L.ch.group.position.y += q * 0.25; }
      else if (rt < 1.9) { const q = (rt - 1.1) / 0.8, y0 = tmp.y + 1.6; fish.position.set(tmp.x + q * (wx - tmp.x), y0 + Math.sin(q * Math.PI) * 1.8 - q * (y0 - wy + 0.6), tmp.z + q * (wz - tmp.z)); fish.rotation.set(0, 0, -q * 1.4); }
      else if (!R.splashed) { R.splashed = true; fish.visible = false; splash.burst(wx, wy, wz, 60, 3.4); splash.ring(wx, wy, wz, 4); api.onRelease?.(); }
      if (!R.splashed) { fish.visible = true; fish.userData.anim?.(t * 1.4); }
      else { const q = clamp((rt - 1.9) / 1.6, 0, 1); shadow.position.set(wx + q * 9, wy + 0.04, wz + q * 6); shadow.material.opacity = 0.35 * (1 - q); shadow.scale.set(shK * 1.4, shK * 1.4, 1); shadow.rotation.z = -0.6; }
    }
    if (C.kind === 'photo') photoPose(C);
    // 넓은 카메라
    const cam = wide;
    if (C.kind === 'out') { cam.position.set(-9 + k * 11, 4.2 + k * 1.2, Z0 + 15 + k * 3); cam.lookAt(-1 + k * 3, 1.1, Z0 - 0.5); }
    else if (C.kind === 'encounter') {
      const sh = C.hit ? Math.max(0, 1 - (C.t - 1.05) / 0.45) : 0;
      const sx = (Math.random() - 0.5) * sh * 0.24, sy = (Math.random() - 0.5) * sh * 0.24;
      cam.position.set(0.4 + sx, 3.6 - clamp(C.t / 1.1, 0, 1) * 0.5 + sy, BOB_Z + 9.2 - clamp((C.t - 1.05) / 0.8, 0, 1) * 1.0);
      cam.lookAt(0, 0.6, BOB_Z - 1.1);
    } else if (C.kind === 'fail') {
      cam.position.set(0.4, 3.3 + k * 0.9, Z0 + 12.8 + k * 2.8);
      cam.lookAt(0, 0.9, Z0 + 1.0);
    } else if (C.kind === 'photo') { // 선착장 쪽(배 반대편)에서 세 사람 + 뒤 배 위 세로 거치 물고기가 다 들어오게
      const q = ease(clamp(C.t / PHOTO_HOP, 0, 1)), h = F.mount ? F.mount.h : 3.5;
      const d = Math.max(PHOTO_D, h * 0.95 + 2.4);
      tmp.set(SPOT_C + 0.35, 1.9 + h * 0.14, SPOT_Z); // 보는 곳: 사람 머리 + 그 뒤 세로 거치 물고기 사이
      const from = new THREE.Vector3(7 - 6, 4.5, Z0 + 15); // 귀항 끝 카메라 근처에서 돌아 옴
      const to = new THREE.Vector3(SPOT_C + 0.45, 2.25 + h * 0.12, SPOT_Z - d);
      cam.position.lerpVectors(from, to, q); cam.lookAt(tmp);
    }
    else if (C.kind === 'home') { cam.position.set(7 - k * 6, 5 - k * 0.5, Z0 + 17 - k * 2); cam.lookAt(-0.5 - k * 1.5, 1.5, Z0 - 1); }
    else if (C.t < 2.6) { const q = ease(clamp(C.t / 2.6, 0, 1)); cam.position.set(-2.5 + q * 1.5, 3.4 + q * 0.6, BOB_Z + 6.5 + q * 1.5); cam.lookAt(0.5, 1.2, Z0 + 2.2); }
    else { const q = ease(clamp((C.t - 2.6) / (C.dur - 2.6), 0, 1)); cam.position.set(-1 - q * 9, 4 + q * 4, BOB_Z + 8 + q * 8); cam.lookAt(1 + q * 2, 0.8, Z0); }
  }

  // ── 📸 기념사진 (사용자 확정 12/5, bigfish.md 8-4 2번): 물고기는 배 위에 세로 거치해 두고, 세 사람이 선착장으로 폴짝 내려
  //  가까이 붙어 서서 각자 감정표현(😀 emotes.js — 나 = 고른 것, 사장님 = 일반 포즈 랜덤)을 하며 찰칵. 뒤로 배 위 물고기
  const PHOTO_D = 5.5, PHOTO_HOP = 1.5; // 카메라 거리 · 내리는 데 걸리는 시간
  const DOCK_TOP = 0.9, SPOT_Z = DOCK_Z + 0.9, SPOT_C = -0.7, SPOT_X = [SPOT_C + 0.8, SPOT_C, SPOT_C - 0.8]; // 선착장 위 선 자리(가까이, 나 = 가운데, 가로등 피해 조금 왼쪽) — 카메라가 반대편이라 좌우가 뒤집혀 보여서 칸 0 = 화면 왼쪽이 되게 +x
  const wp = new THREE.Vector3();
  function photoPose(C) {
    for (const L of lanes) {
      const g = L.ch.group, k = clamp((C.t - 0.15 - L.i * 0.12) / 1.0, 0, 1), e = ease(k);
      // 배 위 자리(배 기준) → 선착장 자리(세상 → 배 기준)로 큰 포물선 '폴짝'
      wp.set(SPOT_X[L.i], DOCK_TOP, SPOT_Z); holder.worldToLocal(wp);
      const x0 = L.x, y0 = DECK - 0.05, z0 = BOW_Z - Z0;
      g.position.set(x0 + (wp.x - x0) * e, y0 + (wp.y - y0) * e + Math.sin(k * Math.PI) * 2.2, z0 + (wp.z - z0) * e);
      g.rotation.set(-Math.sin(k * Math.PI) * 0.4, Math.PI * (1 - e), 0); // 내리며 돌아서서 카메라(선착장 쪽) 봄
      const land = clamp((C.t - 1.15 - L.i * 0.12) / 0.25, 0, 1), sq = land > 0 && land < 1 ? Math.sin(land * Math.PI) * 0.28 : 0;
      g.scale.set(1 + sq * 0.3, 1 - sq * 0.5, 1 + sq * 0.3); L.squash = 0;
      const E = L.emo;
      if (E && C.t >= E.at) { // 감정표현 (승리 포즈와 같은 방식: 고급·전설은 동작 끝에서 멈춤)
        if (!E.play) { L.ch.body.rotation.set(0, 0, 0); E.play = playEmote(L.ch, E.id, { run: 1.2 }); }
        const len = EMOTES[E.id].len, age = Math.min(C.t - E.at, len ? TIME.ready + len - 1e-3 : 1e9), c = emoteCurve(E.id, age, 1e9);
        E.play.tick(C.t, c.k, c.dip, c.a);
        if (E.sfx) for (const s_ of emoteSfx(E.id, E.a, c.a)) playEmoteSfx(s_);
        E.a = c.a;
      } else if (k >= 1) { g.position.y += Math.abs(Math.sin(t * 5 + L.i)) * 0.04; L.ch.body.rotation.z = Math.sin(t * 2.5 + L.i) * 0.05; } // 기다리며 들썩
    }
  }
  // 칸 i 사람이 cine 시각 at초부터 감정표현 id (sfx = 소리도)
  function photoEmote(i, id, at, sfx = false) { if (EMOTES[id]) lanes[i].emo = { id, at, sfx, a: 0, play: null }; }
  // 찰칵: 지금 사진 카메라로 정사각형 한 장 → 사진 주소(jpeg). 바로 다음 프레임에 원래 화면이 다시 그려짐
  function snap(W, H) {
    if (cine?.kind === 'photo') { cine.t = performance.now() / 1000 - cine.t0; photoPose(cine); }
    const S = Math.round(Math.min(W, H)), sx = Math.round((W - S) / 2), sy = Math.round((H - S) / 2), pr = renderer.getPixelRatio();
    renderer.setScissorTest(false); renderer.setViewport(sx, sy, S, S);
    wide.aspect = 1; wide.fov = 40; wide.updateProjectionMatrix();
    renderer.render(scene, wide);
    const c = document.createElement('canvas'); c.width = c.height = 720;
    c.getContext('2d').drawImage(renderer.domElement, sx * pr, sy * pr, S * pr, S * pr, 0, 0, 720, 720);
    renderer.setViewport(0, 0, W, H);
    return c.toDataURL('image/jpeg', 0.86);
  }

  // 그리기: 칸마다 가위질 (W·H = CSS 픽셀 · PC 가로 3분할 / 모바일 세로 2+1) · 🎬 장면·마지막 한 방 철퍼덕 중엔 한 화면
  function render(W, H) {
    renderer.shadowMap.needsUpdate = true; // 이번 프레임 첫 그리기 때 그림자 한 번 → 나머지 칸·화면은 그대로 씀
    const rects = laneRects(W, H, me);
    if (cine || finalCam) {
      const sp = cine?.kind === 'encounter' && cine.t > cine.dur - 0.55
        ? ease(clamp((cine.t - (cine.dur - 0.55)) / 0.55, 0, 1))
        : (!cine && finalCam && finalCam.t < 0.22 ? 1 - ease(clamp(finalCam.t / 0.22, 0, 1)) : 0);
      if (sp > 0) {
        wide.aspect = W / H; wide.fov = W / H < 1 ? 58 : 40;
        renderer.setScissorTest(true);
        for (const L of lanes) {
          const r = rects[L.i];
          renderer.setViewport(r.x, r.yGL, r.w, r.h); renderer.setScissor(r.x, r.yGL, r.w, r.h);
          const lFov = laneFov(r);
          splitCam.position.lerpVectors(wide.position, L.cam.position, sp);
          splitCam.quaternion.copy(wide.quaternion).slerp(L.cam.quaternion, sp);
          splitCam.aspect = r.w / Math.max(1, r.h);
          splitCam.fov = wide.fov + (lFov - wide.fov) * sp;
          splitCam.updateProjectionMatrix();
          renderer.render(scene, splitCam);
        }
        renderer.setScissorTest(false);
        return;
      }
      renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
      wide.aspect = W / H; wide.fov = W / H < 1 ? 58 : 40; wide.updateProjectionMatrix();
      renderer.render(scene, wide); return;
    }
    renderer.setScissorTest(true);
    for (const L of lanes) {
      const r = rects[L.i];
      renderer.setViewport(r.x, r.yGL, r.w, r.h); renderer.setScissor(r.x, r.yGL, r.w, r.h);
      L.cam.aspect = r.w / Math.max(1, r.h); L.cam.fov = laneFov(r); L.cam.updateProjectionMatrix();
      renderer.render(scene, L.cam);
    }
    renderer.setScissorTest(false);
  }

  // 화면 위 자리 (칸 i 기준 HUD 좌표): 3D 점 → 2D
  const v = new THREE.Vector3();
  function toScreen(i, p, W, H) {
    const r = laneRects(W, H, me)[i];
    v.copy(p).project(lanes[i].cam);
    return { x: r.x + (v.x + 1) / 2 * r.w, y: r.y + (1 - v.y) / 2 * r.h };
  }

  function mountNow() {
    if (!fish || !F.land) return;
    const m = mountFishPose(fish, fish.userData.id, DECK, F.vis || 1);
    F.mount = { ...m, quat: new THREE.Quaternion().setFromEuler(m.rot) };
    rack.visible = true;
    for (const L of lanes) { L.squash = 0; L.fail = null; }
  }

  const api = {
    scene, lanes, update, render, toScreen,
    // 초대어가 칸 i로 휙 (당김 예고)
    fishTo(i) { F.to = LANE_X[i]; },
    tug(i) { lanes[i].tug = 1; splash.ring(lanes[i].x, waterY(lanes[i].x, BOB_Z, t), BOB_Z, 1.2); },
    strain(i, on) { lanes[i].strain = on; if (on) lanes[i].tug = 1; }, // 2막 줄 풀림: 꾹 누르는 동안 대가 활처럼 휨
    hold(i, perfect) { const L = lanes[i]; L.kick = perfect ? 1.2 : 0.9; L.tug = 0; splash.burst(L.x, waterY(L.x, BOB_Z, t), BOB_Z, perfect ? 10 : 5, 0.6); },
    fail(i, kind) { const L = lanes[i]; L.fail = { kind, t: 0 }; L.wob = 0; L.shake = kind === 'fall' ? 12 : 8; },
    // 🛟 4단계 나이스 커버: 빠지거나 휘청인 동료 빠른 배 복귀!
    rescue(i) { const L = lanes[i]; L.wob = 0; if (L.fail) { const D = FAIL_DUR[L.fail.kind]; L.fail.t = Math.max(L.fail.t, D - (L.fail.kind === 'fall' ? 0.58 : 0.32)); } L.cheerFx = 1; },
    // 💬 3·4단계 응원하기 동작 (박수·주먹 불끈)
    cheerAnim(i) { const L = lanes[i]; L.cheerFx = 1; splash.ring(L.x, waterY(L.x, BOB_Z, t), BOB_Z, 0.9); },
    // 💪 3단계 다 같이 영차! · 📣 응원 받아 끌어올리기: 금빛 낚싯줄 · 대어 휘청 · 합동 끌어올리기
    goldLines(dur = 2.0) { goldLineT = Math.max(goldLineT, dur); beatEnv.celebrate(1.0, 0xffd23a); },
    stagger() { staggerT = 1.0; for (const x of LANE_X) splash.ring(x, waterY(x, BOB_Z, t), BOB_Z, 1.8); beatEnv.celebrate(0.95, 0x5ee4ff); },
    teamPull() { for (const L of lanes) { L.kick = 1.3; L.tug = 0; L.cheerFx = 1; splash.burst(L.x, waterY(L.x, BOB_Z, t), BOB_Z, 16, 1.1); } goldLineT = Math.max(goldLineT, 1.6); beatEnv.celebrate(1.2, 0xffd23a); },
    zap(i) { lanes[i].zap?.hook(lanes[i].bob.position); }, // 한 방 Perfect: 전설 낚싯대의 큰 효과
    wobble(i) { const L = lanes[i]; L.rod.miss(); L.zap?.miss(); L.wob = 1; L.shake = 8; splash.burst(L.x + 0.9, waterY(L.x, BOW_Z + 1, t), BOW_Z + 1.3, 22, 1.3); },
    // last = 마지막 한 방: 🎬 2단계 풀스크린 슬로우모션 솟구침 → 길이 len(m, TUNE.splatLen)으로 커져 배 한가운데에 철퍼덕
    jump(i, last = false, len = 6, vis = 1) {
      const now = performance.now() / 1000;
      F.brew = null; F.land = null; F.rel = null; F.mount = null; rack.visible = false; F.vis = vis;
      F.jump = { x: LANE_X[i], lane: i, last, t: 0, t0: last ? now + 0.12 : null, dur: last ? 1.55 : 1.1, h: last ? 4.9 : 2.1, down: false };
      if (last) finalCam = { t0: now, t: 0, lane: i, shake: 0 };
      fish.scale.setScalar(last ? len / Math.max(fish.userData.len0, fish.userData.h0 * 0.8) : fish.userData.size * 0.8);
      splash.burst(LANE_X[i] - 0.9, waterY(LANE_X[i], JZ, t), JZ, last ? 50 : 30, last ? 3 : 2);
      beatEnv.celebrate(last ? 1.35 : 1.05, 0xffd23a);
    },
    endFinalSplat() { finalCam = null; },
    // '!' 하나·둘·셋·넷 (k = 0~3): 그 칸 찌 둘레에 거품이 점점 많이 (준비 동작)
    brew(i, k) { F.brew = { lane: i, k, t: 1 }; splash.ring(LANE_X[i], waterY(LANE_X[i], JZ, t), JZ, 0.5 + k * 0.35); },
    // 3막 반격: dur초 뒤(반격 박) 새끼 떼가 난간에 닿음 · swarmEnd(막음?) = 결과
    swarm(dur) { swarm = { t: 0, dur, end: false, blocked: false }; for (const b of babies) b.m.visible = false; },
    swarmEnd(blocked) { if (swarm) { swarm.end = true; swarm.blocked = blocked; } if (blocked) beatEnv.celebrate(0.95, 0x7ce8ff); },
    // 🕊️ 칸 i에 갈매기 ('cross' 가로지름 · 'perch' 찌에 앉았다 감, spb = 한 박 초)
    gull(i, kind = 'cross', spb = 0.5) { const G = gulls.find((q) => !q.f); if (!G) return; G.f = { lane: i, kind, t: 0, dur: 1.6, stay: spb * 2, dir: Math.random() < 0.5 ? -1 : 1 }; G.g.visible = true; },
    // 🌊 물벼락: 뱃머리에 큰 파도 촤악 + 다 같이 휘청
    wave() { waveT = 0; for (const L of lanes) L.shake = Math.max(L.shake, 14); for (const x of [-3, 0, 3]) splash.burst(x, BOW_Z + 0.3, BOW_Z + 0.8, 30, 3); },
    // 🐳 고래 물기둥 (멀리 정면) — 물안개는 hud.js가 덮음
    spout() { spoutT = 0; spout.visible = true; },
    // 🏷️ 머리 위 이름표 + 칭호 (광장과 같은 모양 scene.js setTag, 사용자 12/5) — 내 이름표는 노랗게
    // 🍣 사장님 모습: 판마다 A·B·C 중 무작위(사용자 12/5) — 두 사장님은 서로 다르게, 씨앗으로 정함(온라인에서 모두 같게). 주소 ?boss= 면 고정
    dressBosses(seed) { api.dressLanes(seed, [me]); },
    // 🌐 칸마다 모습: 사람 칸(humans, 내 화면 칸) = 그 사람 꾸미기(looks[칸] = 옷장 equip, 없으면 기본 몸 + 점 눈) · 나머지 = 사장님 — 배 위 자리 순서(toG)로 골라 모든 PC에서 같은 사장님
    dressLanes(seed, humans, toG = (l) => l, looks = [], guest = null) { // guest = 왼쪽 칸 손님 ('angler' = 🎣 혼자 출항의 낚시 영감)
      const pick = [[0, 1], [0, 2], [1, 0], [1, 2], [2, 0], [2, 1]][(seed >>> 0) % 6];
      lanes.filter((L) => !humans.includes(L.i)).sort((x, y) => toG(x.i) - toG(y.i)).forEach((L, j) => { const id = guest && L.i === 0 ? guest : boss || BOSSES[pick[j] ?? 3 - pick[0] - pick[1]].id; /* 사람이 다 빠지면(탭 숨김 등) 세 칸 다 사장님 */ if (L.dressed !== 'boss:' + id) { dressBoss(L.ch, id); L.ch.userData = {}; L.dressed = 'boss:' + id; } }); // userData 비움 = 다시 사람이 되면 꾸미기를 새로 입힘
      // 🎣 낚싯대·찌: 사람 = 그 사람 것(없으면 기본) · 사장님 = 기본. 시안 주소(?rod=·?bob=)로 고른 칸은 그대로
      for (const L of lanes) if (!gear[L.i]?.rod && !gear[L.i]?.bob) gearUp(L, humans.includes(L.i) ? gearOf(looks[L.i]) : null);
      for (const L of lanes) {
        if (!humans.includes(L.i)) continue;
        if (L.dressed !== 'human') { L.dressed = 'human'; undressBeard(L.ch); L.ch.userData = {}; for (const h of [L.ch.hands.paddle, L.ch.hands.off]) h.material.color.set('#f6f5f1'); }
        const lk = looks[L.i] || null;
        if (!lk) { if (L.ch.userData.plain) continue; L.ch.userData = { plain: 1 }; L.ch.setOutfit(null); L.ch.setHat(null); L.ch.setFace(makeFace('dots')); continue; }
        if (L.ch.userData.plain) L.ch.userData = {};
        applyLook(L.ch, lk); // 🎽 옷장 꾸미기 (items.js — 바뀐 것만 다시 입힘)
        L.ch.handle.visible = false; L.ch.blade.visible = false; if (L.ch.paddleModel) L.ch.paddleModel.visible = false; // 탁구채는 숨김 (낚싯대를 쥠)
      }
      // ⚡ 최적화(12/8): 옷·모자·얼굴의 안 움직이는 조각 합치기(광장과 같은 charBake) — 옷이 바뀐 칸만. ?bake=0 이면 안 함
      for (const L of lanes) {
        const p = L.ch.parts(), now = [p.outfit, p.hat, p.face];
        if (L.bakedFor && now.every((x, k) => x === L.bakedFor[k])) continue;
        L.bakedFor = now; bakeChar(L.ch);
      }
    },
    setNames(names, titles = []) { tags.n = names; tags.t = titles; for (const L of lanes) L.ch.setTag(names[L.i], L.i === me, titles[L.i] || ''); },
    tagPos(i) { const L = lanes[i]; tmp.set(0, 1.75, 0); return L.ch.group.localToWorld(tmp.clone()); },
    // 🎬 장면 시작(kind) / 끝(null). deeper면 깔고 있던 물고기를 놓아줌 · home/photo면 세로 거치 + 정상 복귀
    cine(kind, dur = 4, info = {}) {
      finalCam = null;
      if (!kind) {
        if (cine?.kind === 'photo') {
          for (const L of lanes) { L.emo?.play?.clear(); L.emo = null; L.ch.group.scale.set(1, 1, 1); L.ch.body.rotation.set(0, 0, 0); L.ch.head.rotation.x = 0; L.rod.root.visible = true; L.ch.hands.release(); L.rod.grip(L.ch.hands); } // 📸 끝: 낚싯대 다시 쥠
          F.mount = null; rack.visible = false;
        }
        if (cine?.kind === 'photo' || cine?.kind === 'encounter' || cine?.kind === 'fail') for (const L of lanes) L.ch.setTag(tags.n[L.i], L.i === me, tags.t[L.i] || ''); // 이름표 다시
        for (const L of lanes) { L.line.line.visible = true; L.bob.visible = true; L.tug = 0; L.dip = 0; L.ch.head.rotation.x = 0; } cine = null; dock.visible = false; for (const B of buoys) B.b.visible = false; if (F.rel) { F.rel = null; F.land = null; F.mount = null; rack.visible = false; fish.visible = false; } return; }
      cine = { kind, t: 0, t0: performance.now() / 1000, dur, ...info }; travel = travelAt(cine);
      for (const L of lanes) L.ch.head.rotation.x = 0;
      if (kind === 'out') { F.land = null; F.jump = null; F.rel = null; F.mount = null; rack.visible = false; fish.visible = false; for (const L of lanes) { L.squash = 0; L.fail = null; } }
      if (kind === 'encounter') { F.land = null; F.jump = null; F.rel = null; F.mount = null; rack.visible = false; fish.visible = false; for (const L of lanes) { L.squash = 0; L.fail = null; L.tug = 0; L.dip = 0; L.ch.setTag(null); } }
      if (kind === 'fail') { F.mount = null; rack.visible = false; for (const L of lanes) L.ch.setTag(null); }
      if (kind === 'deeper' && F.land) { F.rel = { splashed: false }; F.mount = null; rack.visible = false; }
      if (kind === 'home') { if (F.land) mountNow(); else { F.mount = null; rack.visible = false; for (const L of lanes) { L.squash = 0; L.fail = null; } } }
      if (kind === 'photo') { if (F.land && !F.mount) mountNow(); for (const L of lanes) { L.rod.ungrip(L.ch.hands); L.rod.root.visible = false; L.ch.setTag(null); L.emo = null; L.squash = 0; } } // 📸 낚싯대 내려놓고 빈손으로 · 사진엔 이름표 없이
    },
    snap, photoEmote,
    warm: () => (renderer.compileAsync ? renderer.compileAsync(scene, wide).catch(() => {}) : Promise.resolve()), // ⚡ 셰이더를 뒤에서 미리 (화면을 멈추지 않고)
    // 장면을 끝 모습 그대로 멈춰 둠 (결과 창 뒤) — 감정표현 소리는 그만
    cineHold() { for (const L of lanes) if (L.emo) L.emo.sfx = false; },
    cineShift(s) { if (cine) cine.t0 -= s; }, setFish, fishPos: () => fish.position, fishShown: () => fish.visible, bobPos: (i) => lanes[i].bob.position,
  };
  return api;
}
