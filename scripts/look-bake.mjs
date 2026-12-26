// 🎨 경기장 그늘 굽기: 등·창문·해에서 나온 빛이 벽·바닥에 3번까지 튕기는 것을 미리 계산해 그림 한 장으로 (docs/dev/graphics.md 5-3장)
//   node scripts/look-bake.mjs <방> [빛줄기 배수=0.8]   예: node scripts/look-bake.mjs classroom (약 3분) · 미리보기는 0.1 (1분 아래)
//   → src/look/rooms/<방>/light.webp (python3 + Pillow로 webp 저장)
//   room.unseen() = 화면엔 안 그리고 그늘만 지게 하는 조각 (움직이는 동물 자리 등)
//   parts.js의 모양·색·순서를 바꾸면 다시 돌린다. 게임을 켤 때는 계산하지 않음.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { spawnSync } from 'node:child_process';
import { writeFileSync, statSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tableParts, pack, hex } from '../src/look/kit.js';

export const RANGE = 2.5; // 그림에 담는 가장 밝은 값 (src/look/build.js의 LM_RANGE와 같게)

const NAME = isMainThread ? process.argv[2] : workerData;
if (!NAME) { console.log('방 이름을 적어 주세요: node scripts/look-bake.mjs classroom'); process.exit(1); }
const { room } = await import(`../src/look/rooms/${NAME}/parts.js`);
const sunDir = room.sun && (() => { const l = Math.hypot(...room.sun.dir); return room.sun.dir.map((v) => v / l); })();

function setup() {
  const parts = room.parts(), n0 = parts.length, atlas = pack(parts), all = [...parts, ...(room.table === false ? [] : tableParts()), ...(room.unseen?.() || [])];
  // 삼각형 + 묶음 나무(BVH)
  const tri = [];
  all.forEach((p, id) => {
    for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) {
      const u0 = i / p.nu, u1 = (i + 1) / p.nu, v0 = j / p.nv, v1 = (j + 1) / p.nv, A = p.P(u0, v0), B = p.P(u1, v0), C = p.P(u1, v1), E = p.P(u0, v1);
      tri.push([A, B, C, id, u0, v0, u1, v0, u1, v1], [A, C, E, id, u0, v0, u1, v1, u0, v1]);
    }
  });
  const N = tri.length, T = new Float64Array(N * 9), UV = new Float32Array(N * 6), ID = new Int32Array(N);
  const cen = tri.map((t) => [0, 1, 2].map((k) => (t[0][k] + t[1][k] + t[2][k]) / 3)), idx = [...Array(N).keys()], order = [], nodes = [];
  const build = (list) => {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (const i of list) for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], tri[i][q][k]); hi[k] = Math.max(hi[k], tri[i][q][k]); }
    const me = nodes.length; nodes.push(null);
    if (list.length <= 3) { nodes[me] = [...lo, ...hi, order.length, list.length]; order.push(...list); return me; }
    const cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
    for (const i of list) for (let k = 0; k < 3; k++) { cl[k] = Math.min(cl[k], cen[i][k]); ch[k] = Math.max(ch[k], cen[i][k]); }
    const ax = [0, 1, 2].sort((a, b) => (ch[b] - cl[b]) - (ch[a] - cl[a]))[0];
    list.sort((a, b) => cen[a][ax] - cen[b][ax]);
    const m = list.length >> 1; build(list.slice(0, m)); const r = build(list.slice(m));
    nodes[me] = [...lo, ...hi, -r, 0]; return me;
  };
  build(idx);
  order.forEach((i, k) => { const t = tri[i]; for (let c = 0; c < 3; c++) { T[k * 9 + c] = t[0][c]; T[k * 9 + 3 + c] = t[1][c] - t[0][c]; T[k * 9 + 6 + c] = t[2][c] - t[0][c]; } ID[k] = t[3]; UV.set(t.slice(4), k * 6); });
  const ND = new Float64Array(nodes.length * 8); nodes.forEach((n, i) => ND.set(n, i * 8));
  // 등: 빛 뽑을 삼각형
  const lamps = [];
  parts.forEach((p) => {
    if (!p.glow) return;
    const c = hex(p.color).map((v) => v * p.glow);
    for (let j = 0; j < p.nv; j++) for (let i = 0; i < p.nu; i++) {
      const u0 = i / p.nu, u1 = (i + 1) / p.nu, v0 = j / p.nv, v1 = (j + 1) / p.nv, A = p.P(u0, v0), B = p.P(u1, v0), C = p.P(u1, v1), E = p.P(u0, v1);
      for (const [a, b, d] of [[A, B, C], [A, C, E]]) {
        const e1 = b.map((q, k) => q - a[k]), e2 = d.map((q, k) => q - a[k]), n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...n);
        const s = p.flip ? -1 : 1; if (l > 1e-9 && (p.emit || n[1] < 0)) lamps.push({ a, e1, e2, n: n.map((q) => (p.emit ? s : 1) * q / l), area: l / 2, c }); // 아래로 비추는 면만
      }
    }
  });
  const alb = all.map((p) => (p.floor ? hex(room.floorTint) : hex(p.color)).map((v) => Math.min(0.85, v)));
  // ghost = 빛을 안 막음(형광등 관처럼 빛나는 판 앞의 것) · 햇빛이 지나가는 창(pane)과 벽에 뚫린 자리(holes = [[u0, v0, u1, v1], …])
  const thru = all.map((p) => (p.ghost ? 3 : p.pane ? 1 : p.holes ? 2 : 0));
  return { parts, n0, atlas, all, T, UV, ID, ND, lamps, alb, thru };
}

