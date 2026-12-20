// 🏘️ 내 집 마을 시안 (home.md 8단계, 12/20 사용자 아이디어 — 밖에서 보면 마을 속 우리 집 · 안에서 창을 보면 고른 경기장)
// 주소 ?village=1 (시험용). 내 집 땅 양옆에 이웃 집, 앞에 찻길, 길 건너편·뒤 줄에도 집 · 빈 땅 하나는 '입주 예정' 팻말
// 이웃 집 = 부동산 집 모양(겉모습만 — 다 메운 벽 + 지붕 + 차고). 좌표: 집 앞(문·차고 셔터) = +z
import * as THREE from 'three';
import { houseKit, toon, rbox, lowTree, bush, COL } from './homeBuild.js';
import { HOUSE_PLANS } from './plans.js';
import { buildRoof } from './roofs.js';
import { addHomeGarage, garageSpotRoad, roadRooms } from './homeGarage.js';
import { HOME_CARS } from './homeCars.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bakeArena } from '../../arena-bake.js';

/* 이웃 창 그림 (가로 4칸 = 4가지): 낮 = 하늘이 비친 유리 + 양옆 커튼 · 밤 = 불 켠 창 + 커튼 그림자 (4번째 칸 = 불 꺼진 창)
   진짜 유리·빈 방 대신 불투명 판 하나 → 안이 안 보이고 한 덩어리로 합칠 수 있음 (노트북 가볍게) */
