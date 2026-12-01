// 광장 바닥·길: 막돌(부정형 화강석 판) 깔기 무늬 — 사용자 참고 사진(12/1): 모양이 제각각인 회색 화강석 판 + 줄눈
// 사진보다 어둡고 차분하게(눈이 편하게), 가끔 줄눈 사이 이끼·얼룩 조금.
// 가볍게: 3D 물체는 그대로(판 하나), 그림(캔버스 1장 + 요철용 흑백 1장)만 처음 한 번 그림. 같은 씨앗 → 모든 PC가 같은 모습.
// 무늬는 이어 붙여도 이음매가 안 보이게(가장자리가 맞물림) 만들고, UV를 광장 좌표로 줘서 바닥·길이 판마다 끊기지 않게 한다.
import * as THREE from 'three';
import { seeded } from './util.js';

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

// 막돌 무늬 그리기 → { map, bump }
//  cells: 한 변의 돌 칸 수 · base: 돌 기본색 [r,g,b] · grout: 줄눈 색 · moss: 이끼 정도(0~1) · stain: 얼룩 정도
function flagstone({ seed, size = 1024, cells = 11, base, grout, moss = 0.5, stain = 0.5 }) {
  const rnd = seeded(seed), N = cells;
  // 칸마다 씨앗 하나(흔들어서) + 무게(클수록 큰 돌 — 크기가 제각각) + 돌마다 밝기·색 조금 다르게
  const sx = new Float32Array(N * N), sy = new Float32Array(N * N), wt = new Float32Array(N * N), tone = new Float32Array(N * N), warm = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { sx[i] = 0.18 + rnd() * 0.64; sy[i] = 0.18 + rnd() * 0.64; wt[i] = rnd() ** 2 * 0.3; tone[i] = (rnd() - 0.5) * 16; warm[i] = (rnd() - 0.5) * 6; }
  const big = tileNoise(rnd, 4), mid = tileNoise(rnd, 9), fine = tileNoise(rnd, 23);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const bv = document.createElement('canvas'); bv.width = bv.height = size;
  const img = cv.getContext('2d').createImageData(size, size), bimg = bv.getContext('2d').createImageData(size, size);
  const D = img.data, B = bimg.data;
  const GW = 0.03, BEV = 0.045; // 줄눈 반폭 · 모서리 둥근 부분 (칸 단위)
  const px = new Float32Array(9), py = new Float32Array(9), pw = new Float32Array(9), pid = new Int32Array(9);
  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size * N, cj = Math.floor(v);
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size * N, ci = Math.floor(u);
      // 둘레 3×3 씨앗 (돌아서 이어짐)
      let k = 0, best = 0, bd = 1e9;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const i = ci + di, j = cj + dj, id = ((j + N) % N) * N + ((i + N) % N);
        px[k] = i + sx[id]; py[k] = j + sy[id]; pid[k] = id;
        const d = pw[k] = (px[k] - u) ** 2 + (py[k] - v) ** 2 - wt[id]; // 무게 준 거리 (경계는 여전히 곧은 선)
        if (d < bd) { bd = d; best = k; }
        k++;
      }
      // 가장 가까운 씨앗과 다른 씨앗 사이 경계선까지 거리 → 곧은 모서리의 다각형 돌
      let e = 9;
      for (let q = 0; q < 9; q++) {
        if (q === best) continue;
        const d = (pw[q] - bd) / (2 * Math.hypot(px[q] - px[best], py[q] - py[best]));
        if (d < e) e = d;
      }
      const U = x / size, W = y / size, o = (y * size + x) * 4;
      const grain = (rnd() - 0.5) * 22 + (fine(U, W) - 0.5) * 10; // 화강석 알갱이(버너 마감 느낌)
      let r, g, b, h;
      if (e < GW + (mid(U, W) - 0.5) * 0.012) {
        // 줄눈: 어두운 흙·모래, 가끔 이끼
        const m = moss * Math.max(0, (big(U, W) - 0.45) * 5) * (0.4 + mid(U, W));
        const mk = Math.min(1, m);
        r = grout[0] + grain * 0.4; g = grout[1] + grain * 0.4; b = grout[2] + grain * 0.4;
        r += (58 - r) * mk; g += (78 - g) * mk; b += (44 - b) * mk;
        h = 40;
      } else {
        const id = pid[best];
        const edge = e < GW + BEV ? (e - GW) / BEV : 1; // 0(모서리) ~ 1
        const sh = -14 * (1 - edge) * (1 - edge);
        const st = stain * Math.max(0, (mid((U + 0.37) % 1, (W + 0.61) % 1) - 0.62) * 3) * Math.max(0, big(W, U) - 0.4) * 30; // 얼룩 조금
        const t = tone[id] + grain + sh - st;
        r = base[0] + t + warm[id]; g = base[1] + t; b = base[2] + t - warm[id];
        h = 170 + edge * 60 + grain;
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

// 판(PlaneGeometry, 눕히기 전)에 광장 좌표 UV를 준다: tile m마다 무늬 한 번
function worldUV(geo, cx, cz, tile) {
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (cx + p.getX(i)) / tile, (p.getY(i) - cz) / tile);
  uv.needsUpdate = true;
}

const FLOOR_TILE = 7, PATH_TILE = 5; // 무늬 한 장이 덮는 m (돌 하나 약 0.6m)
let mats = null;
function materials() {
  if (mats) return mats;
  // 광장: 어두운 회색 화강석(사진보다 어둡게) · 길: 따뜻한 갈색빛 돌(구역으로 가는 길이 보이게, 역시 차분하게)
  const f = flagstone({ seed: 1201, cells: 11, base: [104, 106, 110], grout: [52, 50, 47], moss: 0.55, stain: 0.5 });
  const p = flagstone({ seed: 1202, size: 512, cells: 8, base: [140, 124, 104], grout: [72, 62, 50], moss: 0.3, stain: 0.35 });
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
// 분수에서 뻗는 길 하나 [x0, z0, x1, z1]
export function pathMesh([x0, z0, x1, z1], y) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  worldUV(geo, cx, cz, PATH_TILE);
  const m = new THREE.Mesh(geo, materials().path);
  m.rotation.x = -Math.PI / 2; m.position.set(cx, y, cz); m.receiveShadow = true;
  return m;
}
