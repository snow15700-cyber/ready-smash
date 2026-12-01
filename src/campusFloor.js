// 광장 바닥·길·분수 둘레: 화강석 돌 무늬 — 사용자 참고 사진(12/1): 모양이 제각각인 회색 화강석 판(막돌) + 줄눈
// 사진보다 어둡고 차분하게(눈이 편하게), 가끔 줄눈 사이 이끼·얼룩 조금.
// 가볍게: 3D 물체는 그대로(판 하나), 그림(캔버스 1장 + 요철용 흑백 1장)만 처음 한 번 그림. 같은 씨앗 → 모든 PC가 같은 모습.
// 무늬는 이어 붙여도 이음매가 안 보이게(가장자리가 맞물림) 만들고, UV를 광장 좌표로 줘서 바닥·길이 판마다 끊기지 않게 한다.
import * as THREE from 'three';
import { seeded } from './util.js';

const Q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);

// 이어지는 값 노이즈(0~1): 격자 n칸, 가장자리가 맞물림
function tileNoise(rnd, n) {
  const v = Array.from({ length: n * n }, () => rnd());
  const at = (i, j) => v[((j % n + n) % n) * n + ((i % n + n) % n)];
  const sm = (t) => t * t * (3 - 2 * t);
  return (u, w) => { // u, w: 0~1
    const x = u * n, y = w * n, i = Math.floor(x), j = Math.floor(y), fx = sm(x - i), fy = sm(y - j);
    const a = at(i, j) + (at(i + 1, j) - at(i, j)) * fx, b = at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx;
    return a + (b - a) * fy;
  };
}

// 돌 무늬 그리기 → { map, bump }
//  cell(U, W) → [돌 번호(음수면 줄눈), 가장 가까운 모서리까지 거리(무늬 한 장 = 1)] (U, W: 0~1, 무늬 한 장 = span m)
//  base: 돌 기본색 · grout: 줄눈 색 · gw: 줄눈 반폭(m) · bev: 모서리 둥근 폭(m) · tone: 돌마다 밝기 차이 · moss·stain: 이끼·얼룩 정도
function paint({ seed, size, span, cell, base, grout, gw = 0.012, bev = 0.03, tone = 16, warmV = 6, grain = 22, moss = 0.5, stain = 0.5, edgeDark = 14 }) {
  const rnd = seeded(seed);
  const big = tileNoise(rnd, 4), mid = tileNoise(rnd, 9), fine = tileNoise(rnd, 23);
  const toneOf = new Map();
  const stoneTone = (id) => {
    let t = toneOf.get(id);
    if (!t) { const h = seeded(id * 7919 + seed); h(); t = [(h() - 0.5) * tone, (h() - 0.5) * warmV]; toneOf.set(id, t); }
    return t;
  };
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const bv = document.createElement('canvas'); bv.width = bv.height = size;
  const img = cv.getContext('2d').createImageData(size, size), bimg = bv.getContext('2d').createImageData(size, size);
  const D = img.data, B = bimg.data;
  for (let y = 0; y < size; y++) {
    const W = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const U = (x + 0.5) / size, o = (y * size + x) * 4;
      const [id, e0] = cell(U, W);
      const e = e0 * span; // m
      const gr = (rnd() - 0.5) * grain + (fine(U, W) - 0.5) * 10; // 화강석 알갱이(버너 마감 느낌)
      let r, g, b, h;
      if (id < 0 || e < gw + (mid(U, W) - 0.5) * gw * 0.6) {
        // 줄눈: 어두운 흙·모래, 가끔 이끼
        const mk = Math.min(1, moss * Math.max(0, (big(U, W) - 0.45) * 5) * (0.4 + mid(U, W)));
        r = grout[0] + gr * 0.4; g = grout[1] + gr * 0.4; b = grout[2] + gr * 0.4;
        r += (58 - r) * mk; g += (78 - g) * mk; b += (44 - b) * mk;
        h = 40;
      } else {
        const [tn, wm] = stoneTone(id);
        const edge = e < gw + bev ? (e - gw) / bev : 1; // 0(모서리) ~ 1
        const sh = -edgeDark * (1 - edge) * (1 - edge);
        const st = stain * Math.max(0, (mid((U + 0.37) % 1, (W + 0.61) % 1) - 0.62) * 3) * Math.max(0, big(W, U) - 0.4) * 30; // 얼룩 조금
        const t = tn + gr + sh - st;
        r = base[0] + t + wm; g = base[1] + t; b = base[2] + t - wm;
        h = 170 + edge * 60 + gr;
      }
      D[o] = r; D[o + 1] = g; D[o + 2] = b; D[o + 3] = 255;
      B[o] = B[o + 1] = B[o + 2] = h; B[o + 3] = 255;
    }
  }
  cv.getContext('2d').putImageData(img, 0, 0); bv.getContext('2d').putImageData(bimg, 0, 0);
  const map = new THREE.CanvasTexture(cv), bump = new THREE.CanvasTexture(bv);
  map.colorSpace = THREE.SRGBColorSpace;
  for (const t of [map, bump]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; }
  return { map, bump };
}

