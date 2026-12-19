// 🏠 내 집 3단계 ④ 벽지·바닥 (docs/dev/home.md) — 방마다 따로 바꿈 · 모두 가구점에서 판매(✅ 12/15 사용자: 벽 8 · 바닥 6, 일반 등급 값)
// 목록은 두 곳: 여기 + 서버 SQL(pingpong_furniture, 다음 단계). 고르지 않은 방 = 집 모양(plans.js)에 정해진 처음 벽 색·마루 그대로(무료).
// 벽 무늬 그림의 UV = 벽 판(m 단위, 벽 왼쪽 아래 = 0,0) · 바닥 그림의 UV = 바닥 x·z(m) → 무늬 크기가 방 크기와 상관없이 같음.
import * as THREE from 'three';
import { canvasTex, seeded } from '../../arena-kit.js';
// 색은 homeBuild.js COL과 같은 값 (서로 불러오면 순환이라 숫자로)
const COL = { cream: 0xf5e8cf, oak: 0xc98f5c, pale: 0xdcb487, walnut: 0x9c6a43 };

const texCache = new Map();
function tex(key, size, perM, draw) { // perM = 그림 한 장이 덮는 길이(m)
  if (texCache.has(key)) return texCache.get(key);
  const t = canvasTex(size, size, draw);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / perM, 1 / perM);
  texCache.set(key, t);
  return t;
}

// ── 벽지 8 (단색 4 + 무늬 4)
export const WALLPAPERS = [
  { id: 'w_cream', name: '크림 벽', note: '부드러운 크림색 칠', color: COL.cream },
  { id: 'w_mint', name: '민트 벽', note: '산뜻한 민트색 칠', color: 0xc4e3d6 },
  { id: 'w_sky', name: '하늘 벽', note: '맑은 하늘색 칠', color: 0xc6dcf0 },
  { id: 'w_blush', name: '분홍 벽', note: '살구빛 분홍 칠', color: 0xf4cdbf },
  {
    id: 'w_stripe', name: '줄무늬 벽지', note: '크림 바탕에 하늘색 세로 줄', color: 0xffffff,
    map: () => tex('stripe', 128, 0.5, (g) => {
      g.fillStyle = '#f8eedb'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#c5d9ec'; g.fillRect(16, 0, 30, 128); g.fillRect(80, 0, 30, 128);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(52, 0, 4, 128); g.fillRect(116, 0, 4, 128);
    }),
  },
  {
    id: 'w_dot', name: '물방울 벽지', note: '민트 바탕에 하얀 물방울', color: 0xffffff,
    map: () => tex('dot', 128, 0.4, (g) => {
      g.fillStyle = '#d3e8df'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#fbfaf3';
      for (const [x, y] of [[32, 32], [96, 96], [96, -32], [-32, 96], [160, 96], [96, 160]]) { g.beginPath(); g.arc(x, y, 13, 0, Math.PI * 2); g.fill(); }
    }),
  },
  {
    id: 'w_plank', name: '나무 판자 벽', note: '따뜻한 세로 나무 판자', color: 0xe6c79c,
    map: () => tex('plank', 256, 1, (g) => {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
      const r = seeded(21);
      for (let i = 0; i < 4; i++) {
        const v = 226 + Math.floor(r() * 29); g.fillStyle = `rgb(${v},${v - 4},${v - 10})`; g.fillRect(i * 64, 0, 64, 256);
        g.fillStyle = 'rgba(110,70,40,0.35)'; g.fillRect(i * 64, 0, 3, 256);
        for (let k = 0; k < 3; k++) { g.fillStyle = 'rgba(140,95,55,0.12)'; g.fillRect(i * 64 + 10 + r() * 40, 0, 2, 256); } // 나뭇결
      }
    }),
  },
  {
    id: 'w_pong', name: '탁구 무늬 벽지', note: '하늘색 바탕에 작은 탁구채·공', color: 0xffffff,
    map: () => tex('pong', 256, 1.1, (g) => {
      g.fillStyle = '#dce9f4'; g.fillRect(0, 0, 256, 256);
      const paddle = (x, y, a, c) => {
        g.save(); g.translate(x, y); g.rotate(a);
        g.fillStyle = '#c98f5c'; g.fillRect(-6, 14, 12, 26);
        g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, 20, 23, 0, 0, Math.PI * 2); g.fill();
        g.restore();
      };
      paddle(64, 60, -0.5, '#e0333c'); paddle(192, 188, 0.5, '#3f6fb5');
      g.fillStyle = '#ff8a3d';
      for (const [x, y] of [[104, 36], [228, 112], [150, 150], [36, 168]]) { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = '#ffffff';
      for (const [x, y] of [[170, 52], [96, 220]]) { g.beginPath(); g.arc(x, y, 7, 0, Math.PI * 2); g.fill(); }
    }),
  },
];

