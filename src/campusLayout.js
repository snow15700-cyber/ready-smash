// 광장 '경주캠퍼스 느낌' 배치 (docs/dev/plaza.md 20장) — 시안(campus.html)과 실제 광장(arena-plaza.js)이 같이 쓰는 자리.
// 위가 북쪽(−z). 단위 m. yaw = 그 물건 그룹의 rotation.y (그룹의 +z가 앞)
// 🏗️ ISLE = 새 광장 섬(docs/dev/plaza/redesign.md, 숫자 = games/island/layouts.js). 이 파일 숫자를 쓰는 것은 모두 같이 옮겨 감
import { ISLE } from './games/island/flag.js';
import { LAYOUT as IL, PIER_Y, SEA as ISLE_SEA } from './games/island/layouts.js';
import { groundY } from './games/island/ground.js';
const pick = (now, isle) => (ISLE ? isle : now);
const put = (k) => { const [x, z, tx, tz] = IL.put[k]; return { x, z, yaw: Math.atan2(tx - x, tz - z) }; }; // 새 섬 건물 자리 + 바라보는 쪽
export const HALL = pick([0, 0, 0], IL.hall); // 본관 묶음(본관·아래 연못)을 옮긴 만큼 [x, z, 높이]
export const FOUNTAIN = pick([0, 2], IL.plaza.slice(0, 2));
// 구역 (plaza.md 8장, 11/28 사용자 확정 '마주 보는 골목'): 북쪽 가운데 🏆 명예의 전당(본관 앞, 혼자) · 서쪽 🛍️ 상점 골목
// (서쪽 줄 뽑기방·빵집 ↔ 동쪽 줄 옷장, 골목 남쪽 끝 김제빵 탁구대) · 남쪽 🏓 경기 구역 · 동쪽 ☕ 쉼터(시계탑·푸드트럭) · 분수에서 각 구역으로 돌길
const E = Math.PI / 2, W = -Math.PI / 2; // 앞(문)이 동쪽 · 서쪽
export const SHOP_SPOTS = [
  { id: 'shop', name: '🛒 상점', ...pick({ x: -18.5, z: -6.5, yaw: E }, put('gacha')) }, // 뽑기방 (골목 서쪽 줄)
  { id: 'closet', name: '👕 꾸미기', ...pick({ x: -7.6, z: -5.8, yaw: W }, put('closet')) }, // 옷장 (골목 동쪽 줄, 뽑기방과 마주 봄)
  { id: 'rank', name: '🏆 랭킹', ...pick({ x: 0, z: -7.5, yaw: 0 }, put('fame')) }, // 명예의 전당 (본관 앞 가운데, 분수를 봄)
];
export const SPOTS = {
  clock: pick({ x: 13.5, z: -6.5, yaw: -0.5 }, put('clock')),
  bakery: pick({ x: -18.5, z: 0.6, yaw: E }, put('bakery')), // 골목 서쪽 줄 (뽑기방 남쪽)
  photo: pick({ x: 5, z: 24, yaw: -0.5 }, put('photo')), // 경기 구역 사이 빈 곳 (불꽃 원 밖)
  truck: pick({ x: 18.6, z: 4.2, yaw: W }, put('truck')), // 동쪽 쉼터 (시계탑 아래)
  vending: pick({ x: 20.6, z: 27, yaw: -Math.PI / 2 }, put('vending')),
  deck: { x: 11, z: 35.65, yaw: 0 }, // 절벽 끝까지 (낚시 12장: 광장 끝 z 32.3 ~ 절벽 39)
  fishBoard: pick({ x: -2.6, z: 35.4, yaw: Math.PI }, put('fishBoard')), // 낚시 게시판: 서쪽 계단으로 가는 길 바로 서쪽 잔디, 광장 쪽(북쪽)을 봄 (12/1 사용자: 90도 돌려 광장을 보게 — 길을 안 막게 서쪽으로 조금) (11/26 사용자: 전망대·계단 옆, 광장 게시판과 같은 모양)
};
export const TIPS = ISLE ? Object.entries(IL.tips).map(([id, [x, z, tx, tz]]) => ({ id, x, z, yaw: Math.atan2(tx - x, tz - z), y: id === 'tipBoat' ? PIER_Y : 0 })) : []; // 📖 길잡이 책 (새 섬에만, tips.md)
// 탁구대: 사람 대결 1·2·3번 + 김제빵 (사용자 확정 11/28: 분수 남쪽 경기 구역. 3번은 불꽃 원이 낚시터 서쪽 계단 길(x 0.5~3.7)에 안 닿게 왼쪽으로.
// 김제빵 탁구대는 빵집과 같이 상점 골목 남쪽 끝)
export const TABLE_SPOTS = pick([[-14, 15], [14, 15], [-7, 28.5]], IL.tables);
export const KIM_SPOT = pick([-13.2, 7.2], IL.kim);
// 🧱 빈 곳 네모 화강석 화분 4개 (xmas.md 8-4 ⑤, 12/12 사용자 확정 A — 걷기 막기: arena-plaza.js blocks, 불꽃 원 밖)
export const PLANTERS = pick([[-4, 13], [4, 13], [-3.5, 22.5], [8.5, 21]], []);
export const SPAWN = pick([0, 10.5], IL.spawn.slice(0, 2));
export const SPAWN_YAW = pick(0, IL.spawn[2]); // 처음 바라보는 쪽 (새 섬 = 트리·시계탑·가게·안쪽 바다가 같이 보이게)
// 🚗 주차장 ('09시까지 출근하세요' 입구, docs/dev/commute.md 3장 — 사용자 확정 11/29 ③ 2층 주차 빌딩): 광장 서쪽 밖 풀밭(축구장 남쪽, 바다 앞).
// 그룹 +z(앞) = 동쪽(광장 쪽). w = 남북 · d = 동서. gate = 누르면 걸어가는 곳(정산소 앞, 광장 서쪽 끝 안)
export const PARKING = { ...pick({ x: -28.6, z: 25, gate: [-21.1, 23.3] }, { x: IL.put.parking[0], z: IL.put.parking[1], gate: [IL.put.parking[0] + 7.5, IL.put.parking[1] - 1.7] }), yaw: Math.PI / 2, w: 16, d: 11.5 };
// 네모 잔디밭 [x0, z0, x1, z1] · 분수에서 뻗는 길(색 다른 돌, 보기만 — 걷기는 그대로) [x0, z0, x1, z1]
// 🏛️ 역사관 (docs/dev/museum.md, 12/26 사용자 확정 자리: 시계탑 뒤 쉼터). 문 = 남쪽(+z) · 차고 = 서쪽 · 바깥 계단 = 동쪽. 안쪽 좌표: 문턱 [0.35, 2.8] · yard = 둘레 땅
export const MUSEUM = { ...pick({ x: 20.45, z: -5.5, yaw: 0 }, put('museum')), door: [0.35, 2.8], front: [0.35, 4.75], yard: [-3.95, 5.8, -4.2, 4.6] };
// 📖 독서실 입구 = 본관 1층 유리 로비 (docs/dev/study.md, campusBuilding.js core lobby). x·z·y = 문턱 가운데, front = 문 앞에 서는 곳
export const STUDY = { x: -4 + HALL[0], z: -19.5 + HALL[1], y: HALL[2], yaw: 0, front: [0, 1.85] };
// 🌟 소원 별자리 관측대 '별 고리' (docs/dev/stars.md): 분수 북쪽, 시계탑 앞. 들어오는 자리 쪽을 봄. 새 섬에만 · front = 앞에 서는 곳(안쪽 좌표)
export const STAR_RING = ISLE ? { x: -11.6, z: 5.3, yaw: Math.atan2(8.1, 11.7), r: 1.8, front: [0, 2.55] } : null;
export const inMuseumYard = (x, z) => x > MUSEUM.x + MUSEUM.yard[0] && x < MUSEUM.x + MUSEUM.yard[1] && z > MUSEUM.z + MUSEUM.yard[2] && z < MUSEUM.z + MUSEUM.yard[3];
export const LAWNS = [[-21, 23, -17, 31], [17, 26, 21, 30]]; // 불꽃 원·골목 밖
export const PATHS = [
  [-1.4, -5.2, 1.4, -0.6], // 북: 명예의 전당
  [-11, 0.6, -2.6, 3.4], [-15.4, -10, -11, 5], // 서: 상점 골목
  [-1.4, 4.6, 1.4, 19], [-1.4, 19, 3.7, 21.8], [0.5, 21.8, 3.7, 32.3], // 남: 경기 구역 → 낚시터 서쪽 계단으로 곧게
  [2.6, 0.6, 13, 3.4], [11.8, -4, 14.6, 0.6], // 동: 쉼터·시계탑
  [-29.1, 33.2, -26.3, 38.8], [-26.3, 33.2, -19.5, 35.8], // 남서: 광장·주차장 아래 → 항구 직통 계단 산책로 (coast-polish.md 2단계)
];

