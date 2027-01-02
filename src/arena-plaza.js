// 광장 로비 배경 (docs/dev/plaza.md 1장·20장): 배경 아이템과 상관없이 늘 같은 '광장' 하나.
// 20장(11/25 사용자 확정): '경주캠퍼스 느낌' — 광장 빌드(src/campusBuild.js buildCampus({ game: true }))에
// 탁구대 4대를 더한다. 북쪽 본관(떠 있는 유리 막대·필로티), 가운데 분수 + 구역(북 명예의 전당 · 서 상점 골목 · 남 경기 · 동 쉼터, plaza.md 8장),
// 시계탑·게시판·빵집·포토존·푸드트럭·자판기·바다 전망대, 남·동쪽 바다(물결·돌고래). 자리는 src/campusLayout.js.
// 움직이지 않는 것은 bakeArena로 합쳐서 가볍게 (scene.js의 setPlaza가 합친다). 나무·가로등·벤치 등은 무료 모델(InstancedMesh, src/campusModels.js).
import { FAR_ON, FAR_ROAD } from './games/village/farVillage.js';
import * as THREE from 'three';
import { addBox, std } from './arena-kit.js';
import { buildCampus } from './campusBuild.js';
import { fillProps } from './campusModels.js';
import { floorReady } from './campusFloor.js';
import { GOAL, PITCH, POND_BLOCKS, ISLAND, ISLAND_BRIDGES, ISLAND_BUILDINGS, ISLAND_SHOW, HALL, onIsland, onIslandBridge } from './campusLayout.js';
import { ISLAND_LAMPS } from './campusIsland.js';
import { ARMS, CLIFF, BF_BOAT, BF_DOCK, SEA_Y, onBfDock, BOARD, CAT_NOOK, DECK, FOUNTAIN, GEAR_RACK, heightAt, KIM_SPOT, LIGHTHOUSES, MARKET, onPier, PARKING, PIER, PLANTERS, SHOP_SPOTS, STAIRS, SPAWN, SPAWN_YAW, SPOTS, STUDY, TABLE_SPOTS, TIPS, MUSEUM, STAR_RING, toWorld } from './campusLayout.js';
import { DECK_TELE_Z } from './campusProps.js';
import { ALLEY_LAMPS, REST_PLANTERS, SIGNPOST, STATUE } from './plazaInner.js';
import { SHOP_D } from './campusShops.js';
import { SEASON_WINTER, SEASON_XMAS } from './xmas/flag.js';
import { CAMPFIRE_BLOCKS } from './xmas/cozy.js';
import { TREE_HIT, treeHitRadius } from './xmas/tree.js';
import { HOME_OPEN } from './games/home/rules.js';
import { STUDY_OPEN } from './games/study/rules.js';
import { ISLE } from './games/island/flag.js';
import { makeNav } from './games/island/nav.js';
import { DESIGNS as STAR_STANDS } from './games/stars/starSpot.js';
import { buildIsleCampus } from './games/island/campus.js';

// 탁구대 (② 탁구대에 서서 경기, plaza.md 2장): 긴 쪽이 x. A팀(side 0) = 서쪽(x−) 끝, B팀(side 1) = 동쪽(x+) 끝.
// 자리 4칸: 0·1 = A팀 1번·2번, 2·3 = B팀 1번·2번 (각 팀이 탁구대를 볼 때 1번이 왼쪽)
const T_HALF = [1.37, 0.7625]; // 탁구대 반 길이·반 너비 (경기 탁구대와 같은 크기)
const SEAT_X = 2.12, SEAT_Z = 0.5;
const tableAt = (n, x, z) => ({
  n, x, z,
  seats: [[x - SEAT_X, z - SEAT_Z], [x - SEAT_X, z + SEAT_Z], [x + SEAT_X, z + SEAT_Z], [x + SEAT_X, z - SEAT_Z]],
  rect: { x0: x - T_HALF[0] - 0.08, x1: x + T_HALF[0] + 0.08, z0: z - T_HALF[1] - 0.08, z1: z + T_HALF[1] + 0.08 },
});
// 경기장 거품(plaza.md 6장): 경기 중인 탁구대 둘레 원(들어가기 6m·나가기 8m, 11/28 사용자 확정 — 전에는 7·9m)이 겹치지 않게 탁구대끼리 떨어뜨림
// (바꾸면 arenaWalls.js WALK_MAX = BUBBLE_OUT도 같이)
export const BUBBLE_IN = 6, BUBBLE_OUT = 8;
const TABLES = TABLE_SPOTS.map(([x, z], i) => tableAt(i + 1, x, z));
// 김제빵 탁구대 (③ 혼자 하기): 서쪽 끝 spot에 서면 혼자 하기, 동쪽 끝 chef에 김제빵이 늘 서 있다
const KIM = { ...tableAt(0, KIM_SPOT[0], KIM_SPOT[1]), spot: [KIM_SPOT[0] - SEAT_X, KIM_SPOT[1]], chef: [KIM_SPOT[0] + SEAT_X - 0.35, KIM_SPOT[1]] }; // chef 0.35 = 탁구대를 조리대로 쓰게 바짝 섬 (games/keepers/kim.js STEP_IN)

