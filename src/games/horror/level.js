// 10층~1층 절차적 한국형 아파트 3D 공간 생성기 (Three.js + PS1 저해상도 CanvasTexture)
import * as THREE from 'three';

const CELL = 3.4;
const HALF = CELL / 2; // 1.7
const WALL_T = 0.3;
const H = 2.85;

// ---------------------------------------------------------------------------
// PS1 저해상도 절차적 텍스처 유틸리티
// ---------------------------------------------------------------------------
function makeCanvasTex(w, h, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  drawFn(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

function createZoneTextures(zone, isSafeFloor) {
  // 벽 텍스처
  const wallTex = makeCanvasTex(64, 64, (g, w, h) => {
    if (isSafeFloor) {
      // 5층 관리실: 따뜻한 베이지 벽 + 하단 나무 몰딩
      g.fillStyle = '#7e6c54';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 200; i++) {
        const v = 108 + ((Math.random() * 26) | 0);
        g.fillStyle = `rgb(${v + 12},${v},${v - 16})`;
        g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 2, 2);
      }
      g.fillStyle = '#4e3927';
      g.fillRect(0, h - 22, w, 22);
      g.fillStyle = '#3c2a1b';
      g.fillRect(0, h - 24, w, 2);
      for (let x = 0; x < w; x += 8) {
        g.fillRect(x, h - 22, 1, 22);
      }
    } else if (zone === 'upper') {
      // 상층 (10~8F): 차가운 녹회색 콘크리트 + 물때
      g.fillStyle = '#5c605c';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 340; i++) {
        const v = 70 + ((Math.random() * 35) | 0);
        g.fillStyle = `rgb(${v},${v + 2},${v - 2})`;
        g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 2, 2);
      }
      g.fillStyle = 'rgba(26, 30, 24, 0.42)';
      g.fillRect(0, h - 18, w, 18);
      g.fillStyle = 'rgba(18, 22, 18, 0.55)';
      g.fillRect(0, h - 6, w, 6);
    } else if (zone === 'mid') {
      // 중층 (7~4F): 빛바랜 노란/베이지 형광등 톤 + 하단 타일 벽
      g.fillStyle = '#857f63';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 240; i++) {
        const v = 112 + ((Math.random() * 28) | 0);
        g.fillStyle = `rgb(${v + 8},${v + 4},${v - 18})`;
        g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 2, 2);
      }
      // 하단 낡은 타일 (관리실/세탁실 복도 느낌)
      g.fillStyle = '#6f6c58';
      g.fillRect(0, h - 30, w, 30);
      g.strokeStyle = '#4c493b';
      g.lineWidth = 1;
      for (let y = h - 30; y < h; y += 10) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
      }
      for (let x = 0; x < w; x += 16) {
        g.beginPath(); g.moveTo(x, h - 30); g.lineTo(x, h); g.stroke();
      }
      g.fillStyle = 'rgba(42, 36, 20, 0.35)';
      g.fillRect(0, h - 8, w, 8);
    } else {
      // 하층 (3~1F): 어두운 산업용 콘크리트 + 안전 띠 + 녹 얼룩
      g.fillStyle = '#3d4044';
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 320; i++) {
        const v = 46 + ((Math.random() * 28) | 0);
        g.fillStyle = `rgb(${v},${v + 1},${v + 3})`;
        g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 2, 2);
      }
      // 거푸집 이음선
      g.fillStyle = 'rgba(20, 22, 25, 0.5)';
      g.fillRect(0, 20, w, 1);
      g.fillRect(0, 42, w, 1);
      // 하단 노랑/검정 주차장·보일러실 경고 띠
      g.fillStyle = '#8b7320';
      g.fillRect(0, h - 14, w, 6);
      g.fillStyle = '#181818';
      for (let x = -8; x < w + 8; x += 12) {
        g.beginPath();
        g.moveTo(x, h - 14);
        g.lineTo(x + 5, h - 14);
        g.lineTo(x + 1, h - 8);
        g.lineTo(x - 4, h - 8);
        g.closePath();
        g.fill();
      }
      g.fillStyle = 'rgba(20, 14, 12, 0.6)';
      g.fillRect(0, h - 8, w, 8);
    }
  }, 1, 1);

  // 바닥 텍스처
  const floorTex = makeCanvasTex(64, 64, (g, w, h) => {
    if (isSafeFloor) {
      g.fillStyle = '#4e4236';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#382e25';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
      g.beginPath();
      g.moveTo(w / 2, 0); g.lineTo(w / 2, h);
      g.moveTo(0, h / 2); g.lineTo(w, h / 2);
      g.stroke();
    } else if (zone === 'upper') {
      // 테라조 타일
      g.fillStyle = '#3b3e3c';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#252826';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
      g.beginPath();
      g.moveTo(w / 2, 0); g.lineTo(w / 2, h);
      g.moveTo(0, h / 2); g.lineTo(w, h / 2);
      g.stroke();
      for (let i = 0; i < 160; i++) {
        const v = 45 + ((Math.random() * 38) | 0);
        g.fillStyle = `rgb(${v},${v},${v})`;
        g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 1, 1);
      }
    } else if (zone === 'mid') {
      // 낡은 베이지/올리브 데코타일
      g.fillStyle = '#4a483a';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#413f32';
      g.fillRect(0, 0, w / 2, h / 2);
      g.fillRect(w / 2, h / 2, w / 2, h / 2);
      g.strokeStyle = '#2f2d24';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
      for (let i = 0; i < 120; i++) {
        const v = 56 + ((Math.random() * 26) | 0);
        g.fillStyle = `rgb(${v + 4},${v + 2},${v - 8})`;
        g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 1, 1);
      }
    } else {
      // 어두운 지하주차장/기계실 콘크리트 바닥
      g.fillStyle = '#2a2c30';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#1b1d20';
      g.lineWidth = 2;
      g.strokeRect(1, 1, w - 2, h - 2);
      for (let i = 0; i < 200; i++) {
        const v = 30 + ((Math.random() * 26) | 0);
        g.fillStyle = `rgb(${v},${v},${v + 2})`;
        g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 2, 2);
      }
    }
  }, 2, 2);

  // 천장 텍스처
  const ceilTex = makeCanvasTex(64, 64, (g, w, h) => {
    const base = isSafeFloor ? '#4c4034' : zone === 'upper' ? '#2f3231' : zone === 'mid' ? '#464438' : '#222428';
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    if (zone === 'mid' && !isSafeFloor) {
      g.strokeStyle = '#343228';
      g.lineWidth = 1;
      g.strokeRect(1, 1, w - 2, h - 2);
      g.beginPath();
      g.moveTo(w / 2, 0); g.lineTo(w / 2, h);
      g.moveTo(0, h / 2); g.lineTo(w, h / 2);
      g.stroke();
    }
    for (let i = 0; i < 110; i++) {
      const v = 34 + ((Math.random() * 24) | 0);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect((Math.random() * w) | 0, (Math.random() * h) | 0, 2, 2);
    }
  }, 2, 2);

  // 철제 현관문 / 사무실 문 / 기계실 문
  const steelDoor = makeCanvasTex(64, 128, (g, w, h) => {
    const fill = isSafeFloor ? '#5b432e' : zone === 'upper' ? '#293e37' : zone === 'mid' ? '#474233' : '#3a3434';
    const stroke = isSafeFloor ? '#3a291a' : zone === 'upper' ? '#1b2924' : zone === 'mid' ? '#2e2a20' : '#231e1e';
    g.fillStyle = fill;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = stroke;
    g.lineWidth = 3;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.strokeRect(10, 14, w - 20, 42);
    g.strokeRect(10, 66, w - 20, 46);
    if (!isSafeFloor) {
      g.fillStyle = 'rgba(72, 34, 18, 0.35)';
      g.fillRect(4, h - 22, w - 8, 18);
    }
    g.fillStyle = '#a4aba3';
    g.fillRect(w - 14, h * 0.52, 6, 4);
  });

  // 비상구 / 1층 현관 표지판
  const makeExitSign = (text, bg = '#0e4e2a', border = '#7dffab', fg = '#c8ffe0') =>
    makeCanvasTex(160, 48, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = border;
      g.lineWidth = 3;
      g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = fg;
      g.font = 'bold 20px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, w / 2, h / 2 + 1);
    });

  const makeUnitPlate = (label) =>
    makeCanvasTex(112, 40, (g, w, h) => {
      g.fillStyle = isSafeFloor ? '#2e2218' : zone === 'lower' ? '#281e1e' : '#1e2733';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = isSafeFloor ? '#d8b47b' : '#aeb7c2';
      g.lineWidth = 2;
      g.strokeRect(2, 2, w - 4, h - 4);
      g.fillStyle = '#ece6d6';
      g.font = 'bold 20px monospace';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(label, w / 2, h / 2 + 1);
    });

  // 비밀번호 단서 보드 텍스처 (손전등으로도, [E]로도 명확히 읽힘)
  const makeClueTex = (header, label, digits, bg = '#d8d0b8') =>
    makeCanvasTex(160, 112, (g, w, h) => {
      g.fillStyle = '#332d26';
      g.fillRect(0, 0, w, h);
      g.fillStyle = bg;
      g.fillRect(6, 6, w - 12, h - 12);
      g.fillStyle = '#8b2420';
      g.fillRect(6, 6, w - 12, 22);
      g.fillStyle = '#f8f4e8';
      g.font = 'bold 13px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(header, w / 2, 17);

      g.fillStyle = '#24201c';
      g.font = 'bold 14px sans-serif';
      g.fillText(label, w / 2, 46);

      g.fillStyle = '#a81818';
      g.font = 'bold 38px monospace';
      g.fillText(digits, w / 2, 82);
    });

  // 세탁기 정면 텍스처 (중층)
  const washerTex = makeCanvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#9aa09a';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7b807b';
    g.fillRect(0, 0, w, 14);
    g.fillStyle = '#2d3336';
    g.fillRect(6, 4, 18, 6);
    g.fillStyle = '#c84b31';
    g.fillRect(46, 4, 8, 6);
    // 원형 드럼 창
    g.beginPath();
    g.arc(w / 2, 40, 16, 0, Math.PI * 2);
    g.fillStyle = '#242b30';
    g.fill();
    g.lineWidth = 3;
    g.strokeStyle = '#cfd4cf';
    g.stroke();
  });

  // 게시판 텍스처 (중층 / 5층 관리실)
  const bulletinTex = makeCanvasTex(128, 80, (g, w, h) => {
    g.fillStyle = '#4e3927';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a5c3c';
    g.fillRect(5, 5, w - 10, h - 10);
    // 종이 전단지들
    g.fillStyle = '#dfd8c2';
    g.fillRect(12, 12, 30, 38);
    g.fillStyle = '#e7cf9a';
    g.fillRect(48, 10, 34, 42);
    g.fillStyle = '#cfd8dc';
    g.fillRect(88, 16, 26, 34);
    g.fillStyle = '#c83e32';
    g.fillRect(24, 10, 4, 4);
    g.fillRect(62, 8, 4, 4);
    g.fillRect(98, 14, 4, 4);
  });

  // 주차장 기둥 경고 띠 텍스처 (하층)
  const hazardTex = makeCanvasTex(64, 64, (g, w, h) => {
    g.fillStyle = '#383b3f';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#b89422';
    g.fillRect(0, 20, w, 24);
    g.fillStyle = '#181818';
    for (let x = -16; x < w + 16; x += 16) {
      g.beginPath();
      g.moveTo(x, 20); g.lineTo(x + 8, 20);
      g.lineTo(x, 44); g.lineTo(x - 8, 44);
      g.closePath();
      g.fill();
    }
  });

  return {
    wallTex,
    floorTex,
    ceilTex,
    steelDoor,
    makeExitSign,
    makeUnitPlate,
    makeClueTex,
    washerTex,
    bulletinTex,
    hazardTex,
  };
}