const hit = { t: 0, k: -1, u: 0, v: 0, back: false };
const stack = new Int32Array(64);
function trace(G, ox, oy, oz, dx, dy, dz, tmax, any, sun = false) {
  const { T, ND } = G, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let sp = 0; stack[sp++] = 0; hit.t = tmax; hit.k = -1;
  while (sp) {
    const n = stack[--sp] * 8;
    let a = (ND[n] - ox) * ix, b = (ND[n + 3] - ox) * ix, lo = a < b ? a : b, hi = a < b ? b : a;
    a = (ND[n + 1] - oy) * iy; b = (ND[n + 4] - oy) * iy; if (a > b) { const q = a; a = b; b = q; } if (a > lo) lo = a; if (b < hi) hi = b;
    a = (ND[n + 2] - oz) * iz; b = (ND[n + 5] - oz) * iz; if (a > b) { const q = a; a = b; b = q; } if (a > lo) lo = a; if (b < hi) hi = b;
    if (hi < lo - 1e-9 || hi < 0 || lo > hit.t) continue;
    const s = ND[n + 6], c = ND[n + 7];
    if (!c) { stack[sp++] = n / 8 + 1; stack[sp++] = -s; continue; }
    for (let k = s; k < s + c; k++) {
      const q = k * 9, e1x = T[q + 3], e1y = T[q + 4], e1z = T[q + 5], e2x = T[q + 6], e2y = T[q + 7], e2z = T[q + 8];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (det > -1e-12 && det < 1e-12) continue;
      const inv = 1 / det, tx = ox - T[q], ty = oy - T[q + 1], tz = oz - T[q + 2], u = (tx * px + ty * py + tz * pz) * inv;
      if (u < 0 || u > 1) continue;
      const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv;
      if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
      if (G.thru[G.ID[k]] === 3) continue;
      if (sun && t > 1e-4 && G.thru[G.ID[k]]) { // 햇빛은 창을 지나감
        if (G.thru[G.ID[k]] === 1) continue;
        const w = 1 - u - v, o = k * 6, hu = G.UV[o] * w + G.UV[o + 2] * u + G.UV[o + 4] * v, hv = G.UV[o + 1] * w + G.UV[o + 3] * u + G.UV[o + 5] * v;
        if (G.all[G.ID[k]].holes.some((h) => hu > h[0] && hu < h[2] && hv > h[1] && hv < h[3])) continue;
      }
      if (t > 1e-4 && t < hit.t) { hit.t = t; hit.k = k; hit.u = u; hit.v = v; hit.back = det < 0; if (any) return true; }
    }
  }
  return hit.k >= 0;
}
let seed = 1;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// 조각 위 한 점의 자리와 바라보는 쪽
function frame(p, u, v) {
  const e = 1e-3, u0 = Math.max(0, u - e), u1 = Math.min(1, u + e), v0 = Math.max(0, v - e), v1 = Math.min(1, v + e);
  const a = p.P(u0, v), b = p.P(u1, v), c = p.P(u, v0), d = p.P(u, v1), x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
  let n = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]]; const l = Math.hypot(...n) || 1, s = p.flip ? -1 : 1; n = n.map((q) => (q / l) * s);
  if (p.nu === 1 && p.nv === 1) return [p.P(u, v), n];
  const i = Math.min(p.nu - 1, (u * p.nu) | 0), j = Math.min(p.nv - 1, (v * p.nv) | 0), f = u * p.nu - i, g = v * p.nv - j; // 둥근 조각은 화면에 그리는 각진 모양 위의 점으로 (제 그늘에 걸리지 않게)
  const A = p.P(i / p.nu, j / p.nv), B = p.P((i + 1) / p.nu, j / p.nv), C = p.P(i / p.nu, (j + 1) / p.nv), D = p.P((i + 1) / p.nu, (j + 1) / p.nv);
  return [A.map((_, q) => (A[q] * (1 - f) + B[q] * f) * (1 - g) + (C[q] * (1 - f) + D[q] * f) * g), n];
}