// ── 바닥 6 (나무 마루 3색 + 체크 타일 · 카펫 · 탁구대)
export const FLOORS = [
  { id: 'f_oak', name: '나무 마루', note: '보통 색 참나무 마루', planks: COL.oak },
  { id: 'f_pale', name: '밝은 마루', note: '밝은 자작나무 마루', planks: COL.pale },
  { id: 'f_walnut', name: '짙은 마루', note: '짙은 호두나무 마루', planks: COL.walnut },
  {
    id: 'f_check', name: '체크 타일', note: '0.5m 칸에 딱 맞는 크림·하늘 타일', color: 0xffffff,
    map: () => tex('check', 128, 1, (g) => {
      g.fillStyle = '#fbf3e3'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = '#bcd3e8'; g.fillRect(64, 0, 64, 64); g.fillRect(0, 64, 64, 64);
      g.strokeStyle = 'rgba(120,120,140,0.25)'; g.lineWidth = 2; g.strokeRect(0, 0, 64, 64); g.strokeRect(64, 64, 64, 64); g.strokeRect(64, 0, 64, 64); g.strokeRect(0, 64, 64, 64);
    }),
  },
  {
    id: 'f_carpet', name: '포근한 카펫', note: '보들보들한 연보라 카펫', color: 0xffffff,
    map: () => tex('carpet', 256, 1, (g) => {
      g.fillStyle = '#d9cfe6'; g.fillRect(0, 0, 256, 256);
      const r = seeded(33);
      for (let i = 0; i < 2600; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(110,90,140,0.12)'; g.fillRect(r() * 256, r() * 256, 2, 2); }
    }),
  },
  { id: 'f_table', name: '탁구대 바닥', note: '파란 탁구대 위 하얀 선', color: 0x2f62b0, table: true },
];

export const SURFACE_IDS = [...WALLPAPERS, ...FLOORS].map((s) => s.id);
export const wallpaperOf = (id) => WALLPAPERS.find((w) => w.id === id) || null;
export const floorOf = (id) => FLOORS.find((f) => f.id === id) || null;

// 꾸미기 🎨 탭 작은 견본(CSS background) — 무늬는 그림 그대로, 단색·마루는 색으로
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
const swatchCache = new Map();
export function surfSwatch(id) {
  if (swatchCache.has(id)) return swatchCache.get(id);
  const d = wallpaperOf(id) || floorOf(id);
  let css = '';
  if (!d) css = '';
  else if (d.map) css = `url(${d.map().image.toDataURL()}) center / 64px 64px`;
  else if (d.planks) css = `repeating-linear-gradient(0deg, ${hex(d.planks)} 0 11px, rgba(60,35,15,.35) 11px 12px)`;
  else if (d.table) css = `linear-gradient(0deg, transparent 47%, #fff 47% 53%, transparent 53%), ${hex(d.color)}`;
  else css = hex(d.color);
  swatchCache.set(id, css);
  return css;
}