// ── 무늬 모양들 (cell 함수) ──
// 막돌: 무게 준 보로노이(경계가 곧은 다각형, 크기 제각각) · N칸 = 무늬 한 장
function flagCells(seed, N) {
  const rnd = seeded(seed);
  const sx = new Float32Array(N * N), sy = new Float32Array(N * N), wt = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { sx[i] = 0.18 + rnd() * 0.64; sy[i] = 0.18 + rnd() * 0.64; wt[i] = rnd() ** 2 * 0.3; }
  const px = new Float32Array(9), py = new Float32Array(9), pw = new Float32Array(9), pid = new Int32Array(9);
  return (U, W) => {
    const u = U * N, v = W * N, ci = Math.floor(u), cj = Math.floor(v);
    let k = 0, best = 0, bd = 1e9;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const i = ci + di, j = cj + dj, id = ((j + N) % N) * N + ((i + N) % N);
      px[k] = i + sx[id]; py[k] = j + sy[id]; pid[k] = id;
      const d = pw[k] = (px[k] - u) ** 2 + (py[k] - v) ** 2 - wt[id]; // 무게 준 거리 (경계는 여전히 곧은 선)
      if (d < bd) { bd = d; best = k; }
      k++;
    }
    let e = 9;
    for (let q = 0; q < 9; q++) {
      if (q === best) continue;
      const d = (pw[q] - bd) / (2 * Math.hypot(px[q] - px[best], py[q] - py[best]));
      if (d < e) e = d;
    }
    return [pid[best], e / N];
  };
}
// 줄 맞춰 까는 네모 돌(엇갈려 쌓기): rows줄 · 줄마다 cols개(길이 조금씩 다르게) · 줄 어긋남 jitter
function bondCells(seed, rows, cols, jitter = 0.5) {
  const rnd = seeded(seed);
  const cuts = [], off = [];
  for (let r = 0; r < rows; r++) {
    const w = Array.from({ length: cols }, () => 0.7 + rnd() * 0.6), sum = w.reduce((a, b) => a + b);
    let acc = 0; cuts.push(w.map((x) => (acc += x / sum)));
    off.push((r % 2 ? 0.5 : 0) / cols + (rnd() - 0.5) * jitter / cols);
  }
  return (U, W) => {
    const r = Math.min(rows - 1, Math.floor(W * rows)), fy = W * rows - r;
    const x = (((U + off[r]) % 1) + 1) % 1, cs = cuts[r];
    let c = 0; while (c < cols - 1 && x > cs[c]) c++;
    const x0 = c ? cs[c - 1] : 0, x1 = cs[c];
    return [r * 64 + c + 1, Math.min(x - x0, x1 - x, Math.min(fy, 1 - fy) / rows)];
  };
}
// 바구니 짜기 벽돌: 2×2칸 덩어리마다 가로 두 장 ↔ 세로 두 장 번갈아 (N덩어리 = 무늬 한 장)
function basketCells(N) {
  return (U, W) => {
    const u = U * N * 2, v = W * N * 2, bi = Math.floor(u / 2), bj = Math.floor(v / 2);
    const lu = u - bi * 2, lv = v - bj * 2, hor = (bi + bj) % 2 === 0;
    const k = Math.min(1, Math.floor(hor ? lv : lu));
    const a = hor ? lu : lv, b = (hor ? lv : lu) - k; // a: 벽돌 길이 방향 0~2, b: 폭 방향 0~1
    return [(bj * N + bi) * 2 + k + 1, Math.min(a, 2 - a, b, 1 - b) / (N * 2)];
  };
}

// 판(PlaneGeometry, 눕히기 전)에 광장 좌표 UV를 준다: tile m마다 무늬 한 번 · turn이면 무늬를 90° 돌림(길 방향 따라)
function worldUV(geo, cx, cz, tile, turn = false) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const a = (cx + p.getX(i)) / tile, b = (p.getY(i) - cz) / tile;
    if (turn) uv.setXY(i, b, a); else uv.setXY(i, a, b);
  }
  uv.needsUpdate = true;
}