// 🚶 광장 바깥 둘레길 (docs/dev/xmas.md 8단계, 12/12 사용자 확정 ⓑ '구불구불 숲길 + 본관 기둥 사이 길') — 길은 영구, 연말 장식만 SEASON_XMAS
// 한 바퀴 고리(점을 부드럽게 이음, campusTrail.js). 북쪽은 본관 밑 검은 기둥 ①·② 사이로 들어가 기둥 ② 뒤를 돌아 나옴(지붕 있는 길).
// 서쪽은 축구장·주차 빌딩 바깥(땅 끝 x −38.7 안쪽 — 12/13 주차 빌딩 뒤 길이 좁아 서쪽 땅을 2.5m 넓힘) · 남쪽은 광장 끝 ~ 절벽 사이(전망대 데크 밑으로 지나감)
export const TRAIL = [
  [-33.6, -12.2], [-24, -14.8], [-13, -15.4], [-3, -16.2], [4.6, -21], [6.2, -26.4], [13, -27.4], [19.6, -25.6], [23.4, -19.5], [28.2, -13.4],
  [27.2, -4], [29.4, 4.5], [27.4, 13], [29.2, 21.5], [26.8, 29], [21.5, 34.2], [11, 34.5], [1.4, 34.0], [-4, 33.9], [-10, 34.6], [-18.5, 34.8],
  [-27.2, 35.2], [-34.4, 33.2], [-36.6, 24], [-36.2, 14], [-35.4, 4], [-34.6, -5],
];
// ⚽ 서쪽 축구장 (12/25: 둘레길·랜턴이 선 안으로 안 들어오게 줄여서 안쪽으로 — 길 가운데에서 1.8m 넘게 떨어짐). line = 풀밭 끝 → 흰 선
export const PITCH = { ...pick({ x0: -32.2, x1: -23.9, z0: -10.9, z1: 5.7 }, { x0: IL.pitch[0] - 4.15, x1: IL.pitch[0] + 4.15, z0: IL.pitch[1] - 8.3, z1: IL.pitch[1] + 8.3 }), line: 0.25 };
export const GOAL = { w: 3, h: 1.7, d: 0.9 }; // 골대 (남·북 선 가운데, 그물은 선 바깥쪽)
export const PITCH_TREES = [[-28.2, 12.6], [-32.2, 12.4], [-36.9, -13.8]]; // 축구장 안에 있던 나무 3그루의 새 자리 (벤치 뒤 2 · 북서쪽 잔디 1)
// 🌿 본관 아래 연못 정원 (campusUnder.js, 12/25 사용자 확정). x·z = 나무다리 가운데(남북으로 놓임), dx = 연못이 다리에서 옆으로 비킨 만큼
export const POND0 = { x: -18.2, z: -23.6, dx: -0.35, L: 6.6, w: 1.7, h: 0.62 }; // 본관 묶음 안 자리 (campusUnder.js가 짓는 자리)
export const POND = { ...POND0, x: POND0.x + HALL[0], z: POND0.z + HALL[1] };
export const POND_BENCHES0 = [{ x: -25.1, z: -24.2, yaw: -Math.PI / 2 }, { x: -11.1, z: -23.2, yaw: Math.PI / 2 }];
export const POND_BENCHES = POND_BENCHES0.map((b) => ({ ...b, x: b.x + HALL[0], z: b.z + HALL[1] })); // 둘 다 연못을 봄
export const POND_MOUTHS = [[-19.0, -16.5], [-23.8, -16.5], [-12.1, -16.7]]; // 둘레길에서 정원으로 들어가는 길목 (연말 랜턴이 안 막게)
export const POND_BLOCKS = [[-5.25, -3.7, -2.1, 2.1], [-3.7, -POND.w / 2, -3.3, 3.3], [POND.w / 2, 3.7, -3.3, 3.3], [3.7, 5.45, -2.1, 2.1]].map(([a, b, c, d]) => [POND.x + a, POND.x + b, POND.z + c, POND.z + d]); // 걷기 막기 (다리 폭만 비움)
export const pondBridgeY0 = (z) => 0.065 + POND0.h * Math.sin(Math.PI * Math.min(1, Math.max(0, (z - POND0.z) / POND0.L + 0.5)));
export const pondBridgeY = (z) => HALL[2] + pondBridgeY0(z - HALL[1]); // 다리 나무판 윗면
export const onPondBridge = (x, z) => Math.abs(x - POND.x) < POND.w / 2 && Math.abs(z - POND.z) < POND.L / 2;
export const TRAIL_W = 2.2; // 길 폭 (어디나 같음 — 12/13 주차 빌딩 뒤도 넓힘)
// 둘레길 벤치 3개 (yaw = 벤치 그룹 돌림, 앉으면 −z 쪽을 봄): 축구장 옆(축구장을 봄) · 동쪽 숲길(바다를 봄) · 남동쪽 바다 언덕(바다를 봄)
export const TRAIL_BENCHES = pick([
  { x: -30.8, z: 8.4, yaw: 0 },
  { x: 30, z: 9, yaw: -Math.PI / 2 },
  { x: 21.2, z: 37, yaw: Math.PI },
], IL.benches.slice(4));
export const EAST_BENCH = pick([30, 9], [IL.benches.at(-1).x, IL.benches.at(-1).z]); // 바다를 보는 동쪽 끝 의자 (npc/starData.js가 씀)
// 광장 가장자리 벤치 4개 (앉으면 −z 쪽을 봄)
export const EDGE_BENCHES = pick([-1, 1].flatMap((sx) => [9, 20].map((z) => ({ x: sx * 21.6, z, yaw: (sx * Math.PI) / 2 }))), IL.benches.slice(0, 4));

