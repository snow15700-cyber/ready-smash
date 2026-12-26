// 🧰 방 모양 만드는 도구 (three 없음 — 그늘 굽는 scripts/look-bake.mjs와 화면 build.js가 같이 씀, docs/dev/graphics.md 5-3장)
// 모든 것을 '조각(patch)'으로: 가로 u · 세로 v (0~1) → 자리 P. 조각 하나 = 그늘 그림 한 칸.
// ⚠️ 여러 대화가 같이 쓰는 파일: 지금 있는 것의 결과를 바꾸면 다른 방의 구운 그늘이 어긋남 → 더하기만 할 것
// kind: 0 칠한 벽·무광 · 1 나무 · 2 천 · 3 매끈한 칠·쇠 · 4 빛나는 등 · 5 창밖 풍경 · 6 벽돌 · 7 바구니
export const K = { wall: 0, wood: 1, cloth: 2, paint: 3, lamp: 4, view: 5, brick: 6, wicker: 7 };
const { sin, cos, PI, hypot, abs, max, min } = Math;

// 조각 하나: { kind, color, nu, nv, P, su, sv(실제 크기 m), dens(그늘 그림 촘촘함), grp, glow?(빛 세기), view?(눈에 보이는 밝기), emit?(옆으로도 비춤), pane?(햇빛이 지나감), holes?, ghost?(빛을 안 막음), env?(굽기·반사에만 쓰고 화면엔 안 그림), floor?, flip? }
// grp = 같이 움직이는 물건 번호 (경기 시작 물결 때 물건마다 '뿅' 솟음, 0 = 방 자체라 원으로 잘림)
export function createKit() {
  const out = [], frames = [];
  let grp = 0, groups = 0;
  const thing = () => { grp = ++groups; }; // 여기부터 새 물건
  const shell = () => { grp = 0; }; // 여기부터 방 자체
  const add = (o) => {
    for (let i = frames.length - 1; i >= 0; i--) { const [x, y, z, c, s] = frames[i], P = o.P; o = { ...o, P: (u, v) => { const [a, b, d] = P(u, v); return [x + a * c + d * s, y + b, z - a * s + d * c]; } }; }
    out.push({ nu: 1, nv: 1, dens: 1, grp, ...o });
  };
  // fn 안에서 더한 것을 (x, y, z)로 옮기고 세로축으로 ry만큼 돌림. 겹쳐 쓸 수 있음
  const at = (x, y, z, ry, fn) => { frames.push([x, y, z, cos(ry), sin(ry)]); fn(); frames.pop(); };
  // 네모 상자. skip = 안 만들 면('x-' 'x+' 'y-' 'y+' 'z-' 'z+'), ry = 세로축 돌리기, rz = 앞뒤축 돌리기
  const box = (w, h, d, x, y, z, kind, color, { skip = '', ry = 0, rz = 0, rx = 0, dens = 1, glow = 0 } = {}) => {
    const at = (a, b, c) => {
      let [p, q, r] = [a, b, c], t;
      if (rx) { t = q * cos(rx) - r * sin(rx); r = q * sin(rx) + r * cos(rx); q = t; }
      if (rz) { t = p * cos(rz) - q * sin(rz); q = p * sin(rz) + q * cos(rz); p = t; }
      if (ry) { t = p * cos(ry) + r * sin(ry); r = -p * sin(ry) + r * cos(ry); p = t; }
      return [x + p, y + q, z + r];
    };
    const X = w / 2, Y = h / 2, Z = d / 2, F = (id, su, sv, P) => { if (!skip.includes(id)) add({ kind, color, su, sv, P, dens, glow }); };
    F('x+', d, h, (u, v) => at(X, (v * 2 - 1) * Y, (1 - u * 2) * Z));
    F('x-', d, h, (u, v) => at(-X, (v * 2 - 1) * Y, (u * 2 - 1) * Z));
    F('y+', w, d, (u, v) => at((u * 2 - 1) * X, Y, (1 - v * 2) * Z));
    F('y-', w, d, (u, v) => at((u * 2 - 1) * X, -Y, (v * 2 - 1) * Z));
    F('z+', w, h, (u, v) => at((u * 2 - 1) * X, (v * 2 - 1) * Y, Z));
    F('z-', w, h, (u, v) => at((1 - u * 2) * X, (v * 2 - 1) * Y, -Z));
  };
  // 막대: a → b, 반지름 r
  const rod = (a, b, r, kind, color, n = 8, r2 = r, o = {}) => {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hypot(...d), w = d.map((q) => q / L);
    const t = abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    let e = [t[1] * w[2] - t[2] * w[1], t[2] * w[0] - t[0] * w[2], t[0] * w[1] - t[1] * w[0]]; const l = hypot(...e); e = e.map((q) => q / l);
    const f = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]];
    add({ kind, color, nu: n, smooth: true, su: 2 * PI * r, sv: L, P: (u, v) => { const q = u * 2 * PI, R = r + (r2 - r) * v; return [0, 1, 2].map((i) => a[i] + d[i] * v + (e[i] * cos(q) + f[i] * sin(q)) * R); }, ...o });
  };
  // 돌려 만든 모양 (화분·냄비·바구니·접시): prof = [[반지름, 높이], …] 아래에서 위로
  const lathe = (x, y, z, prof, kind, color, n = 14, o = {}) => {
    const m = prof.length - 1; let L = 0, R = 0; prof.forEach((p, i) => { R = max(R, p[0]); if (i) L += hypot(p[0] - prof[i - 1][0], p[1] - prof[i - 1][1]); });
    add({ kind, color, nu: n, nv: m, smooth: true, su: 2 * PI * R, sv: L, P: (u, v) => { const f = v * m, i = min(m - 1, f | 0), k = f - i, q = u * 2 * PI, r = prof[i][0] + (prof[i + 1][0] - prof[i][0]) * k; return [x + cos(q) * r, y + prof[i][1] + (prof[i + 1][1] - prof[i][1]) * k, z - sin(q) * r]; }, ...o });
  };
  // 둥근 덩어리 (빵·잎·공): 반지름 rx·ry·rz
  const blob = (x, y, z, rx, ry, rz, kind, color, { n = 10, m = 6, turn = 0, ...o } = {}) => {
    const c = cos(turn), s = sin(turn);
    add({ kind, color, nu: n, nv: m, smooth: true, su: 2 * PI * max(rx, rz), sv: PI * ry, P: (u, v) => { const q = u * 2 * PI, h = (max(0.02, min(0.98, v)) - 0.5) * PI, a = cos(q) * cos(h) * rx, b = -sin(q) * cos(h) * rz; return [x + a * c + b * s, y + sin(h) * ry, z - a * s + b * c]; }, ...o });
  };
  // 네모 판 하나: 가운데 (x, y, z), 앞(+z)을 봄 — 다른 쪽을 보게 하려면 at()으로 돌림
  const plate = (w, h, x, y, z, kind, color, o = {}) => add({ kind, color, su: w, sv: h, P: (u, v) => [x + (u - 0.5) * w, y + (v - 0.5) * h, z], ...o });
  // 방의 네 벽 가운데로 옮겨 주기: 벽을 마주 보고 섰을 때 x = 왼→오른쪽, z = 벽에서 방 안쪽으로 나온 거리
  const onWall = (side, { W, D }, fn) => at(side === 'l' ? -W / 2 : side === 'r' ? W / 2 : 0, 0, side === 'f' ? -D / 2 : side === 'b' ? D / 2 : 0, { f: 0, b: PI, l: PI / 2, r: -PI / 2 }[side], fn);
  return { out, add, at, thing, shell, box, rod, lathe, blob, plate, onWall };
}