// 걸어서 못 지나가는 곳(장애물). 종류 둘:
//  네모 { x, z, yaw, x0, x1, z0, z1 } — (x, z)를 가운데로 yaw만큼 돌린 물건 안쪽 좌표의 네모 (yaw 0·x 0·z 0이면 광장 좌표 그대로)
//  동그라미 { x, z, r }
// 카메라 막기용은 높이 y0·y1도 (본관 유리 막대처럼 공중에 있는 것)
const box = (o, x0, x1, z0, z1, more = {}) => ({ x: o.x, z: o.z, yaw: o.yaw || 0, x0, x1, z0, z1, ...more });
const flat = (x0, x1, z0, z1) => ({ x: 0, z: 0, yaw: 0, x0, x1, z0, z1 });
const FZ = SHOP_D / 2;
// 가게 바닥 자리(안쪽 좌표)·문 앞(도착하면 화면이 열리는 곳)
const SHOP_BOX = { shop: [-2.95, 2.95, -2.35, FZ + 0.95], closet: [-2.95, 2.95, -2.35, FZ + 0.85], rank: [-2.95, 2.95, -2.35, FZ + 0.85] }; // 11/28 2층 가게: 명예의 전당도 같은 크기
const SHOPS = SHOP_SPOTS.map((sp) => {
  const [x0, x1, z0, z1] = SHOP_BOX[sp.id];
  return { ...sp, h: 5.4, rect: box(sp, x0, x1, z0, z1), door: toWorld(sp, 0, z1 + 1.0) };
});
const GACHA = SHOPS.find((s) => s.id === 'shop');

// 🏝️ 서쪽 섬 (plaza.md 14장): 바다 = 네모 막기(섬 북·남 · 섬과 해안 사이 물길, 다리 2곳만 열림) + 둥근 모서리 4곳 = 돌린 네모로 깎음
// + 건물 3채(🚗 차고·🏢 부동산·🛋️ 가구점, 밖 물건까지) + 가로등. 옛 서쪽 끝(CLIFF.x0 + 0.3)은 바다 막기의 동쪽 끝으로 남음
const SEA_E = CLIFF.x0 + 0.3, ISL_PAD = 0.3;
const islandBlocks = () => {
  const I = ISLAND, r = I.r, out = [flat(I.x0 - 3, SEA_E, -30, I.z0 + ISL_PAD), flat(I.x0 - 3, SEA_E, I.z1 - ISL_PAD, 70)];
  const gaps = !HOME_OPEN ? [] : ISLAND_BRIDGES.map((B) => [B.z - B.w / 2 + 0.35, B.z + B.w / 2 - 0.35]).sort((a, b) => a[0] - b[0]);
  let z = I.z0; // 물길 (섬 동쪽 끝 ~ 해안)
  for (const [g0, g1] of gaps) { out.push(flat(I.x1 - ISL_PAD, SEA_E, z, g0)); z = g1; }
  out.push(flat(I.x1 - ISL_PAD, SEA_E, z, I.z1));
  for (const [cx, cz, dx, dz] of [[I.x0 + r, I.z0 + r, -1, -1], [I.x1 - r, I.z0 + r, 1, -1], [I.x0 + r, I.z1 - r, -1, 1], [I.x1 - r, I.z1 - r, 1, 1]]) {
    out.push({ x: cx, z: cz, yaw: Math.atan2(-dz, dx), x0: r - ISL_PAD, x1: r * 2.5, z0: -r, z1: r }); // 모서리 원 바깥 (대각선 방향 바깥쪽)
  }
  return out;
};
const HB = ISLAND_BUILDINGS, circ = ([x, z], r) => ({ x, z, r });
const inHall = (o) => ({ ...o, x: o.x + HALL[0], z: o.z + HALL[1], ...(o.y0 != null ? { y0: o.y0 + HALL[2] } : {}), ...(o.y1 != null ? { y1: o.y1 + HALL[2] } : {}) }); // 본관 묶음과 같이 옮겨지는 것
const SHOW_AT = { x: ISLAND_SHOW.x, z: ISLAND_SHOW.z };
const ISLAND_BLOCKS = [
  ...(ISLE ? [] : islandBlocks()),
  ...(FAR_ON ? [flat(ISLAND.x0 - 1, ISLAND.x0 + 0.75, FAR_ROAD.z - 2.8, FAR_ROAD.z + 2.8)] : []), // 🚧 겨울 마을 다리 입구 차단기 (못 들어감)
  circ([ISLAND_SHOW.x, ISLAND_SHOW.z], ISLAND_SHOW.r + 0.1), // 🚗 강화 전시대 가운데 자리
  box(SHOW_AT, -5.8, -2.1, -4.1, 4.05), // 전시대 뒤 상위 3대
  box(SHOW_AT, 0.9, 2.15, -4.1, -2.75), // 공구함·타이어
  box(HB.realestate, -2.55, 2.5, -2.1, 2.8), // 🏢 부동산 (진열창 앞 꽃 상자까지 — 옆(+x) 문 앞은 열림)
  circ(toWorld(HB.realestate, -2.1, 3.85), 1.05), // 부동산 앞 탁구 원탁·의자
  circ(toWorld(HB.realestate, 2.85, 2.1), 0.35), // 문 옆 나무 의자
  box(HB.furniture, -3.45, 3.45, -2.4, 2.75), // 🛋️ 가구점 (진열창 앞 화분까지)
  box(HB.furniture, 3.45, 5.5, 0.4, 2.95), // 가구점 옆 밖 의자 세트
  ...(ISLE ? [] : ISLAND_LAMPS).map(([x, z]) => flat(x - 0.25, x + 0.25, z - 0.25, z + 0.25)),
];
// 섬 ↔ 광장은 다리 한가운데를 지나감 (plazaView.js planWalk gates — 모서리 2개로는 물길을 못 돌아감)
const BRIDGE_X = (ISLAND.x1 + CLIFF.x0) / 2;
const ISLAND_GATE = { in: (x) => x < BRIDGE_X - 0.01, doors: ISLAND_BRIDGES.map((B) => [BRIDGE_X, B.z]) };
// 섬 둘레 바다를 누르면 가까운 땅으로 (섬 안쪽 0.9m · 해안 안쪽 · 다리 위는 그대로)
function snapIsland([x, z]) {
  if (x >= SEA_E || z > CLIFF.face - 0.5 || onIsland(x, z, -0.9) || onIslandBridge(x, z)) return [x, z];
  const I = ISLAND, r = I.r - 0.9;
  let ix = Math.min(Math.max(x, I.x0 + I.r), I.x1 - I.r), iz = Math.min(Math.max(z, I.z0 + I.r), I.z1 - I.r);
  const dx = x - ix, dz = z - iz, d = Math.hypot(dx, dz) || 1;
  if (d > r) { ix += (dx / d) * r; iz += (dz / d) * r; } else { ix = x; iz = z; }
  const land = [SEA_E + 0.5, z];
  return Math.hypot(ix - x, iz - z) <= Math.hypot(land[0] - x, 0) ? [ix, iz] : land;
}
for (const o of ISLAND_BLOCKS) o.west = true; // plazaView.js planWalk: 광장 안 길 찾기에서는 이 모서리들을 안 봄
const ISLAND_CAM = [ // 카메라 막기 (지붕 꼭대기 — 부동산은 열쇠·굴뚝까지)
  box(HB.realestate, -2.7, 2.7, -2.4, 2.4, { y1: 5.4 }),
  box(HB.furniture, -3.6, 3.6, -2.5, 2.5, { y1: 4.9 }),
];