const CURTAIN = ['#f2c7c0', '#cfe3d4', '#f3e2b0', '#c9d6ef'];
function windowAtlas(night) {
  const W = 128, H = 128, cv = document.createElement('canvas'); cv.width = W * WIN_COLS; cv.height = H;
  const g = cv.getContext('2d');
  for (let i = 4; i < 8; i++) modernPane(g, i * W, W, H, night, i === 7); // 4~7칸 = 언덕 위 저택 통유리
  for (let i = 0; i < 4; i++) {
    const x = i * W, dark = night && i === 3;
    const bg = g.createLinearGradient(0, 0, 0, H);
    if (!night) { bg.addColorStop(0, '#d9ecf7'); bg.addColorStop(1, '#a9c8dd'); }
    else if (dark) { bg.addColorStop(0, '#2a3557'); bg.addColorStop(1, '#1c2442'); }
    else { bg.addColorStop(0, '#ffe7a8'); bg.addColorStop(1, '#ffb867'); }
    g.fillStyle = bg; g.fillRect(x, 0, W, H);
    if (!night) { g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.moveTo(x + 40, 0); g.lineTo(x + 64, 0); g.lineTo(x + 30, H); g.lineTo(x + 6, H); g.fill(); } // 비친 빛 한 줄
    const cc = night ? (dark ? '#334066' : '#d98a4a') : CURTAIN[i];
    g.fillStyle = cc; // 양옆 커튼 (주름 줄)
    for (const [cx, w] of [[x, 30], [x + W - 30, 30]]) {
      g.fillRect(cx, 0, w, H);
      g.fillStyle = 'rgba(0,0,0,.10)'; for (let k = 6; k < w; k += 8) g.fillRect(cx + k, 0, 2, H); g.fillStyle = cc;
    }
    g.fillRect(x, 0, W, 12); // 위 커튼 주름 단
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const WIN_TEX = { day: null, night: null };
export const WIN_COLS = 8; // 창 그림 칸 수: 0~3 커튼 창 · 4~7 현대 통유리 (7 = 밤에 꺼진 창)
// 현대 저택 통유리: 낮 = 하늘 비친 짙은 유리 + 얇은 속커튼 · 밤 = 따뜻한 실내(소파·스탠드 그림자)
function modernPane(g, x, W, H, night, dark) {
  const bg = g.createLinearGradient(x, 0, x + W, H);
  if (!night) { bg.addColorStop(0, '#9cc3d8'); bg.addColorStop(0.55, '#5f8aa3'); bg.addColorStop(1, '#3e6680'); }
  else if (dark) { bg.addColorStop(0, '#26304d'); bg.addColorStop(1, '#161d33'); }
  else { bg.addColorStop(0, '#ffe4a6'); bg.addColorStop(1, '#f2a65a'); }
  g.fillStyle = bg; g.fillRect(x, 0, W, H);
  if (!night) {
    g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.moveTo(x + 70, 0); g.lineTo(x + 100, 0); g.lineTo(x + 60, H); g.lineTo(x + 30, H); g.fill();
    g.fillStyle = 'rgba(240,236,226,.55)'; g.fillRect(x + W - 22, 0, 22, H); // 걷힌 속커튼
  } else if (!dark) {
    g.fillStyle = 'rgba(120,70,40,.55)'; g.fillRect(x + 14, H - 40, 62, 22); g.fillRect(x + 14, H - 52, 12, 34); // 소파
    g.fillStyle = 'rgba(255,250,220,.9)'; g.beginPath(); g.arc(x + 98, H - 62, 9, 0, Math.PI * 2); g.fill(); // 스탠드
    g.fillStyle = 'rgba(120,70,40,.5)'; g.fillRect(x + 96, H - 54, 3, 40);
  }
}


export const ROAD_W = 6, WALK_W = 1.6, GAP = 3; // 찻길 폭 · 보도 폭 · 땅 사이 앞마당(집 앞 ~ 보도)

export function seeded(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// 이웃 집 한 채 (겉모습만): 그룹 + 상자(집+차고) — 그룹 원점 = 집 계획 원점
export function neighborHouse(plan, car, wins, seed) {
  const kit = houseKit({ closed: true, frontWins: true });
  plan.build(kit);
  // 유리 → 커튼 창 판 (모양만 모아 두고 나중에 한 덩어리로 · 유리는 뺌)
  const r = seeded(seed);
  kit.root.updateMatrixWorld(true);
  const glass = []; kit.root.traverse((m) => { if (m.userData.glass) glass.push(m); });
  // m = 집 기준 자리 (나중에 마을 좌표로 옮김)
  for (const gl of glass) { wins.push({ geo: gl.geometry, m: new THREE.Matrix4().copy(kit.root.matrixWorld).invert().multiply(gl.matrixWorld), col: r() < 0.12 ? 3 : Math.floor(r() * 3), house: kit.root }); gl.parent.remove(gl); }
  addHomeGarage(kit, car);
  kit.root.add(buildRoof(plan.id));
  kit.root.traverse((m) => { if (m.userData.eave) m.visible = false; }); // 지붕 없던 때의 처마·뼈대
  // 🛣️ 길 쪽(큰 창·문·차고)이 마을 길(+z)을 보게 돌림 (12/20 사용자: 집을 돌리기)
  const outer = new THREE.Group(); outer.add(kit.root); kit.root.rotation.y = -(kit.roadYaw || 0);
  const box = new THREE.Box3().setFromObject(outer);
  driveway(outer, kit, box.max.z + GAP); // 차고 앞 ~ 보도
  return { g: outer, box };
}

// 차고 앞 ~ 보도까지 차 길 (돌 색 판) — 길 쪽 틀 좌표 (p도 길 쪽 틀: 길 = +z)
const DRIVE = toon(0xcfc8ba);
export function driveway(p, kit, zTo) {
  const [gx] = garageSpotRoad(kit);
  const z1 = roadRooms(kit)[3];
  rbox(p, 3.2, 0.05, zTo - z1, DRIVE, gx, -0.02, (z1 + zTo) / 2, 0.02); // 윗면 0.005 — 차고 앞 돌길 받침 판(윗면 0.015)과 같은 높이면 깜빡임 (12/20 사용자)
}
// 하얀 나무 울타리 (a→b, 높이 0.75m)
export function fence(p, a, b, m) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.5));
  const g = new THREE.Group(); g.position.set(a[0], 0, a[1]); g.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); p.add(g);
  for (let i = 0; i <= n; i++) rbox(g, 0.08, 0.75, 0.06, m, (L * i) / n, 0.375, 0, 0.015);
  for (const y of [0.25, 0.58]) rbox(g, L, 0.07, 0.04, m, L / 2, y, 0.03, 0.01);
}
// 우편함 (이름표 판 = 나중에 진짜 이웃 이름)
export function mailbox(p, x, z, color) {
  rbox(p, 0.07, 1.0, 0.07, toon(0x8a5a36), x, 0.5, z, 0.01);
  rbox(p, 0.42, 0.28, 0.26, toon(color), x, 1.12, z, 0.06);
  rbox(p, 0.04, 0.16, 0.03, toon(0xe0333c), x + 0.2, 1.24, z - 0.08, 0.01);
}
export function lamp(p, x, z, pools, y = 0) {
  pools?.push([x, z, y]);
  const pole = toon(0x3d4652);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.4, 8), pole); c.position.set(x, 1.7, z); c.castShadow = true; p.add(c);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })); head.position.set(x, 3.45, z); head.userData.lampHead = true; p.add(head);
  rbox(p, 0.5, 0.06, 0.5, pole, x, 3.62, z, 0.02);
}