// 탁구대: 화면에는 안 그리고(진짜 탁구대가 따로 있음) 그늘 굽기에만 씀 — 바닥에 그늘이 지고 파란 빛이 조금 물듦
export function tableParts() {
  const o = [], B = (w, h, d, x, y, z, color) => {
    const X = w / 2, Y = h / 2, Z = d / 2, F = (P) => o.push({ kind: 3, color, nu: 1, nv: 1, su: 1, sv: 1, dens: 0.1, P });
    F((u, v) => [x + X, y + (v * 2 - 1) * Y, z + (1 - u * 2) * Z]); F((u, v) => [x - X, y + (v * 2 - 1) * Y, z + (u * 2 - 1) * Z]);
    F((u, v) => [x + (u * 2 - 1) * X, y + Y, z + (1 - v * 2) * Z]); F((u, v) => [x + (u * 2 - 1) * X, y - Y, z + (v * 2 - 1) * Z]);
    F((u, v) => [x + (u * 2 - 1) * X, y + (v * 2 - 1) * Y, z + Z]); F((u, v) => [x + (1 - u * 2) * X, y + (v * 2 - 1) * Y, z - Z]);
  };
  B(1.525, 0.035, 2.74, 0, 0.7425, 0, '#2a62b0'); B(1.42, 0.06, 2.64, 0, 0.69, 0, '#2b2f3a');
  for (const x of [-0.6, 0.6]) for (const z of [-1.1, -0.3, 0.3, 1.1]) B(0.05, 0.72, 0.05, x, 0.36, z, '#2b2f3a');
  return o;
}

export const hex = (c) => { const n = parseInt(c.slice(1), 16), f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return [f(n >> 16), f((n >> 8) & 255), f(n & 255)]; };

// 그늘 그림 한 장에 조각 자리 잡기 (굽는 쪽·그리는 쪽이 같은 계산) → 조각마다 { x, y, w, h } 픽셀. 가장 낮은 빈자리부터 채움
export function pack(parts, S = 1024, ppm = 22) {
  const px = (v) => max(2, Math.round(v));
  for (let k = ppm; ; k *= 0.96) {
    const r = parts.map((p, i) => ({ i, w: px(p.su * k * p.dens), h: px(p.sv * k * p.dens) })).sort((a, b) => b.h - a.h || b.w - a.w || a.i - b.i);
    const at = [], top = new Int32Array(S); let ok = true;
    for (const q of r) {
      const w = q.w + 4, h = q.h + 4; let best = 1e9, bx = -1;
      for (let x = 0; x + w <= S;) {
        let y = 0, last = x; for (let i = x; i < x + w; i++) if (top[i] > y) y = top[i];
        if (y < best) { best = y; bx = x; }
        const y0 = top[x]; while (last < S && top[last] === y0) last++; // 높이가 바뀌는 곳에서만 다시 봄
        x = last;
      }
      if (bx < 0 || best + h > S) { ok = false; break; }
      top.fill(best + h, bx, bx + w); at[q.i] = { x: bx + 2, y: best + 2, w: q.w, h: q.h };
    }
    if (ok) return { at, S, ppm: k };
  }
}