// 바닥 돌 크기 (시안: ?tile=1 첫 모습 약 0.64m · 2 약 1.0m · 3 약 1.3m)
const FLOOR_SIZES = { 1: [7, 11], 2: [9, 9], 3: [10.5, 8] };
const [FLOOR_TILE, FLOOR_N] = FLOOR_SIZES[Q.get('tile')] || FLOOR_SIZES[2];
// 길 모양 (시안: ?path=A 막돌 갈색(첫 모습) · B 긴 네모 판석 · C 바구니 벽돌 · D 작은 사각 돌)
const PATH_KIND = /^[ABCD]$/.test(Q.get('path') || '') ? Q.get('path') : 'B';
const PATHS_LOOK = {
  A: { tile: 5, run: false, make: () => paint({ seed: 1202, size: 512, span: 5, cell: flagCells(1202, 8), base: [140, 124, 104], grout: [72, 62, 50], moss: 0.3, stain: 0.35 }) },
  B: { tile: 3.6, run: true, make: () => paint({ seed: 1203, size: 512, span: 3.6, cell: bondCells(1203, 6, 3, 0.6), base: [150, 138, 120], grout: [80, 72, 62], gw: 0.008, bev: 0.025, tone: 14, moss: 0.25, stain: 0.3 }) },
  C: { tile: 2.4, run: false, make: () => paint({ seed: 1204, size: 512, span: 2.4, cell: basketCells(6), base: [146, 98, 78], grout: [92, 82, 70], gw: 0.006, bev: 0.02, tone: 22, warmV: 10, grain: 16, moss: 0.2, stain: 0.3 }) },
  D: { tile: 2.4, run: true, make: () => paint({ seed: 1205, size: 512, span: 2.4, cell: bondCells(1205, 16, 14, 1), base: [128, 120, 110], grout: [62, 58, 52], gw: 0.008, bev: 0.05, tone: 24, edgeDark: 26, moss: 0.35, stain: 0.3 }) },
};
let mats = null;
function materials() {
  if (mats) return mats;
  // 광장: 어두운 회색 화강석(사진보다 어둡게)
  const f = paint({ seed: 1201, size: 1024, span: FLOOR_TILE, cell: flagCells(1201, FLOOR_N), base: [104, 106, 110], grout: [56, 54, 51], gw: 0.014, bev: 0.035, moss: 0.55, stain: 0.5 });
  const p = PATHS_LOOK[PATH_KIND].make();
  mats = {
    floor: new THREE.MeshLambertMaterial({ map: f.map, bumpMap: f.bump, bumpScale: 1.2 }),
    path: new THREE.MeshLambertMaterial({ map: p.map, bumpMap: p.bump, bumpScale: 1.2 }),
  };
  return mats;
}

// 광장 바닥 판 (가운데 cx, cz · 크기 w×d)
export function floorMesh(w, d, cx, cz) {
  const geo = new THREE.PlaneGeometry(w, d);
  worldUV(geo, cx, cz, FLOOR_TILE);
  const m = new THREE.Mesh(geo, materials().floor);
  m.rotation.x = -Math.PI / 2; m.position.set(cx, 0, cz); m.receiveShadow = true;
  return m;
}
// 분수에서 뻗는 길 하나 [x0, z0, x1, z1] — 줄 맞춰 까는 돌은 길 방향(긴 쪽)으로 줄이 가게
export function pathMesh([x0, z0, x1, z1], y) {
  const L = PATHS_LOOK[PATH_KIND];
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  worldUV(geo, cx, cz, L.tile, L.run && z1 - z0 > x1 - x0);
  const m = new THREE.Mesh(geo, materials().path);
  m.rotation.x = -Math.PI / 2; m.position.set(cx, y, cz); m.receiveShadow = true;
  return m;
}

// 분수 둘레 원형 포장: 같은 화강석을 동심원으로 (두 줄 + 바깥 테두리 긴 돌) — 반지름 R m 원판(CircleGeometry 기본 UV)용 그림
export function fountainPaveTex(R) {
  const bands = [[0, 3.9, 0], [3.9, 4.45, 0.75], [4.45, 5.0, 0.8], [5.0, R, 1.2]]; // [안 r, 밖 r, 돌 하나 호 길이 m] (0이면 분수 밑 — 안 보임)
  const cell = (U, W) => {
    const x = (U - 0.5) * 2 * R, z = (W - 0.5) * 2 * R, r = Math.hypot(x, z);
    const bi = bands.findIndex(([a, b]) => r >= a && r < b);
    if (bi < 0) return [-1, 0];
    const [a, b, arc] = bands[bi];
    if (!arc) return [1, 1];
    const n = Math.max(8, Math.round((Math.PI * (a + b)) / arc));
    const t = ((Math.atan2(z, x) / (2 * Math.PI) + 1 + bi * 0.37) % 1) * n, k = Math.floor(t);
    const ea = Math.min(t - k, k + 1 - t) * (2 * Math.PI * r / n), er = Math.min(r - a, b - r);
    return [bi * 1000 + k + 2, Math.min(ea, er) / (2 * R)];
  };
  const { map, bump } = paint({ seed: 1206, size: 1024, span: 2 * R, cell, base: [112, 113, 116], grout: [56, 54, 51], gw: 0.014, bev: 0.035, moss: 0.4, stain: 0.4 });
  for (const t of [map, bump]) t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return { map, bump };
}
