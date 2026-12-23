// 💥 스매시 연출 (smash.md 3단계 아이템). 보기만 다름 — 판정·궤적은 그대로, 멈춤 시간만 연출마다 조금 다름(match.js SMASH_PAUSE).
// basic 기본(모두 가짐, 하양·금빛) · 고급 fire 🔥 불꽃 · bolt ⚡ 번개 · comic 💢 만화 · 전설 winter ❄️ 이터널 블리자드 · samurai ⚔️ 천뢰일섬(天雷一閃)(컷신 smashCut.js, legend: true = ❗ 예고 smashAlert.js) (items.js smash_* 의 fx).
// 친 사람이 장착한 것이 모두에게 보임. 테스트 주소 `&smashfx=basic|fire|bolt|comic|winter|samurai`(미리보기·개발에서만)이면 모든 스매시를 그것으로(두 창 모두 같은 주소로).
// 한 연출 = 멈춤(공 빛 + 모으기 장식) · 출발(터짐) · 날아가기(꼬리, 기본은 없음) · 튈 때(탁구대 위 충격) · 소리(audio.js look 인자)
import * as THREE from 'three';
import { canvasTex } from './util.js';
import { ballPos, TY } from './physics.js';

export const SMASH_LOOKS = {
  basic: {
    name: '기본',
    glow: [[0, 'rgba(255,255,255,1)'], [0.3, 'rgba(255,250,225,0.85)'], [0.65, 'rgba(255,215,110,0.35)'], [1, 'rgba(255,200,80,0)']],
    trail: null, // 보통 공 잔상 그대로
  },
  fire: {
    name: '🔥 불꽃',
    glow: [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,236,170,0.85)'], [0.6, 'rgba(255,150,60,0.35)'], [1, 'rgba(255,120,40,0)']],
    trail: { head: '#fff2c0', tail: '#ff4a12', w: 0.09, len: 0.22, alpha: 0.95, add: true, zig: 0 },
  },
  bolt: {
    name: '⚡ 번개',
    glow: [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(200,240,255,0.9)'], [0.6, 'rgba(80,170,255,0.4)'], [1, 'rgba(60,120,255,0)']],
    trail: { head: '#ffffff', tail: '#3d8bff', w: 0.03, len: 0.26, alpha: 1, add: true, zig: 0.025 },
  },
  // 🌟 전설 (smash-legend.md): 매치 포인트(4점+)·랠리 30회+면 컷신(smashCut.js), 평소엔 아래 '짧은 버전'만
  winter: {
    name: '❄️ 이터널 블리자드', legend: true,
    glow: [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(225,246,255,0.95)'], [0.6, 'rgba(110,200,255,0.45)'], [1, 'rgba(80,170,255,0)']],
    trail: { head: '#ffffff', tail: '#5cc8ff', w: 0.085, len: 0.26, alpha: 1, add: true, zig: 0 },
  },
  samurai: {
    name: '⚔️ 천뢰일섬(天雷一閃)', legend: true,
    glow: [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,232,228,0.95)'], [0.6, 'rgba(255,80,70,0.4)'], [1, 'rgba(220,30,40,0)']],
    trail: { head: '#ffffff', tail: '#ff2a3a', w: 0.04, len: 0.32, alpha: 1, add: true, zig: 0 }, // 가늘고 날카로운 칼빛
  },
  western: {
    name: '🤠 하이눈 매그넘', legend: true,
    glow: [[0, 'rgba(255,255,240,1)'], [0.28, 'rgba(255,215,100,0.92)'], [0.62, 'rgba(220,120,35,0.42)'], [1, 'rgba(160,70,15,0)']],
    trail: { head: '#fff2b8', tail: '#9e968e', w: 0.062, len: 0.28, alpha: 0.94, add: false, zig: 0 }, // 금빛 탄환 + 화약 연기 꼬리
  },
  bakery: {
    name: '🍳 반숙 후라이 스매시', legend: true,
    glow: [[0, 'rgba(255,254,242,1)'], [0.28, 'rgba(255,186,42,0.95)'], [0.62, 'rgba(255,130,20,0.45)'], [1, 'rgba(220,90,10,0)']],
    trail: { head: '#ffaa1c', tail: '#fffef6', w: 0.076, len: 0.25, alpha: 0.95, add: false, zig: 0 }, // 진한 노른자 오렌지 + 하얀 흰자 꼬리
  },
  fishing: {
    name: '🎣 고양이 토스 !', legend: true,
    glow: [[0, 'rgba(255,255,255,1)'], [0.28, 'rgba(130,240,255,0.95)'], [0.62, 'rgba(38,185,240,0.45)'], [1, 'rgba(20,120,210,0)']],
    trail: { head: '#3de0ff', tail: '#f2fcff', w: 0.074, len: 0.26, alpha: 0.95, add: true, zig: 0 }, // 시원한 아쿠아 물보라 꼬리
  },
  neon: {
    name: '🌃 네온 러시', legend: true,
    glow: [[0, 'rgba(255,255,255,1)'], [0.28, 'rgba(255,88,200,0.95)'], [0.62, 'rgba(66,240,255,0.48)'], [1, 'rgba(40,12,96,0)']],
    trail: { head: '#ff38b8', tail: '#42f0ff', w: 0.076, len: 0.28, alpha: 0.96, add: true, zig: 0 }, // 분홍 + 하늘 네온 이중 빛 띠
  },
  meteor: {
    name: '☄️ 별의 심판', legend: true,
    glow: [[0, 'rgba(255,250,255,1)'], [0.26, 'rgba(218,108,255,0.95)'], [0.6, 'rgba(255,90,26,0.52)'], [1, 'rgba(110,18,40,0)']],
    trail: { head: '#e67cff', tail: '#ff4610', w: 0.088, len: 0.28, alpha: 0.98, add: true, zig: 0 }, // 보라빛 힘의 핵 + 시뻘건 대기권 화염 꼬리
  },
  triangle: {
    name: '△ 결계 : 삼위일체', legend: true,
    glow: [[0, 'rgba(255,255,255,1)'], [0.28, 'rgba(228,150,255,0.96)'], [0.62, 'rgba(147,51,234,0.52)'], [1, 'rgba(56,12,110,0)']],
    trail: { head: '#f4d0ff', tail: '#9333ea', w: 0.082, len: 0.28, alpha: 0.98, add: true, zig: 0 }, // 선명한 보라·연보라 삼위일체 결계 띠
  },
  blackout: {
    name: '🤫 블랙아웃', legend: true,
    glow: [[0, 'rgba(255,255,255,1)'], [0.26, 'rgba(255,60,92,0.96)'], [0.62, 'rgba(228,0,43,0.52)'], [1, 'rgba(10,0,4,0)']],
    trail: { head: '#ffffff', tail: '#e4002b', w: 0.064, len: 0.32, alpha: 0.98, add: true, zig: 0 }, // 칠흑을 가르는 진홍·순백 한 줄기 빛
  },
  incursion: {
    name: '🌀 종말의 인커전', legend: true,
    glow: [[0, 'rgba(255,255,255,1)'], [0.28, 'rgba(0,255,127,0.96)'], [0.64, 'rgba(16,185,129,0.55)'], [1, 'rgba(4,18,11,0)']],
    trail: { head: '#d8ffec', tail: '#00ff7f', w: 0.076, len: 0.32, alpha: 0.98, add: true, zig: 0.014 }, // 에메랄드 마법 번개·차원 균열 띠
  },
  prism: {
    name: '👁️ 파이널 프리즘 버스터', legend: true,
    glow: [[0, 'rgba(255,255,255,1)'], [0.26, 'rgba(255,216,77,0.96)'], [0.6, 'rgba(255,30,60,0.58)'], [1, 'rgba(24,4,12,0)']],
    trail: { head: '#ffffff', tail: '#ffd84d', w: 0.088, len: 0.34, alpha: 0.98, add: true, zig: 0 }, // 하얀 코어 + 황금·진홍 직선 광선 띠
  },
  comic: {
    name: '💢 만화',
    glow: [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.8)'], [0.7, 'rgba(255,240,120,0.3)'], [1, 'rgba(255,240,120,0)']],
    trail: { head: '#ffffff', tail: '#ffffff', w: 0.065, len: 0.16, alpha: 0.85, add: false, zig: 0 },
  },
};
export const SMASH_LOOK_IDS = Object.keys(SMASH_LOOKS);

// 테스트 주소로 정한 연출 (없으면 null)
const TEST = import.meta.env.DEV || import.meta.env.VITE_VERCEL_ENV !== 'production';
let urlLook = null;
try { const q = new URLSearchParams(location.search).get('smashfx'); if (TEST && SMASH_LOOKS[q]) urlLook = q; } catch { /* 주소 없음 */ }
// 친 사람 연출 키 fx(items.js smashFx) → 실제로 쓸 키 (테스트 주소가 있으면 그것). match.js 멈춤 시간도 같은 값으로
export function smashLookId(fx) { return urlLook || (SMASH_LOOKS[fx] ? fx : 'basic'); }

const rnd = (a, b) => a + Math.random() * (b - a);

// 글자 그림 (만화 '쾅!' · 출발 '퍽')
function wordTex(text, fill, stroke) {
  return canvasTex(256, 160, (g, w, h) => {
    g.font = '900 104px "Black Han Sans", "Jua", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 22; g.strokeStyle = stroke; g.strokeText(text, w / 2, h / 2 + 6);
    g.fillStyle = fill; g.fillText(text, w / 2, h / 2 + 6);
  });
}
// 만화 터짐 (뾰족한 별 + 검은 테두리)
function boomTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const n = 14, cx = w / 2, cy = h / 2;
    g.beginPath();
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2, r = i % 2 ? 58 : 118 - (i % 4 === 0 ? 0 : 18);
      g[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    g.closePath();
    g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#1b1b1b'; g.stroke();
    g.fillStyle = '#ffe14d'; g.fill();
    g.beginPath(); g.arc(cx, cy, 46, 0, Math.PI * 2); g.fillStyle = '#fff8d0'; g.fill();
  });
}
// 탁구대에 남는 얼음 자국 (이터널 블리자드): 6각 눈결정 문양 + 방사형 빙결 균열 + 시안 광채
function frostTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(255,255,255,0.98)'); gr.addColorStop(0.28, 'rgba(170,240,255,0.82)'); gr.addColorStop(0.68, 'rgba(70,190,255,0.28)'); gr.addColorStop(1, 'rgba(70,190,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    // 6각 눈결정 핵심 문양
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineCap = 'round'; g.lineWidth = 3.2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const dx = Math.cos(a), dy = Math.sin(a);
      g.beginPath(); g.moveTo(m, m); g.lineTo(m + dx * 102, m + dy * 102); g.stroke();
      for (const r of [42, 70]) {
        const bx = m + dx * r, by = m + dy * r;
        for (const s of [-1, 1]) {
          const ba = a + s * 0.65;
          g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + Math.cos(ba) * 20, by + Math.sin(ba) * 20); g.stroke();
        }
      }
    }
    // 방사형 빙결 균열
    g.strokeStyle = 'rgba(210,248,255,0.85)'; g.lineWidth = 2;
    for (let i = 0; i < 12; i++) {
      let x = m, y = m; const a0 = (i / 12) * Math.PI * 2 + rnd(-0.18, 0.18);
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 5; k++) { const a = a0 + rnd(-0.35, 0.35); x += Math.cos(a) * rnd(13, 23); y += Math.sin(a) * rnd(13, 23); g.lineTo(x, y); }
      g.stroke();
    }
  });
}
// ⚔️ 천뢰일섬(天雷一閃): 붓터치 초승달 검기 · 탁구대에 남는 빛나는 X자 검흔(먹물+붉은 균열)
function slashTex() {
  return canvasTex(512, 160, (g, w, h) => {
    const cy = h * 0.56;
    // 먹물 어두운 테두리
    g.fillStyle = 'rgba(25,4,10,0.55)';
    g.beginPath(); g.moveTo(6, cy + 28); g.quadraticCurveTo(w * 0.5, cy - 68, w - 6, cy + 22); g.quadraticCurveTo(w * 0.5, cy - 10, 6, cy + 28); g.fill();
    // 핏빛 외곽 광채
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,30,45,0)'); gr.addColorStop(0.22, 'rgba(255,40,55,0.9)'); gr.addColorStop(0.5, 'rgba(255,150,130,1)'); gr.addColorStop(0.78, 'rgba(255,40,55,0.9)'); gr.addColorStop(1, 'rgba(255,30,45,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(14, cy + 20); g.quadraticCurveTo(w * 0.5, cy - 56, w - 14, cy + 16); g.quadraticCurveTo(w * 0.5, cy - 14, 14, cy + 20); g.fill();
    // 하얀 날카로운 심지
    g.fillStyle = '#ffffff';
    g.beginPath(); g.moveTo(42, cy + 10); g.quadraticCurveTo(w * 0.5, cy - 38, w - 42, cy + 8); g.quadraticCurveTo(w * 0.5, cy - 18, 42, cy + 10); g.fill();
    // 붓 갈필 점
    g.fillStyle = 'rgba(255,220,210,0.85)';
    for (let i = 0; i < 16; i++) { const x = rnd(50, w - 50), t = (x - w * 0.5) / (w * 0.5); g.fillRect(x, cy - 28 * (1 - t * t) + rnd(-10, 12), rnd(5, 16), rnd(1.5, 3)); }
  });
}
function xcutTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    // 바닥 먹물 그을림
    const bg = g.createRadialGradient(m, m, 0, m, m, m * 0.9);
    bg.addColorStop(0, 'rgba(30,4,12,0.68)'); bg.addColorStop(0.55, 'rgba(60,8,18,0.28)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    // 양 끝이 날카로운 붉은·하얀 X자 검흔
    const blade = (ang, len, thick, col) => {
      g.save(); g.translate(m, m); g.rotate(ang);
      g.fillStyle = col;
      g.beginPath(); g.moveTo(-len, 0); g.quadraticCurveTo(0, -thick, len, 0); g.quadraticCurveTo(0, thick, -len, 0); g.fill();
      g.restore();
    };
    for (const a of [0.74, -0.82]) {
      blade(a, 114, 13, 'rgba(255,35,50,0.65)');
      blade(a, 108, 5.5, 'rgba(255,255,255,0.98)');
    }
    // 먹물 튐 점
    g.fillStyle = 'rgba(255,80,85,0.75)';
    for (let i = 0; i < 12; i++) { const a = rnd(0, Math.PI * 2), r = rnd(25, 105); g.beginPath(); g.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, rnd(2, 5), 0, Math.PI * 2); g.fill(); }
  });
}
// 🤠 하이눈 매그넘: 출발 총구 섬광 · 탁구대 총알 구멍 + 그을림 균열
function muzzlePopTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 0, m, m, m);
    gr.addColorStop(0, 'rgba(255,255,235,1)'); gr.addColorStop(0.28, 'rgba(255,210,80,0.9)'); gr.addColorStop(0.65, 'rgba(255,115,28,0.4)'); gr.addColorStop(1, 'rgba(255,80,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.fillStyle = '#fff9d6';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2, len = i % 2 === 0 ? 118 : 76, th = i % 2 === 0 ? 16 : 9;
      g.save(); g.translate(m, m); g.rotate(a);
      g.beginPath(); g.moveTo(0, -th); g.lineTo(len, 0); g.lineTo(0, th); g.closePath(); g.fill();
      g.restore();
    }
  });
}
function bulletTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const bg = g.createRadialGradient(m, m, 8, m, m, m * 0.9);
    bg.addColorStop(0, 'rgba(18,10,6,0.98)'); bg.addColorStop(0.26, 'rgba(42,20,10,0.88)'); bg.addColorStop(0.6, 'rgba(70,35,15,0.38)'); bg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = bg; g.fillRect(0, 0, w, w);
    // 방사형 탄흔 균열
    g.strokeStyle = 'rgba(255,210,130,0.75)'; g.lineWidth = 3;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + rnd(-0.2, 0.2);
      g.beginPath(); g.moveTo(m + Math.cos(a) * 18, m + Math.sin(a) * 18); g.lineTo(m + Math.cos(a) * rnd(58, 108), m + Math.sin(a) * rnd(58, 108)); g.stroke();
    }
    // 가운데 까만 총알 구멍 + 황동 테두리
    g.fillStyle = '#0d0705'; g.beginPath(); g.arc(m, m, 22, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,195,90,0.85)'; g.lineWidth = 4; g.stroke();
  });
}
// 탁구대에 남는 그을음 (불꽃)
function scorchTex() {
  return canvasTex(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, 'rgba(255,170,60,0.95)'); gr.addColorStop(0.25, 'rgba(120,40,10,0.8)'); gr.addColorStop(0.6, 'rgba(30,15,10,0.45)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
// 🍳 탁구대에 남는 계란 후라이 '철썩!' 자국 (반숙 후라이 스매시)
function flourButterTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    // 물결치는 흰자 + 노릇한 가장자리
    g.save(); g.translate(m, m);
    g.beginPath();
    const pts = 18;
    for (let i = 0; i <= pts; i++) {
      const a = (i / pts) * Math.PI * 2;
      const r = 84 + Math.sin(a * 3 + 0.6) * 16 + Math.cos(a * 5) * 9;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    const wg = g.createRadialGradient(0, 0, 20, 0, 0, 108);
    wg.addColorStop(0, '#fffef8'); wg.addColorStop(0.72, '#fff9e6'); wg.addColorStop(0.9, '#e8b366'); wg.addColorStop(1, '#b8742a');
    g.fillStyle = wg; g.fill();
    g.strokeStyle = 'rgba(155,88,24,0.65)'; g.lineWidth = 4; g.stroke();
    // 가운데 탱글탱글 주황 노른자 + 윤기 하이라이트
    const yg = g.createRadialGradient(-8, -8, 4, 0, 0, 42);
    yg.addColorStop(0, '#ffe052'); yg.addColorStop(0.55, '#ff9d18'); yg.addColorStop(1, '#d96608');
    g.fillStyle = yg; g.beginPath(); g.arc(4, 2, 38, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,245,0.85)';
    g.beginPath(); g.ellipse(-10, -11, 11, 6, -0.5, 0, Math.PI * 2); g.fill();
    g.restore();
  });
}
// 🎣 탁구대에 남는 반짝이는 물웅덩이 + 물결 고리 (고양이 토스)
function splashTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 6, m, m, m * 0.92);
    gr.addColorStop(0, 'rgba(180,250,255,0.92)');
    gr.addColorStop(0.5, 'rgba(56,208,245,0.68)');
    gr.addColorStop(0.85, 'rgba(30,155,220,0.22)');
    gr.addColorStop(1, 'rgba(30,155,220,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 4;
    for (const r of [42, 74, 102]) { g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.85)';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + rnd(-0.2, 0.2), r = rnd(58, 112);
      g.beginPath(); g.arc(m + Math.cos(a) * r, m + Math.sin(a) * r, rnd(4, 10), 0, Math.PI * 2); g.fill();
    }
  });
}
// 🌃 탁구대에 남는 분홍·하늘 네온 격자 자국 (네온 러시)
function neonGridTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 8, m, m, m * 0.94);
    gr.addColorStop(0, 'rgba(255,56,184,0.72)');
    gr.addColorStop(0.5, 'rgba(66,240,255,0.42)');
    gr.addColorStop(1, 'rgba(20,8,48,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(66,240,255,0.92)'; g.lineWidth = 3.5;
    for (let i = 32; i < w; i += 32) {
      g.beginPath(); g.moveTo(i, 24); g.lineTo(i, w - 24); g.stroke();
      g.beginPath(); g.moveTo(24, i); g.lineTo(w - 24, i); g.stroke();
    }
    g.strokeStyle = '#ff38b8'; g.lineWidth = 6;
    g.beginPath(); g.arc(m, m, 84, 0, Math.PI * 2); g.stroke();
  });
}
// ☄️ 탁구대에 남는 불타는 운석 크레이터 + 용암·보라 균열 (별의 심판)
function craterTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 6, m, m, m * 0.95);
    gr.addColorStop(0, 'rgba(255,120,38,0.92)');
    gr.addColorStop(0.28, 'rgba(68,18,32,0.88)');
    gr.addColorStop(0.62, 'rgba(34,12,28,0.68)');
    gr.addColorStop(1, 'rgba(18,6,20,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.lineCap = 'round';
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2 + rnd(-0.18, 0.18);
      const len = rnd(62, 114);
      g.strokeStyle = i % 3 === 0 ? 'rgba(210,88,255,0.9)' : 'rgba(255,112,32,0.92)';
      g.lineWidth = rnd(3, 6);
      g.beginPath(); g.moveTo(m, m);
      const mx = m + Math.cos(a + 0.12) * len * 0.55, my = m + Math.sin(a + 0.12) * len * 0.55;
      g.lineTo(mx, my); g.lineTo(m + Math.cos(a) * len, m + Math.sin(a) * len); g.stroke();
    }
    g.strokeStyle = 'rgba(255,180,80,0.82)'; g.lineWidth = 4;
    g.beginPath(); g.arc(m, m, 44, 0, Math.PI * 2); g.stroke();
  });
}
// △ 탁구대에 남는 빛나는 보라 삼각 결계 문양 (결계 : 삼위일체)
function triMarkTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 6, m, m, m * 0.94);
    gr.addColorStop(0, 'rgba(232,168,255,0.85)');
    gr.addColorStop(0.5, 'rgba(147,51,234,0.48)');
    gr.addColorStop(1, 'rgba(40,8,88,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#e8a8ff'; g.lineWidth = 4.5;
    g.beginPath(); g.arc(m, m, m * 0.84, 0, Math.PI * 2); g.stroke();
    g.lineJoin = 'round';
    const tri = (r, rot, col, lw) => {
      g.strokeStyle = col; g.lineWidth = lw;
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = rot + (i / 3) * Math.PI * 2 - Math.PI / 2;
        g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r);
      }
      g.stroke();
    };
    tri(m * 0.78, 0, '#ffffff', 6);
    tri(m * 0.42, Math.PI, '#d46bff', 4);
  });
}
// 🤫 탁구대에 남는 칠흑 원 + 진홍 균열 자국 (블랙아웃 v2)
function spotDecalTex() {
  return canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    const gr = g.createRadialGradient(m, m, 6, m, m, m * 0.96);
    gr.addColorStop(0, 'rgba(255,255,255,0.92)');
    gr.addColorStop(0.24, 'rgba(228,0,43,0.72)');
    gr.addColorStop(0.62, 'rgba(12,2,6,0.82)');
    gr.addColorStop(1, 'rgba(4,0,2,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(228,0,43,0.95)'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.arc(m, m, m * 0.72, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 4;
    g.beginPath();
    g.moveTo(m - 92, m - 6); g.lineTo(m - 36, m - 14); g.lineTo(m, m); g.lineTo(m + 40, m + 12); g.lineTo(m + 92, m + 6);
    g.moveTo(m, m); g.lineTo(m - 24, m + 56); g.moveTo(m, m); g.lineTo(m + 28, m - 52);
    g.stroke();
  });
}