// ---------------------------------------------------------------------------
// 층별 기본값 (floorCfg 생략 시 안전한 기본값)
// ---------------------------------------------------------------------------
const DEFAULT_LAYOUTS = {
  10: 'I',
  9: 'L',
  8: 'U',
  7: 'L',
  6: 'O',
  5: 'I',
  4: 'U',
  3: 'L',
  2: 'O',
  1: 'I',
};

const DEFAULT_OBJECTIVES = {
  10: { needKey: true, needBreaker: true, needKeypad: false },
  9:  { needKey: true, needBreaker: false, needKeypad: true },
  8:  { needKey: true, needBreaker: true, needKeypad: false },
  7:  { needKey: false, needBreaker: true, needKeypad: true },
  6:  { needKey: true, needBreaker: true, needKeypad: true },
  5:  { needKey: false, needBreaker: false, needKeypad: false },
  4:  { needKey: false, needBreaker: true, needKeypad: true },
  3:  { needKey: true, needBreaker: true, needKeypad: false },
  2:  { needKey: true, needBreaker: true, needKeypad: true },
  1:  { needKey: true, needBreaker: true, needKeypad: true },
};

const DEFAULT_NOTE_FLOORS = new Set([10, 8, 6, 5, 2]);

// ---------------------------------------------------------------------------
// 레이아웃 템플릿 (그리드 좌표: 셀 크기 3.4m x 3.4m)
// - 모든 좌표는 (gx, gz) 정수 그리드. cx = gx * CELL, cz = gz * CELL.
// - 스폰은 항상 (0, 0) 중심 (0, 1.62, 0.3), spawnYaw = 0 (-Z 방향 주시).
// ---------------------------------------------------------------------------
function getLayoutSpec(layoutName, isSafeFloor) {
  if (isSafeFloor) {
    return {
      layout: 'SAFE',
      corridor: [
        [0, 0], [0, -1],
        [-1, -2], [0, -2], [1, -2],
        [-1, -3], [0, -3], [1, -3],
        [0, -4],
      ],
      alcoves: [],
      exit: { gx: 0, gz: -4, dir: 'N' },
      patrolCells: [],
      lightCells: [[0, -1], [0, -2], [0, -3], [0, -4]],
      clueAnchors: [],
      noteAnchor: { gx: -1, gz: -2, dir: 'W' },
    };
  }

  if (layoutName === 'L') {
    return {
      layout: 'L',
      corridor: [
        [0, 0], [0, -1], [0, -2], [0, -3], [0, -4], [0, -5],
        [1, -5], [2, -5], [3, -5], [4, -5], [5, -5],
      ],
      alcoves: [
        { id: 'alcove_1', gx: 1, gz: -2, openDir: 'W' },
        { id: 'alcove_2', gx: -1, gz: -4, openDir: 'E' },
        { id: 'alcove_3', gx: 3, gz: -4, openDir: 'N' },
      ],
      exit: { gx: 5, gz: -5, dir: 'E' },
      patrolCells: [[0, -2], [0, -5], [2, -5], [4, -5]],
      lightCells: [[0, -1], [0, -3], [0, -5], [2, -5], [4, -5]],
      clueAnchors: [
        { gx: 0, gz: -3, dir: 'E' },
        { gx: 2, gz: -5, dir: 'N' },
      ],
      noteAnchor: { gx: 0, gz: -4, dir: 'E' },
    };
  }

  if (layoutName === 'U') {
    return {
      layout: 'U',
      corridor: [
        [0, 0], [0, -1], [0, -2], [0, -3], [0, -4], [0, -5],
        [1, -5], [2, -5], [3, -5],
        [3, -4], [3, -3], [3, -2], [3, -1], [3, 0],
      ],
      alcoves: [
        { id: 'alcove_1', gx: -1, gz: -3, openDir: 'E' },
        { id: 'alcove_2', gx: 1, gz: -6, openDir: 'S' },
        { id: 'alcove_3', gx: 4, gz: -2, openDir: 'W' },
      ],
      exit: { gx: 3, gz: 0, dir: 'S' },
      patrolCells: [[0, -2], [0, -5], [3, -5], [3, -2], [3, -1]],
      lightCells: [[0, -1], [0, -3], [0, -5], [2, -5], [3, -3], [3, -1]],
      clueAnchors: [
        { gx: 0, gz: -2, dir: 'E' },
        { gx: 3, gz: -3, dir: 'W' },
      ],
      noteAnchor: { gx: 2, gz: -5, dir: 'N' },
    };
  }

  if (layoutName === 'O') {
    return {
      layout: 'O',
      corridor: [
        [0, 0],
        [0, -1], [0, -2], [0, -3], [0, -4], [0, -5],
        [1, -5], [2, -5], [3, -5],
        [3, -4], [3, -3], [3, -2], [3, -1],
        [2, -1], [1, -1],
        [3, -6], // 비상구 출구 연결부
      ],
      alcoves: [
        { id: 'alcove_1', gx: -1, gz: -3, openDir: 'E' },
        { id: 'alcove_2', gx: 1, gz: -6, openDir: 'S' },
        { id: 'alcove_3', gx: 4, gz: -3, openDir: 'W' },
      ],
      exit: { gx: 3, gz: -6, dir: 'N' },
      // 루프 순찰 경로 (O자 회랑 순환 — 마지막→첫 웨이포인트도 축 정렬)
      patrolCells: [[0, -1], [0, -5], [3, -5], [3, -1]],
      lightCells: [[0, -1], [0, -3], [0, -5], [2, -5], [3, -3], [3, -1], [2, -1]],
      clueAnchors: [
        { gx: 0, gz: -4, dir: 'E' },
        { gx: 3, gz: -2, dir: 'W' },
      ],
      noteAnchor: { gx: 2, gz: -1, dir: 'S' },
    };
  }

  // 기본값: 'I' (직선 한국형 복도식 아파트)
  return {
    layout: 'I',
    corridor: [
      [0, 0], [0, -1], [0, -2], [0, -3], [0, -4],
      [0, -5], [0, -6], [0, -7], [0, -8], [0, -9],
    ],
    alcoves: [
      { id: 'alcove_1', gx: 1, gz: -3, openDir: 'W' },
      { id: 'alcove_2', gx: -1, gz: -5, openDir: 'E' },
      { id: 'alcove_3', gx: 1, gz: -7, openDir: 'W' },
    ],
    exit: { gx: 0, gz: -9, dir: 'N' },
    patrolCells: [[0, -2], [0, -4], [0, -6], [0, -8]],
    lightCells: [[0, -1], [0, -3], [0, -5], [0, -7], [0, -9]],
    clueAnchors: [
      { gx: 0, gz: -4, dir: 'W' },
      { gx: 0, gz: -6, dir: 'E' },
    ],
    noteAnchor: { gx: 0, gz: -4, dir: 'E' },
  };
}