/* 💡 줄전구 (home.md 8단계 언덕 마을 ④): 전선 = 선 한 덩어리 · 전구 = 점 한 덩어리 (낮 = 작은 우윳빛 알 / 밤 = 크게 번지는 따뜻한 빛)
   그리기 2번 · 진짜 불빛 0개. strings = [ax, ay, az, bx, by, bz, 처짐(m)] */
const BULB_GAP = 0.55;
function stringLights(root, strings, glowTex) {
  if (!strings.length) return null;
  const line = [], bulbs = [], tint = [], c = new THREE.Color();
  const warm = [0xffd27a, 0xffc865, 0xffe3a0, 0xffb96a];
  for (const [ax, ay, az, bx, by, bz, sag = 0.6] of strings) {
    const len = Math.hypot(bx - ax, by - ay, bz - az), n = Math.max(2, Math.ceil(len / BULB_GAP));
    let px, py, pz;
    for (let i = 0; i <= n; i++) {
      const t = i / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t - sag * 4 * t * (1 - t), z = az + (bz - az) * t;
      if (i) line.push(px, py, pz, x, y, z);
      if (i && i < n) { bulbs.push(x, y - 0.06, z); c.set(warm[(i * 7 + (ax * 3 | 0)) & 3]); tint.push(c.r, c.g, c.b); }
      px = x; py = y; pz = z;
    }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(line, 3));
  const wire = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x2b2b2e }));
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bulbs, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const dotCv = document.createElement('canvas'); dotCv.width = dotCv.height = 32;
  { const g = dotCv.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 13, 0, Math.PI * 2); g.fill(); }
  const day = new THREE.PointsMaterial({ size: 0.16, map: new THREE.CanvasTexture(dotCv), color: 0xfff6e2, alphaTest: 0.5 });
  const night = new THREE.PointsMaterial({ size: 1.1, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const core = new THREE.PointsMaterial({ size: 0.2, map: day.map, color: 0xfff4d0, alphaTest: 0.5, fog: false });
  const pts = new THREE.Points(bg, day), glow = new THREE.Points(bg, night);
  glow.visible = false; glow.renderOrder = 3;
  for (const o of [wire, pts, glow]) { o.userData.noBake = true; o.frustumCulled = false; root.add(o); }
  return {
    count: bulbs.length / 3,
    setNight(on, dusk) { pts.material = on ? core : day; glow.visible = on; night.opacity = dusk ? 0.6 : 1; },
  };
}

/* 내 집 상자를 길 쪽 틀로 (마을은 길 쪽 틀로 짓고 마지막에 root를 kit.roadYaw만큼 돌림) */
export function roadBox(kit) {
  const r0 = kit.root.rotation.y; kit.root.rotation.y = -(kit.roadYaw || 0); kit.root.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(kit.root);
  kit.root.rotation.y = r0; kit.root.updateMatrixWorld(true);
  return b;
}

/* kit = 내 집(차고 포함, 이미 지음) · myPlan = 내 집 계획 id → { root, groundY, dispose } */
export function buildVillage(kit, myPlan) {
  const root = new THREE.Group(); root.name = 'village';
  const wins = []; // 이웃 창 { geo, m(집 안 좌표), col(그림 칸), house }
  const pools = []; // 가로등 빛 웅덩이 자리
  const r = seeded(7);
  const mine = roadBox(kit); // 마을은 길 쪽 틀(길 = +z)로 짓고 끝에 돌림
  const cx = (mine.min.x + mine.max.x) / 2;
  const lotW = Math.max(23, mine.max.x - mine.min.x + 5), lotD = 17; // 땅 한 칸 (가장 큰 집 + 차고 + 여유)
  const front = mine.max.z + GAP; // 보도 시작 줄
  const lotBack = front - lotD;
  const grass = toon(0xa3d07f), grass2 = toon(0x98c873), road = toon(0x5d636b), walk = toon(0xd8d2c6), line = toon(0xf4f1e6), white = toon(0xfbf7ee), curb = toon(0xc9c2b4);

  // 땅: 큰 잔디 한 판 + 땅마다 조금 다른 잔디 색
  const big = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), toon(0x9fcf7c)); big.rotation.x = -Math.PI / 2; big.position.set(cx, -0.05, front); big.receiveShadow = true; root.add(big);
  // 찻길 (집 앞, x 방향) + 양쪽 보도·연석 + 가운데 점선
  const RL = lotW * 9;
  rbox(root, RL, 0.06, ROAD_W, road, cx, -0.03, front + WALK_W + ROAD_W / 2, 0.01);
  for (let i = -RL / 2; i < RL / 2; i += 3) rbox(root, 1.5, 0.02, 0.14, line, cx + i, 0.01, front + WALK_W + ROAD_W / 2, 0.005);
  for (const z of [front + WALK_W / 2, front + WALK_W * 1.5 + ROAD_W]) rbox(root, RL, 0.1, WALK_W, walk, cx, 0.0, z, 0.01);
  for (const z of [front + WALK_W, front + WALK_W + ROAD_W]) rbox(root, RL, 0.14, 0.14, curb, cx, 0.02, z, 0.01);
  // 뒤 골목 (뒤 줄 집과 사이)
  rbox(root, RL, 0.05, 3, walk, cx, -0.03, lotBack - 1.5, 0.01);

  // 땅 하나 꾸미기: 울타리(옆·뒤) · 앞 울타리는 문 자리 비움 · 나무·덤불 · 우편함 · 가로등
  // flip = 길 건너편(집이 −z를 봄) / 뒤 줄(집 뒤가 우리 쪽)
  function lot(x, zFront, flip, seed) {
    const s = flip ? -1 : 1, z0 = zFront, z1 = zFront - s * lotD;
    const g = new THREE.Group(); root.add(g);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(lotW - 0.4, lotD - 0.4), seed % 2 ? grass : grass2); pad.rotation.x = -Math.PI / 2; pad.position.set(x, -0.03, (z0 + z1) / 2); pad.receiveShadow = true; g.add(pad);
    const xl = x - lotW / 2 + 0.2, xr = x + lotW / 2 - 0.2;
    fence(g, [xl, z0], [xl, z1], white); fence(g, [xr, z0], [xr, z1], white); fence(g, [xl, z1], [xr, z1], white);
    const rr = seeded(seed * 13 + 5);
    // 나무는 땅 뒤쪽 띠에만 (집·차고와 안 겹치게) · 덤불은 보도 쪽 왼편에만 (오른쪽 = 차 길)
    for (let i = 0; i < 4; i++) lowTree(g, xl + 1.4 + i * ((lotW - 2.8) / 3) + (rr() - 0.5), z1 + s * (1.3 + rr() * 1.2), 1.05 + rr() * 0.45, seed * 7 + i);
    for (let i = 0; i < 3; i++) bush(g, x - s * lotW * 0.42 + i * 1.1 * s, z0 - s * 0.6, 0.8 + rr() * 0.4, rr() < 0.5 ? COL.leaf : COL.leaf2);
    mailbox(g, x - s * 4.2, z0 - s * 0.35, [0xe7c35a, 0x7fb5a8, 0xd98c7a, 0x8fb0de][seed % 4]);
    return g;
  }

  // 이웃 집 놓기: 집 상자 가운데 x = 땅 가운데, 집 앞 줄 = 내 집 앞 줄과 같게 (flip이면 반대)
  const others = HOUSE_PLANS.filter((p) => p.id !== myPlan);
  let k = 0;
  function place(x, flip, zFront) {
    const plan = others[k % others.length];
    const car = HOME_CARS[(k * 3 + 1) % HOME_CARS.length].id;
    k++;
    const h = neighborHouse(plan, car, wins, k * 31 + 3);
    const hx = (h.box.min.x + h.box.max.x) / 2;
    if (!flip) h.g.position.set(x - hx, 0, zFront - GAP - h.box.max.z);
    else { h.g.rotation.y = Math.PI; h.g.position.set(x + hx, 0, zFront + GAP + h.box.max.z); }
    root.add(h.g);
  }
  const acrossFront = front + WALK_W * 2 + ROAD_W; // 길 건너편 보도 끝
  // 앞 줄(우리 줄): 왼쪽 이웃 2 · 오른쪽 이웃 1 + 빈 땅 1
  lot(cx, front, false, 1);
  driveway(root, kit, front); // 내 집 차 길
  for (const i of [-2, -1, 1]) { lot(cx + i * lotW, front, false, i + 5); place(cx + i * lotW, false, front); }
  lot(cx + 2 * lotW, front, false, 9); // 빈 땅
  {
    const x = cx + 2 * lotW, z = front - lotD / 2;
    rbox(root, 0.1, 1.3, 0.1, toon(0x8a5a36), x - 0.6, 0.65, z + 4, 0.01); rbox(root, 0.1, 1.3, 0.1, toon(0x8a5a36), x + 0.6, 0.65, z + 4, 0.01);
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c2 = cv.getContext('2d');
    c2.fillStyle = '#fff6e0'; c2.fillRect(0, 0, 256, 128); c2.strokeStyle = '#c9893b'; c2.lineWidth = 10; c2.strokeRect(5, 5, 246, 118);
    c2.fillStyle = '#7a4a1e'; c2.font = 'bold 44px sans-serif'; c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText('입주 예정', 128, 66);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.8, 0.06), [toon(0xc9893b), toon(0xc9893b), toon(0xc9893b), toon(0xc9893b), new THREE.MeshToonMaterial({ map: tex }), toon(0xc9893b)]);
    sign.position.set(x, 1.15, z + 4.02); root.add(sign);
  }
  // 길 건너편: 3채 (우리 쪽을 봄)
  for (const i of [-1, 0, 1]) { lot(cx + i * lotW, acrossFront, true, i + 12); place(cx + i * lotW, true, acrossFront); }
  // 뒤 줄: 3채 (뒤 골목 건너, 집 뒤가 우리 쪽 — 앞은 반대편 길)
  const backFront = lotBack - 3 - lotD;
  for (const i of [-1, 0, 1]) { lot(cx + i * lotW, backFront, true, i + 20); place(cx + i * lotW, true, backFront); }
  // 가로등: 보도 따라
  for (let i = -2; i <= 2; i++) { lamp(root, cx + i * lotW + lotW / 2, front + 0.4, pools); lamp(root, cx + i * lotW, acrossFront - 0.4, pools); }
  // 멀리 둘레 나무 (마을 끝이 휑하지 않게)
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2, rad = lotW * 2.9 + r() * 10;
    lowTree(root, cx + Math.cos(a) * rad, front + Math.sin(a) * rad * 0.8, 1.6 + r() * 0.8, i + 50);
  }
  const v = finishVillage(root, wins, pools);
  root.rotation.y = kit.roadYaw || 0; // 🛣️ 길 쪽이 내 집 큰 창·문 쪽에 오게
  return v;
}