// 걸을 수 있는 곳 (m)
export const PLAZA = {
  // 12/1 사용자: 광장 바깥 잔디도 눌러서 걸어감 — 서쪽 축구장·주차 빌딩 둘레 · 북쪽 본관 앞 · 동쪽 풀밭 · 남쪽 절벽 끝 앞까지
  ...(ISLE ? { nav: makeNav(() => [...SHOPS.map((s) => s.rect), ...PLAZA.blocks]), hTop: 3.4 } : {}), // 🏗️ 새 섬 걷기 (plazaView.js가 있으면 이것만 씀) · 가장 높은 바닥
  minX: ISLE ? ISLAND.x0 + 0.35 : HOME_OPEN ? ISLAND.x0 + 0.35 : SEA_E, maxX: ISLE ? 61 : 31, minZ: ISLE ? -61 : -28.6, // 🚧 내 집 닫힘(games/home/rules.js HOME_OPEN)이면 섬에 못 감(다리 막힘) · 12/15 🏝️ 서쪽 섬(plaza.md 14장)까지 — 섬 둘레 바다는 아래 ISLAND_BLOCKS // 12/12 🚶 둘레길(xmas.md 8단계): 서쪽 땅 끝(주차 빌딩 뒤)·북쪽 본관 밑(기둥은 blocks)까지
  maxZ: ARMS[0].z1 - 0.35, // 남·동쪽은 'ㄷ자' 낚시 선착장까지 (14장 1b — 항구·바다·계단 옆·절벽 끝은 아래 blocks로 막음)
  floorMin: PIER.y, // 가장 낮은 바닥 (바닥 클릭 계산용)
  heightAt, // 서 있는 바닥 높이 (데크 위 0.25m · 계단 · 낚시 판 −4.35m)
  onPier, // 낚시 판 위인지 (ui/fishing.js)
  // 돌계단 2개 — 데크 서쪽·동쪽 (plazaView.js planWalk: 광장 ↔ 낚시 판은 가까운 계단의 입구 top · 계단 아래 bottom을 지나감)
  stairs: STAIRS.map((S) => ({ ...S, top: [(S.x0 + S.x1) / 2, S.z0 - 0.7], bottom: [(S.x0 + S.x1) / 2, S.z1 + 0.5] })),
  gates: [{ in: (x, z) => onBfDock(x, z, 0.3) && x < PIER.x0 - 0.3, door: [PIER.x0 - 0.6, 44.2] }, ...(HOME_OPEN ? [ISLAND_GATE] : [])], // 🐋 대어잡이 부두 ↔ 선착장 (건너는 판 입구) · 🏝️ 섬 ↔ 광장 (다리 2개)
  snapEnd: snapIsland,
  spawnYaw: SPAWN_YAW,
  spawn: SPAWN, // 처음 서는 곳 (분수 남쪽, 북쪽 가게를 바라봄). 가게 문까지 약 13m(걸어서 3초)
  shops: SHOPS,
  tables: TABLES,
  kim: KIM,
  // 가게 말고 걸어서 못 지나가는 곳
  blocks: [
    ...[flat(-7.6, -0.4, -28.6, -19.4), flat(9.9, 16.1, -24.1, -15.9), flat(-34.1, -29.9, -27.1, -20.9), ...(ISLE ? [flat(31.4, 36.6, -24.1, -15.9)] : [])].map(inHall), // 본관 검은 돌 기둥 3개 (둘레길이 본관 밑을 지나감, xmas.md 8단계)
    { x: FOUNTAIN[0], z: FOUNTAIN[1], r: 4.05 }, // 분수 (11/28 새 모습: 바깥 낮은 계단·돌멩이까지)
    ...TABLES.map((t) => flat(t.rect.x0, t.rect.x1, t.rect.z0, t.rect.z1)),
    flat(KIM.rect.x0, KIM.rect.x1, KIM.rect.z0, KIM.rect.z1),
    flat(KIM.chef[0] - 0.3, KIM.chef[0] + 0.3, KIM.z - 0.3, KIM.z + 0.3),
    ...[[PITCH.z0 + PITCH.line - GOAL.d, PITCH.z0 + PITCH.line], [PITCH.z1 - PITCH.line, PITCH.z1 - PITCH.line + GOAL.d]].map(([z0, z1]) => flat((PITCH.x0 + PITCH.x1 - GOAL.w) / 2, (PITCH.x0 + PITCH.x1 + GOAL.w) / 2, z0, z1)), // ⚽ 축구장 골대 2개
    ...POND_BLOCKS.map((r) => ({ ...flat(...r), north: true })), // 🌿 본관 아래 연못 (나무다리로 건넘) · north = 북쪽으로 갈 때만 길 찾기 모서리로 씀
    box(SPOTS.clock, -1.3, 1.3, -1.3, 1.3),
    ...(STAR_RING ? [{ x: STAR_RING.x, z: STAR_RING.z, r: STAR_RING.r }] : []), // 🌟 별 고리
    ...[SPOTS.fishBoard, ...TIPS].map((s) => box(s, -1.05, 1.05, -0.7, 0.75)), // 📖 길잡이 책
    { x: SPOTS.photo.x, z: SPOTS.photo.z, r: 2.1 },
    ...PLANTERS.map(([x, z]) => flat(x - 0.85, x + 0.85, z - 0.85, z + 0.85)), // 🧱 네모 화분 4개 (xmas.md 8-4 ⑤)
    ...(ISLE ? [] : REST_PLANTERS).map(([x, z]) => flat(x - 0.85, x + 0.85, z - 0.85, z + 0.85)), // 🧱 쉼터 네모 화분 2개
    ...(ISLE ? [] : [flat(STATUE.x - 2.35, STATUE.x + 2.35, STATUE.z - 1.75, STATUE.z + 1.75)]), // 🌳 본관 앞 작은 정원 (xmas.md 8-4 ⑤-2)
    ...(ISLE ? [] : [flat(SIGNPOST.x - 0.35, SIGNPOST.x + 0.35, SIGNPOST.z - 0.35, SIGNPOST.z + 0.35)]), // 🪧 길 안내 표지판 (네모로 막아야 꺾어 돌아감)
    ...(ISLE ? [] : ALLEY_LAMPS).map(([x, z]) => flat(x - 0.25, x + 0.25, z - 0.25, z + 0.25)), // 상점 골목 가로등 2개
    box(SPOTS.truck, -2.55, 2.95, -1.2, 1.55), // 푸드트럭 (11/28 새 모습, 앞으로 나온 계산대까지)
    box(SPOTS.truck, -1.6, 0.6, 2.15, 3.05), // 판매창 앞 탁자·의자 (10장 ②: 트럭과 탁자 사이를 나눠서 판매창 앞(운전석 쪽 끝)에 설 수 있게)
    box(MUSEUM, -2.95, 2.95, -2.95, 3.9), box(MUSEUM, 2.95, 5.05, 0.6, 3.65), box(MUSEUM, -5.1, -2.95, -1.15, 0.45), circ(toWorld(MUSEUM, -4.35, -2.45), 0.3), // 🏛️ 역사관: 건물·문 앞 계단 / 바깥 계단 / 차고의 차 / 가로등
    box(SPOTS.vending, -0.65, 1.8, -0.5, 0.7), // 자판기 1대 + 분리수거함 2개 (11/28)
    box(SPOTS.bakery, -2.95, 2.95, -2.35, 2.5), // 빵집 2층 (11/28, 받침·문 앞 계단까지)
    box(PARKING, -PARKING.w / 2, PARKING.w / 2, -PARKING.d / 2, PARKING.d / 2), // 🚗 주차 빌딩 (광장 밖 잔디를 걸을 수 있게 된 뒤, 12/1) — 건물·정산소·만든 사람 판까지 통째로
    // 바다 전망대: 데크 위는 걸어 다님. 데크 양옆(광장 바닥 끝 너머)·망원경·벤치·안내 판은 막음
    // 낚시터(12장) + 항구 직통 계단(coast-polish.md 1단계): 절벽 끝은 계단 3곳(항구·서·동) 입구만 열고 막음
    flat(-40, STAIRS[2].x0, 38.4, PIER.z0), flat(STAIRS[2].x1, STAIRS[0].x0, 38.4, PIER.z0), flat(STAIRS[0].x1, STAIRS[1].x0, DECK.z1 - 0.2, DECK.z1 + 0.2), // 서쪽 절벽 끝(항구 계단 입구 개방) · 데크 난간
    // 'ㄷ자' 선착장 (14장 1b): 동쪽 계단 옆 절벽 끝 · 판 서쪽·동쪽 바다 · 팔 사이 항구 · 계단 3개의 양옆구리 · 등대 · 횟집 · 칠판 · 고양이 쉼터 상자
    flat(STAIRS[1].x1, 40, 38.4, PIER.z0), flat(-40, STAIRS[2].x0, PIER.z0, BF_DOCK[0].z0), flat(STAIRS[2].x1, PIER.x0, PIER.z0, BF_DOCK[0].z0), flat(-40, BF_DOCK[1].x0, BF_DOCK[0].z0, 70), flat(BF_DOCK[1].x1, PIER.x0, BF_DOCK[0].z1, 70), flat(BF_DOCK[1].x0, BF_DOCK[1].x1, BF_DOCK[1].z1, 70), // 판 서쪽 바다 — 🐋 대어잡이 부두(연결로·항구 마당·직통 계단)만 빼고
    flat(PIER.x1, 40, PIER.z0, 70), flat(ARMS[0].x1, ARMS[1].x0, PIER.z1, 70), // 판 동쪽 바다 · 팔 사이 항구 (12/7 고침 — 한 줄에 주석으로 묻혀 꺼져 있어서 바다 위를 걸었음)
    flat(ARMS[0].x1 - 0.3, ARMS[0].x1, ARMS[0].z0 + 0.05, 70), flat(ARMS[1].x0, ARMS[1].x0 + 0.3, ARMS[1].z0 + 0.05, 70), // 팔 안쪽 울타리 (11/28)
    flat(STAIRS[0].x0 - 0.2, STAIRS[0].x0, PIER.z0, STAIRS[0].z1 - 0.3), flat(STAIRS[1].x1, STAIRS[1].x1 + 0.2, PIER.z0, STAIRS[1].z1 - 0.3),
    flat(STAIRS[2].x0 - 0.2, STAIRS[2].x0, PIER.z0, STAIRS[2].z1 - 0.3), flat(STAIRS[2].x1, STAIRS[2].x1 + 0.2, PIER.z0, STAIRS[2].z1 - 0.3), // 항구 직통 계단 양옆구리
    ...LIGHTHOUSES.map((L) => ({ x: L.x, z: L.z, r: L.r })),
    flat(MARKET.x - MARKET.w / 2, MARKET.x + MARKET.w / 2, PIER.z0, MARKET.z + MARKET.d / 2 + 0.55), // 횟집 + 앞 차양 기둥
    flat(BOARD.x - BOARD.w / 2, BOARD.x + BOARD.w / 2, BOARD.z - 0.25, BOARD.z + 0.25),
    flat(GEAR_RACK.x - GEAR_RACK.w / 2, GEAR_RACK.x + GEAR_RACK.w / 2, PIER.z0, GEAR_RACK.z + 0.5), // 🎣 낚싯대 진열대
    flat(CAT_NOOK.x1 - 2.2, CAT_NOOK.x1, PIER.z0, PIER.z0 + 1.3), { x: CAT_NOOK.x0 + 0.45, z: CAT_NOOK.z0 + 3.3, r: 0.35 }, // 고양이 쉼터 상자 더미·간판 (방석·바구니는 밟고 지나감)
    flat(STAIRS[0].x1, STAIRS[0].x1 + 0.2, DECK.z1, STAIRS[0].z1 - 0.3), flat(STAIRS[1].x0 - 0.2, STAIRS[1].x0, DECK.z1, STAIRS[1].z1 - 0.3),
    { x: SPOTS.deck.x - 3, z: SPOTS.deck.z + DECK_TELE_Z(DECK.z1 - DECK.z0), r: 0.4 }, { x: SPOTS.deck.x + 3, z: SPOTS.deck.z + DECK_TELE_Z(DECK.z1 - DECK.z0), r: 0.4 },
    flat(SPOTS.deck.x - 6.15, SPOTS.deck.x - 4.25, SPOTS.deck.z + 0.05, SPOTS.deck.z + 0.75), flat(SPOTS.deck.x + 4.25, SPOTS.deck.x + 6.15, SPOTS.deck.z + 0.05, SPOTS.deck.z + 0.75),
    flat(SPOTS.deck.x - 0.85, SPOTS.deck.x + 0.85, SPOTS.deck.z - (DECK.z1 - DECK.z0) / 2 + 0.15, SPOTS.deck.z - (DECK.z1 - DECK.z0) / 2 + 0.45),
    ...(SEASON_WINTER ? CAMPFIRE_BLOCKS : []),
    ...ISLAND_BLOCKS,
  ],
  camTrees: ISLE ? [] : [[-16.4, 36.8, 2.2, 5.6], [-14.2, 37.6, 1.7, 4.6], [-11.8, 36.5, 2, 5]], // ⚓ 항구에 서면 카메라 자리와 겹치는 절벽 끝 나무 [x, z, 반지름, 높이] (campusBuild.js addCluster) → 카메라를 더 위로
  // 카메라가 못 들어가는 곳 (가게·건물·본관 기둥·유리 막대). 가게는 따로 더함
  camBlocks: [
    box(SPOTS.clock, -1.3, 1.3, -1.3, 1.3, { y1: 11 }),
    box(SPOTS.bakery, -2.95, 2.95, -2.35, 2.35, { y1: 7 }), // 지붕 위 거대 바게트까지
    box(SPOTS.truck, -2.5, 2.9, -1.05, 1.05, { y1: 3.1 }),
    box(MUSEUM, -3.1, 3.1, -3.1, 3.1, { y1: 5 }), box(MUSEUM, -2.3, 2.4, -2, 1.9, { y0: 5, y1: 8.6 }), box(MUSEUM, 3.1, 4.9, 0.7, 3.5, { y1: 4.9 }), // 🏛️ 역사관
    ...[SPOTS.fishBoard, ...TIPS].map((s) => box(s, -1.05, 1.05, -0.7, 0.75, { y0: s.y || 0, y1: (s.y || 0) + 2 })), // 📖 길잡이 책
    ...[flat(-7.5, -0.5, -28.5, -19.5), flat(10, 16, -24, -16), flat(-34, -30, -27, -21), ...(ISLE ? [flat(31.5, 36.5, -24, -16)] : [])].map(inHall), // 본관 검은 돌 기둥
    { ...flat(MARKET.x - MARKET.w / 2, MARKET.x + MARKET.w / 2, PIER.z0, MARKET.z + MARKET.d / 2), y0: PIER.y, y1: PIER.y + 4.3 }, // 횟집 (낚시 14장 1b, 지붕 위 초밥까지)
    box(PARKING, -7.6, 8.6, -5.4, 3.3, { y1: 9.5 }), // 🚗 2층 주차 빌딩 (광장 서쪽 밖, commute.md 3장)
    ...ISLAND_CAM,
    ...(ISLE ? [box(SPOTS.photo, -2, 2, -0.9, 0.9, { y1: 5 })] : []), // 📸 사진 찍는 곳 큰 탁구채 (분수 광장 바로 남쪽이라 카메라를 가림)
    ...[{ ...flat(-36.3, 8.3, -30.3, -16.7), y0: 12.6, y1: 26.5 }, { ...flat(-0.3, 40.3, -25.3, -14.2), y0: 8.1, y1: 19.5 }].map(inHall), // 유리 막대 ①·②
  ],
  // 눌러서 뭔가 되는 곳 (광장 20장 ② 기능): 안쪽 좌표 클릭 상자 [x0, x1, z0, z1, 높이] — plazaView.js pick → ui/plaza.js onSpot
  spots: [
    { id: 'bakery', ...SPOTS.bakery, box: [-3.7, 3.0, -2.4, 2.9, 6.9] }, // 김제빵 대사 (옆 빵 간판·지붕 바게트까지)
    ...[{ id: 'fishBoard', ...SPOTS.fishBoard }, ...TIPS].map((s) => ({ ...s, box: [-1.15, 1.15, -0.8, 0.8, 3.5], door: toWorld(s, 0, 1.55) })), // 📖 길잡이 책 → 팁 창 (src/games/tips/, tips.md)
    { id: 'clock', ...SPOTS.clock, box: [-1.4, 1.4, -1.4, 1.4, 11.5] }, // 쉬는 시간 안내
    ...(STAR_RING ? [{ id: 'starRing', ...STAR_RING, box: [-1.6, 1.6, -1.6, 1.6, 3.9], round: [1.6, 3.9], door: toWorld(STAR_RING, ...STAR_RING.front) }] : []), // 🌟 별 고리 → 소원 별자리 (src/games/stars/plazaStars.js)
    { id: 'truck', ...SPOTS.truck, box: [-2.6, 3.0, -1.15, 1.6, 3.2] }, // 🚚 간식 트럭 메뉴 (10장 ②, src/games/props/plazaProps.js) — 탁자·의자는 따로(앉기)
    { id: 'museum', ...MUSEUM, box: [-3.1, 4.9, -3, 3.3, 8.4], door: toWorld(MUSEUM, ...MUSEUM.front) }, // 🏛️ 역사관 → 문 앞으로 걸어가 들어가기 (src/games/museum/plazaMuseum.js)
    ...(STUDY_OPEN ? [{ id: 'study', ...STUDY, box: [-3.4, 3.4, -0.2, 1.6, 5.4], door: toWorld(STUDY, ...STUDY.front) }] : []), // 📖 본관 1층 유리 로비 → 독서실 (src/games/study/plazaStudy.js)
    { id: 'vending', ...SPOTS.vending, box: [-0.62, 0.62, -0.45, 0.5, 2.05] }, // 🥤 자판기 (분리수거함은 빼고)
    { id: 'parking', ...PARKING, box: [-PARKING.w / 2, PARKING.w / 2, -PARKING.d / 2, PARKING.d / 2, 9.5] }, // 🚗 주차장 → '09시까지 출근하세요' (src/games/commute/plazaCommute.js)
    SEASON_XMAS
      ? { id: 'xmas_tree', x: FOUNTAIN[0], z: FOUNTAIN[1], yaw: 0, box: [-4.0, 4.0, -4.0, 4.0, 11.5], round: [TREE_HIT.R, TREE_HIT.H], profile: treeHitRadius } // 🎄 연말 중앙 트리 → 소원 달기/보기 (src/xmas/wishes.js) — 12/13: 원뿔 모양 + 바닥 선물 상자도
      : { id: 'fountain', x: FOUNTAIN[0], z: FOUNTAIN[1], yaw: 0, box: [-3.62, 3.62, -3.62, 3.62, 1.05], round: [3.62, 1.05] }, // ⛲ 동전 던지기 — 1층 돌 테두리(반지름 3.62·높이 ~1m)만 눌림(11/29) (10장 ④, src/games/props/sights.js)
    ...[-3, 3].map((dx) => ({ id: 'scope', x: SPOTS.deck.x + dx, z: SPOTS.deck.z + DECK_TELE_Z(DECK.z1 - DECK.z0), y: DECK.h, yaw: 0, box: [-0.35, 0.35, -0.45, 0.4, 1.6] })), // 🔭 망원경 2개
    { id: 'market', x: MARKET.x, z: MARKET.z, y: PIER.y, yaw: 0, box: [-MARKET.w / 2, MARKET.w / 2, -MARKET.d / 2, MARKET.d / 2 + 0.6, 4.3], door: MARKET.door }, // 🍣 횟집 (지붕 초밥을 눌러도) (낚시 14장 1b) — 문 앞으로 걸어가 횟집 창
    { id: 'gearStand', x: GEAR_RACK.x, z: GEAR_RACK.z, y: PIER.y, yaw: 0, box: [-GEAR_RACK.w / 2 - 0.05, GEAR_RACK.w / 2 + 0.05, -0.6, 0.55, 2.7], door: GEAR_RACK.door }, // 🎣 낚싯대 진열대 → 옷장 [낚시] (ui/fishing.js)
    { id: 'bfboat', x: BF_BOAT.x, z: BF_BOAT.z, y: SEA_Y, yaw: BF_BOAT.yaw, box: [-5.7, 5.7, -1.8, 1.8, 7] }, // 🐋 대어잡이 배 → 부두로 걸어가 배에 타기 (src/games/bigfish/plazaCrew.js)
    { id: 'furniture', ...HB.furniture, box: [-3.45, 3.45, -2.4, 2.9, 4.9] }, // 🛋️ 서쪽 섬 가구점 → 가구점 창 (src/games/home/plazaFurn.js, home.md 3단계)
    { id: 'garage', x: ISLAND_SHOW.x, z: ISLAND_SHOW.z, yaw: 0, box: [-2.1, 2.1, -2.1, 2.1, 4.7], round: [2.1, 4.7] }, // 🚗 서쪽 섬 강화 전시대(위 안내 상자까지) → 강화·겨울 마을 고르는 창 (src/games/home/plazaHome.js · carup/plazaCarup.js)
    { id: 'garage', x: ISLAND_SHOW.rear[0].x, z: ISLAND_SHOW.z, yaw: 0, box: [-1.6, 1.6, -4.05, 4.05, 2.9] }, // 전시대 뒤 상위 3대도
    { id: 'realestate', ...HB.realestate, box: [-2.7, 2.7, -2.4, 2.9, 5.4] }, // 🏢 서쪽 섬 부동산 (지붕 금 열쇠까지) → 집 사기 창 (src/games/home/plazaRealty.js, home.md 7단계)
    { id: 'market', x: BOARD.x, z: BOARD.z, y: PIER.y, yaw: 0, box: [-BOARD.w / 2, BOARD.w / 2, -0.3, 0.3, 2.1], door: MARKET.door }, // 📈 시세 칠판도 같은 창
  ],
  // 김제빵이 뛰어나오는 곳 (빵집 문 앞) — plazaKim.js
  kimHome: toWorld(SPOTS.bakery, -1.55, FZ + 1.2), // 문(doorX −1.55) 앞
  // 뽑기 연출(ui/plaza.js): 캡슐 나오는 곳(뽑기방 안쪽 좌표)과 그 가게
  gacha: { shop: GACHA },
};