export function createSmashLook(scene, camera, fx) {
  const glowTex = {};
  const getGlow = (id) => glowTex[id] || (glowTex[id] = canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    for (const [k, c] of SMASH_LOOKS[id].glow) gr.addColorStop(k, c);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));

  // ── 꼬리 (날아가는 동안 공이 지나온 길, 카메라를 보는 띠) ──
  const N = 40;
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3));
  tg.setAttribute('u', new THREE.BufferAttribute(new Float32Array(N * 2), 1));
  const idx = [];
  for (let i = 0; i < N - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  tg.setIndex(idx);
  const tmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { cHead: { value: new THREE.Color() }, cTail: { value: new THREE.Color() }, alpha: { value: 1 } },
    vertexShader: 'attribute float u; varying float vU; void main(){ vU = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 cHead; uniform vec3 cTail; uniform float alpha; varying float vU; void main(){ float a = alpha * pow(1.0 - vU, 1.4) * smoothstep(0.0, 0.08, vU + 0.02); gl_FragColor = vec4(mix(cHead, cTail, smoothstep(0.0, 0.6, vU)), a); }',
  });
  const tmesh = new THREE.Mesh(tg, tmat);
  tmesh.frustumCulled = false; tmesh.visible = false; tmesh.renderOrder = 5; tmesh.userData.noFocus = true;
  scene.add(tmesh);
  // 만화 꼬리 검은 테두리 (조금 굵은 띠를 먼저 그림)
  const omat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { alpha: { value: 1 } },
    vertexShader: 'attribute float u; varying float vU; void main(){ vU = u; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float alpha; varying float vU; void main(){ gl_FragColor = vec4(0.07, 0.07, 0.07, alpha * pow(1.0 - vU, 1.4)); }',
  });
  const og = tg.clone();
  const omesh = new THREE.Mesh(og, omat);
  omesh.frustumCulled = false; omesh.visible = false; omesh.renderOrder = 4; omesh.userData.noFocus = true;
  scene.add(omesh);
  const P = [], tA = new THREE.Vector3(), tN = new THREE.Vector3(), tV = new THREE.Vector3(), tQ = new THREE.Vector3();
  for (let i = 0; i < N; i++) P.push(new THREE.Vector3());
  function fillStrip(geo, n, width, zig, seed) {
    const pos = geo.attributes.position.array, uu = geo.attributes.u.array;
    for (let i = 0; i < N; i++) {
      const k = Math.min(i, n - 1);
      const p = P[k];
      tA.subVectors(P[Math.max(k - 1, 0)], P[Math.min(k + 1, n - 1)]).normalize();
      tV.subVectors(camera.position, p).normalize();
      tN.crossVectors(tA, tV).normalize();
      const u = n > 1 ? k / (n - 1) : 0;
      tQ.copy(p);
      if (zig && k > 0) tQ.addScaledVector(tN, Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453 % 1 * zig);
      const hw = width * 0.5 * (1 - u * 0.75);
      pos[i * 6] = tQ.x + tN.x * hw; pos[i * 6 + 1] = tQ.y + tN.y * hw; pos[i * 6 + 2] = tQ.z + tN.z * hw;
      pos[i * 6 + 3] = tQ.x - tN.x * hw; pos[i * 6 + 4] = tQ.y - tN.y * hw; pos[i * 6 + 5] = tQ.z - tN.z * hw;
      uu[i * 2] = uu[i * 2 + 1] = i < n ? u : 1;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.u.needsUpdate = true;
  }

  // ── 번개 모으기: 공 둘레에서 튀는 작은 전기 줄기 ──
  const ARCS = 4, AP = 7;
  const arcs = [];
  for (let i = 0; i < ARCS; i++) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(AP * 3), 3));
    const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: i % 2 ? '#bfe8ff' : '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    l.frustumCulled = false; l.visible = false; l.renderOrder = 7; l.userData.noFocus = true;
    scene.add(l); arcs.push(l);
  }
  let arcT = 0;
  function drawArcs(center, r0, r1, on, t) {
    if (!on) { for (const l of arcs) l.visible = false; return; }
    if (t - arcT < 0.045) return; // 0.045초마다 새 모양 (번쩍번쩍)
    arcT = t;
    for (const l of arcs) {
      l.visible = Math.random() < 0.8;
      const a = l.geometry.attributes.position.array;
      const th = rnd(0, Math.PI * 2), ph = rnd(-1, 1);
      const d = new THREE.Vector3(Math.cos(th) * Math.sqrt(1 - ph * ph), ph, Math.sin(th) * Math.sqrt(1 - ph * ph));
      for (let j = 0; j < AP; j++) {
        const q = j / (AP - 1), r = r0 + (r1 - r0) * q;
        a[j * 3] = center.x + d.x * r + rnd(-1, 1) * 0.018 * q;
        a[j * 3 + 1] = center.y + d.y * r + rnd(-1, 1) * 0.018 * q;
        a[j * 3 + 2] = center.z + d.z * r + rnd(-1, 1) * 0.018 * q;
      }
      l.geometry.attributes.position.needsUpdate = true;
      l.material.opacity = rnd(0.6, 1);
    }
  }

  // ── ❄️ 이터널 블리자드: 모으는 동안 공 둘레에 자라는 얼음 결정 6개 · 꽂힌 자리에 솟았다 녹는 얼음 가시 5개 ──
  const iceMat = new THREE.MeshStandardMaterial({ color: '#cdeeff', emissive: '#3d9be0', emissiveIntensity: 0.45, roughness: 0.12, metalness: 0.15, flatShading: true, transparent: true, opacity: 0.9 });
  const shardGeo = new THREE.OctahedronGeometry(0.022, 0);
  shardGeo.scale(1, 3.4, 1); shardGeo.translate(0, 0.075, 0);
  const crystals = new THREE.Group();
  for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    const m = new THREE.Mesh(shardGeo, iceMat);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...d));
    crystals.add(m);
  }
  crystals.visible = false; crystals.userData.noFocus = true;
  scene.add(crystals);
  // 🤠 하이눈 매그넘 짧은 버전 모으기: 공 위에서 좁혀지는 빨간 조준선
  const redScopeTex = canvasTex(256, 256, (g, w) => {
    const m = w / 2;
    g.strokeStyle = 'rgba(255,32,48,0.98)'; g.lineWidth = 8;
    g.beginPath(); g.arc(m, m, m * 0.72, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      g.beginPath(); g.moveTo(m + Math.cos(a) * m * 0.24, m + Math.sin(a) * m * 0.24);
      g.lineTo(m + Math.cos(a) * m * 0.96, m + Math.sin(a) * m * 0.96); g.stroke();
    }
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(m, m, 9, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ff1a2a'; g.lineWidth = 4; g.stroke();
  });
  const westScope = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: redScopeTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  westScope.visible = false; westScope.userData.noFocus = true; westScope.renderOrder = 8;
  scene.add(westScope);
  const coneGeo = new THREE.ConeGeometry(0.035, 1, 5);
  coneGeo.translate(0, 0.5, 0);
  const ices = [];
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(coneGeo, iceMat); m.visible = false; m.userData.noFocus = true; scene.add(m); ices.push({ m, h: 0, a: 0 }); }
  let iceT = -1;
  function iceAt(q) {
    iceT = 0;
    ices.forEach((c, i) => {
      const a = (i / ices.length) * Math.PI * 2 + rnd(-0.3, 0.3), r = rnd(0.05, 0.12);
      c.m.position.set(q[0] + Math.cos(a) * r, q[1] - 0.005, q[2] + Math.sin(a) * r);
      c.m.rotation.set(Math.sin(a) * 0.45, 0, -Math.cos(a) * 0.45);
      c.h = rnd(0.07, 0.16);
      c.m.visible = true;
    });
  }
  function tickIce(dt) {
    if (iceT < 0) return;
    iceT += dt;
    const up = Math.min(1, iceT / 0.09), melt = Math.max(0, 1 - Math.max(0, iceT - 1.0) / 0.6);
    for (const c of ices) c.m.scale.set(melt, Math.max(0.001, c.h * up * melt), melt);
    if (iceT > 1.6) { iceT = -1; for (const c of ices) c.m.visible = false; }
  }

  const incMarkTex = () => canvasTex(256, 256, (g, w, h) => {
    const c = w / 2;
    const gr = g.createRadialGradient(c, c, 8, c, c, 120);
    gr.addColorStop(0, 'rgba(0,255,127,0.42)');
    gr.addColorStop(0.55, 'rgba(4,28,16,0.55)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#00ff7f'; g.lineWidth = 4; g.shadowColor = '#00ff7f'; g.shadowBlur = 10;
    g.beginPath(); g.arc(c, c, 94, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 2.5;
    for (let k = 0; k < 2; k++) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = (i / 3) * Math.PI * 2 + (k * Math.PI) / 3;
        const x = c + Math.cos(a) * 86, y = c + Math.sin(a) * 86;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.strokeStyle = '#ff2a4b'; g.lineWidth = 3.5; g.shadowColor = '#ff2a4b';
    g.beginPath(); g.moveTo(28, 178); g.lineTo(106, 134); g.lineTo(148, 122); g.lineTo(228, 76); g.stroke();
  });
  const prismMarkTex = () => canvasTex(256, 256, (g, w, h) => {
    const c = w / 2;
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, 'rgba(255,30,60,0)'); gr.addColorStop(0.25, 'rgba(255,30,60,0.65)');
    gr.addColorStop(0.5, 'rgba(255,216,77,0.9)'); gr.addColorStop(0.75, 'rgba(255,30,60,0.65)'); gr.addColorStop(1, 'rgba(255,30,60,0)');
    g.fillStyle = gr; g.fillRect(c - 22, 10, 44, h - 20);
    g.fillStyle = '#ffffff'; g.fillRect(c - 6, 18, 12, h - 36);
    g.strokeStyle = '#42f0ff'; g.lineWidth = 3; g.beginPath(); g.arc(c, c, 74, 0, Math.PI * 2); g.stroke();
  });
  // ── 글자·터짐·그을음 (잠깐 보였다 사라지는 그림 몇 개) ──
  const pops = [];
  const texs = {};
  const tex = (k) => texs[k] || (texs[k] = k === 'boom' ? boomTex() : k === 'scorch' ? scorchTex() : k === 'frost' ? frostTex() : k === 'slash' ? slashTex() : k === 'xcut' ? xcutTex() : k === 'muzzle' ? muzzlePopTex() : k === 'bullet' ? bulletTex() : k === 'flour' ? flourButterTex() : k === 'splash' ? splashTex() : k === 'neongrid' ? neonGridTex() : k === 'crater' ? craterTex() : k === 'trimark' ? triMarkTex() : k === 'spotlight' ? spotDecalTex() : k === 'incmark' ? incMarkTex() : k === 'prismmark' ? prismMarkTex() : k === 'kwang' ? wordTex('쾅!', '#ffffff', '#e8243c') : wordTex('퍽', '#ffe14d', '#1b1b1b'));
  function pop(kind, p, o) {
    let m;
    if (o.flat) {
      m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex(kind), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
      m.rotation.x = -Math.PI / 2;
    } else {
      m = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(kind), transparent: true, depthWrite: false, depthTest: false }));
      m.renderOrder = 9;
    }
    m.userData.noFocus = true;
    m.position.set(p[0], p[1], p[2]);
    scene.add(m);
    pops.push({ m, t: 0, ...o });
  }
  function tickPops(dt) {
    for (let i = pops.length - 1; i >= 0; i--) {
      const q = pops[i];
      q.t += dt;
      const k = q.t / q.life;
      if (k >= 1) { scene.remove(q.m); q.m.geometry?.dispose?.(); q.m.material.dispose(); pops.splice(i, 1); continue; }
      const grow = k < 0.18 ? 0.4 + 0.75 * (k / 0.18) : 1.15 - 0.15 * Math.min(1, (k - 0.18) / 0.3);
      const s = q.size * (q.flat ? 1 : grow);
      q.m.scale.set(s * (q.ar || 1), s, 1);
      if (q.rise) q.m.position.y += q.rise * dt;
      q.m.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      if (q.rot != null && !q.flat) q.m.material.rotation = q.rot;
    }
  }

  // ── 화면 겹: 만화 집중선 · 번개 번쩍 ──
  let ovl = null;
  function overlay() {
    if (ovl || typeof document === 'undefined') return ovl;
    ovl = document.createElement('div');
    ovl.id = 'smash-ovl';
    ovl.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;';
    const lines = document.createElement('div');
    lines.style.cssText = 'position:absolute;inset:-10%;';
    const flash = document.createElement('div');
    flash.style.cssText = 'position:absolute;inset:0;opacity:0;';
    const frost = document.createElement('div'); // ❄️ 화면 가장자리 서리
    frost.style.cssText = 'position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0) 55%, rgba(200,235,255,.3) 75%, rgba(235,248,255,.75) 100%);';
    ovl.append(lines, flash, frost);
    ovl.lines = lines; ovl.flash = flash; ovl.frost = frost;
    document.body.appendChild(ovl);
    return ovl;
  }
  let flashT = -1, flashCol = '#fff', linesK = 0, linesOut = -1, frostK = 0, frostT = -9;
  const sv = new THREE.Vector3();
  function drawOverlay(ballP, t, dt) {
    const o = overlay();
    if (!o) return;
    if (linesOut >= 0) { linesOut += dt; linesK = Math.max(0, 1 - linesOut / 0.3); if (linesK <= 0) linesOut = -1; }
    const fk = flashT >= 0 ? Math.max(0, 1 - flashT / 0.16) : 0;
    if (flashT >= 0) { flashT += dt; if (fk <= 0) flashT = -1; }
    if (t - frostT > 0.05) frostK = Math.max(0, frostK - dt * 3); // 모으기가 끝나면 서리가 녹음
    if (linesK <= 0.01 && fk <= 0.01 && frostK <= 0.01) { o.style.opacity = '0'; return; }
    o.style.opacity = '1';
    o.frost.style.background = look === 'blackout'
      ? 'radial-gradient(ellipse at 50% 50%, rgba(4,0,2,0) 42%, rgba(90,0,18,.48) 76%, rgba(2,0,2,.92) 100%)'
      : look === 'incursion'
        ? 'radial-gradient(ellipse at 50% 50%, rgba(2,12,7,0) 44%, rgba(0,180,90,.36) 78%, rgba(2,12,7,.88) 100%)'
        : look === 'prism'
          ? 'radial-gradient(ellipse at 50% 50%, rgba(24,4,10,0) 44%, rgba(255,30,60,.34) 76%, rgba(255,216,77,.62) 100%)'
          : 'radial-gradient(ellipse at 50% 50%, rgba(255,255,255,0) 55%, rgba(200,235,255,.3) 75%, rgba(235,248,255,.75) 100%)';
    o.frost.style.opacity = frostK.toFixed(2);
    if (linesK > 0.01 && ballP) {
      sv.copy(ballP).project(camera);
      const x = ((sv.x + 1) / 2) * 100, y = ((1 - sv.y) / 2) * 100;
      const X = (10 + x * 0.8333).toFixed(1), Y = (10 + y * 0.8333).toFixed(1); // inset -10% 보정
      const rot = (t * 40) % 6;
      o.lines.style.background = `repeating-conic-gradient(from ${rot}deg at ${X}% ${Y}%, rgba(255,255,255,0) 0deg 2.2deg, rgba(255,255,255,0.75) 2.4deg 2.9deg, rgba(255,255,255,0) 3.1deg 6deg)`;
      const m = `radial-gradient(circle at ${X}% ${Y}%, transparent ${(30 - 12 * linesK).toFixed(0)}%, #000 ${(62 - 14 * linesK).toFixed(0)}%)`;
      o.lines.style.webkitMaskImage = m; o.lines.style.maskImage = m;
      o.lines.style.opacity = linesK.toFixed(2);
    } else o.lines.style.opacity = '0';
    o.flash.style.background = flashCol;
    o.flash.style.opacity = (fk * 0.75).toFixed(2);
  }

  let look = 'basic', embT = 0, fly = null, prevFly = null;
  const ballV = new THREE.Vector3();
  const api = {
    get look() { return look; },
    glowMap(id) { return getGlow(id || look); },
    start(id) { look = SMASH_LOOKS[id] ? id : 'basic'; fly = null; },
    // 멈춤 동안 매 프레임 (c = 0~1 모으기, ball = 공 Object3D)
    charge(c, ball, t, dt) {
      ballV.copy(ball.position);
      drawArcs(ballV, 0.035, 0.07 + 0.08 * c, look === 'bolt' && c > 0.02 && ball.visible, t);
      if (look === 'comic' && c > 0.02) { linesK = Math.min(1, c * 2.5); linesOut = -1; }
      if (look === 'winter' && ball.visible) { // 얼음 결정이 자라고 눈송이가 공 쪽으로 모임 + 화면 가장자리 서리
        crystals.visible = c > 0.03;
        crystals.position.copy(ballV);
        const k = c * c * (3 - 2 * c);
        crystals.scale.setScalar(Math.max(0.001, k * (1 + 0.06 * Math.sin(t * 40) * c)));
        crystals.rotation.y += dt * (1 + 4 * c); crystals.rotation.x += dt * 0.6;
        frostK = 0.85 * c; frostT = t;
        if (c > 0.05 && t - embT > 0.06) {
          embT = t;
          fx.hit((emit) => emit({ tex: 'flake', n: 2, color: ['#ffffff', '#cdeeff'], size: 0.03 + 0.03 * c, grow: 0.6, life: 0.6, speed: 0.3, up: 0.25, g: 0.3, drag: 1.5, add: true, spin: 3, spread: 0.14 }), ballV.toArray(), 2);
        }
      }
      if (look === 'samurai' && c > 0.05 && ball.visible && t - embT > 0.08) { // 붉은 잎이 공 둘레를 스침
        embT = t;
        fx.hit((emit) => emit({ tex: 'dot', n: 2, color: ['#ff4a3a', '#ff8a6a', '#ffd0c8'], size: 0.018, life: 0.6, speed: 0.6, up: 0.1, g: 0.6, drag: 1.2, add: true, spread: 0.18 }), ballV.toArray(), 2);
      }
      westScope.visible = look === 'western' && c > 0.03 && ball.visible;
      if (westScope.visible) {
        westScope.position.copy(ballV);
        westScope.lookAt(camera.position);
        westScope.rotateZ(-c * Math.PI * 0.65);
        westScope.scale.setScalar(Math.max(0.45, 1.85 - 1.25 * c));
        westScope.material.opacity = 0.45 + 0.55 * c;
      }
      if (look === 'western' && c > 0.05 && ball.visible && t - embT > 0.07) { // 황금 탄환 불티 + 모래바람
        embT = t;
        fx.hit((emit) => emit({ tex: 'star4', n: 2, color: ['#ffffff', '#ff4838', '#ffb838'], size: 0.03 + 0.025 * c, grow: 0.3, life: 0.45, speed: 0.5, up: 0.15, drag: 2, add: true, spread: 0.16, spin: 8 }), ballV.toArray(), 2);
      }
      if (look === 'bakery' && c > 0.05 && ball.visible && t - embT > 0.07) { // 밀가루 폴폴 + 따끈한 김 + 황금 부스러기
        embT = t;
        fx.hit((emit) => {
          emit({ tex: 'puff', n: 2, color: '#fffbf0', size: 0.045 + 0.03 * c, grow: 1.8, life: 0.55, speed: 0.25, up: 0.45, g: -0.3, alpha: 0.65, spread: 0.12 });
          emit({ tex: 'star4', n: 1, color: ['#fff6c4', '#ffd858'], size: 0.028 + 0.02 * c, grow: 0.3, life: 0.42, speed: 0.4, up: 0.25, add: true, spread: 0.14, spin: 7 });
        }, ballV.toArray(), 2);
      }
      if (look === 'fishing' && c > 0.05 && ball.visible && t - embT > 0.07) { // 바다 기포 보글보글 + 물방울 반짝이
        embT = t;
        fx.hit((emit) => {
          emit({ tex: 'dot', n: 3, color: ['#ffffff', '#94f4ff', '#38d2ff'], size: 0.02 + 0.014 * c, life: 0.5, speed: 0.45, up: 0.65, g: -0.4, add: true, spread: 0.16 });
          emit({ tex: 'star4', n: 1, color: ['#ffffff', '#8ef4ff'], size: 0.03 + 0.02 * c, grow: 0.3, life: 0.42, speed: 0.35, up: 0.3, add: true, spread: 0.14, spin: 8 });
        }, ballV.toArray(), 2);
      }
      if (look === 'neon' && c > 0.05 && ball.visible && t - embT > 0.065) { // 분홍·하늘 네온 디지털 픽셀 반짝
        embT = t;
        fx.hit((emit) => {
          emit({ tex: 'star4', n: 2, color: ['#ffffff', '#ff38b8', '#42f0ff'], size: 0.032 + 0.025 * c, grow: 0.3, life: 0.44, speed: 0.55, up: 0.2, drag: 2, add: true, spread: 0.16, spin: 9 });
          emit({ tex: 'dot', n: 2, color: ['#ff38b8', '#42f0ff'], size: 0.018, life: 0.48, speed: 0.6, up: 0.3, add: true, spread: 0.18 });
        }, ballV.toArray(), 2);
      }
      if (look === 'meteor' && c > 0.05 && ball.visible && t - embT > 0.06) { // 보라 중력 파동 + 화염 불티
        embT = t;
        fx.hit((emit) => {
          emit({ tex: 'star4', n: 2, color: ['#ffffff', '#d45cff', '#ff6a22'], size: 0.034 + 0.028 * c, grow: 0.32, life: 0.46, speed: 0.52, up: 0.28, drag: 2.1, add: true, spread: 0.18, spin: 9 });
          emit({ tex: 'dot', n: 3, color: ['#c842ff', '#ff5a18', '#ffcf66'], size: 0.018, life: 0.5, speed: 0.65, up: 0.35, add: true, spread: 0.2 });
        }, ballV.toArray(), 2);
      }
      if (look === 'triangle' && c > 0.05 && ball.visible && t - embT > 0.06) { // 보라 삼각 결계 스파크
        embT = t;
        fx.hit((emit) => {
          emit({ tex: 'star4', n: 3, color: ['#ffffff', '#e8a8ff', '#a855f7'], size: 0.034 + 0.026 * c, grow: 0.34, life: 0.44, speed: 0.55, up: 0.22, drag: 2.2, add: true, spread: 0.18, spin: 10 });
        }, ballV.toArray(), 2);
      }
      if (look === 'blackout' && ball.visible) { // 짧은 버전: 살짝 어두운 테두리(중심 공은 선명) + 은백·시안 별빛 반짝
        frostK = 0.36 * c; frostT = t;
        if (c > 0.05 && t - embT > 0.08) {
          embT = t;
          fx.hit((emit) => {
            emit({ tex: 'star4', n: 2, color: ['#ffffff', '#ff2448', '#ff8098'], size: 0.036 + 0.026 * c, grow: 0.34, life: 0.42, speed: 0.38, up: 0.2, drag: 2.2, add: true, spread: 0.15, spin: 8 });
          }, ballV.toArray(), 2);
        }
      }
      if (look === 'incursion' && ball.visible) { // 짧은 버전: 에메랄드 테두리 + 마법진·차원 균열 스파크
        frostK = 0.34 * c; frostT = t;
        if (c > 0.05 && t - embT > 0.065) {
          embT = t;
          fx.hit((emit) => {
            emit({ tex: 'star4', n: 3, color: ['#ffffff', '#00ff7f', '#ff2a4b'], size: 0.036 + 0.026 * c, grow: 0.34, life: 0.44, speed: 0.52, up: 0.24, drag: 2.2, add: true, spread: 0.18, spin: 10 });
          }, ballV.toArray(), 2);
        }
      }
      if (look === 'prism' && ball.visible) { // 짧은 버전: 황금·진홍 테두리 + 무지개 프리즘 십자 섬광
        frostK = 0.34 * c; frostT = t;
        if (c > 0.05 && t - embT > 0.065) {
          embT = t;
          fx.hit((emit) => {
            emit({ tex: 'star4', n: 3, color: ['#ffffff', '#ffd84d', '#ff1e3c', '#42f0ff'], size: 0.038 + 0.028 * c, grow: 0.36, life: 0.44, speed: 0.54, up: 0.22, drag: 2.2, add: true, spread: 0.18, spin: 10 });
          }, ballV.toArray(), 2);
        }
      }
      if (look === 'fire' && c > 0.05 && ball.visible && t - embT > 0.05) { // 불씨가 위로 피어오름
        embT = t;
        fx.hit((emit) => {
          emit({ tex: 'glow', n: 2, color: ['#ff7b1c', '#ffb02e', '#ff4d1c'], size: 0.05 + 0.04 * c, grow: 0.2, life: 0.45, speed: 0.25, up: 0.45, g: -0.8, add: true, spread: 0.03 });
        }, ballV.toArray(), 2);
      }
    },
    chargeOff() { drawArcs(null, 0, 0, false, 0); if (linesK > 0 && linesOut < 0) linesOut = 0; crystals.visible = false; westScope.visible = false; },
    // 출발 순간 (fz = 공이 날아가는 쪽 z 부호)
    launch(p, fz) {
      api.chargeOff();
      if (look === 'winter') { // 쨍! 얼음 결정이 깨지며 시안-화이트 파열
        crystals.visible = false;
        flashT = 0; flashCol = 'radial-gradient(circle, rgba(245,253,255,0.92) 0%, rgba(110,225,255,0.52) 58%, rgba(50,155,255,0.26) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 9.2, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#42dcff', size: 0.085, grow: 7.2, life: 0.5, speed: 0, up: 0, add: true, wait: 0.035 });
          emit({ tex: 'flake', n: 13, color: ['#ffffff', '#c8f5ff', '#62e0ff'], size: 0.052, grow: 0.78, life: 0.65, speed: 2.9, up: 0.45, g: 1, drag: 2.2, add: true, spin: 5 });
          emit({ tex: 'star4', n: 10, color: ['#ffffff', '#9ef0ff'], size: 0.055, grow: 0.5, life: 0.4, speed: 3.4, up: 0.4, drag: 2.8, add: true, spin: 9 });
          emit({ tex: 'dot', n: 16, color: ['#ffffff', '#9ef0ff'], size: 0.013, life: 0.52, speed: 3.6, up: 0.5, g: 5, add: true });
        }, p, 2, fz);
        return;
      }
      if (look === 'samurai') { // 슉! 붓터치 초승달 검기가 공을 가름
        flashT = 0.035; flashCol = 'radial-gradient(circle, rgba(255,245,240,0.85) 0%, rgba(255,60,70,0.42) 65%, rgba(120,0,18,0.22) 100%)';
        const r0 = rnd(-0.62, -0.28);
        pop('slash', p, { size: 0.78, ar: 2.2, life: 0.34, rot: r0 });
        pop('slash', p, { size: 0.54, ar: 2.0, life: 0.24, rot: r0 + 0.38 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.09, grow: 7.5, life: 0.28, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff2a3a', size: 0.065, grow: 5.5, life: 0.44, speed: 0, up: 0, add: true, wait: 0.035 });
          emit({ tex: 'star4', n: 10, color: ['#ffffff', '#ffd0c8'], size: 0.055, grow: 0.5, life: 0.35, speed: 3.2, up: 0.3, drag: 3, add: true, spin: 9 });
          emit({ tex: 'dot', n: 14, color: ['#ff2a3a', '#ff7a6a', '#ffffff'], size: 0.017, life: 0.72, speed: 2.2, up: 0.6, g: 1.5, drag: 1.5, add: true });
        }, p, 2, fz);
        return;
      }
      if (look === 'western') { // 탕! 황금 총구 섬광 + 연기 고리 + 화약 불티
        flashT = 0.03; flashCol = 'radial-gradient(circle, rgba(255,250,225,0.88) 0%, rgba(255,175,60,0.45) 60%, rgba(160,70,15,0.2) 100%)';
        pop('muzzle', p, { size: 0.56, life: 0.28, rot: rnd(-0.4, 0.4) });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fff2b8', size: 0.09, grow: 7.5, life: 0.3, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#d4ccc2', size: 0.07, grow: 6.0, life: 0.58, speed: 0, up: 0, alpha: 0.65, wait: 0.03 });
          emit({ tex: 'star4', n: 10, color: ['#ffffff', '#ffd452', '#ff8c24'], size: 0.055, grow: 0.5, life: 0.38, speed: 3.3, up: 0.3, drag: 2.8, add: true, spin: 9 });
          emit({ tex: 'puff', n: 6, color: '#cfc7bc', size: 0.08, grow: 2.2, life: 0.65, speed: 1.2, up: 0.45, drag: 3, alpha: 0.6 });
        }, p, 2, fz);
        return;
      }
      if (look === 'bakery') { // 🔔 땡! 황금 빵 고리 + 밀가루 팡 + 버터 별
        flashT = 0.035; flashCol = 'radial-gradient(circle, rgba(255,253,235,0.9) 0%, rgba(255,220,115,0.48) 60%, rgba(220,145,55,0.18) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#fff8d6', size: 0.1, grow: 7.6, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ffe072', size: 0.075, grow: 6.0, life: 0.48, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#ffe566', '#ffb43a'], size: 0.055, grow: 0.52, life: 0.42, speed: 3.1, up: 0.4, drag: 2.5, add: true, spin: 9 });
          emit({ tex: 'puff', n: 8, color: '#fffbf0', size: 0.09, grow: 2.3, life: 0.62, speed: 1.5, up: 0.4, drag: 2.8, alpha: 0.78 });
        }, p, 2, fz);
        return;
      }
      if (look === 'fishing') { // 💦 첨벙! 물보라 고리 + 반짝 물방울
        flashT = 0.035; flashCol = 'radial-gradient(circle, rgba(238,254,255,0.9) 0%, rgba(76,225,255,0.48) 60%, rgba(20,140,210,0.2) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.1, grow: 8.0, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#38e0ff', size: 0.078, grow: 6.4, life: 0.48, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'dot', n: 16, color: ['#ffffff', '#8ff4ff', '#38c8ff'], size: 0.016, life: 0.52, speed: 3.2, up: 0.8, g: 5, add: true });
          emit({ tex: 'star4', n: 10, color: ['#ffffff', '#8ff4ff', '#ffe570'], size: 0.052, grow: 0.5, life: 0.42, speed: 2.8, up: 0.4, drag: 2.5, add: true, spin: 9 });
        }, p, 2, fz);
        return;
      }
      if (look === 'neon') { // 🌃 부스터! 분홍·하늘 네온 이중 고리 + 별 불티
        flashT = 0.032; flashCol = 'radial-gradient(circle, rgba(255,242,255,0.92) 0%, rgba(255,56,184,0.46) 56%, rgba(66,240,255,0.28) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ff38b8', size: 0.1, grow: 8.2, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#42f0ff', size: 0.08, grow: 6.8, life: 0.48, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#ff38b8', '#42f0ff'], size: 0.056, grow: 0.52, life: 0.44, speed: 3.3, up: 0.4, drag: 2.5, add: true, spin: 10 });
          emit({ tex: 'dot', n: 14, color: ['#ff38b8', '#42f0ff', '#ffffff'], size: 0.016, life: 0.48, speed: 3.5, up: 0.5, g: 4, add: true });
        }, p, 2, fz);
        return;
      }
      if (look === 'meteor') { // ☄️ 콰앙! 보라 에너지 파열 + 화염 고리 + 검은 연기
        flashT = 0.03; flashCol = 'radial-gradient(circle, rgba(255,245,235,0.92) 0%, rgba(255,96,28,0.5) 55%, rgba(168,38,255,0.28) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 9.0, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff5a18', size: 0.088, grow: 7.4, life: 0.48, speed: 0, up: 0, add: true, wait: 0.025 });
          emit({ tex: 'ring', n: 1, color: '#c842ff', size: 0.075, grow: 6.2, life: 0.54, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 14, color: ['#ffffff', '#ffbe48', '#ff4a12', '#d45cff'], size: 0.058, grow: 0.54, life: 0.46, speed: 3.6, up: 0.45, drag: 2.4, add: true, spin: 10 });
          emit({ tex: 'puff', n: 6, color: '#4a2e38', size: 0.09, grow: 2.4, life: 0.68, speed: 1.4, up: 0.45, drag: 2.8, alpha: 0.6 });
        }, p, 2, fz);
        return;
      }
      if (look === 'triangle') { // △ 삼위일체! 보라 결계 삼중 고리 + 번개 불티
        flashT = 0.03; flashCol = 'radial-gradient(circle, rgba(252,242,255,0.92) 0%, rgba(200,88,255,0.48) 56%, rgba(108,34,210,0.26) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 9.0, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#d46bff', size: 0.085, grow: 7.2, life: 0.48, speed: 0, up: 0, add: true, wait: 0.025 });
          emit({ tex: 'ring', n: 1, color: '#7c3aed', size: 0.07, grow: 6.0, life: 0.54, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 15, color: ['#ffffff', '#e8a8ff', '#c026d3', '#8b5cf6'], size: 0.058, grow: 0.52, life: 0.46, speed: 3.5, up: 0.45, drag: 2.4, add: true, spin: 10 });
        }, p, 2, fz);
        return;
      }
      if (look === 'blackout') { // 🤫 어둠 찢김 '쩍!' 진홍·순백 고리 + 붉은 십자 별빛
        flashT = 0.03; flashCol = 'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(228,0,43,0.48) 54%, rgba(6,0,3,0.22) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.1, grow: 8.8, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#e4002b', size: 0.08, grow: 7.0, life: 0.48, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 14, color: ['#ffffff', '#ff2448', '#ff8098'], size: 0.058, grow: 0.52, life: 0.44, speed: 3.5, up: 0.35, drag: 2.4, add: true, spin: 9 });
        }, p, 2, fz);
        return;
      }
      if (look === 'incursion') { // 🌀 인커전 차원 붕괴! 에메랄드·진홍·순백 3중 고리 + 마법 파편
        flashT = 0.03; flashCol = 'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(0,255,127,0.48) 54%, rgba(4,18,11,0.24) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 9.2, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#00ff7f', size: 0.085, grow: 7.4, life: 0.48, speed: 0, up: 0, add: true, wait: 0.025 });
          emit({ tex: 'ring', n: 1, color: '#ff2a4b', size: 0.072, grow: 6.2, life: 0.52, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 16, color: ['#ffffff', '#00ff7f', '#80ffb8', '#ff2a4b'], size: 0.058, grow: 0.54, life: 0.46, speed: 3.6, up: 0.4, drag: 2.4, add: true, spin: 10 });
        }, p, 2, fz);
        return;
      }
      if (look === 'prism') { // 👁️ 파이널 프리즘 버스터! 진홍·황금·시안 무지개 광선 폭발
        flashT = 0.03; flashCol = 'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(255,216,77,0.52) 52%, rgba(255,30,60,0.26) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 9.4, life: 0.34, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ffd84d', size: 0.085, grow: 7.5, life: 0.48, speed: 0, up: 0, add: true, wait: 0.025 });
          emit({ tex: 'ring', n: 1, color: '#ff1e3c', size: 0.072, grow: 6.4, life: 0.52, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 16, color: ['#ffffff', '#ffd84d', '#ff1e3c', '#42f0ff'], size: 0.06, grow: 0.56, life: 0.48, speed: 3.7, up: 0.4, drag: 2.4, add: true, spin: 10 });
        }, p, 2, fz);
        return;
      }
      if (look === 'basic') { // 하얀·금빛 고리 + 반짝 불꽃 (1단계 기본 효과를 하양·금빛으로)
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 7, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ffd77a', size: 0.06, grow: 5, life: 0.5, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'star4', n: 10, color: ['#ffffff', '#fff3b0', '#ffd77a'], size: 0.05, grow: 0.6, life: 0.45, speed: 2.6, up: 0.6, g: 3, drag: 2.5, add: true, spin: 8 });
          emit({ tex: 'dot', n: 14, color: ['#ffffff', '#fff3b0', '#ffe08a'], size: 0.014, life: 0.4, speed: 3.2, up: 0.4, g: 5, add: true });
        }, p, 2, fz);
      } else if (look === 'fire') {
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 7, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff8a2a', size: 0.06, grow: 5.5, life: 0.5, speed: 0, up: 0, add: true, wait: 0.05 });
          emit({ tex: 'glow', n: 8, color: ['#ff7b1c', '#ffb02e', '#ff4d1c'], size: 0.12, grow: 0.4, life: 0.45, speed: 1.6, up: 0.5, g: -1, drag: 3, add: true });
          emit({ tex: 'dot', n: 16, color: ['#fff3b0', '#ffd43b', '#ff8a2a'], size: 0.014, life: 0.5, speed: 3.4, up: 0.5, g: 5, add: true });
        }, p, 2, fz);
      } else if (look === 'bolt') {
        flashT = 0; flashCol = 'radial-gradient(circle, rgba(220,245,255,1) 0%, rgba(120,190,255,0.6) 60%, rgba(60,120,255,0.3) 100%)';
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 8, life: 0.28, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#5aa8ff', size: 0.06, grow: 6, life: 0.4, speed: 0, up: 0, add: true, wait: 0.04 });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#bfe8ff', '#5aa8ff'], size: 0.05, grow: 0.5, life: 0.35, speed: 3.2, up: 0.4, g: 1, drag: 3, add: true, spin: 10 });
        }, p, 2, fz);
      } else {
        linesOut = linesOut < 0 && linesK > 0 ? 0 : linesOut;
        pop('boom', p, { size: 0.34, life: 0.4, rot: rnd(-0.3, 0.3) });
        pop('pak', [p[0], p[1] + 0.1, p[2]], { size: 0.18, ar: 1.6, life: 0.45, rise: 0.15, rot: rnd(-0.2, 0.2) });
        fx.hit((emit) => {
          emit({ tex: 'puff', n: 5, color: '#ffffff', size: 0.06, grow: 2, life: 0.45, speed: 1.4, up: 0.2, drag: 4, alpha: 0.85 });
        }, p, 2, fz);
      }
    },
    // 날아가기 시작 (segs = 스매시 공 길, t0 = 출발 시각, 경기 시계)
    fly(segs, t0) { fly = { segs, t0, now: t0, fade: 0 }; },
    // 공 길이 바뀜(받아침·점수): 꼬리는 그 자리에서 사라짐
    flyEnd() { if (fly) { prevFly = fly; prevFly.fade = 0.001; fly = null; } },
    // 매 프레임 꼬리 (now = 경기 시계, 날아가는 중일 때만)
    flyNow(now) { if (fly) fly.now = now; },
    bounce(p) { // 첫 바운드 (탁구대)
      const q = [p[0], TY + 0.01, p[2]];
      if (look === 'basic') return; // 기본: '쿵' 소리만
      if (look === 'winter') { // 탁구대가 얼어붙음: 6각 눈결정 빙결 자국 + 얼음 가시 + 서리 안개
        pop('frost', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.64, life: 2.5 });
        iceAt(q);
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.11, grow: 8.2, life: 0.42, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#58dcff', size: 0.08, grow: 6.5, life: 0.55, speed: 0, up: 0, add: true, wait: 0.04 });
          emit({ tex: 'flake', n: 11, color: ['#ffffff', '#c8f5ff', '#78e4ff'], size: 0.048, grow: 0.85, life: 0.95, speed: 1.6, up: 1.7, g: 3, drag: 1.5, spin: 5 });
          emit({ tex: 'puff', n: 5, color: '#e6f9ff', size: 0.075, grow: 2.5, life: 0.95, speed: 0.65, up: 0.42, g: -0.1, alpha: 0.65 });
        }, q, 2);
        return;
      }
      if (look === 'samurai') { // 탁구대에 빛나는 X자 검흔 + 먹물 연기 + 붉은 불티
        pop('xcut', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.48, life: 1.9 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ff3040', size: 0.09, grow: 6.5, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'puff', n: 4, color: '#240812', size: 0.07, grow: 2.2, life: 0.7, speed: 0.5, up: 0.35, g: -0.1, alpha: 0.55 });
          emit({ tex: 'dot', n: 15, color: ['#ff2a3a', '#ff8a6a', '#ffd0c8'], size: 0.019, life: 0.9, speed: 1.6, up: 1.5, g: 2.2, drag: 1.4, add: true });
        }, q, 2);
        return;
      }
      if (look === 'western') { // 탁구대에 총알 구멍 + 모락모락 화약 연기 + 도탄 스파크
        pop('bullet', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.44, life: 2.2 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffd452', size: 0.08, grow: 6.2, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'puff', n: 5, color: '#cbc3b8', size: 0.065, grow: 2.4, life: 0.95, speed: 0.35, up: 0.65, g: -0.25, alpha: 0.62 });
          emit({ tex: 'star4', n: 8, color: ['#ffffff', '#ffd452', '#ff9428'], size: 0.045, grow: 0.45, life: 0.4, speed: 2.6, up: 1.8, g: 4, add: true, spin: 10 });
        }, q, 2);
        return;
      }
      if (look === 'bakery') { // 탁구대에 계란 후라이(🍳) 자국 + 따끈한 김
        pop('flour', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.52, life: 2.3 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffe566', size: 0.085, grow: 6.2, life: 0.36, speed: 0, up: 0, add: true });
          emit({ tex: 'puff', n: 7, color: '#fffbf0', size: 0.075, grow: 2.4, life: 0.85, speed: 0.8, up: 0.45, g: -0.15, alpha: 0.78 });
          emit({ tex: 'star4', n: 8, color: ['#ffffff', '#ffe566', '#ffb43a'], size: 0.045, grow: 0.45, life: 0.45, speed: 2.0, up: 1.4, g: 3.5, add: true, spin: 9 });
        }, q, 2);
        return;
      }
      if (look === 'fishing') { // 탁구대에 반짝이는 물웅덩이 + 물결 고리 + 물방울 톡톡
        pop('splash', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.56, life: 2.2 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#8ff4ff', size: 0.09, grow: 6.8, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'dot', n: 16, color: ['#ffffff', '#8ff4ff', '#38c8ff'], size: 0.017, life: 0.6, speed: 2.2, up: 1.9, g: 6, add: true });
          emit({ tex: 'puff', n: 4, color: '#e6fcff', size: 0.07, grow: 2.2, life: 0.75, speed: 0.5, up: 0.4, g: -0.1, alpha: 0.62 });
        }, q, 2);
        return;
      }
      if (look === 'neon') { // 탁구대에 분홍·하늘 네온 격자 + 디지털 불티
        pop('neongrid', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.58, life: 2.2 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ff38b8', size: 0.09, grow: 7.0, life: 0.38, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#42f0ff', size: 0.07, grow: 5.5, life: 0.48, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 10, color: ['#ffffff', '#ff38b8', '#42f0ff'], size: 0.048, grow: 0.45, life: 0.46, speed: 2.6, up: 1.6, g: 4, add: true, spin: 10 });
        }, q, 2);
        return;
      }
      if (look === 'meteor') { // 탁구대에 불타는 운석 크레이터 + 용암 불티 + 연기
        pop('crater', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.58, life: 2.3 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ff5a18', size: 0.1, grow: 7.4, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#c842ff', size: 0.075, grow: 5.8, life: 0.52, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'dot', n: 16, color: ['#fff2b8', '#ff7a22', '#ff3c12', '#d45cff'], size: 0.015, life: 0.55, speed: 2.9, up: 1.9, g: 7, add: true });
          emit({ tex: 'puff', n: 4, color: '#4a3238', size: 0.08, grow: 2.4, life: 0.95, speed: 0.35, up: 0.65, g: -0.2, alpha: 0.55 });
        }, q, 2);
        return;
      }
      if (look === 'triangle') { // 탁구대에 빛나는 보라 삼각 결계 문양(△) + 보라 불티
        pop('trimark', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.58, life: 2.3 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#d46bff', size: 0.1, grow: 7.4, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#7c3aed', size: 0.075, grow: 5.8, life: 0.52, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#e8a8ff', '#a855f7'], size: 0.05, grow: 0.48, life: 0.48, speed: 2.7, up: 1.7, g: 4, add: true, spin: 10 });
        }, q, 2);
        return;
      }
      if (look === 'blackout') { // 탁구대에 칠흑 원 + 진홍 균열 자국 + 붉은 불티
        pop('spotlight', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.58, life: 2.2 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.095, grow: 7.2, life: 0.38, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#e4002b', size: 0.075, grow: 5.8, life: 0.5, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#ff2448', '#ff8098'], size: 0.05, grow: 0.48, life: 0.48, speed: 2.7, up: 1.6, g: 3.5, add: true, spin: 9 });
        }, q, 2);
        return;
      }
      if (look === 'incursion') { // 탁구대에 에메랄드 마법진 + 진홍 인커전 균열 자국
        pop('incmark', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.62, life: 2.4 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#00ff7f', size: 0.1, grow: 7.6, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff2a4b', size: 0.075, grow: 5.8, life: 0.52, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 12, color: ['#ffffff', '#00ff7f', '#ff2a4b'], size: 0.05, grow: 0.48, life: 0.48, speed: 2.8, up: 1.7, g: 3.5, add: true, spin: 10 });
        }, q, 2);
        return;
      }
      if (look === 'prism') { // 탁구대에 길게 그을린 황금·진홍 레이저 자국 + 프리즘 불티
        pop('prismmark', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.64, life: 2.4 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffd84d', size: 0.1, grow: 7.8, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'ring', n: 1, color: '#ff1e3c', size: 0.078, grow: 6.0, life: 0.52, speed: 0, up: 0, add: true, wait: 0.03 });
          emit({ tex: 'star4', n: 14, color: ['#ffffff', '#ffd84d', '#ff1e3c', '#42f0ff'], size: 0.052, grow: 0.5, life: 0.48, speed: 2.9, up: 1.7, g: 3.5, add: true, spin: 10 });
        }, q, 2);
        return;
      }
      if (look === 'fire') {
        pop('scorch', [p[0], TY + 0.004, p[2]], { flat: true, size: 0.26, life: 1.3 });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ff8a2a', size: 0.08, grow: 6, life: 0.4, speed: 0, up: 0, add: true });
          emit({ tex: 'dot', n: 14, color: ['#fff3b0', '#ffb02e', '#ff6a1c'], size: 0.013, life: 0.5, speed: 2.4, up: 1.6, g: 7, add: true });
          emit({ tex: 'puff', n: 3, color: '#7a6a62', size: 0.06, grow: 2.4, life: 0.9, speed: 0.2, up: 0.5, g: -0.2, alpha: 0.45 });
        }, q, 2);
      } else if (look === 'bolt') {
        flashT = 0.06; flashCol = 'rgba(200,235,255,0.5)';
        arcT = 0; drawArcs(new THREE.Vector3(...q), 0.01, 0.16, true, 1e9); boltHold = 0.14;
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#9fd4ff', size: 0.08, grow: 6.5, life: 0.32, speed: 0, up: 0, add: true });
          emit({ tex: 'star4', n: 8, color: ['#ffffff', '#9fd4ff'], size: 0.045, grow: 0.5, life: 0.3, speed: 2, up: 1.2, g: 3, add: true, spin: 8 });
        }, q, 2);
      } else {
        pop('kwang', [p[0], TY + 0.2, p[2]], { size: 0.24, ar: 1.6, life: 0.6, rise: 0.15, rot: rnd(-0.25, 0.25) });
        fx.hit((emit) => {
          emit({ tex: 'ring', n: 1, color: '#ffffff', size: 0.08, grow: 5.5, life: 0.35, speed: 0, up: 0, add: true });
          emit({ tex: 'puff', n: 5, color: '#ffffff', size: 0.05, grow: 2.2, life: 0.55, speed: 1.1, up: 0.3, drag: 3.5, alpha: 0.8 });
        }, q, 2);
      }
    },
    // 매 프레임 (scene render)
    frame(t, dt, ballObj) {
      tickPops(dt);
      tickIce(dt);
      if (boltHold > 0) { boltHold -= dt; if (boltHold <= 0) drawArcs(null, 0, 0, false, 0); }
      const f = fly || prevFly;
      let shown = false;
      if (f) {
        const L = SMASH_LOOKS[look].trail;
        if (!L) { fly = prevFly = null; tmesh.visible = omesh.visible = false; drawOverlay(ballObj?.visible ? ballObj.position : null, t, dt); return false; }
        if (f === prevFly) { f.fade += dt; if (f.fade > 0.15) prevFly = null; }
        const a = f === prevFly ? Math.max(0, 1 - f.fade / 0.15) : 1;
        const end = f.now, start = Math.max(f.t0, end - L.len);
        if (prevFly !== null || fly) {
          let n = 0;
          if (end > f.t0 + 0.005) for (let i = 0; i < N; i++) { const tt = end - ((end - start) * i) / (N - 1); P[n++].fromArray(ballPos(f.segs, tt)); }
          if (n > 1 && a > 0) {
            fillStrip(tg, n, L.w, L.zig, Math.floor(t * 30));
            tmat.uniforms.cHead.value.set(L.head); tmat.uniforms.cTail.value.set(L.tail);
            tmat.uniforms.alpha.value = L.alpha * a;
            tmat.blending = L.add ? THREE.AdditiveBlending : THREE.NormalBlending;
            if (look === 'comic') { fillStrip(og, n, L.w * 1.35, 0, 0); omat.uniforms.alpha.value = 0.9 * a; omesh.visible = true; } else omesh.visible = false;
            shown = true;
          }
        }
      }
      tmesh.visible = shown;
      if (!shown) omesh.visible = false;
      drawOverlay(ballObj?.visible ? ballObj.position : null, t, dt);
      return shown;
    },
    clear() { fly = prevFly = null; drawArcs(null, 0, 0, false, 0); linesK = 0; linesOut = -1; flashT = -1; frostK = 0; crystals.visible = false; westScope.visible = false; for (const q of pops) q.t = q.life; },
  };
  let boltHold = 0;
  return api;
}

