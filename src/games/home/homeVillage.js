// 🏘️ 내 집 마을 시안 (home.md 8단계, 12/20 사용자 아이디어 — 밖에서 보면 마을 속 우리 집 · 안에서 창을 보면 고른 경기장)
// 주소 ?village=1 (시험용). 내 집 땅 양옆에 이웃 집, 앞에 찻길, 길 건너편·뒤 줄에도 집 · 빈 땅 하나는 '입주 예정' 팻말
// 이웃 집 = 부동산 집 모양(겉모습만 — 다 메운 벽 + 지붕 + 차고). 좌표: 집 앞(문·차고 셔터) = +z
import * as THREE from 'three';
import { houseKit, toon, rbox, lowTree, bush, COL } from './homeBuild.js';
import { HOUSE_PLANS } from './plans.js';
import { buildRoof } from './roofs.js';
import { addHomeGarage, garageSpot } from './homeGarage.js';
import { HOME_CARS } from './homeCars.js';

const ROAD_W = 6, WALK_W = 1.6, GAP = 3; // 찻길 폭 · 보도 폭 · 땅 사이 앞마당(집 앞 ~ 보도)

function seeded(s) { return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// 이웃 집 한 채 (겉모습만): 그룹 + 상자(집+차고) — 그룹 원점 = 집 계획 원점
function neighborHouse(plan, car) {
  const kit = houseKit({ closed: true });
  plan.build(kit);
  addHomeGarage(kit, car);
  kit.root.add(buildRoof(plan.id));
  kit.root.traverse((m) => { if (m.userData.eave) m.visible = false; }); // 지붕 없던 때의 처마·뼈대
  const box = new THREE.Box3().setFromObject(kit.root);
  driveway(kit.root, kit, box.max.z + GAP); // 차고 앞 ~ 보도
  return { g: kit.root, box };
}

// 차고 앞 ~ 보도까지 차 길 (돌 색 판) — 집 계획 좌표
const DRIVE = toon(0xcfc8ba);
function driveway(p, kit, zTo) {
  const [gx] = garageSpot(kit);
  let z1 = -1e9; for (const r of kit.rooms) z1 = Math.max(z1, r.z1);
  rbox(p, 3.2, 0.05, zTo - z1, DRIVE, gx, -0.01, (z1 + zTo) / 2, 0.02);
}
// 하얀 나무 울타리 (a→b, 높이 0.75m)
function fence(p, a, b, m) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.5));
  const g = new THREE.Group(); g.position.set(a[0], 0, a[1]); g.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); p.add(g);
  for (let i = 0; i <= n; i++) rbox(g, 0.08, 0.75, 0.06, m, (L * i) / n, 0.375, 0, 0.015);
  for (const y of [0.25, 0.58]) rbox(g, L, 0.07, 0.04, m, L / 2, y, 0.03, 0.01);
}
// 우편함 (이름표 판 = 나중에 진짜 이웃 이름)
function mailbox(p, x, z, color) {
  rbox(p, 0.07, 1.0, 0.07, toon(0x8a5a36), x, 0.5, z, 0.01);
  rbox(p, 0.42, 0.28, 0.26, toon(color), x, 1.12, z, 0.06);
  rbox(p, 0.04, 0.16, 0.03, toon(0xe0333c), x + 0.2, 1.24, z - 0.08, 0.01);
}
function lamp(p, x, z) {
  const pole = toon(0x3d4652);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 3.4, 8), pole); c.position.set(x, 1.7, z); c.castShadow = true; p.add(c);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff1c8 })); head.position.set(x, 3.45, z); head.userData.lampHead = true; p.add(head);
  rbox(p, 0.5, 0.06, 0.5, pole, x, 3.62, z, 0.02);
}

/* kit = 내 집(차고 포함, 이미 지음) · myPlan = 내 집 계획 id → { root, groundY, dispose } */
export function buildVillage(kit, myPlan) {
  const root = new THREE.Group(); root.name = 'village';
  const r = seeded(7);
  const mine = new THREE.Box3().setFromObject(kit.root);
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
    const h = neighborHouse(plan, car);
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
  for (let i = -2; i <= 2; i++) { lamp(root, cx + i * lotW + lotW / 2, front + 0.4); lamp(root, cx + i * lotW, acrossFront - 0.4); }
  // 멀리 둘레 나무 (마을 끝이 휑하지 않게)
  for (let i = 0; i < 46; i++) {
    const a = (i / 46) * Math.PI * 2, rad = lotW * 2.9 + r() * 10;
    lowTree(root, cx + Math.cos(a) * rad, front + Math.sin(a) * rad * 0.8, 1.6 + r() * 0.8, i + 50);
  }
  root.traverse((m) => { if (m.isMesh && !m.castShadow) m.receiveShadow = true; });
  return { root, lampHeads: (() => { const a = []; root.traverse((m) => { if (m.userData.lampHead) a.push(m); }); return a; })() };
}
