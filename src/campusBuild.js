// 광장 '경주캠퍼스 느낌' 3D 빌드 (buildCampus): 실제 광장(src/arena-plaza.js)에서 사용.
// 배치는 docs/dev/plaza.md 8장(옛 20장). 위가 북쪽(−z). 좌표는 광장 좌표와 같은 m 단위.
import { FAR_ON, hidesHill, buildFarVillage, buildFarBridge } from './games/village/farVillage.js';
import * as THREE from 'three';
import { addBox, canvasTex, seeded, std } from './arena-kit.js';
import { buildMainHall } from './campusBuilding.js';
import { floorMesh, pathMesh } from './campusFloor.js';
import { closetShop, fameShop, gachaShop } from './campusShops.js';
import { addLampGlow, makeDolphins, makeSea } from './campusFx.js';
import { buildIsland } from './campusIsland.js';
import { CLIFF, DECK, FOUNTAIN, KIM_SPOT, inMuseumYard, LAWNS, MUSEUM, PARKING, PATHS, PITCH, PITCH_TREES, SEA_Y, SHOP_SPOTS, SPAWN, SPOTS, TABLE_SPOTS, TRAIL_BENCHES } from './campusLayout.js';
import { trailMesh } from './campusTrail.js';
import { buildPitch } from './campusPitch.js';
import { buildUnder } from './campusUnder.js';
import { buildParkingLot } from './games/commute/parkingLot.js';
import { buildPierArea } from './campusPier.js';
import { book } from './games/tips/stand.js';
import { bakery, board, clockTower, deck, foodTruck, fountain, photoZone, vending } from './campusProps.js';
import { SEASON_WINTER, SEASON_XMAS } from './xmas/flag.js';
import { stackHouse, yard } from './games/museum/stackHouse.js';
import { buildXmasLights } from './xmas/plazaDecor.js';
import { buildXmasTree } from './xmas/tree.js';
import { buildXmasCozy } from './xmas/cozy.js';
import { buildTrailDeco } from './xmas/trailDeco.js';
import { buildPhotoSpots } from './xmas/photoSpots.js';
import { buildPlazaExtras, buildPlazaInner } from './plazaInner.js';

const FONT = (px) => `bold ${px}px Jua, sans-serif`;
let rnd = seeded(2511);
// 실제 광장(game = true)에서는: 탁구대·사람 표시는 광장 코드가 따로 그리고, 소품(나무·가로등·벤치…) 자리는 비워 둔다
// (무료 모델을 한꺼번에 InstancedMesh로 채움 — src/campusModels.js). 시안 페이지는 지금 모양 → 버튼으로 모델
let GAME = false;

function cyl(parent, rt, rb, h, m, x, y, z, seg = 24) {
  const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  c.position.set(x, y, z); c.castShadow = true; parent.add(c);
  return c;
}

