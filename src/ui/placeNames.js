// 📍 광장에서 지금 서 있는 곳의 이름 (docs/dev/design.md 4-0 표, 12/25 사용자) — 왼쪽 위 이름(quietHud.js)·낚시 화면(fishing.js)이 같이 씀
//  · 자리 숫자는 campusLayout.js에서 읽으므로 건물·탁구대를 옮기면 이름도 따라감. 위에서부터 먼저 맞는 것
//  · 왼쪽·오른쪽 = 바다를 바라봤을 때 (낚시 화면에서 보이는 쪽). 광장 지도로는 왼쪽이 동쪽
import { ARMS, BF_DOCK, CAT_NOOK, CLIFF, DECK, ISLAND, ISLAND_BUILDINGS, KIM_SPOT, MARKET, onIsland, onIslandBridge, PARKING, PIER, SHOP_SPOTS, SPOTS, stairAt, TABLE_SPOTS } from '../campusLayout.js';

const inR = (R, x, z, m = 0) => x >= R.x0 - m && x <= R.x1 + m && z >= R.z0 - m && z <= R.z1 + m;
const near = (p, x, z, r) => Math.hypot(x - (p.x ?? p[0]), z - (p.z ?? p[1])) <= r;
const STAIR = { west: '낚시터 오른쪽 계단', east: '낚시터 왼쪽 계단', harbor: '항구 계단' };
const ARM = { west: '낚시터 오른쪽 데크', east: '낚시터 왼쪽 데크' };
const rank = SHOP_SPOTS.find((s) => s.id === 'rank');

export function plazaPlace(x, z) {
  const st = stairAt(x, z); if (st) return STAIR[st.side];
  if (z > CLIFF.face) { // 절벽 아래: 항구 · 낚시터
    if (inR(BF_DOCK[1], x, z, 0.5) || x < BF_DOCK[1].x1) return '항구';
    if (x < PIER.x0) return '항구 가는 길';
    const a = ARMS.find((A) => inR(A, x, z, 0.4) && z > A.z0); if (a) return ARM[a.side];
    if (inR(CAT_NOOK, x, z, 0.3)) return '고양이 쉼터';
    if (x < MARKET.x + MARKET.w / 2 + 1.6 && z < MARKET.door[1] + 1.4) return '횟집 앞';
    return '낚시터 앞 데크';
  }
  if (x < CLIFF.x0) { // 서쪽 섬
    if (onIslandBridge(x, z) && !onIsland(x, z)) return '섬 다리';
    const B = ISLAND_BUILDINGS;
    return near(B.garage, x, z, 7) ? '차고 앞' : near(B.furniture, x, z, 6) ? '가구점 앞' : near(B.realestate, x, z, 7.6) ? '부동산 앞' : '서쪽 섬';
  }
  if (inR(DECK, x, z)) return '바다 전망대';
  if (Math.abs(x - PARKING.x) < PARKING.d / 2 + 2.6 && Math.abs(z - PARKING.z) < PARKING.w / 2 + 0.8) return '주차장';
  if (x > -34 && x < -24 && z > -14.4 && z < 6.4) return '축구장'; // campusBuild.js 줄무늬 잔디
  const t = TABLE_SPOTS.findIndex((p) => near(p, x, z, 4.6)); if (t >= 0) return `${t + 1}번 탁구대`;
  if (near(KIM_SPOT, x, z, 3.7)) return '김제빵 탁구대';
  if (near(SPOTS.photo, x, z, 3.6)) return '포토존';
  if (near(rank, x, z, 4.4)) return '명예의 전당';
  if (z < -13) return '본관 앞';
  if (x > -21.5 && x < -5.2 && z < 4.4) return '상점 골목';
  if (near(SPOTS.truck, x, z, 5)) return '푸드트럭 앞';
  if (near(SPOTS.clock, x, z, 5.4)) return '시계탑 쉼터';
  if (near(SPOTS.fishBoard, x, z, 3.4)) return '낚시 게시판';
  if (x > 22.5) return '동쪽 숲길';
  if (x < -21.5) return '서쪽 산책로';
  if (z > 32.5) return '바다 언덕길';
  return '탁구 광장';
}