/* 마무리 (평지·언덕 마을 같이 씀): 이웃 창 한 덩어리 · 가로등 빛 · 합치기 · 낮/밤. pools = [x, z, y?] (마을 좌표)
   extra.strings = 💡 줄전구 [ax, ay, az, bx, by, bz, 처짐] · extra.glows = 바닥 빛 판 [x, y, z, 폭, 깊이, 색] (밤에만) — 모두 마을 좌표, 진짜 불빛 0개 */
export function finishVillage(root, wins, pools, extra = {}) {
  root.traverse((m) => { if (m.isMesh && !m.castShadow) m.receiveShadow = true; });

  // ① 이웃 창 한 덩어리: 창마다 그림 칸(col)으로 UV를 옮겨 붙임 → 그리기 1번 · 낮/밤 = 그림만 바꿔 끼움
  root.updateMatrixWorld(true);
  const toVil = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const geos = wins.map(({ geo, m, col, house }) => {
    const g = geo.clone().toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toVil, house.matrixWorld).multiply(m));
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, (col + 0.04 + uv.getX(i) * 0.92) / WIN_COLS);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    return g;
  });
  WIN_TEX.day ||= windowAtlas(false); WIN_TEX.night ||= windowAtlas(true);
  const winMat = new THREE.MeshToonMaterial({ map: WIN_TEX.day, side: THREE.DoubleSide });
  const winNight = new THREE.MeshBasicMaterial({ map: WIN_TEX.night, side: THREE.DoubleSide }); // 밤 = 빛 안 받고 스스로 밝음
  const winMesh = geos.length ? new THREE.Mesh(mergeGeometries(geos, false), winMat) : null;
  geos.forEach((g) => g.dispose());
  if (winMesh) { winMesh.userData.noBake = true; root.add(winMesh); }

  // ② 가로등 빛: 진짜 불빛(무거움) 대신 바닥에 둥근 빛 그림 한 덩어리 + 가로등 머리 둘레 빛 (밤에만)
  const poolCv = document.createElement('canvas'); poolCv.width = poolCv.height = 128;
  { const g = poolCv.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, 'rgba(255,214,140,.75)'); gr.addColorStop(0.5, 'rgba(255,200,120,.28)'); gr.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); }
  const poolTex = new THREE.CanvasTexture(poolCv);
  const poolGeo = mergeGeometries(pools.map(([x, z, y = 0]) => new THREE.PlaneGeometry(7, 7).rotateX(-Math.PI / 2).translate(x, y + 0.06, z)), false);
  const poolMesh = new THREE.Mesh(poolGeo, new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  poolMesh.visible = false; poolMesh.renderOrder = 2; poolMesh.userData.noBake = true; root.add(poolMesh);
  const haloGeo = mergeGeometries(pools.map(([x, z, y = 0]) => new THREE.PlaneGeometry(1.6, 1.6).translate(x, y + 3.45, z)), false);
  const halo = new THREE.Mesh(haloGeo, new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  halo.visible = false; halo.userData.noBake = true; root.add(halo);
  const heads = []; root.traverse((m) => { if (m.userData.lampHead) heads.push(m); });
  const lights = stringLights(root, extra.strings || [], poolTex);
  let glow = null;
  if (extra.glows?.length) {
    const gg = extra.glows.map(([x, y, z, w, d, c]) => {
      const p = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z), col = new THREE.Color(c), a = [];
      for (let i = 0; i < p.attributes.position.count; i++) a.push(col.r, col.g, col.b);
      p.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return p;
    });
    glow = new THREE.Mesh(mergeGeometries(gg, false), new THREE.MeshBasicMaterial({ map: poolTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    gg.forEach((g) => g.dispose()); glow.visible = false; glow.renderOrder = 2; glow.userData.noBake = true; root.add(glow);
  }

  // ③ 마을 전체 합치기 (같은 재질끼리 한 덩어리 — 그리기 횟수 크게 줄임). 만화 재질은 내 집·광장과 같이 쓰므로 지우지 않음(keep)
  let bake = null;
  try { const t0 = performance.now(); bake = { wins: wins.length, ...bakeArena({ root }, null, { keep: true }), ms: Math.round(performance.now() - t0) }; } catch (e) { console.warn('[마을 합치기 실패, 그대로 씀]', e); }

  return {
    root, bake,
    // 'night' | 'dusk' | null(낮): 창 그림·가로등 빛 바꾸기
    setTime(kind) {
      const nite = kind === 'night' || kind === 'dusk';
      if (winMesh) winMesh.material = nite ? winNight : winMat;
      poolMesh.visible = halo.visible = nite;
      poolMesh.material.opacity = kind === 'dusk' ? 0.55 : 1;
      for (const h of heads) h.material.color.set(nite ? 0xffe7a8 : 0xfff1c8);
      lights?.setNight(nite, kind === 'dusk');
      if (glow) { glow.visible = nite; glow.material.opacity = kind === 'dusk' ? 0.6 : 1; }
    },
  };
}