// ── 재질
const M = {
  stone: std(0x2f3238, { roughness: 0.7 }), // 검은 돌 (사진 1 기둥)
  white: std(0xf3f1ec),
  alu: std(0xc9ced4, { metalness: 0.5, roughness: 0.35 }),
  gold: std(0xf2c14e, { metalness: 0.35, roughness: 0.35 }),
  wood: std(0xb07a45),
  dark: std(0x2b2a33),
  roofGrass: new THREE.MeshLambertMaterial({ color: 0x7cbf5a }),
};
function table(x, z, color) {
  const g = new THREE.Group(); g.position.set(x, 0, z);
  const L = 2.74, W = 1.525, Y = 0.76;
  addBox(g, L - 0.004, 0.046, W - 0.004, std(color, { roughness: 0.6 }), 0, Y, 0).castShadow = true; // 흰 테두리와 옆면이 겹치지 않게
  addBox(g, L, 0.052, 0.03, M.white, 0, Y + 0.002, -W / 2 + 0.015); addBox(g, L, 0.052, 0.03, M.white, 0, Y + 0.002, W / 2 - 0.015);
  addBox(g, 0.02, 0.15, W + 0.14, std(0xf4f4f4), 0, Y + 0.1, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(g, 0.06, Y, 0.06, M.dark, sx * 1.1, Y / 2, sz * 0.6);
  for (const [sx, c] of [[-1, 0xff8a3d], [1, 0x3f8fd8]]) for (const sz of [-0.5, 0.5]) {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.4, 24), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 }));
    r.rotation.x = -Math.PI / 2; r.position.set(sx * 2.12, 0.02, sz); g.add(r);
  }
  return g;
}
function tree(s = 1) {
  const g = new THREE.Group();
  if (GAME) { g.scale.setScalar(s); g.userData.prop = 'tree'; g.userData.seed = rnd(); return g; }
  cyl(g, 0.14, 0.2, 1.4, std(0x7a5233), 0, 0.7, 0, 8);
  const leaf = new THREE.MeshLambertMaterial({ color: rnd() < 0.5 ? 0x3f7f3f : 0x4f9a4a, flatShading: true });
  for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.ConeGeometry(1.2 - k * 0.3, 1.4, 7), leaf); b.position.y = 1.7 + k * 0.7; b.castShadow = true; g.add(b); } // 소나무 느낌
  g.scale.setScalar(s);
  g.userData.prop = 'tree'; g.userData.seed = rnd(); // 무료 모델로 바꿔 보기 (campusPage.js swapProps)
  return g;
}
function bench() {
  const g = new THREE.Group(); g.userData.prop = 'bench';
  if (GAME) return g;
  addBox(g, 1.8, 0.42, 0.55, M.stone, 0, 0.21, 0); // 검은 돌 받침
  addBox(g, 1.8, 0.08, 0.55, M.wood, 0, 0.46, 0);
  return g;
}
function lamp() {
  const g = new THREE.Group(); g.userData.prop = 'lamp';
  if (GAME) { addLampGlow(g, 4.05, 0); return g; }
  cyl(g, 0.06, 0.08, 4, M.alu, 0, 2, 0, 8);
  addBox(g, 0.9, 0.12, 0.25, M.alu, 0.35, 4.0, 0);
  addBox(g, 0.5, 0.06, 0.2, new THREE.MeshBasicMaterial({ color: 0xfff4d2 }), 0.55, 3.93, 0);
  addLampGlow(g, 4.05, 0); // 밤에 바닥 빛 웅덩이 + 전구 빛 번짐 (무료 모델 가로등으로 바꿔도 그대로)
  return g;
}

