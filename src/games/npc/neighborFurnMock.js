// 🏠 이웃의 가구 시안 (home-mock.html ?v=K-…, docs/dev/npc.md 12장)
import * as THREE from 'three';
import { HOUSE_PLANS } from '../home/plans.js';
import { makeFurniture } from '../home/furniture.js';
import { COL, rbox, toon } from '../home/homeBuild.js';
import { LATE_CLOCKS } from './neighborFurn.js';
import { KID_FURN, PENGUIN_FURN } from './neighborFurnVillage.js';
import { ANGLER_FURN, BUTLER_FURN } from './neighborFurnPlaza.js';
import { BAKER_FURN, STAR_FURN } from './neighborFurnLast.js';

const Y = 0.05, TOP = 0.67; // 마루 · 책상 윗면
const clock = (root, id, x, y, z, ry = 0, at, only) => { const g = new THREE.Group(); LATE_CLOCKS[id](g, at, only); g.position.set(x, y, z); g.rotation.y = ry; root.add(g); return g; };
function label(text) {
  const c = document.createElement('canvas'); c.width = 360; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#2b2a33'; g.font = '700 34px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 180, 34);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.08), new THREE.MeshBasicMaterial({ map: t, transparent: true })); return m;
}
// 나무 선반 위에 나란히
function shelf(k, rows, dist, ty) {
  const r = k.root; k.rooms.push({ name: '', x0: -1, z0: -0.5, x1: 1, z1: 0.5, area: 0 });
  rows.forEach((row, j) => { const y = -j * 0.56; rbox(r, 1.95, 0.05, 0.42, toon(COL.slab), 0, y - 0.025, 0, 0.015); rbox(r, 1.95, 0.56, 0.03, toon(0xf3e7d2), 0, y + 0.255, -0.21, 0.01); row.forEach(([id, text, at, only], i) => { clock(r, id, (i - 1) * 0.62, y, -0.02, 0, at, only); const s = label(text); s.position.set((i - 1) * 0.62, y - 0.06, 0.216); s.scale.setScalar(0.9); r.add(s); }); });
  return { noChar: true, cam: { target: [0, ty, 0], dir: [0.1, 0.24, 1], dist } };
}
// 가구 두 가지를 방에 나란히
const pair = (k, SET, names, gap, dist, ty, { wide = 3, ball = false } = {}) => {
  const W = wide / 2; k.room('', -W, -1.1, W, 1.3, { color: COL.pale, seed: 4 }); k.wall([-W, -1.1], [W, -1.1], { paint: COL.cream, h: 2.7 });
  Object.keys(SET).forEach((id, i) => { const g = new THREE.Group(), x = (i - 0.5) * gap; SET[id](g); g.position.set(x, Y, 0); if (id === 'A' && ball) g.userData.box = { x0: -W - x, x1: 99, z0: -1.1, z1: 99, h: 2.6 }; k.root.add(g); const s = label(`${id} ${names[i]}`); s.position.set(x, Y + 0.02, ball ? 0.7 : 0.62); s.rotation.x = -Math.PI / 2.6; s.scale.setScalar(ball ? 2 : 1.3); k.root.add(s); });
  return { noChar: true, cam: { target: [0, ty, 0], dir: [0.08, 0.35, 1], dist } };
};
const T = (h, m) => new Date(2027, 0, 1, h, m);
const room = (id) => (k) => {
  const p = HOUSE_PLANS.find((q) => q.id === '1-B'); p.build(k); const r = k.root, put = (f, x, z, ry = 0) => { const g = makeFurniture(f); g.position.set(x, Y, z); g.rotation.y = ry; r.add(g); };
  put('deskB', -0.5, -2.2); put('chair', -0.5, -1.6, Math.PI); put('bed', 2, -1.4); put('drawers', 1.15, -2.2); put('rug', 0.2, 0.5); put('lamp', -1.5, -2.15);
  clock(r, id, -0.42, Y + TOP, -2.17);
  return { spawn: [0.55, -1.1], cam: { target: [-0.3, 0.75, -1.9], dir: [0.35, 0.55, 1], dist: 5 } };
};
export const NEIGHBOR_VIEWS = [
  { id: 'K-1', size: 'K', name: '지각 대리 전자시계 세 가지', note: '지금 시각을 보여 줌 · 시계를 클릭하면 "5분만 더"', build: (k) => shelf(k, [[['A', 'A 안대 쓴 시계'], ['B', 'B 서류가방 시계'], ['C', 'C 나무 시계']]], 2.9, 0.13) },
  { id: 'K-2', size: 'K', name: '눌렀을 때 · 아침 9시', note: '위 = 눌렀을 때 · 아래 = 아침 9시부터 10분 동안 시각과 번갈아', build: (k) => shelf(k, [[['A', '눌렀을 때', T(7, 30), 'nap'], ['B', '눌렀을 때', T(7, 30), 'nap'], ['C', '눌렀을 때', T(7, 30), 'nap']], [['A', '아침 9시', T(9, 3), 'late'], ['B', '아침 9시', T(9, 3), 'late'], ['C', '아침 9시', T(9, 3), 'late']]], 3.6, -0.16) },
  ...['A', 'B', 'C'].map((id, i) => ({ id: `K-${i + 3}`, size: 'K', name: `책상 위 ${id}`, note: '내 집 원룸 책상에 올린 모습 (실제 크기)', build: room(id) })),
  { id: 'K-6', size: 'K', name: '가짜 펭귄의 가구', note: '하나씩 클릭해 보세요 · 미러볼 = 빛 점이 돎 · 옷걸이 = 날개를 파닥', build: (k) => pair(k, PENGUIN_FURN, ['미러볼', '펭귄 옷걸이'], 1.5, 6.6, 1.3, { wide: 5, ball: true }) },
  { id: 'K-7', size: 'K', name: '눈사람 아이의 가구', note: '하나씩 클릭해 보세요 · 눈사람 = 표정 다섯 · 양동이 = 빼꼼', build: (k) => pair(k, KID_FURN, ['안 녹는 눈사람', '숨바꼭질 양동이'], 0.9, 2.9, 0.25) },
  { id: 'K-8', size: 'K', name: '낚시 영감의 가구', note: '하나씩 클릭해 보세요 · 낚시 의자 = 입질(집에서는 앉을 수 있어요) · 양동이 = 물고기가 퐁', build: (k) => pair(k, ANGLER_FURN, ['캠핑 낚시 의자', '물고기 양동이'], 1.25, 3.6, 0.4) },
  { id: 'K-9', size: 'K', name: '고양이 집사의 가구', note: '하나씩 클릭해 보세요 · 캣타워 = 방울이 흔들(집에서는 내 고양이가 올라가요) · 은쟁반 = 고양이 만찬', build: (k) => pair(k, BUTLER_FURN, ['나비넥타이 캣타워', '은쟁반 밥상'], 1.1, 3.6, 0.45) },
  { id: 'K-10', size: 'K', name: '김제빵의 가구', note: '하나씩 클릭해 보세요 · 오븐 = 빵이 부풀고 문이 열림 · 빵 방석 = 푹신(집에서는 앉을 수 있어요)', build: (k) => pair(k, BAKER_FURN, ['작은 빵 오븐', '소보로빵 방석'], 1.1, 3.0, 0.25) },
  { id: 'K-11', size: 'K', name: '별 보는 사람의 가구', note: '하나씩 클릭해 보세요 · 무드등 = 밤하늘이 떠오름 · 망원경 = 별똥별', build: (k) => pair(k, STAR_FURN, ['별자리 무드등', '별똥별 망원경'], 1.7, 5.2, 0.75, { wide: 4.4 }) },
];