// 옷장 목록 그림 (2D, npm run thumbs가 src/thumbs/smash_*.webp로 저장 — 없으면 그 자리에서 그림)
const thumbCache = {};
export function smashImage(it, px = 128, noBg = false) {
  const id = it?.fx || 'basic';
  if (!noBg && thumbCache[id + px]) return thumbCache[id + px];
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d'), m = px / 2, k = px / 128;
  const bg = { basic: ['#fff7d6', '#e7b84a'], fire: ['#ffe2a8', '#ff5a1c'], bolt: ['#e2f4ff', '#3d7dff'], comic: ['#ffffff', '#ffd23d'], winter: ['#f2fbff', '#3d8fe0'], samurai: ['#ffd89a', '#b3122a'], western: ['#ffe7a8', '#b85616'], bakery: ['#fff9e6', '#d88c3a'], fishing: ['#e0fcff', '#1687c9'], neon: ['#ff60c8', '#1c0840'], meteor: ['#d45cff', '#260836'], triangle: ['#d88aff', '#240848'], blackout: ['#ff2448', '#080104'], incursion: ['#00ff7f', '#03150b'], prism: ['#ffd84d', '#5c0818'] }[id] || ['#ffffff', '#cccccc'];
  const gr = g.createRadialGradient(m, m, 4 * k, m, m, 62 * k);
  gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
  if (!noBg) { g.fillStyle = gr; g.beginPath(); g.arc(m, m, 60 * k, 0, Math.PI * 2); g.fill(); }
  g.lineJoin = 'round'; g.lineCap = 'round';
  const path = (pts) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * k, y * k)); g.closePath(); };
  if (id === 'fire') { // 불꽃
    path([[64, 16], [84, 48], [92, 40], [100, 72], [90, 100], [64, 112], [38, 100], [28, 72], [38, 46], [46, 58]]);
    g.fillStyle = '#ff3b12'; g.fill();
    path([[64, 46], [78, 70], [80, 92], [64, 104], [48, 92], [50, 70]]);
    g.fillStyle = '#ffd23d'; g.fill();
  } else if (id === 'bolt') { // 번개
    path([[74, 12], [36, 70], [60, 70], [48, 116], [92, 52], [66, 52]]);
    g.fillStyle = '#ffffff'; g.strokeStyle = '#1d4fd8'; g.lineWidth = 6 * k; g.stroke(); g.fill();
  } else if (id === 'comic') { // 만화 터짐 + '쾅'
    const n = 12; g.beginPath();
    for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2, r = (i % 2 ? 30 : 56) * k; g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#ffe14d'; g.strokeStyle = '#1b1b1b'; g.lineWidth = 5 * k; g.stroke(); g.fill();
    g.font = `900 ${34 * k}px "Black Han Sans", "Jua", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 7 * k; g.strokeStyle = '#e8243c'; g.strokeText('쾅', m, m + 2 * k); g.fillStyle = '#fff'; g.fillText('쾅', m, m + 2 * k);
  } else if (id === 'winter') { // 눈 결정
    g.strokeStyle = '#ffffff'; g.lineWidth = 7 * k; g.shadowColor = 'rgba(40,110,200,0.8)'; g.shadowBlur = 6 * k;
    g.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
      g.moveTo(m, m); g.lineTo(m + ca * 44 * k, m + sa * 44 * k);
      for (const s of [-1, 1]) { const b = a + s * 0.75; g.moveTo(m + ca * 24 * k, m + sa * 24 * k); g.lineTo(m + ca * 24 * k + Math.cos(b) * 13 * k, m + sa * 24 * k + Math.sin(b) * 13 * k); }
    }
    g.stroke(); g.shadowBlur = 0;
  } else if (id === 'samurai') { // 붉은 해 + 칼빛 두 줄
    g.fillStyle = '#e8262e'; g.beginPath(); g.arc(m, m + 6 * k, 30 * k, 0, Math.PI * 2); g.fill();
    g.lineCap = 'round'; g.shadowColor = '#ff3b3b'; g.shadowBlur = 6 * k;
    for (const [x1, y1, x2, y2] of [[24, 34, 104, 96], [100, 28, 30, 100]]) { g.strokeStyle = '#ffffff'; g.lineWidth = 6 * k; g.beginPath(); g.moveTo(x1 * k, y1 * k); g.lineTo(x2 * k, y2 * k); g.stroke(); }
    g.shadowBlur = 0;
  } else if (id === 'western') { // 보안관 황금 별 배지
    const n = 5; g.beginPath();
    for (let i = 0; i <= n * 2; i++) { const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2, r = (i % 2 ? 19 : 46) * k; g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#ffd452'; g.strokeStyle = '#6b2c08'; g.lineWidth = 5 * k; g.stroke(); g.fill();
    g.fillStyle = '#2b1104'; g.beginPath(); g.arc(m, m, 9 * k, 0, Math.PI * 2); g.fill();
  } else if (id === 'bakery') { // 프라이팬 위 반숙 계란 후라이
    g.strokeStyle = '#1c1c22'; g.lineWidth = 10 * k; g.lineCap = 'round';
    g.beginPath(); g.moveTo(86 * k, 86 * k); g.lineTo(110 * k, 110 * k); g.stroke();
    g.fillStyle = '#2d2d36'; g.strokeStyle = '#15151a'; g.lineWidth = 5 * k;
    g.beginPath(); g.arc(58 * k, 58 * k, 40 * k, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#fffef6'; g.beginPath(); g.arc(58 * k, 58 * k, 27 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff9d18'; g.beginPath(); g.arc(60 * k, 58 * k, 14 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(55 * k, 53 * k, 4 * k, 0, Math.PI * 2); g.fill();
  } else if (id === 'fishing') { // 빨강·하양 낚시 찌 + 파도 물결
    g.strokeStyle = '#ffffff'; g.lineWidth = 6 * k; g.beginPath(); g.moveTo(m, 16 * k); g.lineTo(m, 34 * k); g.stroke();
    g.fillStyle = '#ffffff'; g.strokeStyle = '#0e3658'; g.lineWidth = 5 * k;
    g.beginPath(); g.arc(m, 64 * k, 32 * k, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = '#ff4a42';
    g.beginPath(); g.arc(m, 64 * k, 32 * k, Math.PI, 0); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#aef6ff'; g.lineWidth = 6 * k;
    g.beginPath(); g.moveTo(22 * k, 96 * k); g.quadraticCurveTo(44 * k, 84 * k, 64 * k, 96 * k); g.quadraticCurveTo(84 * k, 108 * k, 106 * k, 96 * k); g.stroke();
  } else if (id === 'neon') { // 줄무늬 레트로 신스웨이브 해 + 네온 그리드
    const sg = g.createLinearGradient(0, 22 * k, 0, 86 * k);
    sg.addColorStop(0, '#ffe566'); sg.addColorStop(0.55, '#ff5c98'); sg.addColorStop(1, '#c81c96');
    g.fillStyle = sg; g.beginPath(); g.arc(m, 56 * k, 34 * k, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1c0840';
    for (const y of [58, 68, 77]) g.fillRect(26 * k, y * k, 76 * k, 4.5 * k);
    g.strokeStyle = '#42f0ff'; g.lineWidth = 4.5 * k;
    g.beginPath(); g.moveTo(18 * k, 92 * k); g.lineTo(110 * k, 92 * k); g.moveTo(28 * k, 104 * k); g.lineTo(100 * k, 104 * k); g.stroke();
  } else if (id === 'meteor') { // 불타는 운석 + 보라 균열 꼬리
    const tg = g.createLinearGradient(22 * k, 104 * k, 108 * k, 20 * k);
    tg.addColorStop(0, '#ff4610'); tg.addColorStop(0.55, '#ff9a2e'); tg.addColorStop(1, 'rgba(200,66,255,0)');
    g.fillStyle = tg;
    path([[40, 88], [108, 18], [94, 48], [112, 34], [74, 96]]);
    g.fill();
    g.fillStyle = '#482436'; g.strokeStyle = '#ff6a22'; g.lineWidth = 5 * k;
    g.beginPath(); g.arc(52 * k, 76 * k, 28 * k, 0, Math.PI * 2); g.fill(); g.stroke();
    g.strokeStyle = '#e48aff'; g.lineWidth = 4 * k;
    g.beginPath(); g.moveTo(38 * k, 66 * k); g.lineTo(54 * k, 78 * k); g.lineTo(66 * k, 64 * k); g.moveTo(54 * k, 78 * k); g.lineTo(48 * k, 94 * k); g.stroke();
  } else if (id === 'triangle') { // 빛나는 보라 삼각 결계(△)
    g.strokeStyle = '#e8a8ff'; g.lineWidth = 4 * k;
    g.beginPath(); g.arc(m, m, 46 * k, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#ffffff'; g.lineWidth = 7 * k; g.shadowColor = '#c026d3'; g.shadowBlur = 8 * k;
    path([[64, 20], [104, 92], [24, 92]]);
    g.stroke(); g.shadowBlur = 0;
    g.strokeStyle = '#d46bff'; g.lineWidth = 4 * k;
    path([[64, 92], [84, 56], [44, 56]]);
    g.stroke();
  } else if (id === 'blackout') { // 눈 없는 동글이 안경 + 진홍 십자 반짝
    g.strokeStyle = '#ffffff'; g.lineWidth = 6 * k; g.shadowColor = '#e4002b'; g.shadowBlur = 12 * k;
    g.fillStyle = 'rgba(24,4,10,0.82)';
    for (const cx of [38, 90]) { g.beginPath(); g.arc(cx * k, 66 * k, 22 * k, 0, Math.PI * 2); g.fill(); g.stroke(); }
    g.beginPath(); g.moveTo(60 * k, 63 * k); g.quadraticCurveTo(64 * k, 56 * k, 68 * k, 63 * k); g.stroke();
    g.shadowBlur = 0; g.fillStyle = '#ff2448';
    path([[32, 40], [35, 51], [47, 54], [35, 57], [32, 68], [29, 57], [17, 54], [29, 51]]); g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(32 * k, 54 * k, 4.5 * k, 0, Math.PI * 2); g.fill();
  } else if (id === 'incursion') { // 에메랄드 6각 마법진 + 진홍 인커전 균열
    g.strokeStyle = '#00ff7f'; g.lineWidth = 5 * k; g.shadowColor = '#00ff7f'; g.shadowBlur = 10 * k;
    g.beginPath(); g.arc(m, m, 44 * k, 0, Math.PI * 2); g.stroke();
    g.lineWidth = 3.5 * k;
    path([[64, 22], [100, 84], [28, 84]]); g.stroke();
    path([[64, 106], [100, 44], [28, 44]]); g.stroke();
    g.shadowColor = '#ff2a4b'; g.strokeStyle = '#ff2a4b'; g.lineWidth = 6 * k;
    g.beginPath(); g.moveTo(22 * k, 96 * k); g.lineTo(58 * k, 68 * k); g.lineTo(72 * k, 60 * k); g.lineTo(106 * k, 30 * k); g.stroke();
    g.shadowBlur = 0; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(m, m, 8 * k, 0, Math.PI * 2); g.fill();
  } else if (id === 'prism') { // 진홍 광학 바이저 + 황금 십자 안광
    g.fillStyle = '#fffdf5'; g.strokeStyle = '#ffd84d'; g.lineWidth = 5 * k;
    path([[20, 52], [108, 52], [96, 78], [32, 78]]); g.fill(); g.stroke();
    g.fillStyle = '#ff1e3c'; g.shadowColor = '#ff1e3c'; g.shadowBlur = 10 * k;
    path([[28, 58], [100, 58], [92, 72], [36, 72]]); g.fill();
    g.shadowColor = '#ffd84d'; g.fillStyle = '#ffffff';
    path([[64, 22], [70, 56], [104, 64], [70, 72], [64, 106], [58, 72], [24, 64], [58, 56]]); g.fill();
    g.shadowBlur = 0;
  } else { // 기본: 반짝이는 공 + 고리
    g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 6 * k; g.beginPath(); g.arc(m, m, 40 * k, 0, Math.PI * 2); g.stroke();
    const st = 10; g.beginPath();
    for (let i = 0; i <= st * 2; i++) { const a = (i / (st * 2)) * Math.PI * 2, r = (i % 2 ? 12 : 30) * k; g[i ? 'lineTo' : 'moveTo'](m + Math.cos(a) * r, m + Math.sin(a) * r); }
    g.closePath(); g.fillStyle = '#fff3b0'; g.fill();
    g.fillStyle = '#ffffff'; g.beginPath(); g.arc(m, m, 12 * k, 0, Math.PI * 2); g.fill();
  }
  if (noBg) return c;
  return (thumbCache[id + px] = c.toDataURL());
}

// 👑 신화 스매시 그림 (12/16 사용자 확정): 컷신 AI 배경(/smash-bg/<fx>.webp, 1024×576)에서 정사각형으로 잘라 씀
//   옷장 목록 = 그림 + 위 상징(withSymbol) + CSS 반짝(dress.css .myth-shine) · 뽑기 큰 그림 = 그림만
//   npm run thumbs가 미리 찍어 src/thumbs/smash_*.webp · src/thumbs/big/smash_*.webp로 저장 → 게임은 그림 파일만 읽음
//   [x, y, 한 변] — 원본 그림 좌표
export const SMASH_ART_CROP = {
  winter: [60, 0, 440], samurai: [176, 0, 440], western: [130, 0, 440], bakery: [584, 0, 440],
  fishing: [180, 60, 440], neon: [296, 20, 440], meteor: [292, 90, 440], triangle: [584, 70, 440],
  blackout: [292, 70, 440], incursion: [292, 50, 440], prism: [292, 30, 440],
};
export function smashArtImage(it, px = 128, withSymbol = false) {
  const id = it?.fx, crop = SMASH_ART_CROP[id];
  if (!crop) return Promise.resolve('');
  return new Promise((res) => {
    const img = new Image();
    img.onerror = () => res('');
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = px;
      const g = c.getContext('2d');
      g.save();
      g.beginPath(); g.roundRect(0, 0, px, px, px * 0.16); g.clip(); // 모서리 둥글게 (바깥은 투명)
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, crop[0], crop[1], crop[2], crop[2], 0, 0, px, px);
      if (withSymbol) { // 가운데를 살짝 어둡게 → 상징이 잘 보이게
        const v = g.createRadialGradient(px / 2, px / 2, px * 0.1, px / 2, px / 2, px * 0.5);
        v.addColorStop(0, 'rgba(0,0,0,.35)'); v.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = v; g.fillRect(0, 0, px, px);
      }
      g.restore();
      if (withSymbol) {
        g.save();
        g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = px * 0.05;
        g.translate(px * 0.15, px * 0.15); g.scale(0.7, 0.7);
        g.drawImage(smashImage(it, px, true), 0, 0);
        g.restore();
      }
      res(c.toDataURL());
    };
    img.src = `/smash-bg/${id}.webp`;
  });
}
