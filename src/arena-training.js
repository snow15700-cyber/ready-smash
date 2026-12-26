// 교육장(일반): 교육생들이 쉬는 시간에 탁구를 치는 바로 그 교육장.
// A팀 쪽 벽(-z) = 큰 화면에 '쉬는 시간 10분' 타이머(진짜로 1초씩 줄어듦) + 강사 탁자·연설대·화이트보드,
// 양옆 = 앞을 보고 줄지어 놓인 긴 책상·의자, B팀 쪽 벽(+z) = 다과 탁자·정수기·출입문, 오른쪽 창엔 블라인드
// 방 모양·그늘 = src/look/rooms/training/ (docs/dev/graphics/training.md). 여기는 글씨·그림이 있는 판과 타이머, 빛·색감
import * as THREE from 'three';
import { canvasTex, textTex, clockTex, glowSprite } from './arena-kit.js';
import { roomLook } from './look/build.js';
import { room } from './look/rooms/training/parts.js';
import lightUrl from './look/rooms/training/light.webp';

const { W: RW, D } = room;
const BREAK = 600; // 쉬는 시간 10분 (초)
const NAVY = '#062a4d'; // HINT 로고 색
// HINT 로고·포스터 그림 (public/arenas/, 사용자가 준 그림)
const IMG = (import.meta.env?.BASE_URL || '/') + 'arenas/';
const img = (file) => { const t = new THREE.TextureLoader().load(IMG + file); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

export function buildTraining({ renderer } = {}) {
  const { root } = roomLook(renderer, room, lightUrl);
  // 글씨 판: 빛 계산 없이 그 자리 밝기(tone)로
  const plate = (w, h, map, tone, x, y, z, ry = 0, o = {}) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, color: tone, ...o }));
    m.position.set(x, y, z); m.rotation.y = ry; root.add(m); return m;
  };
  // ───── 앞벽 (-z): 쉬는 시간 타이머 화면 ─────
  const W = 1024, H = 576;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const cg = cv.getContext('2d');
  const screenTex = new THREE.CanvasTexture(cv); screenTex.colorSpace = THREE.SRGBColorSpace;
  let shown = -1;
  const drawTimer = (left) => {
    const m = Math.floor(left / 60), s = left % 60;
    const gr = cg.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, NAVY); gr.addColorStop(1, '#0f4a85');
    cg.fillStyle = gr; cg.fillRect(0, 0, W, H);
    cg.fillStyle = 'rgba(255,255,255,0.08)'; cg.beginPath(); cg.arc(W - 90, 80, 220, 0, 7); cg.fill();
    cg.textAlign = 'center'; cg.textBaseline = 'middle';
    cg.fillStyle = '#ffd84a'; cg.font = 'bold 64px sans-serif'; cg.fillText('☕ 쉬는 시간', W / 2, 108);
    cg.fillStyle = '#ffffff'; cg.font = 'bold 250px monospace';
    cg.fillText(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`, W / 2, 300);
    // 남은 시간 막대
    cg.fillStyle = 'rgba(255,255,255,0.2)'; cg.fillRect(140, 450, W - 280, 22);
    cg.fillStyle = left < 60 ? '#ff7b6b' : '#7fe0a8'; cg.fillRect(140, 450, (W - 280) * (left / BREAK), 22);
    cg.fillStyle = 'rgba(255,255,255,0.85)'; cg.font = 'bold 34px sans-serif';
    cg.fillText(left < 60 ? '곧 수업 시작해요!' : '다음 시간: 3교시', W / 2, 520);
    screenTex.needsUpdate = true;
  };
  const screen = plate(4.0, 2.25, screenTex, '#ffffff', 0, 1.6, -D / 2 + 0.18);
  screen.userData.noFocus = screen.userData.noBake = true;
  const scrGlow = glowSprite(0x6fa8ff, 5.5, 0.1); scrGlow.position.set(0, 1.6, -D / 2 + 0.4); root.add(scrGlow);
  plate(1.8, 1.1, canvasTex(512, 312, (g, w, h) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.font = 'bold 40px sans-serif'; g.fillStyle = '#2f6fb0'; g.textAlign = 'left'; g.fillText('오늘의 과정', 30, 60);
    g.fillStyle = '#333'; g.font = '30px sans-serif';
    ['1교시 오리엔테이션 ✔', '2교시 실습 ✔', '3교시 팀 프로젝트', '쉬는 시간엔 탁구! 🏓'].forEach((s, i) => g.fillText(s, 40, 120 + i * 46));
  }), '#dedcd8', 4.7, 1.62, -D / 2 + 0.136);
  plate(5.6, 0.34, textTex('2026년 현대자동차그룹 K-뉴딜 아카데미 HINT 교육생 2기', { w: 1600, h: 98, bg: NAVY, color: '#ffffff', font: 'bold 52px sans-serif' }), '#e8e6e2', 0, 3.0, -D / 2 + 0.165);
  const logo = img('hint-logo.webp'), cut = { transparent: true, alphaTest: 0.05 };
  plate(1.75, 1.09, logo, '#e2e0dc', -4.75, 1.95, -D / 2 + 0.115, 0, cut); // HINT 로고 (강사 탁자 위 벽)

  // ───── 뒷벽 (+z) ─────
  plate(1.5, 1.5, img('hint-poster.jpg'), '#dedcd8', 2.0, 1.75, D / 2 - 0.146, Math.PI);
  plate(0.97, 0.6, logo, '#e2e0dc', -4.6, 1.75, D / 2 - 0.115, Math.PI, cut);
  plate(0.5, 0.18, textTex('🚪 비상구', { w: 256, h: 92, bg: '#14a44d', color: '#ffffff', font: 'bold 46px sans-serif' }), '#ffffff', 4.6, 2.5, D / 2 - 0.12, Math.PI).userData.noFocus = true;
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.24, 32), new THREE.MeshBasicMaterial({ map: clockTex(10, 50), color: '#dedcd8' }));
  clock.rotation.y = Math.PI; clock.position.set(-4.6, 2.55, D / 2 - 0.147); root.add(clock);
  // ───── 왼쪽 벽 게시물 ─────
  for (const [z, txt, col] of [[-4, '교육 일정표', '#c8e9ff'], [0, '🏓 탁구 리그 순위', '#fff3a8'], [4, '건의함', '#ffd1dc']])
    plate(1.2, 0.8, textTex(txt, { w: 384, h: 256, bg: col, color: '#2b3a4a', border: '#ffffff', font: 'bold 40px sans-serif' }), '#d8d6d2', -RW / 2 + 0.112, 1.85, z, Math.PI / 2);

  const t0 = performance.now() / 1000;
  drawTimer(BREAK);
  return {
    root, look: true, sky: '#eef0f2', fog: [30, 80], far: 100,
    walls: { x0: -3.55, x1: 3.55, z0: -7.1, z1: 7.7 }, // 걸을 수 있는 범위 (한 덩어리라 재지 않고 적어 둠): 양옆 책상·연설대·다과 탁자 앞까지
    crowd: [1.9, 2.65], // 관중 앞줄·뒷줄 (탁구대 옆 가장자리에서 m): 양옆 책상 줄보다 앞에 서게 (crowd.js)
    light: { hemi: ['#fbfaf7', '#8d96a3', 1.95], sun: ['#fff6e8', 1.6, [3, 8, -1]], radius: 4 }, // 선수·공에 닿는 빛: 창 쪽에서
    grade: { amt: 0.75, exposure: 0.86, vig: 0.26, shade: '#f3f1ee', high: '#fff4e2' },
    tick(t) {
      // 쉬는 시간 10분이 진짜로 1초씩 줄어든다 (0이 되면 다시 10:00)
      const left = BREAK - (Math.max(0, Math.floor(t - t0)) % (BREAK + 1));
      if (left !== shown) { shown = left; drawTimer(left); }
    },
  };
}
