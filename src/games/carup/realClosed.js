// 🚗 '광장 톤의 실차' 지붕 있는 4종 (docs/dev/carup.md 3-2): SUV(santafe) · 해치백(pony) · 드리프트 쿠페(sonata) · 타임 세단(grandeur)
//  차체 한 장(bodyLoft) + 지붕·기둥·유리가 한 단면에서 나오는 캐빈. 5강 순정 고급 · 8강 경주/험로 · 11강 진주 흰색. 돌려주는 모양은 realRoadster.js와 같음
import * as THREE from 'three';
import { curve, makeLoft, mix, sheet, tube } from './bodyLoft.js';
import { makeKit } from './realKit.js';
import { realWheel } from './realWheel.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/* W 반폭 · hood/deck [가운데, 어깨] 높이 · belt 창 아래 · yb 바닥 · cab { zA 앞유리 아래, zB 위, zC 뒷유리 위, zD 아래, w0/w1 반폭 아래/위, roof 높이, rc 지붕 모서리 높이, n 각짐, pil [[가운데 z 비율, 폭]] 기둥, end 뒤 기둥 시작 } · door [앞, 뒤] */
const CARS = {
  santafe: { hex: 0x1c449c, W: 1.13, z: [-2.34, 2.3], ax: [-1.45, 1.42], wr: 0.5, tw: [0.34, 0.4, 0.37], hood: [1.33, 1.32], belt: 1.4, deck: [1.4, 1.4], yb: 0.52, p: 7, box: 1, nose: [0.3, 0.98, 0.97], tail: [0.22, 1.0, 0.98], flare: 0.1, cab: { zA: -1.02, zB: -0.74, zC: 2.1, zD: 2.2, w0: 1.06, w1: 0.96, roof: 2.32, rc: 0.17, n: 4.2, c: 0.05, pil: [[0.42, 0.075], [0.715, 0.09]], end: 0.955 }, door: [-0.86, 0.38], sideWing: 1.34, leather: 0x6b5138 },
  pony: { hex: 0x0c8a5e, W: 0.985, z: [-1.9, 1.86], ax: [-1.2, 1.17], wr: 0.385, tw: [0.24, 0.3, 0.27], hood: [0.985, 0.94], belt: 0.995, deck: [0.99, 0.985], yb: 0.27, p: 4.2, box: 0.45, nose: [0.34, 0.66, 0.92], tail: [0.26, 0.7, 0.93], flare: 0.12, cab: { zA: -0.76, zB: -0.22, zC: 1.38, zD: 1.72, w0: 0.88, w1: 0.735, roof: 1.68, rc: 0.15, n: 3, c: 0.07, pil: [[0.4, 0.06]], end: 0.83 }, door: [-0.62, 0.3], sideWing: 1.12, leather: 0x8a6a48 },
  sonata: { hex: 0x5d37b5, W: 1.09, z: [-2.4, 2.34], ax: [-1.48, 1.4], wr: 0.39, tw: [0.27, 0.36, 0.31], hood: [0.9, 0.87], belt: 0.905, deck: [0.945, 0.91], yb: 0.22, p: 3, box: 0.35, nose: [0.42, 0.56, 0.9], tail: [0.34, 0.66, 0.92], flare: 0.16, cab: { zA: -0.76, zB: 0.02, zC: 0.95, zD: 1.62, w0: 0.93, w1: 0.69, roof: 1.42, rc: 0.13, n: 2.7, c: 0.09, pil: [[0.5, 0.05]], end: 0.84 }, door: [-0.6, 0.62], sideWing: 1.36, leather: 0x2b2a30 },
  grandeur: { hex: 0x32363d, W: 1.12, z: [-2.66, 2.64], ax: [-1.62, 1.6], wr: 0.425, tw: [0.27, 0.32, 0.29], hood: [1.045, 1.0], belt: 1.05, deck: [1.05, 1.01], yb: 0.27, p: 5.5, box: 0.85, nose: [0.3, 0.72, 0.95], tail: [0.28, 0.76, 0.95], flare: 0.05, line: 0x22d3ee, cab: { zA: -1.12, zB: -0.56, zC: 1.02, zD: 1.5, w0: 0.99, w1: 0.8, roof: 1.68, rc: 0.13, n: 3.4, c: 0.07, pil: [[0.43, 0.07]], end: 0.85 }, door: [-0.98, 0.1], sideWing: 1.32, leather: 0x5a2f22 },
};

