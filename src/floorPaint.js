// 광장 바닥 돌 무늬 셈 (campusFloor.js의 그림 만드는 부분만) — 화면·three를 안 써서 일꾼(floorWorker.js)이 그대로 부름.
// 점 262만 개를 하나씩 셈해서 노트북에서도 오래 걸림 → 로딩 때 본 화면이 광장을 짓는 동안 일꾼이 따로 (optimization.md 18번)
import { seeded } from './seed.js';

// 무늬 한 장이 덮는 m · 한 변 돌 칸 수 (12/1 사용자 확정: 바닥 돌 약 1.0m · 길은 막돌 갈색 약 0.6m)
export const FLOOR_TILE = 9, PATH_TILE = 5, RING_R = 5.2;
const FLOOR_N = 9, PATH_N = 8;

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

// 돌 무늬 그리기 → { size, map, bump } (점마다 RGBA 숫자 — 그림판은 안 씀)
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
  const D = new Uint8ClampedArray(size * size * 4), B = new Uint8ClampedArray(size * size * 4);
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
  return { size, map: D, bump: B };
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

function ringCell(R) {
  const bands = [[0, 3.9, 0], [3.9, 4.45, 0.75], [4.45, 5.0, 0.8], [5.0, R, 1.2]]; // [안 r, 밖 r, 돌 하나 호 길이 m] (0이면 분수 밑 — 안 보임)
  return (U, W) => {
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
}

// 그림 세 가지 → { size, map, bump }
export const SIZE = { floor: 1024, path: 512, ring: 1024 };
export const PAINT = {
  // 광장: 어두운 회색 화강석(사진보다 어둡게)
  floor: () => paint({ seed: 1201, size: SIZE.floor, span: FLOOR_TILE, cell: flagCells(1201, FLOOR_N), base: [104, 106, 110], grout: [56, 54, 51], gw: 0.014, bev: 0.035, moss: 0.55, stain: 0.5 }),
  // 길: 같은 막돌, 따뜻한 갈색빛 (돌 조금 작게)
  path: () => paint({ seed: 1202, size: SIZE.path, span: PATH_TILE, cell: flagCells(1202, PATH_N), base: [140, 124, 104], grout: [72, 62, 50], moss: 0.3, stain: 0.35 }),
  // 분수·트리 둘레: 같은 화강석을 동심원으로 (두 줄 + 바깥 테두리 긴 돌)
  ring: () => paint({ seed: 1206, size: SIZE.ring, span: 2 * RING_R, cell: ringCell(RING_R), base: [112, 113, 116], grout: [56, 54, 51], gw: 0.014, bev: 0.035, moss: 0.4, stain: 0.4 }),
};