function oppositeDir(dir) {
  if (dir === 'N') return 'S';
  if (dir === 'S') return 'N';
  if (dir === 'W') return 'E';
  return 'W';
}

function cellCenter(gx, gz) {
  return { x: gx * CELL, z: gz * CELL };
}

/**
 * 벽면 안쪽 기준 좌표/회전 반환 (PlaneGeometry 기본 전면 +Z가 복도 안쪽을 향하도록)
 */
function wallAnchor(gx, gz, dir, inset = 0.05, y = 1.4) {
  const { x: cx, z: cz } = cellCenter(gx, gz);
  if (dir === 'N') return { x: cx, y, z: cz - HALF + inset, ry: 0, nx: 0, nz: 1 };
  if (dir === 'S') return { x: cx, y, z: cz + HALF - inset, ry: Math.PI, nx: 0, nz: -1 };
  if (dir === 'W') return { x: cx - HALF + inset, y, z: cz, ry: Math.PI / 2, nx: 1, nz: 0 };
  return { x: cx + HALF - inset, y, z: cz, ry: -Math.PI / 2, nx: -1, nz: 0 };
}

function generateKeypadCode() {
  let code = '';
  do {
    const n = 1000 + ((Math.random() * 9000) | 0);
    code = String(n);
  } while (/^(\d)\1{3}$/.test(code));
  return code;
}