export function buildRealClosed({ type, lv, carHex: raw, geo, mat, basicMat, dented = false }) {
  const S = CARS[type], C = S.cab, plat = lv >= 11, race = lv >= 8 && !plat, st = race ? 1 : plat ? 2 : 0, suv = type === 'santafe', hatch = type === 'pony', coupe = type === 'sonata', sedan = type === 'grandeur';
  const wr = S.wr, R = wr + (suv ? 0.09 : race ? 0.05 : 0.062), [z0, z1] = S.z, [axF, axR] = S.ax, tireW = S.tw[st], low = suv ? 0 : race ? 0.055 : plat ? 0.035 : 0, lineHex = S.line ?? raw;
  const K = makeKit({ lv, race, plat, carHex: S.hex, lineHex, glowLine: sedan, leather: S.leather, geo, mat, basicMat, dented }), { M, put, soft, bodyGroup, frontBumpers, doorPivots } = K; let wingGroup = null;
  M.glass.color.setHex(plat ? 0x5f7480 : race ? 0x44535c : 0x7f979f); M.glass.opacity = 0.46;
  const flare = st === 1 ? S.flare : st === 2 ? S.flare * 0.4 : 0.015, bump = (z, a) => Math.exp(-(((z - a) / (R + 0.1)) ** 2) * 1.4), trim = race || plat ? M.black : M.chrome, my = mix(S.yb, S.belt, 0.56);

  // ── 차체 한 장
  const yl = (c, h, b, d) => { const f = curve([[z0, h - (suv ? 0.02 : 0.07)], [z0 + 0.5, h - 0.01], [C.zA - 0.12, h + 0.01], [C.zA + 0.12, b], [C.zD - 0.1, b + (d - b) * 0.6], [Math.min(z1 - 0.02, C.zD + 0.25), d], [z1, d - 0.03]].filter((q, i, l) => !i || q[0] > l[i - 1][0] + 0.01)); return f; };
  const fc = yl(1, S.hood[0], S.belt + 0.005, S.deck[0]), ff = yl(0, S.hood[1], S.belt, S.deck[1]), lift = suv ? 0 : low * 0.9 + (race && !sedan ? 0.02 : 0);
  const O = [C.zA + 0.1, C.zD - 0.1], ow = C.w0 - 0.1;
  const loft = makeLoft({
    dents: K.dents(S.W, my, (S.door[0] + S.door[1]) / 2), z0, z1, p: S.p, box: S.box, nose: { len: S.nose[0], y: S.nose[1], w: S.nose[2] }, tail: { len: S.tail[0], y: S.tail[1], w: S.tail[2] },
    W: (() => { const f = curve([[z0, S.W * (suv ? 0.985 : 0.95)], [z0 + 0.7, S.W * 0.985], [0, S.W], [z1 - 0.6, S.W * 0.985], [z1, S.W * (suv ? 0.985 : 0.95)]]); return (z) => f(z) + flare * (bump(z, axF) + bump(z, axR)); })(),
    yC: fc, yF: (z) => ff(z) + lift * (bump(z, axF) + bump(z, axR)), yB: curve([[z0, S.yb + 0.06], [z0 + 0.6, S.yb + 0.01], [0, S.yb], [z1 - 0.6, S.yb + 0.01], [z1, S.yb + 0.08]]),
    arches: [axF, axR].map((z) => ({ z, y: wr + low, r: R })), openEnds: O, open: (z) => { const k = (z - (O[0] + O[1]) / 2) / ((O[1] - O[0]) / 2); return Math.abs(k) >= 1 ? 0 : ow * Math.pow(1 - Math.abs(k) ** 9, 1 / 5); },
  });
  K.shell({ loft, z0, z1, axles: [axF, axR], wr, R, low, lip: suv ? (race ? 0.045 : 0.036) : race ? 0.02 : 0.013, lipM: suv && !plat ? M.black : M.body, floor: [S.W * 1.3, z1 - z0 - 0.5, S.yb + 0.07], well: S.W - tireW - 0.16, jaw: [S.nose[0], S.tail[0]] });
  const { B, top, topLine, onSide, sideLine, skirt } = K, fy = S.belt - 0.34;
  skirt(B.edge, (x, y, z, v) => [x * (1 - 0.03 * v), mix(y - 0.004, fy, v), z]); put(new THREE.BoxGeometry(ow * 2, 0.02, O[1] - O[0]), M.cloth, bodyGroup, 0, fy, (O[0] + O[1]) / 2, false);

  // ── 캐빈: 단면(옆 창 → 지붕 모서리 → 지붕 가운데)을 앞뒤로 훑음
  const tw = 0.62, ys = C.roof - C.rc, e = 2 / C.n, sz = (u) => mix(C.zA, C.zD, u);
  const roofPt = (u, s) => { const q = Math.min(1, Math.abs(s)), x = q * C.w1, y = ys + C.rc * Math.pow(1 - Math.pow(q, C.n), 1 / C.n), f = 1 - 2 * u; return V(Math.sign(s) * x, y - 0.03 * (2 * u - 0.9) ** 2, mix(C.zB, C.zC, u) - C.c * f * (1 - q * q)); };
  const wall = (u, v, sd, off = 0) => { const zb = sz(u), a = loft.topAt(zb, C.w0), t = roofPt(u, 1); return V(sd * (mix(C.w0, t.x, v) + 0.022 * Math.sin(Math.PI * v) + off), mix(a.y - 0.008, t.y, v), mix(zb, t.z, v)); };
  const roofM = hatch && !plat ? M.white : M.body, both = (f) => { for (const sd of [1, -1]) f(sd); }, flip = (sd, f) => (sd > 0 ? (u, v) => f(1 - u, v) : f);
  put(sheet((u, v) => { const th = (v * 2 - 1) * (Math.PI / 2); return roofPt(u, Math.sign(th) * Math.pow(Math.abs(Math.sin(th)), 0.8)); }, 8, 18), roofM);
  const pane = (rear) => (u, v) => { const s = u * 2 - 1, k = rear ? 1 : 0, zb = (rear ? C.zD : C.zA) + (rear ? 1 : -1) * C.c * (1 - s * s), a = loft.topAt(zb, s * C.w0), t = roofPt(k, s); return V(mix(a.x, t.x, v) + 0.022 * Math.sin(Math.PI * v) * s, mix(a.y - 0.008, t.y, v), mix(zb, t.z, v)); };
  for (const rear of [false, true]) {
    const p = pane(rear), s = rear ? 1 : -1; put(sheet(p, 14, 4), M.glass, bodyGroup, 0, 0, 0, false);
    put(sheet((u, v) => { const q = p(rear ? u : 1 - u, mix(0.9, 1, v)); q.z += s * 0.006; q.y += 0.004; return q; }, 14, 1), roofM); // 유리 위 이마
    put(tube(Array.from({ length: 13 }, (_, i) => p(i / 12, 0.015)), 0.015, { seg: 24, round: 5 }), M.black); put(tube(Array.from({ length: 13 }, (_, i) => p(i / 12, 0.895).add(V(0, 0.004, s * 0.012))), 0.01, { seg: 24, round: 4 }), trim, bodyGroup, 0, 0, 0, false);
    both((sd) => put(tube([0, 0.3, 0.65, 1].map((v) => p(sd > 0 ? 1 : 0, v)), suv ? 0.042 : 0.034, { seg: 9, round: 7 }), rear && C.end < 0.9 ? M.body : M.body));
  }
  const winEnd = C.end, strip = (sd, a, b, v0, v1, m, off) => put(sheet(flip(sd, (u, v) => wall(mix(a, b, u), mix(v0, v1, v), sd, off)), 5, 6), m);
  both((sd) => {
    put(sheet(flip(sd, (u, v) => wall(u * winEnd, v, sd)), 14, 4), M.glass, bodyGroup, 0, 0, 0, false);
    strip(sd, winEnd, 1, 0, 1, M.body, 0.004); strip(sd, 0, 1, 0.93, 1, roofM, 0.005); // 뒤 기둥 · 지붕 옆단
    for (const [c, w] of C.pil) strip(sd, c - w / 2, c + w / 2, 0, 1, suv || !plat ? M.black : M.black, 0.004);
    const a = 0.028, loop = []; for (let i = 0; i <= 8; i++) loop.push(wall(mix(a, winEnd, i / 8), 0.03, sd, 0.008)); for (let i = 1; i <= 3; i++) loop.push(wall(winEnd, mix(0.03, 0.92, i / 3), sd, 0.008)); for (let i = 7; i >= 0; i--) loop.push(wall(mix(a, winEnd, i / 8), 0.92, sd, 0.008)); for (let i = 2; i >= 1; i--) loop.push(wall(a, mix(0.03, 0.92, i / 3), sd, 0.008));
    put(tube(loop, 0.011, { seg: 48, round: 4, closed: true }), trim, bodyGroup, 0, 0, 0, false);
  });

  // ── 틈 · 손잡이 · 옆 줄 · 거울
  const [d0, d1] = S.door, G = 0.013, dy = S.yb + 0.13, dt = S.belt - 0.035, four = suv || sedan, d2 = four ? axR - R - 0.06 : 0, chip = mix(S.yb, S.belt, 0.62), hy = S.belt - 0.13;
  both((sd) => {
    const door = (a, b, arc) => sideLine([[a, dt], [a, dy + 0.08], [a + 0.06, dy], [b - (arc ? 0.02 : 0.1), dy], [b, dy + 0.1], ...(arc ? [[b + 0.02, wr + 0.2], [b + 0.2, wr + R * 0.95]] : []), [b + (arc ? 0.24 : 0), dt]], G, M.gap, sd, 0.004), knob = (z) => { const h = onSide(z, hy, sd); put(soft(0.035, 0.032, 0.16, 0.014), suv && !plat ? M.black : trim, bodyGroup, h.p.x + sd * 0.014, h.p.y, h.p.z); };
    door(d0, d1); if (!plat) knob(d1 - 0.14); if (four) { door(d1 + 0.02, d2, true); knob(d2 + (suv ? 0.02 : 0)); }
    const run = (y, w, m, l = 0.008) => { sideLine([[axF + R + 0.05, y], [(plat ? d0 : axR - R) - 0.04, y]], w, m, sd, l); if (plat) sideLine([[d1 + 0.02, y], [axR - R - 0.05, y]], w, m, sd, l); };
    if (plat) run(chip, 0.018, M.line); else if (sedan) { run(chip - 0.03, 0.03, M.chrome); if (race) run(chip + 0.045, 0.014, M.line); } else if (hatch) run(chip, race ? 0.05 : 0.016, race ? M.white : M.chrome); else if (coupe && race) run(S.yb + 0.24, 0.022, M.line); else if (suv) run(chip - 0.1, 0.055, M.black);
    sideLine([[axF + R + 0.01, S.yb + 0.05], [axR - R - 0.01, S.yb + 0.05]], suv ? 0.11 : 0.075, race ? M.carbon : M.black, sd, 0.008);
    if (race && !suv) { const l = axR - axF - 2 * R - 0.02; put(soft(0.12, 0.035, l, 0.015), M.carbon, bodyGroup, sd * (S.W + 0.01), S.yb + 0.02, (axF + axR) / 2); }
    if (suv) { const l = axR - axF - 2 * R - 0.1; put(soft(0.16, 0.05, l, 0.022), M.black, bodyGroup, sd * (S.W + 0.05), S.yb + 0.0, (axF + axR) / 2); }
    const s = onSide(axF - R - 0.09, chip, sd); put(soft(0.02, 0.05, 0.11, 0.009), M.amber, bodyGroup, s.p.x + sd * 0.004, s.p.y, s.p.z, false);
    const mb = wall(0.055, 0.12, sd), k = suv ? 1.35 : 1; put(tube([mb, V(mb.x + sd * 0.1, mb.y + 0.03, mb.z)], 0.016, { seg: 2, round: 5 }), M.black); put(soft(0.19 * k, 0.12 * k, 0.09, 0.035, 2), plat || coupe ? M.body : trim, bodyGroup, mb.x + sd * (0.1 + 0.08 * k), mb.y + 0.05, mb.z); put(new THREE.PlaneGeometry(0.155 * k, 0.09 * k), M.reflector, bodyGroup, mb.x + sd * (0.1 + 0.08 * k), mb.y + 0.05, mb.z + 0.0465, false);
  });
  const hx = S.W * 0.8, hz0 = z0 + (suv ? 0.12 : 0.24), hz1 = C.zA - C.c - 0.06;
  topLine([[hz1, -hx], [hz0 + 0.14, -hx * 0.95], [hz0, -hx * 0.8], [hz0 - 0.03, 0], [hz0, hx * 0.8], [hz0 + 0.14, hx * 0.95], [hz1, hx], [hz1 - 0.02, 0]], G, M.gap, 0.004, true);
  if (coupe || sedan) topLine([[C.zD + C.c + 0.05, -C.w0 * 0.86], [z1 - 0.15, -C.w0 * 0.86], [z1 - 0.1, 0], [z1 - 0.15, C.w0 * 0.86], [C.zD + C.c + 0.05, C.w0 * 0.86], [C.zD + C.c + 0.07, 0]], G, M.gap, 0.004, true);
  if (plat) both((sd) => topLine([[hz0 + 0.08, sd * hx * 0.62], [hz1 - 0.05, sd * hx * 0.76]], 0.014, M.line, 0.006));
  if (race && (hatch || coupe)) both((sd) => { for (let i = 0; i < 4; i++) { const q = top(mix(hz0, hz1, 0.55) + i * 0.085, sd * 0.34), o = put(soft(0.22, 0.012, 0.034, 0.006), M.black, bodyGroup, q.p.x, q.p.y + 0.004, q.p.z, false); o.rotation.x = -0.25; } });
  if (race && hatch) both((sd) => topLine([[hz0 + 0.02, sd * 0.13], [hz1, sd * 0.13]], 0.15, M.white, 0.005));

  // ── 앞: 그릴 · 램프
  const Fz = (x, y, rear) => loft.face(Math.abs(x), y, rear), lampY = suv ? 1.06 : hatch ? 0.72 : coupe ? 0.655 : 0.79, lampX = suv ? 0.84 : hatch ? 0.68 : coupe ? 0.76 : 0.79;
  const grille = (w, y0, y1, nx, ny, frame, bars, r = 0.018) => {
    const gp = (u, v, o) => { const x = (u * 2 - 1) * w, y = mix(y0, y1, v), p = V(x, y, Fz(x, y)); p.z -= o; return p; }; put(sheet((u, v) => gp(u, v, 0.007), 14, 5), M.dark, bodyGroup, 0, 0, 0, false);
    const l = []; for (let i = 0; i <= 10; i++) l.push(gp(i / 10, 0, 0.014)); for (let i = 1; i <= 3; i++) l.push(gp(1, i / 4, 0.014)); for (let i = 10; i >= 0; i--) l.push(gp(i / 10, 1, 0.014)); for (let i = 3; i >= 1; i--) l.push(gp(0, i / 4, 0.014)); if (frame) put(tube(l, r, { seg: 40, round: 4, closed: true }), frame);
    for (let i = 1; i < ny; i++) put(tube(Array.from({ length: 7 }, (_, k) => gp(k / 6, i / ny, 0.015)), 0.008, { seg: 8, round: 4 }), bars, bodyGroup, 0, 0, 0, false); for (let i = 1; i < nx; i++) put(tube([gp(i / nx, 0.03, 0.014), gp(i / nx, 0.5, 0.014), gp(i / nx, 0.97, 0.014)], 0.007, { seg: 2, round: 4 }), bars, bodyGroup, 0, 0, 0, false);
  };
  let lampZ, lampR, lampH = 0;
  if (suv || hatch) { lampR = suv ? 0.17 : 0.145; lampZ = Fz(lampX, lampY) - 0.028; grille(suv ? 0.6 : 0.5, suv ? 0.92 : 0.63, suv ? 1.19 : 0.82, suv ? 9 : 0, suv ? 1 : 5, plat ? M.black : race ? M.black : suv ? M.black : M.chrome, suv ? (plat ? M.chrome : M.body) : trim); both((sd) => { K.lamp(sd * lampX, lampY, lampR, lampZ, false, trim); }); }
  else if (coupe) { lampR = 0.25; lampH = plat ? 0.085 : 0.12; lampZ = Fz(lampX - 0.12, lampY) - 0.012; both((sd) => { K.boxLamp(sd * lampX, lampY, 0.5, lampH, lampZ + 0.02, { ring: M.black, split: 2 }).rotation.y = -sd * 0.16; }); grille(0.44, lampY - 0.045, lampY + 0.045, 0, 3, M.black, M.black, 0.01); }
  else { lampR = 0.25; lampH = 0.18; lampZ = Fz(lampX, lampY) - 0.02; both((sd) => K.boxLamp(sd * lampX, lampY, 0.5, 0.18, lampZ, { split: 2, ring: race ? M.black : M.chrome })); grille(0.46, 0.68, 0.92, plat ? 0 : 15, plat ? 5 : 1, race ? M.black : M.chrome, race ? M.black : M.chrome, 0.022); }
  if (plat && sedan) for (const rear of [0, 1]) put(tube(Array.from({ length: 15 }, (_, i) => { const x = (i / 7 - 1) * 1.0, y = rear ? 0.9 : 0.955; return V(x, y, Fz(x, y, !!rear) + (rear ? 0.012 : -0.012)); }), 0.012, { seg: 28, round: 5 }), M.line, bodyGroup, 0, 0, 0, false);
  // 범퍼 · 아랫입
  const by = suv ? 0.68 : hatch ? 0.44 : coupe ? 0.4 : 0.5, bow = (rear, y, w, out, drop) => Array.from({ length: 15 }, (_, i) => { const k = i / 7 - 1, s = rear ? 1 : -1; return V(k * w, y, (rear ? z1 : z0) + s * out - s * drop * Math.pow(Math.abs(k), 5)); });
  if (suv || !(race || plat) || (sedan && !plat)) if (!coupe) for (const rear of [false, true]) { // 따로 달린 범퍼
    const m = suv ? M.black : race ? M.body : M.chrome, h = suv ? 0.085 : sedan ? 0.062 : 0.042, o = put(tube(bow(rear, by, S.W * (suv ? 0.98 : 0.93), 0.05, suv ? 0.12 : 0.26), h, { seg: 40, round: 7, flat: suv ? 1.1 : 1.35 }), m); if (!rear) frontBumpers.push(o);
    if (!suv) put(tube(bow(rear, by, S.W * 0.9, 0.05 + h * 0.98, 0.26), 0.012, { seg: 34, round: 4 }), M.black, bodyGroup, 0, 0, 0, false); both((sd) => put(soft(0.07, h * 2.7, 0.07, 0.02), suv ? M.chrome : M.black, bodyGroup, sd * S.W * 0.42, by, (rear ? z1 : z0) + (rear ? 1 : -1) * (0.05 + h * 0.8)));
  }
  const mouth = (w, y0, y1) => grille(w, y0, y1, 0, race ? 4 : 3, M.black, M.carbon, 0.014);
  if (coupe) mouth(race ? 0.72 : 0.5, 0.36, race ? 0.55 : 0.5); else if ((race || plat) && hatch) mouth(0.5, 0.38, 0.52); else if (plat && sedan) mouth(0.7, 0.4, 0.54);
  if (race && coupe) { const z = Fz(0, 0.45) - 0.0; put(soft(1.2, 0.13, 0.03, 0.01), M.reflector, bodyGroup, 0, 0.455, z + 0.004, false); for (let i = 0; i < 5; i++) put(new THREE.BoxGeometry(1.18, 0.006, 0.012), M.dark, bodyGroup, 0, 0.405 + i * 0.025, z - 0.014, false); }
  if (!suv) { // 앞 입술: 순정 얇게 · 경주 크게
    const d = race ? 0.13 : 0.03, y = S.yb + (race ? 0.0 : 0.05), w = S.W * (race ? 0.98 : 0.88), pt = (k, o) => V(k * w, y, z0 + 0.1 - o + 0.3 * Math.pow(Math.abs(k), 4));
    for (const [yy, f] of [[0.013, 1], [-0.013, 0]]) put(sheet((u, v) => { const p = pt(u * 2 - 1, mix(d, -0.26, f ? v : 1 - v)); p.y += yy; return p; }, 22, 1), race ? M.carbon : M.black);
    const o = put(tube(Array.from({ length: 13 }, (_, i) => pt(i / 6 - 1, d)), 0.015, { seg: 26, round: 6 }), race ? (sedan ? M.line : M.carbon) : M.black); if (!frontBumpers.length) frontBumpers.push(o);
    if (race) { put(sheet((u, v) => { const p = pt(u * 2 - 1, -0.0); p.y += v * 0.13; return p; }, 22, 1), M.carbon); if (coupe) both((sd) => { for (const q of [0, 1]) { const c = put(soft(0.17, 0.014, 0.2, 0.006), M.carbon, bodyGroup, sd * (S.W * 0.97), 0.42 + q * 0.12, z0 + 0.32 + q * 0.04); c.rotation.set(0.2, 0, sd * 0.15); } }); }
  }

  // ── 뒤: 등 · 번호판(글자 없음) · 배기구
  const ry = suv ? 1.12 : hatch ? 0.78 : coupe ? 0.72 : 0.8, bk = (x, y) => Fz(x, y, true) + 0.012;
  both((sd) => {
    if (suv) { K.boxLamp(sd * 0.95, ry, 0.15, 0.34, bk(0.92, ry), { s: 1, m: M.red, ring: M.black }); put(soft(0.12, 0.07, 0.02, 0.01), M.amber, bodyGroup, sd * 0.95, ry - 0.1, bk(0.92, ry) + 0.022, false); }
    else if (hatch) { K.boxLamp(sd * 0.72, ry, 0.27, 0.15, bk(0.72, ry), { s: 1, m: M.red, ring: trim }); put(soft(0.07, 0.11, 0.012, 0.006), M.amber, bodyGroup, sd * 0.81, ry, bk(0.72, ry) + 0.022, false); }
    else if (coupe) { for (const x of [0.62, 0.86]) { const q = put(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 20), M.red, bodyGroup, sd * x, ry, bk(x - 0.05, ry) - 0.004, false); q.rotation.x = Math.PI / 2; put(new THREE.TorusGeometry(0.09, 0.013, 6, 22), M.black, bodyGroup, sd * x, ry, bk(x - 0.05, ry) + 0.01, false); put(new THREE.CircleGeometry(0.035, 12), M.reflector, bodyGroup, sd * x, ry, bk(x - 0.05, ry) + 0.013, false); } }
    else K.boxLamp(sd * 0.72, ry, 0.62, 0.17, bk(0.78, ry), { s: 1, m: M.red, ring: race ? M.black : M.chrome });
  });
  const py = suv ? 0.82 : hatch ? 0.62 : coupe ? 0.52 : 0.62; put(soft(0.5, 0.16, 0.016, 0.008), M.black, bodyGroup, suv ? -0.45 : 0, py, bk(0, py) - 0.002); put(soft(0.46, 0.125, 0.02, 0.008), M.white, bodyGroup, suv ? -0.45 : 0, py, bk(0, py) + 0.002);
  const exY = S.yb + (suv ? 0.02 : 0.11), exX = coupe ? 0.56 : 0.5, er = race ? 0.068 : 0.046; for (const sd of lv >= 8 || coupe || sedan ? [1, -1] : [1]) { for (const [r, m, l] of [[er, M.chrome, 0.3], [er * 0.88, M.dark, 0.28]]) put(new THREE.CylinderGeometry(r, r, l, 16, 1, m === M.chrome), m, bodyGroup, sd * exX, exY, z1 - 0.12, m === M.chrome).rotation.x = Math.PI / 2; put(new THREE.TorusGeometry(er * 0.96, 0.008, 6, 18), M.chrome, bodyGroup, sd * exX, exY, z1 + 0.03, false); }
  if (race && !suv) { put(soft(S.W * 1.3, 0.03, 0.34, 0.012), M.carbon, bodyGroup, 0, S.yb + 0.035, z1 - 0.13); for (const x of [-0.3, -0.1, 0.1, 0.3]) put(new THREE.BoxGeometry(0.014, 0.1, 0.32), M.carbon, bodyGroup, x, S.yb + 0.08, z1 - 0.14); }

  // ── 차 안: 계기판 · 운전대 · 의자 (유리 너머로 보이는 만큼만)
  const dash = C.zA + 0.3, sit = Math.max(d0 + 0.75, dash + 0.72), sx = S.W * 0.42, sh = Math.min(0.5, C.roof - S.belt - 0.17);
  put(soft(ow * 1.92, 0.12, 0.34, 0.05), M.black, bodyGroup, 0, S.belt - 0.02, dash); const wh = new THREE.Group(); wh.position.set(-sx, S.belt + 0.03, dash + 0.26); wh.rotation.x = -0.42; bodyGroup.add(wh); put(new THREE.TorusGeometry(0.17, 0.017, 7, 24), M.black, wh, 0, 0, 0, false); put(soft(0.3, 0.05, 0.02, 0.01), M.black, wh, 0, 0, 0, false);
  const seat = (x, z, w) => { const b = put(soft(w, 0.36 + sh * 0.62, 0.15, 0.06, 2), M.leather, bodyGroup, x, S.belt + sh * 0.31 - 0.18, z); b.rotation.x = 0.16; for (const o of w > 1 ? [-0.45, 0.45] : [0]) { const h = put(soft(0.26, 0.15, 0.1, 0.045, 2), M.leather, bodyGroup, x + o, S.belt + sh * 0.8, z + 0.07); h.rotation.x = 0.16; } };
  both((sd) => seat(sd * sx, sit, 0.5)); if (C.zD - sit > 0.95 && !(race && !suv)) seat(0, Math.min(sit + 0.85, C.zC - 0.1), S.W * 1.5);
  if (race && !suv) { const z = sit + 0.34; put(tube([V(-C.w1 + 0.07, S.belt - 0.3, z), V(-C.w1 + 0.1, ys - 0.06, z), V(-C.w1 + 0.24, C.roof - 0.1, z), V(C.w1 - 0.24, C.roof - 0.1, z), V(C.w1 - 0.1, ys - 0.06, z), V(C.w1 - 0.07, S.belt - 0.3, z)], 0.026, { seg: 30, round: 6 }), M.black); put(tube([V(-C.w1 + 0.1, S.belt, z), V(C.w1 - 0.2, C.roof - 0.13, z)], 0.02, { seg: 2, round: 6 }), M.black); }

  // ── 차마다 다른 것
  if (suv) {
    const ry0 = C.roof + 0.075, rx = C.w1 * 0.86, a = C.zB + 0.25, b = C.zC - 0.2; // 지붕 짐칸
    both((sd) => { put(tube([V(sd * rx, ry0, a), V(sd * rx, ry0, b)], 0.022, { seg: 2, round: 6 }), M.black); for (const z of [a + 0.1, (a + b) / 2, b - 0.1]) put(soft(0.05, 0.14, 0.08, 0.015), M.black, bodyGroup, sd * rx, C.roof - 0.0, z); });
    for (let i = 0; i <= 7; i++) put(new THREE.BoxGeometry(rx * 2, 0.02, 0.035), M.black, bodyGroup, 0, ry0, mix(a, b, i / 7));
    const sp = realWheel({ kind: plat ? 'glow' : race ? 'race' : 'steel', wr: wr * 0.86, tireW: 0.24, sx: 1, geo, mat, basicMat, tint: plat ? 0xb9c4d6 : undefined, shine: 0x6f9cff }); sp.rotation.y = -Math.PI / 2; sp.position.set(0.3, 1.12, z1 + 0.13); bodyGroup.add(sp); // 뒤에 단 바퀴
    if (race || plat) { // 앞 보호대 + 둥근 보조등
      const zz = z0 - 0.17, bar = [V(-0.52, 0.62, zz + 0.02), V(-0.5, 0.95, zz), V(-0.4, 1.08, zz), V(0.4, 1.08, zz), V(0.5, 0.95, zz), V(0.52, 0.62, zz + 0.02)], bm = plat ? M.chrome : M.black; frontBumpers.push(put(tube(bar, 0.034, { seg: 34, round: 7 }), bm)); put(tube([V(-0.5, 0.86, zz), V(0.5, 0.86, zz)], 0.024, { seg: 2, round: 6 }), bm);
      if (race) for (const x of [-0.36, -0.12, 0.12, 0.36]) K.lamp(x, 1.2, 0.105, zz - 0.02, false, M.black); else for (const x of [-0.3, 0.3]) K.lamp(x, 0.965, 0.08, zz - 0.05, false);
      put(soft(1.1, 0.07, 0.09, 0.03), M.black, bodyGroup, 0, C.roof + 0.1, C.zB + 0.13); for (let i = 0; i < 6; i++) put(new THREE.PlaneGeometry(0.14, 0.036), M.bulb, bodyGroup, (i - 2.5) * 0.175, C.roof + 0.1, C.zB + 0.083, false).rotation.y = Math.PI;
      both((sd) => put(soft(0.3, 0.26, 0.016, 0.006), race ? M.line : M.black, bodyGroup, sd * (S.W - 0.12), 0.38, axR + R + 0.03));
    }
    if (plat) { put(soft(1.1, 0.2, 1.5, 0.09, 2), M.body, bodyGroup, 0, ry0 + 0.12, 0.75); put(soft(1.11, 0.016, 1.51, 0.007), M.line, bodyGroup, 0, ry0 + 0.1, 0.75, false); }
  }
  if (hatch && race) for (const x of [-0.42, -0.15, 0.15, 0.42]) K.lamp(x, 0.6, 0.1, z0 - 0.075, false, M.black);
  if (hatch && plat) both((sd) => K.lamp(sd * 0.34, 0.6, 0.08, Fz(0.34, 0.6) - 0.05, false));
  const blade = (w, d, y, m = M.carbon) => { const g = sheet((u, v) => { const a = v * Math.PI * 2, c = Math.cos(a), t = Math.sin(a); return V((u * 2 - 1) * w, y + 0.018 * t + 0.03 * (c * 0.5 + 0.5) ** 2, (c * d) / 2); }, 8, 16); put(g, m, wingGroup, 0, 0, 0); both((sd) => { const e0 = put(soft(0.018, 0.17, d + 0.08, 0.007), m, wingGroup, sd * w, y + 0.0, 0); void e0; }); };
  if (race || (plat && !suv)) {
    wingGroup = new THREE.Group(); bodyGroup.add(wingGroup);
    if (hatch || suv) { wingGroup.position.set(0, C.roof - 0.075, C.zC + 0.09); put(sheet((u, v) => { const a = v * Math.PI * 2, x = u * 2 - 1; return V(x * C.w1 * 0.88, 0.02 * Math.sin(a) + 0.045 * (Math.cos(a) * 0.5 + 0.5) - 0.05 * Math.abs(x) ** 4, 0.17 * Math.cos(a) + 0.05); }, 14, 14), plat ? M.body : M.carbon, wingGroup); }
    else if (coupe && race) { wingGroup.position.set(0, S.deck[0], z1 - 0.2); blade(1.04, 0.36, 0.42); both((sd) => { const q = put(soft(0.022, 0.46, 0.13, 0.009), M.black, wingGroup, sd * 0.55, 0.2, -0.03); q.rotation.x = 0.14; put(new THREE.BoxGeometry(0.022, 0.03, 0.38), M.line, wingGroup, sd * 1.04, 0.49, 0, false); }); }
    else { wingGroup.position.set(0, S.deck[0] - 0.055, z1 - 0.17); put(sheet((u, v) => { const a = v * Math.PI * 2, x = u * 2 - 1; return V(x * S.W * 0.84, 0.03 + 0.02 * Math.sin(a) + 0.05 * (Math.cos(a) * 0.5 + 0.5), 0.1 * Math.cos(a) - 0.12 * x ** 4); }, 16, 14), plat ? M.body : sedan ? M.body : M.carbon, wingGroup); if (sedan || plat) put(tube(Array.from({ length: 9 }, (_, i) => { const x = i / 4 - 1; return V(x * S.W * 0.82, 0.088, 0.1 - 0.12 * x ** 4); }), 0.008, { seg: 20, round: 4 }), M.line, wingGroup, 0, 0, 0, false); }
  }

  if (plat) K.scissor({ dz0: d0, dz1: d1, y0: dy, y1: dt, line: chip });
  if (dented) K.dent({ hood: [hz0 + 0.03, hz1, hx * 0.86], lamp: [lampX, lampY, lampZ, lampR, lampH] });

  // ── 바퀴
  const spec = [suv || hatch ? { kind: 'steel' } : { kind: 'five' }, { kind: suv ? 'race' : hatch ? 'five' : coupe ? 'race' : 'five', tint: suv ? undefined : hatch ? 0xd8dade : coupe ? 0xdfe2e6 : 0x3a3f46 }, { kind: 'glow', tint: 0xc3ccd8, shine: sedan ? 0x6ff0ff : suv ? 0x7fa8ff : hatch ? 0x6ff0b8 : 0xb79bff }][st];
  const wheels = []; for (const sx2 of [-1, 1]) for (const z of [axF, axR]) { const x = sx2 * (loft.sideAt(z, wr + R - 0.03).x - tireW / 2 - (suv ? 0.02 : race ? 0 : 0.035)), g = realWheel({ ...spec, wr, tireW, sx: sx2, geo, mat, basicMat }); g.position.set(x, wr, z); wheels.push({ g, sx: sx2, sz: Math.sign(z), x, z }); }
  K.lower(low);
  return {
    bodyGroup, wheels, frontBumpers, headMeshes: [], flicker: K.flicker, wingGroup, doorPivots,
    anchors: { bw: S.W * 2 + 0.05 + flare, bl: z1 - z0, wr, tireW, wheelX: wheels[2].x, axle: axR, hood: { z0: hz0 + 0.1, z1: hz1, y: S.hood[0] - low }, sideWing: { z: (d0 + d1) / 2 + 0.1, y: my - low, span: S.sideWing }, dentSpot: { z: 0, y: my, x: S.W }, head: { x: lampX, y: lampY - low, z: lampZ - 0.02 }, doorH: 0.44, exhaustY: exY - low, exhaustOffset: exX, rearZ: z1, sideAccentY: chip - low, hoodLineY: S.hood[0] + 0.012 - low, hoodSlope: suv ? 0 : -0.02 },
  };
}