if (!isMainThread) {
  const G = setup(), S = G.atlas.S, cum = new Float64Array(G.lamps.length);
  parentPort.on('message', ({ rows, prev, nd: nd0, ni: ni0, pass }) => {
    const res = [];
    for (const [id, j] of rows) {
      const p = G.parts[id], thin = Math.min(p.su, p.sv) < 0.3 && pass === 3, nd = thin ? nd0 >> 2 : nd0, ni = thin ? ni0 >> 2 : ni0, r = G.atlas.at[id], // 가는 막대는 티가 안 나니 덜 정밀하게
        o = new Float32Array(r.w * 4);
      seed = (id * 7919 + j * 104729 + pass * 31) | 0;
      for (let i = 0; i < r.w; i++) {
        const [P, N] = frame(p, (i + 0.5) / r.w, (j + 0.5) / r.h);
        const off = p.kind === 2 && p.smooth ? 0.025 : 0.004, ox = P[0] + N[0] * off, oy = P[1] + N[1] * off, oz = P[2] + N[2] * off; // 주름진 천은 제 그늘에 걸리지 않게 더 띄움
        let R = 0, Gg = 0, B = 0, back = 0;
        if (nd && sunDir) { // 해 (둥근 해라 가장자리가 살짝 흐림)
          const q = room.sun.soft ?? 0.02, m = Math.max(4, nd >> 1); let c = 0;
          for (let s = 0; s < m; s++) {
            let dx = sunDir[0] + (rnd() - 0.5) * 2 * q, dy = sunDir[1] + (rnd() - 0.5) * 2 * q, dz = sunDir[2] + (rnd() - 0.5) * 2 * q; const cs = dx * N[0] + dy * N[1] + dz * N[2];
            if (cs > 0 && !trace(G, ox, oy, oz, dx, dy, dz, 200, true, true)) c += cs / m;
          }
          R += c * room.sun.color[0]; Gg += c * room.sun.color[1]; B += c * room.sun.color[2];
        }
        let near = 0; // 이 자리를 많이 비추는 등일수록 자주 뽑음 (모두 똑같이 뽑으면 작은 갓등 아래가 얼룩짐)
        if (nd) for (let i = 0; i < G.lamps.length; i++) {
          const L = G.lamps[i], dx = L.a[0] + (L.e1[0] + L.e2[0]) / 3 - ox, dy = L.a[1] + (L.e1[1] + L.e2[1]) / 3 - oy, dz = L.a[2] + (L.e1[2] + L.e2[2]) / 3 - oz, d2 = dx * dx + dy * dy + dz * dz + L.area * 0.3, d = Math.sqrt(d2);
          near += L.area * (L.c[0] + L.c[1] + L.c[2]) / d2 * (Math.max(0, (dx * N[0] + dy * N[1] + dz * N[2]) / d) + 0.1) * (Math.max(0, -(dx * L.n[0] + dy * L.n[1] + dz * L.n[2]) / d) + 0.1); cum[i] = near;
        }
        if (nd && G.lamps.length) for (let s = 0; s < nd; s++) { // 등에서 바로 오는 빛
          const want = ((s + rnd()) / nd) * near; let lo = 0, hi = G.lamps.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < want) lo = m + 1; else hi = m; }
          const L = G.lamps[lo]; let a = rnd(), b = rnd(); if (a + b > 1) { a = 1 - a; b = 1 - b; }
          let dx = L.a[0] + L.e1[0] * a + L.e2[0] * b - ox, dy = L.a[1] + L.e1[1] * a + L.e2[1] * b - oy, dz = L.a[2] + L.e1[2] * a + L.e2[2] * b - oz;
          const d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2); dx /= d; dy /= d; dz /= d;
          const c1 = dx * N[0] + dy * N[1] + dz * N[2], c2 = -(dx * L.n[0] + dy * L.n[1] + dz * L.n[2]);
          if (c1 <= 0 || c2 <= 0 || trace(G, ox, oy, oz, dx, dy, dz, d - 0.012, true)) continue;
          const w = (c1 * c2) / Math.max(d2, 0.01) / Math.PI * L.area / nd * near / (cum[lo] - (lo ? cum[lo - 1] : 0));
          R += L.c[0] * w; Gg += L.c[1] * w; B += L.c[2] * w;
        }
        // 다른 면에서 튕겨 온 빛
        const t = Math.abs(N[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let X = [t[1] * N[2] - t[2] * N[1], t[2] * N[0] - t[0] * N[2], t[0] * N[1] - t[1] * N[0]]; const l = Math.hypot(...X); X = X.map((q) => q / l);
        const Y = [N[1] * X[2] - N[2] * X[1], N[2] * X[0] - N[0] * X[2], N[0] * X[1] - N[1] * X[0]], sq = Math.floor(Math.sqrt(ni));
        for (let s = 0; s < sq * sq; s++) {
          const a = ((s % sq) + rnd()) / sq * 2 * Math.PI, q = (Math.floor(s / sq) + rnd()) / sq, rr = Math.sqrt(q), z = Math.sqrt(1 - q), cx = Math.cos(a) * rr, cy = Math.sin(a) * rr;
          if (!trace(G, ox, oy, oz, X[0] * cx + Y[0] * cy + N[0] * z, X[1] * cx + Y[1] * cy + N[1] * z, X[2] * cx + Y[2] * cy + N[2] * z, 60, false)) { // 아무것도 안 맞으면 하늘 (바깥 경기장). room.sky(y) = 위(1)~지평선(0)~아래(-1)의 하늘빛 [r, g, b]
            if (room.sky && nd) { const c = room.sky(X[1] * cx + Y[1] * cy + N[1] * z), w = 1 / (sq * sq); R += c[0] * w; Gg += c[1] * w; B += c[2] * w; }
            continue;
          }
          const k = hit.k, hid = G.ID[k], hp = G.all[hid];
          if (hit.back !== !!hp.flip && hp.kind !== 2) { back++; continue; }
          if (!prev || hp.glow) continue; // 등은 위에서 이미 셈
          const A = G.alb[hid]; let e;
          if (hid >= G.n0) e = [0.35, 0.35, 0.35].map((v) => v * prev.mean);
          else {
            const uv = G.UV, w0 = 1 - hit.u - hit.v, hu = uv[k * 6] * w0 + uv[k * 6 + 2] * hit.u + uv[k * 6 + 4] * hit.v, hv = uv[k * 6 + 1] * w0 + uv[k * 6 + 3] * hit.u + uv[k * 6 + 5] * hit.v;
            const h = G.atlas.at[hid], m = ((h.y + Math.min(h.h - 1, (hv * h.h) | 0)) * S + h.x + Math.min(h.w - 1, (hu * h.w) | 0)) * 3; e = [prev.data[m], prev.data[m + 1], prev.data[m + 2]];
          }
          const w = 1 / (sq * sq); R += A[0] * e[0] * w; Gg += A[1] * e[1] * w; B += A[2] * e[2] * w;
        }
        o.set([R, Gg, B, back / (sq * sq) > 0.25 ? 0 : 1], i * 4);
      }
      res.push([id, j, o]);
    }
    parentPort.postMessage(res);
  });
} else {
  const PY = ['python3', 'python', 'py'].filter((c) => spawnSync(c, ['-c', 'import PIL'], { stdio: 'ignore' }).status === 0); // 윈도우는 이름이 python·py
  if (!PY.length) { console.log('python과 Pillow가 필요해요: python 설치 뒤  python -m pip install pillow'); process.exit(1); } // 몇 분 굽고 나서 멈추지 않게 먼저 확인
  const Q = Number(process.argv[3]) || 0.8, dir = fileURLToPath(new URL(`../src/look/rooms/${NAME}/`, import.meta.url)), name = 'light';
  {
    const t0 = Date.now(), G = setup(), { at, S, ppm } = G.atlas, ws = Array.from({ length: cpus().length }, () => new Worker(fileURLToPath(import.meta.url), { workerData: NAME }));
    console.log(NAME, '조각', G.n0, '삼각형', G.ID.length, '등', G.lamps.length, '1m =', ppm.toFixed(1), '픽셀');
    const run = (pass, nd, ni, prev) => new Promise((ok) => {
      const jobs = []; at.forEach((r, id) => { for (let j = 0; j < r.h; j++) jobs.push([id, j]); });
      const out = new Float32Array(S * S * 4); let next = 0, busy = 0;
      const give = (w) => { if (next >= jobs.length) { if (!busy) ok(out); return; } busy++; const n = 24; w.postMessage({ rows: jobs.slice(next, next + n), prev, nd, ni, pass }); next += n; };
      for (const w of ws) { w.removeAllListeners('message'); w.on('message', (res) => { busy--; for (const [id, j, o] of res) out.set(o, ((at[id].y + j) * S + at[id].x) * 4); give(w); }); give(w); }
    });
    // 혼자만 튀는 점 없애기: 둘레 8칸 가운데 두 번째로 밝은 것·어두운 것 사이로 (그늘 가장자리는 이웃이 있어 그대로)
    const calm = (src) => {
      const out = src.slice(), nb = [];
      for (const r of at) if (r.w > 2 && r.h > 2) for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
        const q = ((r.y + j) * S + r.x + i) * 4; if (!src[q + 3]) continue; nb.length = 0;
        for (let y = max0(j - 1); y <= Math.min(r.h - 1, j + 1); y++) for (let x = max0(i - 1); x <= Math.min(r.w - 1, i + 1); x++) { const p = ((r.y + y) * S + r.x + x) * 4; if (p !== q && src[p + 3]) nb.push(src[p] * 0.3 + src[p + 1] * 0.6 + src[p + 2] * 0.1); }
        if (nb.length < 4) continue; nb.sort((a, b) => a - b);
        const l = src[q] * 0.3 + src[q + 1] * 0.6 + src[q + 2] * 0.1, t = Math.min(nb[nb.length - 2], Math.max(nb[1], l)); if (l > 0 && t !== l) for (let k = 0; k < 3; k++) out[q + k] = src[q + k] * t / l;
      }
      return out;
    }, max0 = (v) => Math.max(0, v);
    // 못 쓰는 칸(물건 속) 메우기 + 조각 안에서만 살짝 고르기(오돌토돌 없애기) → RGB
    const clean = (src, rad, sig) => {
      const out = new Float32Array(S * S * 3);
      at.forEach((r, id) => {
        const at4 = (i, j) => ((r.y + j) * S + r.x + i) * 4, lumi = (q) => src[q] * 0.3 + src[q + 1] * 0.6 + src[q + 2] * 0.1;
        for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) {
          const q0 = at4(i, j), good = src[q0 + 3] > 0, l0 = lumi(q0); let a = 0, b = 0, c = 0, w = 0;
          for (let R = good ? rad : 2; R <= 24 && !w; R += 4) for (let y = Math.max(0, j - R); y <= Math.min(r.h - 1, j + R); y++) for (let x = Math.max(0, i - R); x <= Math.min(r.w - 1, i + R); x++) {
            const q = at4(x, y); if (!src[q + 3]) continue;
            const dl = good ? (lumi(q) - l0) / (sig * (l0 + 1e-6)) : 0, k = Math.exp(-((x - i) ** 2 + (y - j) ** 2) / (rad * rad + 0.5) - dl * dl);
            a += src[q] * k; b += src[q + 1] * k; c += src[q + 2] * k; w += k;
          }
          const o = ((r.y + j) * S + r.x + i) * 3; if (w) { out[o] = a / w; out[o + 1] = b / w; out[o + 2] = c / w; }
        }
      });
      return out;
    };
    const mean = (d) => { const r = at[0]; let s = 0, n = 0; for (let j = 0; j < r.h; j += 3) for (let i = 0; i < r.w; i += 3) { s += d[((r.y + j) * S + r.x + i) * 3 + 1]; n++; } return s / n; };
    const prev = (d) => { const data = new Float32Array(new SharedArrayBuffer(d.byteLength)); data.set(d); return { data, mean: mean(d) }; }; // 일꾼들이 같이 보는 메모리 (매번 복사하지 않게)
    let d = clean(calm(await run(0, 12, 4, null)), 2, 0.5);
    for (let b = 1; b <= (Q < 0.3 ? 1 : 2); b++) d = clean(calm(await run(b, Q < 0.3 ? 6 : 12, Q < 0.3 ? 9 : 16, prev(d))), 2, 0.5); // 미리보기(0.3 아래)는 거칠게
    d = clean(calm(await run(3, Math.round(64 * Q), Math.round(144 * Q), prev(d))), 2, 0.3);
    // 한 번 더 넓게 고르기 (벽·바닥이 얼룩져 보이지 않게, 그늘 가장자리는 밝기 차이가 커서 그대로 남음)
    { const a = new Float32Array(S * S * 4); for (const r of at) for (let j = 0; j < r.h; j++) for (let i = 0; i < r.w; i++) { const q = (r.y + j) * S + r.x + i; a.set([d[q * 3], d[q * 3 + 1], d[q * 3 + 2], 1], q * 4); } d = clean(a, 5, 0.09); }
    for (const w of ws) w.terminate();
    // 밝기 맞추기: 탁구대 옆 바닥이 1이 되게
    const r = at[0], px = (x, z) => ((r.y + Math.round((0.5 - z / room.D) * r.h)) * S + r.x + Math.round((x / room.W + 0.5) * r.w)) * 3; let s = 0; for (const x of [-2.5, -2, 2, 2.5]) for (const z of [-3, -1, 1, 3]) s += d[px(x, z) + 1] / 16 / (room.bright ?? 1);
    const buf = Buffer.alloc(S * S * 3); for (const h of at) for (let j = -2; j < h.h + 2; j++) for (let i = -2; i < h.w + 2; i++) { // 가장자리 2픽셀 더 칠해 이음매 막기
      const a = ((h.y + Math.min(h.h - 1, Math.max(0, j))) * S + h.x + Math.min(h.w - 1, Math.max(0, i))) * 3, b = ((h.y + j) * S + h.x + i) * 3;
      for (let k = 0; k < 3; k++) buf[b + k] = Math.min(255, Math.round(255 * Math.sqrt(d[a + k] / s / RANGE)));
    }
    const raw = dir + name + '.raw'; writeFileSync(raw, buf);
    const code = `from PIL import Image\nImage.frombytes('RGB',(${S},${S}),open(${JSON.stringify(raw)},'rb').read()).save(${JSON.stringify(dir + name + '.webp')},quality=96,method=6)`, py = PY.find((c) => spawnSync(c, ['-c', code], { stdio: 'inherit' }).status === 0);
    rmSync(raw); if (!py) { console.log('그림 저장 실패: python + Pillow를 확인해 주세요'); process.exit(1); }
    console.log(NAME, '끝', ((Date.now() - t0) / 1000).toFixed(0) + '초', (statSync(dir + name + '.webp').size / 1024).toFixed(0) + 'KB');
  }
}