// 광장 탁구대 (가벼운 모양: 판·흰 선·네트·다리). 경기는 경기 화면(방장 배경)에서 하고, 광장 탁구대는 보기만
export function plazaTable(t, color) {
  const g = new THREE.Group();
  g.position.set(t.x, 0, t.z);
  const L = T_HALF[0] * 2, W = T_HALF[1] * 2, Y = 0.76;
  const top = std(color, { roughness: 0.6 }), white = std(0xffffff), dark = std(0x2b2a33);
  addBox(g, L - 0.004, 0.046, W - 0.004, top, 0, Y - 0.025, 0).castShadow = true; // 흰 테두리 안쪽으로 2mm 들여 — 옆면이 흰 테두리와 같은 면이면 깜빡임
  addBox(g, L, 0.052, 0.03, white, 0, Y - 0.024, -W / 2 + 0.015);
  addBox(g, L, 0.052, 0.03, white, 0, Y - 0.024, W / 2 - 0.015);
  for (const sx of [-1, 1]) addBox(g, 0.03, 0.052, W, white, sx * (L / 2 - 0.015), Y - 0.024, 0);
  addBox(g, L, 0.052, 0.006, white, 0, Y - 0.024, 0);
  addBox(g, 0.02, 0.15, W + 0.14, std(0xf4f4f4, { roughness: 0.9 }), 0, Y + 0.075, 0);
  for (const sz of [-1, 1]) addBox(g, 0.04, 0.2, 0.04, dark, 0, Y + 0.08, sz * (W / 2 + 0.07));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(g, 0.06, Y - 0.05, 0.06, dark, sx * (L / 2 - 0.25), (Y - 0.05) / 2, sz * (W / 2 - 0.15));
  return g;
}
// 재질 바꾸기: 무늬 없는 무광 → Lambert, 반짝이는 것(금·알루미늄·유리·물)·무늬 있는 것 → Phong (거칠기·금속 정도는 몇 단계로 맞춰 합치기가 잘 되게)
const MAT_CACHE = new WeakMap();
const PH_BASE = THREE.Material.prototype.onBeforeCompile;
export function lightMat(mt) {
  if (!mt?.isMeshStandardMaterial) return mt;
  if (MAT_CACHE.has(mt)) return MAT_CACHE.get(mt);
  const common = {
    color: mt.color, side: mt.side, transparent: mt.transparent, opacity: mt.opacity, depthWrite: mt.depthWrite, blending: mt.blending,
    flatShading: mt.flatShading, vertexColors: mt.vertexColors, map: mt.map, emissive: mt.emissive, emissiveMap: mt.emissiveMap,
    emissiveIntensity: mt.emissiveIntensity, alphaTest: mt.alphaTest, fog: mt.fog,
  };
  let out;
  if (!mt.map && !mt.emissiveMap && !mt.transparent && mt.metalness < 0.3 && mt.roughness >= 0.5 && mt.onBeforeCompile === PH_BASE) out = new THREE.MeshLambertMaterial(common);
  else {
    const metal = mt.metalness >= 0.4, r = mt.roughness;
    out = new THREE.MeshPhongMaterial({
      ...common,
      shininess: r < 0.2 ? 90 : r < 0.45 ? 45 : 15,
      specular: metal ? mt.color.clone().multiplyScalar(0.7) : new THREE.Color(r < 0.45 ? 0x444444 : 0x1a1a1a),
    });
    if (metal) out.color = mt.color.clone().multiplyScalar(0.75); // 반사할 것이 없는 금속은 너무 밝게 보여서 조금 어둡게
  }
  out.name = mt.name;
  out.userData = { ...mt.userData };
  if (mt.onBeforeCompile !== PH_BASE) { out.onBeforeCompile = mt.onBeforeCompile; if (mt.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) out.customProgramCacheKey = mt.customProgramCacheKey; } // 바다 물결
  MAT_CACHE.set(mt, out);
  return out;
}