// 그룹 안(로컬) 점 → 광장 점. three.js rotation.y = yaw 와 같은 돌림
export function toWorld(o, lx, lz) {
  const c = Math.cos(o.yaw || 0), s = Math.sin(o.yaw || 0);
  return [o.x + lx * c + lz * s, o.z - lx * s + lz * c];
}
// ── 바다 전망대 + 낚시터 (docs/dev/fishing.md 12장·14장 1b, 사용자 확정 11/25·11/26)
// 데크는 절벽 끝까지, 바다는 광장보다 6m 아래. 데크 양옆(서·동) 넓고 가파른 돌계단으로 내려가면 → 'ㄷ자' 넓은 선착장 (14장 1b, 11/26 사용자 확정 A안):
//   앞 판 34 × 7.5m(절벽에 붙음) + 양 끝에서 바다 쪽으로 뻗은 팔 2개(11m) — 팔 사이는 작은 항구(배), 팔 끝에 등대.
//   앞 판 서쪽 계단 아래 🍣 횟집·📈 시세 칠판, 동쪽 계단 아래 🐾 고양이 쉼터.
// 선착장 판·서는 곳은 서버(36_fish_pier_u.sql)·rules.js와 맞춰 둔 자리 — 옮기면 SQL도 같이.
export const SEA_Y = pick(-6, ISLE_SEA);
export const SEA_CALM = pick(1, 0.28); // 광장 물결 높이 배수 (새 섬은 물가가 가까워 낮게)
// 🏝️ 서쪽 섬 (docs/dev/plaza.md 14장 — 12/15 사용자 확정: 땅 W-3 '작은 섬 + 나무 다리 2개' · 배치 L-3 '부동산이 가운데 + 앞마당')
// 지금 서쪽 해안(CLIFF.x0)에서 폭 약 6m 바다 건너 모서리 둥근 네모 섬. 높이 0(광장과 같음). 🏠 내 집 건물 3채 자리(home.md 묶음 ③).
// 걷기: arena-plaza.js PLAZA.minX = 섬 서쪽 끝 + 바다는 blocks(네모) · 둥근 모서리는 돌린 네모로 깎음
export const ISLAND = pick({ x0: -61, x1: -45, z0: -12, z1: 28, r: 5 }, { x0: IL.west, x1: -40, z0: -12, z1: 28, r: 5 }); // 새 섬에서는 x0(마을 다리가 붙는 서쪽 끝)만 씀
// 나무 다리 2개: 섬 동쪽 끝(x1) ~ 서쪽 해안(CLIFF.x0), 폭 w(난간 포함)
export const ISLAND_BRIDGES = [{ z: -2, w: 3.2 }, { z: 20.5, w: 3.2 }];
// 건물 2채 (그룹 +z = 앞(문·진열창), yaw π/2 = 앞이 동쪽(광장 쪽)) — 모양은 src/games/home/plazaBuildings.js
export const ISLAND_BUILDINGS = ISLE ? { realestate: put('realestate'), furniture: put('furniture') } : {
  realestate: { x: -57.2, z: 9.6, yaw: Math.PI / 2 }, // 🏢 부동산: 섬 가운데, 앞마당 너머 광장을 봄(지붕 금 열쇠)
  furniture: { x: -56.4, z: 20.4, yaw: Math.PI / 2 }, // 🛋️ 가구점: 남쪽 다리 옆
};
// 🚗 강화 전시대 (carup.md 4-1, 12/25: 차고를 없앤 자리) — 가운데 둥근 자리(내 차·강화) + 뒤(서쪽)에 상위 3대. 차는 모두 동쪽(광장)을 봄
const SHOW0 = {
  x: -54.6, z: -5, r: 2.05, h: 0.2, // 가운데 자리 (h = 윗면 높이)
  rear: [{ x: -58.35, z: -5, h: 0.3 }, { x: -58.35, z: -2.15, h: 0.2 }, { x: -58.35, z: -7.85, h: 0.2 }], // 1위(가운데) · 2위 · 3위
  pad: [3.1, 2.3], // 뒤 자리 크기 (앞뒤 x · 옆 z)
  floor: [-60, -52.35, -9.15, -0.75], // 바닥 네모 x0 x1 z0 z1
  front: [-51.4, -4.3], // 눌렀을 때 걸어가 서는 곳
};
const SD = pick([0, 0], [IL.put.carshow[0] + 56.175, IL.put.carshow[1] + 4.95]); // 통째로 옮긴 만큼 (바닥 가운데 기준, 차는 그대로 동쪽을 봄)
export const ISLAND_SHOW = { ...SHOW0, x: SHOW0.x + SD[0], z: SHOW0.z + SD[1], rear: SHOW0.rear.map((r) => ({ ...r, x: r.x + SD[0], z: r.z + SD[1] })), floor: SHOW0.floor.map((v, i) => v + SD[i < 2 ? 0 : 1]), front: [SHOW0.front[0] + SD[0], SHOW0.front[1] + SD[1]] };
export const ISLAND_YARD = [-52.6, 9.6, 3.4]; // 부동산 앞 둥근 마당 (x, z, 반지름)
export function onIsland(x, z, m = 0) {
  const I = ISLAND, r = I.r;
  if (x < I.x0 - m || x > I.x1 + m || z < I.z0 - m || z > I.z1 + m) return false;
  const cx = Math.min(Math.max(x, I.x0 + r), I.x1 - r), cz = Math.min(Math.max(z, I.z0 + r), I.z1 - r);
  return Math.hypot(x - cx, z - cz) <= r + m;
}
export const onIslandBridge = (x, z) => x >= ISLAND.x1 - 1 && x <= CLIFF.x0 + 0.5 && ISLAND_BRIDGES.some((B) => Math.abs(z - B.z) <= B.w / 2);