// ---------------------------------------------------------------------------
// 메인 빌더: buildFloor(scene, floorNum, floorCfg)
// ---------------------------------------------------------------------------
export function buildFloor(scene, floorNum = 10, floorCfg = {}) {
  const zone = floorCfg?.zone || (floorNum >= 8 ? 'upper' : floorNum >= 4 ? 'mid' : 'lower');
  const isSafeFloor = Boolean(floorCfg?.isSafeFloor ?? floorNum === 5);
  const requestedLayout = floorCfg?.layout || DEFAULT_LAYOUTS[floorNum] || 'I';
  const spec = getLayoutSpec(requestedLayout, isSafeFloor);
  const layout = isSafeFloor ? 'I' : spec.layout;

  const defaultObj = DEFAULT_OBJECTIVES[floorNum] || { needKey: true, needBreaker: true, needKeypad: false };
  const objectives = isSafeFloor
    ? { needKey: false, needBreaker: false, needKeypad: false }
    : {
        needKey: Boolean(floorCfg?.objectives?.needKey ?? defaultObj.needKey),
        needBreaker: Boolean(floorCfg?.objectives?.needBreaker ?? defaultObj.needBreaker),
        needKeypad: Boolean(floorCfg?.objectives?.needKeypad ?? defaultObj.needKeypad),
      };

  const noteId =
    floorCfg?.noteId !== undefined
      ? floorCfg.noteId
      : DEFAULT_NOTE_FLOORS.has(floorNum)
      ? `note_${floorNum}f`
      : null;

  const group = new THREE.Group();
  scene.add(group);

  const tex = createZoneTextures(zone, isSafeFloor);
  const wallMat = new THREE.MeshStandardMaterial({ map: tex.wallTex, roughness: 0.94, metalness: 0.04 });
  const floorMat = new THREE.MeshStandardMaterial({ map: tex.floorTex, roughness: 0.88, metalness: 0.08 });
  const ceilMat = new THREE.MeshStandardMaterial({ map: tex.ceilTex, roughness: 0.96 });
  const doorMat = new THREE.MeshStandardMaterial({ map: tex.steelDoor, roughness: 0.72, metalness: 0.25 });

  const colliders = []; // { minX, maxX, minZ, maxZ }

  function addBox(x, y, z, sx, sy, sz, mat, solid = true) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), mat);
    m.position.set(x, y, z);
    group.add(m);
    if (solid) {
      colliders.push({
        minX: x - sx / 2,
        maxX: x + sx / 2,
        minZ: z - sz / 2,
        maxZ: z + sz / 2,
      });
    }
    return m;
  }

  // 1. 보행 가능 셀 집합 구성
  const cellSet = new Set();
  const keyOf = (gx, gz) => `${gx},${gz}`;
  const hasCell = (gx, gz) => cellSet.has(keyOf(gx, gz));

  for (const [gx, gz] of spec.corridor) cellSet.add(keyOf(gx, gz));
  for (const a of spec.alcoves) cellSet.add(keyOf(a.gx, a.gz));

  // 2. 바닥, 천장, 벽, 코너 필러 생성 (보행 셀 내부 침범 0mm 보장)
  const cornerAdded = new Set();
  const wallGeoNS = new THREE.BoxGeometry(CELL, H, WALL_T);
  const wallGeoEW = new THREE.BoxGeometry(WALL_T, H, CELL);
  const cornerGeo = new THREE.BoxGeometry(WALL_T, H, WALL_T);
  const slabGeo = new THREE.BoxGeometry(CELL, 0.1, CELL);

  function addSolidMesh(geo, x, y, z, sx, sy, sz, mat) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    group.add(m);
    colliders.push({
      minX: x - sx / 2,
      maxX: x + sx / 2,
      minZ: z - sz / 2,
      maxZ: z + sz / 2,
    });
    return m;
  }

  for (const k of cellSet) {
    const [gx, gz] = k.split(',').map(Number);
    const { x: cx, z: cz } = cellCenter(gx, gz);

    // 바닥 & 천장
    const fl = new THREE.Mesh(slabGeo, floorMat);
    fl.position.set(cx, -0.05, cz);
    group.add(fl);
    const ce = new THREE.Mesh(slabGeo, ceilMat);
    ce.position.set(cx, H + 0.05, cz);
    group.add(ce);

    // 4면 벽 확인
    const emptyN = !hasCell(gx, gz - 1);
    const emptyS = !hasCell(gx, gz + 1);
    const emptyW = !hasCell(gx - 1, gz);
    const emptyE = !hasCell(gx + 1, gz);

    if (emptyN) addSolidMesh(wallGeoNS, cx, H / 2, cz - HALF - WALL_T / 2, CELL, H, WALL_T, wallMat);
    if (emptyS) addSolidMesh(wallGeoNS, cx, H / 2, cz + HALF + WALL_T / 2, CELL, H, WALL_T, wallMat);
    if (emptyW) addSolidMesh(wallGeoEW, cx - HALF - WALL_T / 2, H / 2, cz, WALL_T, H, CELL, wallMat);
    if (emptyE) addSolidMesh(wallGeoEW, cx + HALF + WALL_T / 2, H / 2, cz, WALL_T, H, CELL, wallMat);

    // 대각선 빈 셀 코너 틈 밀봉 필러 (보행 셀 외부에만 배치)
    const diags = [
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ];
    for (const [dx, dz] of diags) {
      if (!hasCell(gx + dx, gz + dz)) {
        const px = cx + dx * (HALF + WALL_T / 2);
        const pz = cz + dz * (HALF + WALL_T / 2);
        const ck = `${px.toFixed(2)},${pz.toFixed(2)}`;
        if (!cornerAdded.has(ck)) {
          cornerAdded.add(ck);
          addSolidMesh(cornerGeo, px, H / 2, pz, WALL_T, H, WALL_T, wallMat);
        }
      }
    }
  }

  // 3. 은신처(alcoves) AABB 목록
  const alcoves = spec.alcoves.map((a) => {
    const { x: cx, z: cz } = cellCenter(a.gx, a.gz);
    return {
      id: a.id,
      minX: cx - HALF,
      maxX: cx + HALF,
      minZ: cz - HALF,
      maxZ: cz + HALF,
      gx: a.gx,
      gz: a.gz,
      openDir: a.openDir,
    };
  });

  // 4. 호수 현관문 및 구역별 환경 소품 배치
  let elevDisplayMat = null;
  let safeLampLight = null;
  let dawnLight = null;

  // 벽면에 문/표지판 부착 헬퍼
  function placeDoorOnWall(gx, gz, dir, label) {
    const a = wallAnchor(gx, gz, dir, 0.04, 1.075);
    const door = new THREE.Mesh(new THREE.BoxGeometry(0.98, 2.15, 0.08), doorMat);
    door.position.set(a.x, a.y, a.z);
    door.rotation.y = a.ry;
    group.add(door);

    const p = wallAnchor(gx, gz, dir, 0.095, 1.88);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.14),
      new THREE.MeshBasicMaterial({ map: tex.makeUnitPlate(label) })
    );
    plate.position.set(p.x, p.y, p.z);
    plate.rotation.y = p.ry;
    group.add(plate);
  }

  const exitKey = keyOf(spec.exit.gx, spec.exit.gz);
  const usedWalls = new Set([`${spec.exit.gx},${spec.exit.gz},${spec.exit.dir}`]);
  const markWall = (gx, gz, dir) => usedWalls.add(`${gx},${gz},${dir}`);
  const isWallFree = (gx, gz, dir) => {
    if (usedWalls.has(`${gx},${gz},${dir}`)) return false;
    if (dir === 'N') return !hasCell(gx, gz - 1);
    if (dir === 'S') return !hasCell(gx, gz + 1);
    if (dir === 'W') return !hasCell(gx - 1, gz);
    return !hasCell(gx + 1, gz);
  };

  // 단서/쪽지 벽면 미리 예약 (문과 겹치지 않게)
  const reservedClueAnchors = [];
  if (objectives.needKeypad) {
    for (const ca of spec.clueAnchors) {
      if (isWallFree(ca.gx, ca.gz, ca.dir)) {
        reservedClueAnchors.push(ca);
        markWall(ca.gx, ca.gz, ca.dir);
      }
    }
  }
  let reservedNoteAnchor = null;
  if (noteId && spec.noteAnchor && isWallFree(spec.noteAnchor.gx, spec.noteAnchor.gz, spec.noteAnchor.dir)) {
    reservedNoteAnchor = spec.noteAnchor;
    markWall(spec.noteAnchor.gx, spec.noteAnchor.gz, spec.noteAnchor.dir);
  }

  // 복도 벽에 아파트 호수/사무실/기계실 문 배치
  let unitNum = 1;
  const noteUnitLabel = isSafeFloor ? '5층 관리실' : `${floorNum}0${Math.min(7, Math.max(1, 4))}호`;
  if (!isSafeFloor) {
    for (let i = 0; i < spec.corridor.length; i++) {
      const [gx, gz] = spec.corridor[i];
      if (keyOf(gx, gz) === exitKey && i > 0) continue;
      const dirs = ['W', 'E', 'N', 'S'];
      for (const dir of dirs) {
        if (!isWallFree(gx, gz, dir)) continue;
        // 스폰 뒤쪽 남쪽 벽은 비워둠
        if (gx === 0 && gz === 0 && dir === 'S') continue;
        if (unitNum <= 7 && (i % 2 === 0 || dir === 'W')) {
          const label =
            zone === 'upper'
              ? `${floorNum}0${unitNum}호`
              : zone === 'mid'
              ? unitNum % 2 === 0
                ? `${floorNum}층 세탁실`
                : `${floorNum}0${unitNum}호`
              : unitNum % 2 === 0
              ? `기계실 ${floorNum}0${unitNum}`
              : `보일러 ${unitNum}`;
          placeDoorOnWall(gx, gz, dir, label);
          markWall(gx, gz, dir);
          unitNum++;
          break;
        }
      }
    }
  }

  // 구역별 환경 소품
  if (isSafeFloor) {
    // 5층 관리실 안전 쉼터: 따뜻한 책상, 스탠드, CRT 모니터, 의자, 게시판, 캐비닛
    const deskCenter = cellCenter(-1, -2);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4b32, roughness: 0.75, metalness: 0.08 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x3b4042, roughness: 0.65, metalness: 0.35 });
    // 책상 (벽 쪽으로 붙여 넓은 보행 공간 확보)
    addBox(deskCenter.x - 0.75, 0.4, deskCenter.z - 1.1, 1.45, 0.8, 0.72, woodMat, true);
    // 의자
    addBox(deskCenter.x - 0.75, 0.25, deskCenter.z - 0.25, 0.46, 0.5, 0.46, metalMat, false);
    // CRT 모니터 (은은한 녹색 대기 화면)
    addBox(deskCenter.x - 1.05, 0.98, deskCenter.z - 1.2, 0.42, 0.36, 0.36, metalMat, false);
    const crtScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.24),
      new THREE.MeshBasicMaterial({ color: 0x3c7d52 })
    );
    crtScreen.position.set(deskCenter.x - 1.05, 0.99, deskCenter.z - 1.01);
    group.add(crtScreen);
    // 따뜻한 백열등 책상 스탠드
    const lampShade = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 0.16, 8),
      new THREE.MeshBasicMaterial({ color: 0xffe0a3 })
    );
    lampShade.position.set(deskCenter.x - 0.35, 1.12, deskCenter.z - 1.1);
    group.add(lampShade);
    addBox(deskCenter.x - 0.35, 0.94, deskCenter.z - 1.1, 0.05, 0.3, 0.05, metalMat, false);
    safeLampLight = new THREE.PointLight(0xffbe66, 2.2, 9.5, 1.6);
    safeLampLight.position.set(deskCenter.x - 0.35, 1.18, deskCenter.z - 0.95);
    group.add(safeLampLight);

    // 동쪽 벽 철제 캐비닛 & 게시판
    const eastRoom = cellCenter(1, -2);
    addBox(eastRoom.x + 1.28, 0.95, eastRoom.z - 0.4, 0.55, 1.9, 1.1, metalMat, true);
    const bb = wallAnchor(1, -3, 'E', 0.05, 1.48);
    const bulletin = new THREE.Mesh(
      new THREE.PlaneGeometry(1.3, 0.82),
      new THREE.MeshBasicMaterial({ map: tex.bulletinTex })
    );
    bulletin.position.set(bb.x, bb.y, bb.z);
    bulletin.rotation.y = bb.ry;
    group.add(bulletin);

    // 5층 관리실 현판
    const signA = wallAnchor(0, -1, 'W', 0.06, 1.9);
    const officePlate = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.22),
      new THREE.MeshBasicMaterial({ map: tex.makeUnitPlate('5층 관리실') })
    );
    officePlate.position.set(signA.x, signA.y, signA.z);
    officePlate.rotation.y = signA.ry;
    group.add(officePlate);
  } else if (zone === 'upper') {
    // 상층 (10~8F): 고장난 엘리베이터 (alcove 0), 우편함 (alcove 1), 빨간 소화전, 젖은 발자국
    if (alcoves[0]) {
      const a0 = alcoves[0];
      const backDir = oppositeDir(a0.openDir);
      const ea = wallAnchor(a0.gx, a0.gz, backDir, 0.06, 1.15);
      const elevMat = new THREE.MeshStandardMaterial({ color: 0x454c4f, roughness: 0.55, metalness: 0.45 });
      const elevDoor = new THREE.Mesh(new THREE.BoxGeometry(1.45, 2.3, 0.1), elevMat);
      elevDoor.position.set(ea.x, ea.y, ea.z);
      elevDoor.rotation.y = ea.ry;
      group.add(elevDoor);

      const da = wallAnchor(a0.gx, a0.gz, backDir, 0.08, 2.48);
      elevDisplayMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
      const elevDisp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.06), elevDisplayMat);
      elevDisp.position.set(da.x, da.y, da.z);
      elevDisp.rotation.y = da.ry;
      group.add(elevDisp);
    }
    if (alcoves[1]) {
      const a1 = alcoves[1];
      const backDir = oppositeDir(a1.openDir);
      const ma = wallAnchor(a1.gx, a1.gz, backDir, 0.22, 1.2);
      const mailMat = new THREE.MeshStandardMaterial({ color: 0x3b4248, roughness: 0.7, metalness: 0.35 });
      const isNS = backDir === 'N' || backDir === 'S';
      addBox(ma.x, ma.y, ma.z, isNS ? 1.5 : 0.34, 1.15, isNS ? 0.34 : 1.5, mailMat, true);
    }
    // 빨간 소화전 함
    const hydCell = spec.corridor[Math.min(5, spec.corridor.length - 1)];
    for (const dir of ['E', 'W', 'N', 'S']) {
      if (isWallFree(hydCell[0], hydCell[1], dir)) {
        const ha = wallAnchor(hydCell[0], hydCell[1], dir, 0.09, 1.1);
        const hydMat = new THREE.MeshStandardMaterial({ color: 0x7c1c1c, roughness: 0.65, metalness: 0.2 });
        const hyd = new THREE.Mesh(new THREE.BoxGeometry(0.66, 1.12, 0.16), hydMat);
        hyd.position.set(ha.x, ha.y, ha.z);
        hyd.rotation.y = ha.ry;
        group.add(hyd);
        markWall(hydCell[0], hydCell[1], dir);
        break;
      }
    }
    // 환경 흔적: 어두운 젖은 발자국
    const printMat = new THREE.MeshBasicMaterial({ color: 0x0d1012, transparent: true, opacity: 0.7 });
    for (let i = 0; i < 6; i++) {
      const fp = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 0.28), printMat);
      fp.rotation.x = -Math.PI / 2;
      fp.position.set(i % 2 === 0 ? -0.22 : 0.12, 0.008, -7.5 - i * 0.95);
      group.add(fp);
    }
  } else if (zone === 'mid') {
    // 중층 (7~4F): 세탁기, 철제 캐비닛, 공고 게시판
    const washerMat = new THREE.MeshStandardMaterial({ map: tex.washerTex, roughness: 0.6, metalness: 0.3 });
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x565a52, roughness: 0.68, metalness: 0.32 });
    if (alcoves[0]) {
      const a0 = alcoves[0];
      const backDir = oppositeDir(a0.openDir);
      const wa = wallAnchor(a0.gx, a0.gz, backDir, 0.4, 0.48);
      const isNS = backDir === 'N' || backDir === 'S';
      addBox(wa.x - (isNS ? 0.42 : 0), 0.48, wa.z - (isNS ? 0 : 0.42), 0.72, 0.96, 0.72, washerMat, true);
      addBox(wa.x + (isNS ? 0.42 : 0), 0.48, wa.z + (isNS ? 0 : 0.42), 0.72, 0.96, 0.72, washerMat, true);
    }
    if (alcoves[1]) {
      const a1 = alcoves[1];
      const backDir = oppositeDir(a1.openDir);
      const ca = wallAnchor(a1.gx, a1.gz, backDir, 0.32, 0.95);
      const isNS = backDir === 'N' || backDir === 'S';
      addBox(ca.x, 0.95, ca.z, isNS ? 1.3 : 0.56, 1.9, isNS ? 0.56 : 1.3, cabMat, true);
    }
    // 복도 게시판
    const bbCell = spec.corridor[Math.min(3, spec.corridor.length - 1)];
    for (const dir of ['E', 'W', 'N', 'S']) {
      if (isWallFree(bbCell[0], bbCell[1], dir)) {
        const ba = wallAnchor(bbCell[0], bbCell[1], dir, 0.05, 1.48);
        const bb = new THREE.Mesh(
          new THREE.PlaneGeometry(1.2, 0.75),
          new THREE.MeshBasicMaterial({ map: tex.bulletinTex })
        );
        bb.position.set(ba.x, ba.y, ba.z);
        bb.rotation.y = ba.ry;
        group.add(bb);
        markWall(bbCell[0], bbCell[1], dir);
        break;
      }
    }
  } else {
    // 하층 (3~1F): 천장 노출 파이프, 보일러 탱크 (alcove), 주차장 경고 기둥 필라스터
    const pipeMat = new THREE.MeshStandardMaterial({ color: 0x4b423c, roughness: 0.65, metalness: 0.55 });
    const pipeGeoZ = new THREE.CylinderGeometry(0.06, 0.06, CELL, 6);
    pipeGeoZ.rotateX(Math.PI / 2);
    const pipeGeoX = new THREE.CylinderGeometry(0.06, 0.06, CELL, 6);
    pipeGeoX.rotateZ(Math.PI / 2);

    for (const [gx, gz] of spec.corridor) {
      const { x: cx, z: cz } = cellCenter(gx, gz);
      const alongZ = hasCell(gx, gz - 1) || hasCell(gx, gz + 1);
      const alongX = hasCell(gx - 1, gz) || hasCell(gx + 1, gz);
      if (alongZ) {
        const p1 = new THREE.Mesh(pipeGeoZ, pipeMat);
        p1.position.set(cx - 1.1, H - 0.16, cz);
        const p2 = new THREE.Mesh(pipeGeoZ, pipeMat);
        p2.position.set(cx + 1.1, H - 0.22, cz);
        group.add(p1, p2);
      }
      if (alongX) {
        const p3 = new THREE.Mesh(pipeGeoX, pipeMat);
        p3.position.set(cx, H - 0.16, cz - 1.1);
        group.add(p3);
      }
    }

    // 보일러 탱크 유닛 (alcove 0)
    const boilerMat = new THREE.MeshStandardMaterial({ color: 0x3b4448, roughness: 0.55, metalness: 0.5 });
    if (alcoves[0]) {
      const a0 = alcoves[0];
      const backDir = oppositeDir(a0.openDir);
      const ba = wallAnchor(a0.gx, a0.gz, backDir, 0.52, 1.05);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 2.05, 10), boilerMat);
      tank.position.set(ba.x, 1.02, ba.z);
      group.add(tank);
      colliders.push({
        minX: ba.x - 0.46,
        maxX: ba.x + 0.46,
        minZ: ba.z - 0.46,
        maxZ: ba.z + 0.46,
      });
    }

    // 지하주차장 스타일 경고 띠 기둥 (복도 중앙을 막지 않도록 벽면 밀착 필라스터)
    const pillarMat = new THREE.MeshStandardMaterial({ map: tex.hazardTex, roughness: 0.85 });
    for (let i = 2; i < spec.corridor.length - 1; i += 2) {
      const [gx, gz] = spec.corridor[i];
      for (const dir of ['W', 'E']) {
        if (!hasCell(gx + (dir === 'W' ? -1 : 1), gz)) {
          const pa = wallAnchor(gx, gz, dir, 0.12, H / 2);
          addBox(pa.x, H / 2, pa.z, 0.24, H, 0.44, pillarMat, false);
          break;
        }
      }
    }
  }

  // 5. 출구 (비상계단 문 OR 1층 현관 자동문 + 여명 빛)
  const exitA = wallAnchor(spec.exit.gx, spec.exit.gz, spec.exit.dir, 0.08, 1.15);
  let exitDoor;
  if (floorNum === 1) {
    // 1층 현관 자동문 (유리문 + 알루미늄 프레임 + 바깥 여명 빛)
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x626c75, roughness: 0.4, metalness: 0.65 });
    const glassMat = new THREE.MeshBasicMaterial({ color: 0xb9d6f4, transparent: true, opacity: 0.55 });
    const dawnMat = new THREE.MeshBasicMaterial({ color: 0xdcebff });

    const exitGroup = new THREE.Group();
    exitGroup.position.set(exitA.x, 1.22, exitA.z);
    exitGroup.rotation.y = exitA.ry;

    // 바깥 여명 하늘 배경판
    const dawnPane = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.35), dawnMat);
    dawnPane.position.set(0, 0, -0.04);
    exitGroup.add(dawnPane);

    // 유리 자동문 좌/우 패널
    const glassL = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.25), glassMat);
    glassL.position.set(-0.52, 0, 0.02);
    const glassR = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 2.25), glassMat);
    glassR.position.set(0.52, 0, 0.02);
    exitGroup.add(glassL, glassR);

    // 금속 프레임
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.12, 0.1), frameMat);
    frameTop.position.set(0, 1.16, 0.03);
    const frameMid = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.32, 0.08), frameMat);
    frameMid.position.set(0, 0, 0.04);
    const frameL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.32, 0.1), frameMat);
    frameL.position.set(-1.1, 0, 0.03);
    const frameR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.32, 0.1), frameMat);
    frameR.position.set(1.1, 0, 0.03);
    exitGroup.add(frameTop, frameMid, frameL, frameR);

    group.add(exitGroup);
    exitDoor = exitGroup;

    const signA = wallAnchor(spec.exit.gx, spec.exit.gz, spec.exit.dir, 0.1, 2.58);
    const exitSignMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.28),
      new THREE.MeshBasicMaterial({ map: tex.makeExitSign('1층 현관 EXIT', '#18344c', '#b7dcff', '#eef7ff') })
    );
    exitSignMesh.position.set(signA.x, signA.y, signA.z);
    exitSignMesh.rotation.y = signA.ry;
    group.add(exitSignMesh);

    const glowA = wallAnchor(spec.exit.gx, spec.exit.gz, spec.exit.dir, 0.85, 1.85);
    dawnLight = new THREE.PointLight(0xcfdff5, 2.4, 14, 1.35);
    dawnLight.position.set(glowA.x, glowA.y, glowA.z);
    group.add(dawnLight);
  } else {
    const exitDoorMat = new THREE.MeshStandardMaterial({
      color: isSafeFloor ? 0x465445 : 0x34463d,
      roughness: 0.6,
      metalness: 0.3,
    });
    exitDoor = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.3, 0.12), exitDoorMat);
    exitDoor.position.set(exitA.x, exitA.y, exitA.z);
    exitDoor.rotation.y = exitA.ry;
    group.add(exitDoor);

    const signA = wallAnchor(spec.exit.gx, spec.exit.gz, spec.exit.dir, 0.1, 2.52);
    const exitSignMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.28),
      new THREE.MeshBasicMaterial({ map: tex.makeExitSign('비상구 EXIT') })
    );
    exitSignMesh.position.set(signA.x, signA.y, signA.z);
    exitSignMesh.rotation.y = signA.ry;
    group.add(exitSignMesh);

    const glowA = wallAnchor(spec.exit.gx, spec.exit.gz, spec.exit.dir, 0.65, 2.42);
    const exitGlow = new THREE.PointLight(0x36ff88, 1.15, 6.8, 1.8);
    exitGlow.position.set(glowA.x, glowA.y, glowA.z);
    group.add(exitGlow);
  }

  // 도어락 키패드 패널 (needKeypad 층일 때 출구 문 옆에 부착)
  let keypadLedMat = null;
  if (objectives.needKeypad) {
    const kpA = wallAnchor(spec.exit.gx, spec.exit.gz, spec.exit.dir, 0.1, 1.38);
    // 문 오른쪽으로 살짝 이동 (벽 접선 방향)
    const tx = kpA.nz;
    const tz = -kpA.nx;
    const kpBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.32, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x22262b, roughness: 0.5, metalness: 0.4 })
    );
    kpBox.position.set(kpA.x + tx * 0.85, kpA.y, kpA.z + tz * 0.85);
    kpBox.rotation.y = kpA.ry;
    group.add(kpBox);

    keypadLedMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const kpLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.09), keypadLedMat);
    kpLed.position.set(kpA.x + tx * 0.85, kpA.y + 0.1, kpA.z + tz * 0.85);
    kpLed.rotation.y = kpA.ry;
    group.add(kpLed);
  }

  // 6. 복도 천장 센서등
  const sensorLights = [];
  const lightPreset = isSafeFloor
    ? { color: 0xffc97a, fixture: 0xffe2ad, dimFixture: 0x9c7640, intensity: 1.85, dist: 11.5 }
    : zone === 'upper'
    ? { color: 0xcde0d8, fixture: 0xcbe0d6, dimFixture: 0x6c7974, intensity: 1.65, dist: 10.5 }
    : zone === 'mid'
    ? { color: 0xe8dfa8, fixture: 0xefe7bc, dimFixture: 0x7c7658, intensity: 1.55, dist: 10.5 }
    : { color: 0xd98a7c, fixture: 0xe08d7e, dimFixture: 0x5c2b26, intensity: 1.35, dist: 9.8 };

  for (let i = 0; i < spec.lightCells.length; i++) {
    const [gx, gz] = spec.lightCells[i];
    const { x: lx, z: lz } = cellCenter(gx, gz);
    const isEmergencyRed = !isSafeFloor && zone === 'lower' && i % 2 === 1;
    const baseHex = isEmergencyRed ? 0xff4030 : lightPreset.color;
    const baseFixHex = isEmergencyRed ? 0xff4e3d : lightPreset.fixture;
    const baseInt = isEmergencyRed ? 1.15 : lightPreset.intensity;

    const fixtureMat = new THREE.MeshBasicMaterial({ color: baseFixHex });
    const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.22), fixtureMat);
    fixture.position.set(lx, H - 0.03, lz);
    group.add(fixture);

    const pt = new THREE.PointLight(baseHex, baseInt, lightPreset.dist, 1.8);
    pt.position.set(lx, H - 0.2, lz);
    group.add(pt);

    sensorLights.push({
      x: lx,
      z: lz,
      light: pt,
      fixtureMat,
      baseIntensity: baseInt,
      baseColorHex: baseHex,
      baseFixtureHex: baseFixHex,
      dimFixtureHex: isEmergencyRed ? 0x52120e : lightPreset.dimFixture,
      isEmergencyRed,
      flickerSeed: Math.random() * 100,
    });
  }

  // 7. 상호작용 오브젝트 (열쇠 / 두꺼비집 / 키패드 단서 2개 / 기억 쪽지 / 5F 관리실 선택 / 출구)
  const interactables = [];
  let keyGroup = null;
  let keyHintLocation = null;

  // (A) 비상계단 열쇠 (needKey)
  if (objectives.needKey) {
    const keyCandidates = [];
    if (alcoves[0]) {
      const c = cellCenter(alcoves[0].gx, alcoves[0].gz);
      keyCandidates.push({
        pos: new THREE.Vector3(c.x, 0.55, c.z),
        label: zone === 'upper' ? '엘리베이터 홀 바닥' : zone === 'mid' ? '세탁실 틈 바닥' : '보일러실 앞 바닥',
      });
    }
    if (alcoves[1]) {
      const c = cellCenter(alcoves[1].gx, alcoves[1].gz);
      keyCandidates.push({
        pos: new THREE.Vector3(c.x, 0.55, c.z),
        label: zone === 'upper' ? '우편함 틈' : zone === 'mid' ? '캐비닛 앞' : '두 번째 설비 틈',
      });
    }
    const farCell = spec.corridor[Math.max(2, spec.corridor.length - 2)];
    const fc = cellCenter(farCell[0], farCell[1]);
    keyCandidates.push({
      pos: new THREE.Vector3(fc.x, 0.35, fc.z),
      label: `${floorNum}층 복도 안쪽 바닥`,
    });

    const chosenKey = keyCandidates[(Math.random() * keyCandidates.length) | 0];
    keyHintLocation = chosenKey.label;

    keyGroup = new THREE.Group();
    keyGroup.position.copy(chosenKey.pos);
    const keyMat = new THREE.MeshStandardMaterial({
      color: 0xffd470,
      emissive: 0x553b08,
      roughness: 0.35,
      metalness: 0.7,
    });
    const keyHead = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 6, 10), keyMat);
    const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.025, 0.016), keyMat);
    keyBlade.position.x = 0.09;
    keyGroup.add(keyHead, keyBlade);
    const keyGlow = new THREE.PointLight(0xffd470, 0.7, 2.8, 2);
    keyGroup.add(keyGlow);
    group.add(keyGroup);

    interactables.push({
      id: 'key',
      kind: 'key',
      pos: chosenKey.pos.clone(),
      radius: 1.95,
      active: true,
      mesh: keyGroup,
      hintLabel: chosenKey.label,
      prompt: () => '[E] 비상계단 열쇠 줍기',
    });
  }

  // (B) 두꺼비집 차단기 (needBreaker)
  if (objectives.needBreaker) {
    const bAlcove = alcoves[2] || alcoves[alcoves.length - 1];
    const bGx = bAlcove ? bAlcove.gx : spec.corridor[Math.floor(spec.corridor.length * 0.65)][0];
    const bGz = bAlcove ? bAlcove.gz : spec.corridor[Math.floor(spec.corridor.length * 0.65)][1];
    const bDir = bAlcove ? oppositeDir(bAlcove.openDir) : 'E';

    const ba = wallAnchor(bGx, bGz, bDir, 0.1, 1.45);
    const breakerBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.56, 0.16),
      new THREE.MeshStandardMaterial({ color: 0x383e42, roughness: 0.7 })
    );
    breakerBox.position.set(ba.x, ba.y, ba.z);
    breakerBox.rotation.y = ba.ry;
    group.add(breakerBox);

    const la = wallAnchor(bGx, bGz, bDir, 0.19, 1.56);
    const breakerLedMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
    const breakerLed = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.06), breakerLedMat);
    breakerLed.position.set(la.x, la.y, la.z);
    breakerLed.rotation.y = la.ry;
    group.add(breakerLed);

    const ga = wallAnchor(bGx, bGz, bDir, 0.48, 1.55);
    const breakerGlow = new THREE.PointLight(0xff3b30, 0.8, 4.0, 2);
    breakerGlow.position.set(ga.x, ga.y, ga.z);
    group.add(breakerGlow);

    interactables.push({
      id: 'breaker',
      kind: 'breaker',
      pos: new THREE.Vector3(ga.x, 1.4, ga.z),
      radius: 2.05,
      active: true,
      mesh: breakerBox,
      ledMat: breakerLedMat,
      glow: breakerGlow,
      prompt: () => '[E] 두꺼비집 차단기 올리기',
    });
  }

  // (C) 4자리 비밀번호 단서 보드 2개 (needKeypad)
  const keypadCode = objectives.needKeypad ? generateKeypadCode() : null;
  if (objectives.needKeypad && keypadCode) {
    const firstTwo = keypadCode.slice(0, 2);
    const lastTwo = keypadCode.slice(2, 4);

    // 폴백 앵커 보장
    const clueList = [
      {
        id: 'clue_1',
        part: 1,
        digits: firstTwo,
        header: '관리사무소 공고',
        label: '앞 두 자리',
        title: '벽면 공고문',
        bg: '#dcd4bc',
        anchor: reservedClueAnchors[0] || { gx: spec.corridor[2][0], gz: spec.corridor[2][1], dir: 'W' },
      },
      {
        id: 'clue_2',
        part: 2,
        digits: lastTwo,
        header: '우편함 메모',
        label: '뒤 두 자리',
        title: '벽면 달력 메모',
        bg: '#d4dce2',
        anchor: reservedClueAnchors[1] || { gx: spec.corridor[Math.min(5, spec.corridor.length - 1)][0], gz: spec.corridor[Math.min(5, spec.corridor.length - 1)][1], dir: 'E' },
      },
    ];

    for (const c of clueList) {
      const ca = wallAnchor(c.anchor.gx, c.anchor.gz, c.anchor.dir, 0.06, 1.42);
      const boardMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(0.62, 0.44),
        new THREE.MeshBasicMaterial({ map: tex.makeClueTex(c.header, `${c.label}:`, c.digits, c.bg) })
      );
      boardMesh.position.set(ca.x, ca.y, ca.z);
      boardMesh.rotation.y = ca.ry;
      group.add(boardMesh);

      const ia = wallAnchor(c.anchor.gx, c.anchor.gz, c.anchor.dir, 0.45, 1.4);
      interactables.push({
        id: c.id,
        kind: 'clue',
        part: c.part,
        digits: c.digits,
        label: c.label,
        title: c.title,
        text: `${c.title} — 도어락 ${c.label}: ${c.digits}`,
        pos: new THREE.Vector3(ia.x, ia.y, ia.z),
        radius: 2.1,
        active: true,
        mesh: boardMesh,
        prompt: () => `[E] ${c.title} 확인하기 (${c.label})`,
      });
    }
  }

  // (D) 기억 쪽지 (noteId가 지정된 층: 기본 10, 8, 6, 5, 2층)
  if (noteId) {
    const na = reservedNoteAnchor
      ? wallAnchor(reservedNoteAnchor.gx, reservedNoteAnchor.gz, reservedNoteAnchor.dir, 0.06, 1.24)
      : wallAnchor(spec.corridor[2][0], spec.corridor[2][1], 'W', 0.06, 1.24);
    const noteMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, 0.32),
      new THREE.MeshBasicMaterial({ color: 0xece3c8, side: THREE.DoubleSide })
    );
    noteMesh.position.set(na.x, na.y, na.z);
    noteMesh.rotation.y = na.ry;
    noteMesh.rotation.z = -0.08;
    group.add(noteMesh);

    const nia = reservedNoteAnchor
      ? wallAnchor(reservedNoteAnchor.gx, reservedNoteAnchor.gz, reservedNoteAnchor.dir, 0.42, 1.24)
      : wallAnchor(spec.corridor[2][0], spec.corridor[2][1], 'W', 0.42, 1.24);
    interactables.push({
      id: noteId,
      kind: 'note',
      pos: new THREE.Vector3(nia.x, nia.y, nia.z),
      radius: 2.0,
      active: true,
      mesh: noteMesh,
      prompt: () =>
        isSafeFloor
          ? '[E] 5층 관리실 기억 쪽지 읽기'
          : `[E] ${noteUnitLabel} 앞 기억 쪽지 읽기`,
    });
  }

  // (E) 5층 관리실 안전 쉼터 선택지 (safe_choice)
  if (isSafeFloor) {
    const deskCenter = cellCenter(-1, -2);
    interactables.push({
      id: 'safe_choice',
      kind: 'safe_choice',
      pos: new THREE.Vector3(deskCenter.x - 0.5, 1.1, deskCenter.z - 0.2),
      radius: 2.3,
      active: true,
      mesh: null,
      prompt: () => '[E] 5층 관리실 책상 살펴보기 (휴식 선택)',
    });
  }

  // (F) 출구 (exit)
  const exitInteractA = wallAnchor(spec.exit.gx, spec.exit.gz, spec.exit.dir, 0.55, 1.2);
  interactables.push({
    id: 'exit',
    kind: 'exit',
    pos: new THREE.Vector3(exitInteractA.x, exitInteractA.y, exitInteractA.z),
    radius: 2.25,
    active: true,
    mesh: exitDoor,
    keypadLedMat,
    prompt: (st = {}) => {
      if (isSafeFloor) return '[E] 비상계단 문 열고 4층으로 내려가기';
      const keyOk = !objectives.needKey || Boolean(st.hasKey);
      const breakerOk = !objectives.needBreaker || Boolean(st.breakerOn);
      const keypadOk = !objectives.needKeypad || Boolean(st.keypadUnlocked);

      if (keyOk && breakerOk && keypadOk) {
        return floorNum === 1
          ? '[E] 1층 현관 자동문을 열고 밖으로 나가기'
          : `[E] 비상계단 문 열고 ${floorNum - 1}층으로 내려가기`;
      }
      if (keyOk && breakerOk && !keypadOk) {
        return '[E] 도어락 비밀번호 입력하기';
      }
      const missing = [];
      if (!keyOk) missing.push('열쇠');
      if (!breakerOk) missing.push('두꺼비집 전원');
      if (!keypadOk) missing.push('도어락 비밀번호');
      return `잠김 — ${missing.join(' · ')} 필요`;
    },
  });

  // 8. 몬스터 순찰 웨이포인트 (복도 중심선 THREE.Vector3[])
  const patrolWaypoints = spec.patrolCells.map(([gx, gz]) => {
    const { x, z } = cellCenter(gx, gz);
    return new THREE.Vector3(x, 0, z);
  });

  // 9. 조명 업데이트 (레거시 시그니처 + 신규 opts 객체 모두 지원)
  function updateLights(time, optsOrRedPos, legacyBreakerPulse = 0) {
    let redlightPos = null;
    let janitorPos = null;
    let breakerPulse = legacyBreakerPulse;

    if (
      optsOrRedPos &&
      typeof optsOrRedPos === 'object' &&
      !optsOrRedPos.isVector3 &&
      ('redlightPos' in optsOrRedPos || 'janitorPos' in optsOrRedPos || 'breakerPulse' in optsOrRedPos)
    ) {
      redlightPos = optsOrRedPos.redlightPos ?? null;
      janitorPos = optsOrRedPos.janitorPos ?? null;
      breakerPulse = optsOrRedPos.breakerPulse ?? 0;
    } else {
      redlightPos = optsOrRedPos ?? null;
    }

    let nearRedAlert = false;

    for (const s of sensorLights) {
      const distRed = redlightPos ? Math.hypot(redlightPos.x - s.x, redlightPos.z - s.z) : 999;
      const distJanitor = janitorPos ? Math.hypot(janitorPos.x - s.x, janitorPos.z - s.z) : 999;
      const redFactor = Math.max(0, 1 - distRed / 6.5);
      const flick = Math.sin(time * 13 + s.flickerSeed) * Math.sin(time * 29 + s.flickerSeed * 0.7);

      if (breakerPulse > 0) {
        const on = Math.sin(time * 42) > 0;
        s.light.intensity = on ? 1.55 : 0.08;
        s.light.color.setHex(0xd8f0e4);
        s.fixtureMat.color.setHex(on ? 0xeafff2 : 0x202624);
      } else if (distJanitor < 6.8) {
        // 관리인(Janitor) 접근 시 센서등이 순차적으로 소등(블랙아웃)
        if (distJanitor < 5.0) {
          s.light.intensity = 0.04;
          s.light.color.setHex(s.baseColorHex);
          s.fixtureMat.color.setHex(0x141618);
        } else {
          const sputter = flick > 0.35;
          s.light.intensity = sputter ? 0.4 : 0.04;
          s.light.color.setHex(s.baseColorHex);
          s.fixtureMat.color.setHex(sputter ? s.dimFixtureHex : 0x141618);
        }
      } else if (redFactor > 0.15) {
        // 적등의 이웃 접근 시 센서등이 붉게 점멸 (무음 핵심 시각 단서)
        const pulse = 0.45 + 0.55 * (flick > -0.25 ? 1 : 0.15);
        s.light.color.setRGB(1.0, 0.12 * (1 - redFactor), 0.12 * (1 - redFactor));
        s.light.intensity = (0.7 + redFactor * 1.4) * pulse;
        s.fixtureMat.color.setHex(pulse > 0.5 ? 0xff2d2d : 0x450909);
        if (redFactor > 0.35) nearRedAlert = true;
      } else if (isSafeFloor) {
        // 5층 관리실: 포근하고 안정적인 백열등 빛
        const warmWave = 0.96 + 0.04 * Math.sin(time * 2.1 + s.flickerSeed);
        s.light.color.setHex(s.baseColorHex);
        s.light.intensity = s.baseIntensity * warmWave;
        s.fixtureMat.color.setHex(s.baseFixtureHex);
      } else {
        const subtleFlick = s.isEmergencyRed
          ? 0.72 + 0.28 * Math.sin(time * 3.6 + s.flickerSeed)
          : flick > 0.86
          ? 0.55
          : 1.0;
        s.light.color.setHex(s.baseColorHex);
        s.light.intensity = s.baseIntensity * subtleFlick;
        s.fixtureMat.color.setHex(subtleFlick < 0.75 ? s.dimFixtureHex : s.baseFixtureHex);
      }
    }

    if (elevDisplayMat) {
      elevDisplayMat.color.setHex(Math.sin(time * 7.5) > -0.4 ? 0xff3b30 : 0x3b0c0a);
    }
    if (safeLampLight) {
      safeLampLight.intensity = 2.15 + 0.15 * Math.sin(time * 2.8);
    }
    if (dawnLight) {
      dawnLight.intensity = 2.3 + 0.22 * Math.sin(time * 1.4);
    }
    if (keyGroup && keyGroup.visible) {
      keyGroup.rotation.y = time * 1.6;
    }

    return { nearRedAlert };
  }

  function isInAlcove(x, z) {
    return alcoves.some((a) => x >= a.minX && x <= a.maxX && z >= a.minZ && z <= a.maxZ);
  }

  return {
    group,
    floorNum,
    zone,
    isSafeFloor,
    layout,
    colliders,
    alcoves,
    interactables,
    sensorLights,
    spawnPos: new THREE.Vector3(0, 1.62, 0.3),
    spawnYaw: 0,
    patrolWaypoints,
    keypadCode,
    objectives,
    updateLights,
    isInAlcove,
    keyHintLocation,
  };
}

export const buildFloor10 = (scene) => buildFloor(scene, 10);