export function buildPlaza() {
  const c = ISLE ? buildIsleCampus() : buildCampus({ game: true });
  const root = c.root;
  // 탁구대 4대 (사람 대결용 3대 + 김제빵 탁구대). 움직이지 않으니 합친다. 이름표·자리 칸·상태 표지판·김제빵은 src/plazaView.js
  for (const t of PLAZA.tables) root.add(plazaTable(t, 0x2a5db0));
  root.add(plazaTable(PLAZA.kim, 0x2f8a4e));
  if (STAR_RING) { const s = STAR_STANDS.a.make(); s.group.position.set(STAR_RING.x, 0, STAR_RING.z); s.group.rotation.y = STAR_RING.yaw; s.group.name = 'star-ring'; root.add(s.group); c.anim.push(s.tick); } // 🌟 소원 별자리 별 고리 (stars.md)
  // 낚시터(전망대 밑 판·계단)는 buildCampus가 더함 (src/campusPier.js, fishing.md 12장)
  // 재질 가볍게 (느린 PC): 진짜 같은 빛 계산 재질(MeshStandard)은 픽셀마다 계산이 많아 광장 전체에 쓰면 느린 PC가 힘듦 → 실제 광장은 가벼운 재질로 (시안 페이지는 그대로)
  root.traverse((o) => { if (o.isMesh && !o.isInstancedMesh) o.material = Array.isArray(o.material) ? o.material.map(lightMat) : lightMat(o.material); });
  // 그림자는 큰 것만 (작은 부품 — 전구·캡슐·손잡이·빵 등 — 까지 그림자를 그리면 그리기가 두 배로 늘어 느린 PC가 힘듦)
  const sph = new THREE.Sphere(), sc = new THREE.Vector3();
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !o.castShadow) return;
    o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
    o.getWorldScale(sc);
    if (o.geometry.boundingSphere.radius * Math.max(sc.x, sc.y, sc.z) < 0.9) o.castShadow = false;
  });
  // 무료 소품 모델 자리 (모델을 다 받으면 InstancedMesh로 채움 — 합치기와 상관없이 그리기 몇 번)
  const props = new THREE.Group(); props.name = 'props'; root.add(props);
  const a = {
    root,
    glow: [],
    halos: [],
    nightFx: [],
    lamps: [], // 가로등 전구(빛 번짐 그림) — plazaDust.js 밤 빛 점
    grass: c.ground,
    dolphins: c.dolphins, // 🐬 바다 돌고래 (campusFx.js makeDolphins) — 🔭 망원경이 씀
    snowLayer: c.snowLayer,
    xmasTree: c.xmasTree, // 🎄 연말 중앙 트리 (src/xmas/tree.js) — 소원 오너먼트 동적 배치
    knob: root.getObjectByName('gacha-knob'),
    sky: '#cfe8fb',
    fog: [60, 220],
    far: 700,
    light: { hemi: ['#fffaf0', '#9fb08a', 1.55], sun: ['#fff1dc', 1.7, [-7, 14, 9]], shadow: 22 },
    // 움직이는 것(분수·물결·돌고래·시계 초침·굴뚝 연기): plazaSky가 매 프레임, bakeArena는 미리 돌려 보고 움직이는 것을 찾음
    tick: (t, cam) => { cam = cam?.isCamera ? cam : null; for (const f of c.anim) f(t, cam); }, // 합치기(arena-bake.js) 시험 돌리기는 (t, dt, 공, 튐)으로 부름 → 숫자를 카메라로 쓰면 오류로 합치기 전체가 실패했음(12/16)
  };
  // 밤에 켜지는 재질·가로등 빛 모으기 (합치기 뒤에도 다시 — 합친 메시는 재질을 복사하므로)
  a.relink = () => {
    const glow = new Set(), fx = [], lamps = [];
    root.traverse((o) => {
      for (const m of [].concat(o.material || [])) if (m.userData?.glow || m.userData?.glowBase != null) glow.add(m);
      if (o.userData.nightFx) fx.push(o.userData.nightFx);
      if (o.userData.lampHead) lamps.push(o.userData.lampHead);
    });
    a.glow = [...glow]; a.nightFx = fx; a.lamps = lamps;
  };
  a.relink();
  if (c.after) a.after = c.after; // 🏗️ 새 섬: 합친 뒤 지붕 눈 (scene.js)
  a.ready = Promise.all([fillProps(root, props, lightMat).then(() => a.relink()).catch((e) => console.warn('[광장 소품 모델]', e)), floorReady()]); // 소품 + 바닥 무늬(일꾼)
  return a;
}