export const DECK = { x0: 4, x1: 18, z0: 32.3, z1: 39, h: 0.25 }; // 광장 좌표 네모 + 바닥 높이
export const CLIFF = { x0: -38.7, x1: 34.2, face: 39, back: -31 }; // 절벽 벽 (땅 끝: 남쪽 z = face · 북쪽 z = back · 서쪽 x0 · 동쪽 x1 — 네 면 전체)
export const PIER = { x0: -6, x1: 28, z0: 39, z1: 46.5, y: SEA_Y + 1.65 }; // 앞 판 (데크 가운데 x 11 기준 좌우 같게). y = 나무 판 윗면
// 팔 2개: 앞 판 양 끝에서 남쪽(바다)으로 11m. 팔 끝 바깥 모서리에 등대
export const ARMS = [
  { side: 'west', x0: -6, x1: -2, z0: PIER.z1, z1: PIER.z1 + 11 },
  { side: 'east', x0: 24, x1: 28, z0: PIER.z1, z1: PIER.z1 + 11 },
];
export const WOODS = [PIER, ...ARMS]; // 나무 판 전부 (걷기·찌가 떨어지는 곳 계산)
// 등대: 팔 끝(갑판이 끝나는 곳) 바로 앞(남쪽)에 붙은 돌 받침 위 (11/27 사용자 요청 — 전에는 팔 끝 바깥 옆). 받침도 찌가 못 떨어지는 곳(rules.js WOOD)
export const LH_BASES = ARMS.map((A) => { const cx = (A.x0 + A.x1) / 2; return { x0: cx - 1.45, x1: cx + 1.45, z0: A.z1, z1: A.z1 + 2.4 }; });
export const LIGHTHOUSES = LH_BASES.map((B, i) => ({ side: ARMS[i].side, x: (B.x0 + B.x1) / 2, z: (B.z0 + B.z1) / 2, r: 0.8 }));
export const HARBOR = { x0: ARMS[0].x1, x1: ARMS[1].x0, z0: PIER.z1, z1: ARMS[0].z1 }; // 팔 사이 작은 항구
// 돌계단 3개: 낚시터 서·동(데크 양옆) + 항구 직통(주차장 아래, coast-polish.md 1단계). 광장 끝(z0, 높이 0)에서 남쪽으로 → 아래 판(z1, PIER.y)
export const STAIRS = [
  { side: 'west', x0: 0.5, x1: 3.7, z0: 39, z1: 43.5 },
  { side: 'east', x0: 18.3, x1: 21.5, z0: 39, z1: 43.5 },
  { side: 'harbor', x0: -29.4, x1: -26.0, z0: 39, z1: 43.5 },
];
// 앞 판 위 구역 (14장 1b): 서쪽 계단 아래 🍣 횟집(정면이 남쪽) + 📈 칠판 · 동쪽 계단 아래 🐾 고양이 쉼터
export const MARKET = { x: -3.1, z: 40.75, w: 4.8, d: 3.1, door: [-3.1, 43.4] }; // 횟집 건물 가운데·크기, 문 앞(서면 '🍣 횟집' 버튼)
export const BOARD = { x: -0.35, z: 43.9, w: 1.7 }; // 시세 칠판 (횟집 오른쪽 앞, 남쪽을 봄)
export const GEAR_RACK = { x: 5.75, z: 40.75, w: 2.2, door: [5.75, 42.4] }; // 🎣 낚싯대 진열대 (서쪽 계단 동쪽 옆, 절벽 밑 — items.md 5장)
export const CAT_NOOK = { x0: 22.2, x1: 27.6, z0: 39, z1: 42.6 }; // 고양이 쉼터 (상자·방석·생선 바구니)
// 🐋 다 같이 대어잡이 부두 (bigfish.md 8-7 · coast-polish.md 1단계 12/8):
//   연결로 폭 6.0m(z 39.5~45.5) + 항구 마당 폭 5.5m(x -30~-24.5) + 주차장 아래 직통 계단(STAIRS[2]).
//   배는 부두 서쪽에 뱃머리를 남쪽으로 묶음. ⚓ 여기서도 낚시함(20장 3단계): 서는 곳 = rules.js STANDS[3~5] = 154_fish_harbor.sql — 옮기면 같이
export const BF_DOCK = [
  { x0: -30, x1: PIER.x0, z0: 39.5, z1: 45.5 }, // 해안 연결로 (폭 6.0m)
  { x0: -30, x1: -24.5, z0: 45.5, z1: 57 }, // 항구 마당 (폭 5.5m)
];
export const BF_BOAT = { x: -32.6, z: 51.5, yaw: -Math.PI / 2 }; // 묶인 배 (뱃머리 = 남쪽). 배 길이 약 11m · 폭 3.7m
export const onBfDock = (x, z, m = 0) => BF_DOCK.some((R) => inRect(R, x, z, m));
export const stairAt = (x, z) => STAIRS.find((S) => x > S.x0 && x <= S.x1 && z > S.z0 && z < S.z1);
export const stairY = (z, S = STAIRS[1]) => (PIER.y * Math.min(1, Math.max(0, (z - S.z0) / (S.z1 - S.z0))));
const inRect = (R, x, z, m = 0) => x > R.x0 - m && x < R.x1 + m && z > R.z0 - m && z < R.z1 + m;
export const onWood = (x, z, m = 0) => WOODS.some((R) => inRect(R, x, z, m));
export const onPier = (x, z) => onWood(x, z, 0.5) && z > PIER.z0 && !STAIRS.some((S) => x > S.x0 && x <= S.x1 && z < S.z1);
// 서 있는 바닥 높이 (걷기·카메라·다른 사람 모습·바닥 클릭이 같이 씀 — 걷기 정보는 x, z만)
export function heightAt(x, z) {
  if (x > DECK.x0 && x < DECK.x1 && z > DECK.z0 && z < DECK.z1) return DECK.h;
  const S = stairAt(x, z);
  if (S) return stairY(z, S);
  if (z > CLIFF.face - 0.01 && (!ISLE || (x > -34 && x < 32))) return PIER.y; // 절벽 남쪽(선착장·항구·바다) — 바다 위에서 카메라가 광장(0m)으로 오인해 막히는 버그 방지
  if (onPondBridge(x, z)) return pondBridgeY(z); // 🌿 연못 정원 나무다리
  if (ISLE) return groundY(x, z); // 🏗️ 새 섬: 언덕·모래사장·아치 다리
  if (x < CLIFF.x0 && (onIsland(x, z) || onIslandBridge(x, z))) return 0; // 🏝️ 서쪽 섬·나무 다리 (광장과 같은 높이)
  if (x < CLIFF.x0 || x > CLIFF.x1) return SEA_Y; // 서·동쪽 해안 바깥 바다
  return 0;
}