export function buildCampus({ game = false } = {}) {
  GAME = game; rnd = seeded(2511); // 언제 지어도 같은 모습 (모든 PC가 같게)
  const root = new THREE.Group();
  const anim = [];
  // 언덕 위 땅 (광장 둘레 잔디) + 가장자리 절벽 아래 바다
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(34 - CLIFF.x0, 70), new THREE.MeshLambertMaterial({ color: 0x86b96a }));
  ground.rotation.x = -Math.PI / 2; ground.position.set((34 + CLIFF.x0) / 2, -0.02, 4); ground.receiveShadow = true; ground.name = 'grass'; ground.userData.noBake = true; root.add(ground); // 서쪽 끝 = 해안 절벽(CLIFF.x0) · 눈이 오면 하얗게 (plazaSky)
  // 동쪽 해안 바위 몇 개 — 땅 옆면은 네 면 모두 campusPier.js 절벽이 채움 (12/25: 옛 초록 언덕 덩어리는 틈으로 바다가 보여 뺌)
  const seaRock = std(0x6f7468, { roughness: 0.95, flatShading: true });
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2, x = Math.cos(a) * 36 - 1, z = Math.sin(a) * 36 + 4;
    const r = 4 + rnd() * 2, y = -5 + rnd(); // rnd는 40번 그대로 불러야 다른 물건 자리가 안 바뀜
    if (z <= 20 || z > 28 || x < 0) continue;
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), seaRock); b.position.set(x, y, z); b.scale.y = 0.8; root.add(b);
  }
  // 바다 (남·동쪽 아래)
  const sea = makeSea(SEA_Y); sea.group.name = 'sea'; root.add(sea.group); anim.push(sea.update); // 물결 (src/campusFx.js). 낚시 12장: −12 → −6
  const dolphins = makeDolphins(SEA_Y); dolphins.group.name = 'dolphins'; root.add(dolphins.group); anim.push(dolphins.update); // 가끔 점프하는 돌고래
  // 북·서쪽 산 (낮은 산이 겹겹이)
  for (let i = 0; i < 14; i++) {
    const a = Math.PI * (0.95 + (i / 13) * 0.75); // 서쪽 → 북쪽
    const r = 90 + rnd() * 40;
    const m = new THREE.Mesh(new THREE.SphereGeometry(26 + rnd() * 18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: i % 2 ? 0x5d8a57 : 0x6f9a66, flatShading: true }));
    m.position.set(Math.cos(a) * r, SEA_Y - 6, Math.sin(a) * r); m.scale.y = 0.55 + rnd() * 0.3; if (!hidesHill(m.position.x, m.position.z)) root.add(m);
  }
  if (FAR_ON) { const far = buildFarVillage(); root.add(far, buildFarBridge()); if (far.userData.tick) anim.push(far.userData.tick); } // 🔗 섬 너머 멀리 겨울 마을 그림 + 돌다리 (village.md 25장)

  // 광장 바닥 (회색 돌판)
  root.add(floorMesh(45, 44, 0, 11.5)); // 막돌 화강석 (src/campusFloor.js, 12/1 사용자 참고 사진)
  // 눈이 오면 돌바닥에 쌓이는 하얀 판 (plazaSky가 투명도를 바꿈)
  const snowLayer = new THREE.Mesh(new THREE.PlaneGeometry(45, 44), new THREE.MeshLambertMaterial({ color: 0xf4f8fb, transparent: true, opacity: 0, depthWrite: false }));
  snowLayer.rotation.x = -Math.PI / 2; snowLayer.position.set(0, 0.015, 11.5); snowLayer.visible = false; snowLayer.receiveShadow = true; root.add(snowLayer);
  // 네모 잔디밭 (사진 1) + 둘레 돌 턱
  for (const [x0, z0, x1, z1] of LAWNS) {
    const lawn = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshLambertMaterial({ color: 0x5faa48 }));
    lawn.rotation.x = -Math.PI / 2; lawn.position.set((x0 + x1) / 2, 0.03, (z0 + z1) / 2); lawn.receiveShadow = true; root.add(lawn);
    for (const z of [z0 + 1, (z0 + z1) / 2, z1 - 1]) cyl(root, 0.05, 0.05, 0.45, M.alu, x0 - 0.2, 0.22, z, 8); // 작은 기둥 조명
  }
  // 분수에서 구역으로 뻗는 길 (따뜻한 색 돌, 가장자리 줄)
  for (const [x0, z0, x1, z1] of PATHS) {
    root.add(pathMesh([x0, z0, x1, z1], 0.012));
  }
  root.add(buildPlazaInner()); // 🧱 광장 안쪽 다듬기: 탁구대 코트 선 바닥·연석·네모 화분 (xmas.md 8-4 ⑤, 12/12 확정 A·A)
  root.add(buildPlazaExtras(lamp)); // 🧱 본관 앞 작은 정원·안내 표지판·골목 가로등·쉼터 화분 (xmas.md 8-4 ⑤-2, 12/12 확정 B)
  // 🚶 광장 바깥 둘레길 (docs/dev/xmas.md 8단계) + 길가 벤치 3개 (앉기: plazaProps.js SEATS 끝)
  root.add(trailMesh());
  for (const B of TRAIL_BENCHES) { const b = bench(); b.position.set(B.x, 0, B.z); b.rotation.y = B.yaw; root.add(b); }
  buildIsland(root, { groundMat: ground.material, lamp, tree, rnd }); // 🏝️ 서쪽 섬 + 나무 다리 2개 + 🏠 내 집 건물 3채 (plaza.md 14장, src/campusIsland.js)
  { // 본관 북서쪽 돌기둥 둘레 돌바닥 + 연석 (12/25 — 풀밭 위에 그냥 꽂힌 느낌 없애기)
    const x = -32, z = -24, w = 6.4, d = 8.4, T = 0.24, curb = std(0xc9c6bf, { roughness: 0.85 });
    root.add(floorMesh(w, d, x, z));
    for (const s of [-1, 1]) { addBox(root, w + T, 0.1, T, curb, x, 0.05, z + s * d / 2); addBox(root, T, 0.1, d - T, curb, x + s * w / 2, 0.05, z); }
  }
  root.add(buildUnder(lamp)); // 🌿 본관 아래 연못 정원
  root.add(buildPitch()); // ⚽ 서쪽 밖 축구장 (사진 2, 줄무늬) + 골대 2개

  // 본관: 떠 있는 유리 막대 2개 + 검은 돌 기둥 (사진 1·2)
  const hall = buildMainHall(root, rnd); // 다듬은 본관 (src/campusBuilding.js)
  // 본관 앞면 전광판 (경기 점수·오늘의 1등)
  const scr = canvasTex(1024, 384, (g, w, h) => {
    g.fillStyle = '#0b1020'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff8a3d'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10);
    g.fillStyle = '#ffe08a'; g.font = FONT(64); g.textAlign = 'center'; g.fillText('🔥 1번 탁구대  김OO 7 : 5 이OO', w / 2, 130);
    g.fillStyle = '#9fe0ff'; g.font = FONT(56); g.fillText('🏆 오늘의 1등  박OO  12승', w / 2, 270);
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(15, 5.6), new THREE.MeshBasicMaterial({ map: scr }));
  screen.position.set(-16, 17.2, hall.frontA + 0.42); root.add(screen); screen.name = 'scoreboard'; screen.userData.noBake = true; // 실제 광장: 경기 점수·랭킹 1등 (ui/plazaBoards.js) // 세로 핀(0.06+0.11) 앞으로
  addBox(root, 15.5, 6.1, 0.2, std(0x15191c, { metalness: 0.4, roughness: 0.4 }), -16, 17.2, hall.frontA + 0.3); // 전광판 틀

  // 분수(연말엔 중앙 크리스마스 트리) + 가게 3개 (구역 배치는 campusLayout.js)
  const place = (g, o) => { g.position.set(o.x, 0, o.z); g.rotation.y = o.yaw || 0; root.add(g); return g; };
  const xmasTree = SEASON_XMAS ? buildXmasTree(anim) : null;
  const fnt = xmasTree ? xmasTree.group : fountain(anim);
  fnt.position.set(FOUNTAIN[0], 0, FOUNTAIN[1]); root.add(fnt);
  const BUILD = { shop: gachaShop, closet: closetShop, rank: fameShop }; // 다듬은 가게 (src/campusShops.js)
  const shops = {};
  for (const sp of SHOP_SPOTS) shops[sp.id] = place(BUILD[sp.id](rnd), sp);

  place(clockTower(anim), SPOTS.clock);
  place(board(), SPOTS.board);
  place(book('bobber'), SPOTS.fishBoard); // 📖 낚시 길잡이 책 (tips.md)
  // 탁구대 (사람 대결 3대 + 김제빵) — 실제 광장은 arena-plaza.js가 그림
  if (!GAME) { for (const [x, z] of TABLE_SPOTS) root.add(table(x, z, 0x2a5db0)); root.add(table(KIM_SPOT[0], KIM_SPOT[1], 0x2f8a4e)); }
  const bk = place(bakery(anim), SPOTS.bakery);
  place(photoZone(), SPOTS.photo);
  place(foodTruck(), SPOTS.truck);
  place(vending(), SPOTS.vending);
  { const h = stackHouse({ bake: false }); h.group.add(yard({ bake: false })); place(h.group, MUSEUM); anim.push(h.tick); } // 🏛️ 역사관 (docs/dev/museum.md)
  place(deck(DECK.z1 - DECK.z0), SPOTS.deck); // 광장 끝 ~ 절벽 끝 (낚시 12장)
  root.add(buildParkingLot()); // 🚗 2층 주차 빌딩 — '09시까지 출근하세요' 입구 (docs/dev/commute.md 3장)
  const pier = buildPierArea(anim), shore = pier.userData.shore; delete pier.userData.shore;
  root.add(shore); // 북쪽 절반 해안 (울타리·바위·축대)
  root.add(pier); // 전망대 옆 돌계단 · 바로 밑 바위 턱 · 나무 선착장 (낚시터)
  // 가장자리 가로등·벤치·소나무
  const moved = [...PITCH_TREES];
  for (const sx of [-1, 1]) {
    for (const z of [-6, 6, 18, 30]) { if (inMuseumYard(sx * 22.3, z)) continue; const l = lamp(); l.position.set(sx * 22.3, 0, z); l.rotation.y = sx > 0 ? Math.PI : 0; root.add(l); }
    for (const z of [9, 20]) { const b = bench(); b.position.set(sx * 21.6, 0, z); b.rotation.y = sx * Math.PI / 2; root.add(b); } // 양쪽 다 광장 쪽을 봄 (11/28 사용자 — 전엔 서쪽 줄이 바깥을 봄)
    for (let i = 0; i < 8; i++) {
      const t = tree(0.9 + rnd() * 0.5); t.position.set(sx * (24.5 + rnd() * 2), 0, -8 + i * 5.2 + rnd());
      if (inMuseumYard(t.position.x - 1.2, t.position.z) || (sx > 0 && t.position.z > 0 && t.position.z < 9.5)) continue; // 🏛️ 역사관 자리 · 문 앞길 옆(카메라가 나뭇잎 속에 들어가던 곳)
      if (sx < 0 && Math.abs(t.position.z - PARKING.z) < PARKING.w / 2 + 1.5) continue; // 🚗 주차장 자리(서쪽 밖)는 비움 (commute.md 3장) — rnd는 그대로 불러서 다른 나무 자리 안 바뀜
      if (sx < 0 && t.position.z < PITCH.z1 && moved.length) { const [x, z] = moved.shift(); t.position.set(x, 0, z); } // ⚽ 축구장 안에 서게 되는 나무는 밖으로
      root.add(t);
    }
  }
  // 3단계 자연 군집 배치 (coast-polish.md — 일렬 소나무 대신 크기·종류 섞인 군집 + 발밑 덤불·꽃, 전부 InstancedMesh라 드로우콜 0 증가)
  const extra = (kind, x, z, ry = 0) => { const e = new THREE.Group(); e.userData.prop = kind; e.userData.extra = true; e.userData.seed = rnd(); e.position.set(x, 0, z); e.rotation.y = ry; root.add(e); };
  const addCluster = (trees, bushes, flowers = []) => {
    for (const [x, z, s] of trees) { const t = tree(s); t.position.set(x, 0, z); root.add(t); }
    for (const [x, z] of bushes) extra('bush', x, z, rnd() * 6);
    for (const [x, z] of flowers) extra('flower', x, z, rnd() * 6);
  };
  // 남서쪽(주차장 아래 직통 계단 서쪽 구석) · 직통 계단 동쪽 · 3번 탁구대 남쪽 · 동쪽 해안 끝
  addCluster([[-33.8, 36.6, 1.25], [-31.6, 37.3, 0.92]], [[-34.6, 37.6], [-32.6, 36.2], [-30.6, 37.8]], [[-32.2, 37.5]]);
  addCluster([[-23.6, 36.8, 1.15], [-21.5, 37.4, 0.88]], [[-24.4, 37.7], [-22.4, 36.4], [-20.4, 37.5]], [[-22.8, 37.6], [-21.0, 36.6]]);
  addCluster([[-16.4, 36.8, 1.32], [-14.2, 37.6, 0.95], [-11.8, 36.5, 1.12]], [[-17.4, 37.6], [-15.2, 36.1], [-12.9, 37.7], [-10.5, 37.2]], [[-15.6, 37.5], [-13.3, 36.3], [-11.1, 37.7]]);
  addCluster([[25.2, 36.4, 1.22], [28.0, 37.3, 0.92], [30.8, 36.2, 1.18]], [[24.2, 37.4], [26.8, 36.2], [29.4, 37.5], [32.2, 37.0]], [[26.2, 37.4], [29.0, 36.3]]);

  // 무료 모델로 바꿨을 때만 생기는 소품: 잔디밭 모서리 덤불·잔디밭 꽃·벤치 옆 쓰레기통
  for (const [x0, z0, x1, z1] of LAWNS) {
    for (const [x, z] of [[x0 + 0.7, z0 + 0.7], [x1 - 0.7, z0 + 0.7], [x0 + 0.7, z1 - 0.7], [x1 - 0.7, z1 - 0.7]]) extra('bush', x, z, rnd() * 6);
    for (let i = 0; i < 7; i++) extra('flower', x0 + 1 + rnd() * (x1 - x0 - 2), z0 + 1.5 + rnd() * (z1 - z0 - 3), rnd() * 6);
  }
  for (const sx of [-1, 1]) for (const z of [9, 20]) extra('trash', sx * 21.6, z + 1.5, rnd() * 6);

  // 사람 대신 표시 (처음 서는 곳) — 시안만
  if (!GAME) {
    const me = new THREE.Group();
    cyl(me, 0.28, 0.32, 0.9, std(0xffd23f), 0, 0.75, 0, 16);
    const hd = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), std(0xf3d5b5)); hd.position.y = 1.5; me.add(hd);
    me.position.set(SPAWN[0], 0, SPAWN[1]); root.add(me);
  }

  if (SEASON_WINTER) { // ❄️ 겨울 장식 — 크리스마스만 끄면 트리·글자·선물 상자만 빠짐
    root.add(buildXmasLights()); // 🎄 야간 줄전구 (docs/dev/xmas.md 1단계)
    root.add(buildXmasCozy(anim)); // 🔥 모닥불 쉼터 & 벤치 2개 (docs/dev/xmas.md 3단계)
    root.add(buildTrailDeco(anim)); // 🕯️ 둘레길 따뜻한 눈길 (docs/dev/xmas.md 8-4 ③)
    root.add(buildPhotoSpots(anim)); // 📸 사진 명소: 줄전구 터널(B 빛 커튼) + Merry Christmas 빛 글자 (8-4 ④)
  }
  root.traverse((o) => { if (o.isMesh && !o.material.transparent && !o.userData.noCast) o.receiveShadow = true; });
  return { root, anim, bakery: bk, dolphins, shops, ground, snowLayer, xmasTree };
}
