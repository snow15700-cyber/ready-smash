// 🏛️ 역사관 방 공통 틀 (docs/dev/museum.md 5장): 벽·아치 입구·밝은 문·책상 컴퓨터·줄 울타리·유리 상자. 방 12 × 8m, 앞(+z)과 천장은 열어 둠
import * as THREE from 'three';
import { M, box, cyl, sphere, group, rod, tube, slab, board, seeded } from './kit.js';
import { bakeWithMoving } from '../fishing/friendBake.js';

export const UI = "'Pretendard Variable', Pretendard, sans-serif", TITLE = "'Gowun Batang', serif";
export const CREAM = 0xe9dfcf, WOOD = 0x9a5f38, X = 6, Z0 = -4, Z1 = 4, HT = 3.7, DZ = 2.05, BAY = 0.72, CX = [-3.55, 0, 3.55], COLS = [-5.83, -1.775, 1.775, 5.83];
const GOLD = { metalness: 0.4, roughness: 0.35 }, gm = new Map(); export const glowM = (c, i = 1) => { const k = c + ':' + i; if (!gm.has(k)) gm.set(k, new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i })); return gm.get(k); };
export const lines = (c, list, x, y0, align = 'left') => { let y = y0; c.textAlign = align; c.textBaseline = 'alphabetic'; for (const [t, px, col = '#3a2c3f', font = UI, w = 600] of list) { y += px * 1.45; if (t) { c.font = `${w} ${px}px ${font}`; c.fillStyle = col; c.fillText(t, x, y); } } };
export const paper = (p, w, h, x, y, z, list, o = {}) => board(p, w, h, x, y, z, (c, W, H) => { c.fillStyle = o.bg || '#fff8e8'; c.fillRect(0, 0, W, H); lines(c, list, o.center ? W / 2 : W * 0.075, o.y0 ?? 20, o.center ? 'center' : 'left'); }, { px: o.px || 1024 });

const fit = (c, t, W, px, f) => { do { c.font = f(px); px -= 2; } while (c.measureText(t).width > W && px > 8); };
export const tag = (p, t, x, y, z, w = 0.8, o = {}) => { const h = w * 0.27; box(p, w + 0.08, h + 0.07, 0.05, M(o.frame || 0xb98a5a), x, y, z, 0.02); return board(p, w, h, x, y, z + 0.028, (c, W, H) => { c.fillStyle = '#fff8e8'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#3a2c3f'; fit(c, t, W * 0.9, H * 0.56, (q) => `700 ${q}px ${TITLE}`); c.fillText(t, W / 2, H * 0.53); }, { px: 384 }); };

export function wainscot(f, x0, x1, o = {}) { // 아래 벽 장식판
  const cr = M(o.cr || CREAM), w = x1 - x0, n = Math.max(1, Math.round(w / 1.15)); if (w < 0.1) return;
  box(f, w, 0.95, 0.06, cr, (x0 + x1) / 2, 0.475, 0.03); box(f, w, 0.09, 0.13, cr, (x0 + x1) / 2, 0.97, 0.05, 0.02); box(f, w, 0.18, 0.11, cr, (x0 + x1) / 2, 0.09, 0.05, 0.02);
  if (o.gold) box(f, w, 0.035, 0.15, M(o.gold, GOLD), (x0 + x1) / 2, 1.03, 0.05), box(f, w, 0.07, 0.125, M(o.gold, GOLD), (x0 + x1) / 2, 0.15, 0.05);
  for (let i = 0; i < n; i++) { const c = x0 + ((i + 0.5) * w) / n, ww = w / n - 0.2; if (ww < 0.2) continue; box(f, ww, 0.54, 0.035, M(o.dark || 0xd6cab7), c, 0.56, 0.055, 0.01); box(f, ww - 0.1, 0.44, 0.04, cr, c, 0.56, 0.065, 0.015); }
}
export function cornice(f, w, o = {}) { const cr = M(o.cr || CREAM); if (o.gold) box(f, w, 0.05, 0.36, M(o.gold, GOLD), 0, HT - 0.17, 0.11); box(f, w, 0.12, 0.12, cr, 0, HT - 0.4, 0.06, 0.02); box(f, w, 0.18, 0.2, cr, 0, HT - 0.25, 0.1, 0.03); box(f, w + 0.1, 0.16, 0.34, cr, 0, HT - 0.08, 0.12, 0.03); }
export function spot(p, x, y, z, col = 0x9b9ea4) { const m = M(col, { metalness: 0.3, roughness: 0.45 }), g = group(p, x, y, z); cyl(g, 0.09, 0.09, 0.05, m, 0, 0.16, 0.03, 14).rotation.x = Math.PI / 2; rod(g, [0, 0.16, 0.03], [0, 0.06, 0.24], 0.022, m); const h = group(g, 0, -0.02, 0.26); h.rotation.x = 0.35; cyl(h, 0.08, 0.13, 0.26, m, 0, 0, 0, 16); cyl(h, 0.11, 0.11, 0.03, glowM(0xfff0c8, 1.4), 0, -0.13, 0, 16); }

export const rep = (t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }; // 이어 까는 무늬
// 무늬 벽·바닥: 그림을 실제 크기(한 장 = s m)로 깔기
export function tile(o, s) { const P = o.geometry.attributes.position, N = o.geometry.attributes.normal, U = o.geometry.attributes.uv, sx = o.scale.x; for (let i = 0; i < P.count; i++) { const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), a = nx > 0.5 ? P.getZ(i) + o.position.z : P.getX(i) * sx + o.position.x, b = ny > 0.5 ? P.getZ(i) + o.position.z : P.getY(i) + o.position.y; U.setXY(i, a / s, b / s); } U.needsUpdate = true; return o; }

export function planks(g, cols, { seed = 911, back = 0, base = 0xd9cdb9, step = 0.56 } = {}) { // 바닥: 긴 나무판
  const R = seeded(seed), wd = cols.map((c) => M(c)), z0 = Z0 - 0.14; box(g, 12.7, 0.22, 8.5 + back, M(base), 0, -0.17, 0.1 - back / 2, 0.03);
  for (let z = z0 + step / 2; z < 4.26; z += step) { let x = -6.2; while (x < 6.2) { const w = Math.min(6.2 - x, 1.6 + R() * 1.9); box(g, w - 0.012, 0.08, step - 0.012, wd[Math.floor(R() * wd.length)], x + w / 2, -0.04, z); x += w; } }
}
/* 벽: wl = 벽 재질 · o = { cr 장식판 색, dark, gold 금테 } */
const column = (B, x, o, y0 = 0, z = 0) => { const cr = M(o.cr || CREAM), h = HT - 0.4 - y0; box(B, 0.44, h, 0.16, cr, x, y0 + h / 2, z + 0.08, 0.02); for (const d of [-0.11, 0, 0.11]) box(B, 0.05, h - 0.75, 0.02, M(o.dark || 0xd6cab7), x + d, y0 + h / 2 + 0.03, z + 0.165); box(B, 0.56, 0.24, 0.24, cr, x, y0 + 0.12, z + 0.12, 0.03); box(B, 0.54, 0.1, 0.23, cr, x, HT - 0.55, z + 0.11, 0.03); if (o.gold) box(B, 0.5, 0.05, 0.25, M(o.gold, GOLD), x, HT - 0.63, z + 0.11); };
export function flatBack(g, wl, o = {}) { const B = group(g, 0, 0, Z0); for (const [a, b, m] of o.parts || [[-6.2, 6.2, wl]]) box(B, b - a, HT, 0.24, m, (a + b) / 2, HT / 2, -0.12); wainscot(B, -X, X, o); cornice(B, 12, o); for (const x of o.cols || COLS) column(B, x, o); return B; }
export function bayBack(g, wl, o = {}) { // 진열 칸 3개: 벽이 뒤로 0.72m 들어가고 허리 높이 턱 위에 유리 상자
  const B = group(g, 0, 0, Z0), cr = M(o.cr || CREAM); box(B, 12.4, 1.02, BAY, cr, 0, 0.51, -BAY / 2); wainscot(B, -X, X, o); box(B, 12.4, 0.07, BAY + 0.12, cr, 0, 1.045, -BAY / 2 + 0.06, 0.02);
  box(B, 12.4, HT, 0.2, wl, 0, HT / 2, -BAY - 0.1); for (const s of [-1, 1]) box(B, 0.24, HT, BAY, wl, s * 6.1, HT / 2, -BAY / 2); box(B, 12.4, 0.42, 0.3, cr, 0, HT - 0.21, -0.15); cornice(B, 12, o); for (const x of COLS) { column(B, x, o, 1.08); box(B, 0.44, HT - 1.5, 0.2, cr, x, (HT + 1.0) / 2 - 0.2, -0.1); } return B;
}
export function leftWall(g, wl, o = {}) {
  const cr = M(o.cr || CREAM), L = group(g, -X, 0, 0, Math.PI / 2), dz = DZ; // 안쪽 x = −z 방향 (바라볼 때 오른쪽)
  box(L, 4.1 + dz - 0.78, HT, 0.24, wl, (4.1 - dz + 0.78) / 2, HT / 2, -0.12); box(L, 4.1 - dz - 0.78, HT, 0.24, wl, -(4.1 + dz + 0.78) / 2, HT / 2, -0.12); box(L, 1.56, HT - 2.45, 0.24, wl, -dz, (HT + 2.45) / 2, -0.12);
  wainscot(L, -dz + 1.0, 4, o); wainscot(L, -4, -dz - 1.0, o); cornice(L, 8.1, o);
  for (const s of [-1, 1]) { box(L, 0.26, 2.45, 0.34, cr, -dz + s * 0.88, 1.22, 0.02, 0.03); box(L, 0.36, 0.2, 0.42, cr, -dz + s * 0.88, 0.1, 0.03, 0.03); box(L, 0.36, 0.12, 0.42, cr, -dz + s * 0.88, 2.42, 0.03, 0.03); }
  box(L, 2.2, 0.16, 0.42, cr, -dz, 2.54, 0.03, 0.03); const ar = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.3, 32, 1, false, -Math.PI / 2, Math.PI), cr); ar.rotation.x = -Math.PI / 2; ar.scale.set(1, 1, 0.62); ar.position.set(-dz, 2.6, 0.03); L.add(ar); const rg = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 24), M(o.dark || 0xd6cab7)); rg.position.set(-dz, 2.8, 0.19); L.add(rg);
  if (o.lit) box(L, 1.54, 2.5, 0.02, glowM(0xffe9bd, 0.85), -dz, 1.24, -0.25); else box(L, 1.5, 2.45, 0.02, M(o.hall || 0x35506f), -dz, 1.22, -0.7); // lit = 앞방 불빛
  return L;
}
export function rightWall(g, wl, o = {}) { // o.out(Q) = 문 밖을 직접 그림 (6번 방)
  const dz = DZ, cr = M(o.cr || CREAM);
  const Q = group(g, X, 0, 0, -Math.PI / 2); // 안쪽 x = +z 방향
  box(Q, 4.1 + dz - 0.75, HT, 0.24, wl, (dz - 0.75 - 4.1) / 2, HT / 2, -0.12); box(Q, 4.1 - dz - 0.75, HT, 0.24, wl, (4.1 + dz + 0.75) / 2, HT / 2, -0.12); box(Q, 1.5, HT - 2.5, 0.24, wl, dz, (HT + 2.5) / 2, -0.12);
  wainscot(Q, -4, dz - 0.9, o); wainscot(Q, dz + 0.9, 4, o); cornice(Q, 8.1, o); for (const s of [-1, 1]) box(Q, 0.18, 2.6, 0.32, cr, dz + s * 0.82, 1.3, 0.01, 0.02); box(Q, 1.82, 0.18, 0.32, cr, dz, 2.56, 0.01, 0.02);
  if (o.out) o.out(Q, dz); else { box(Q, 1.5, 0.04, 0.54, M(0xe2cfa4), dz, -0.022, -0.25); box(Q, 1.5, 2.5, 0.02, glowM(0xffeec2, 0.95), dz, 1.25, -0.5); for (const s of [-1, 1]) box(Q, 0.02, 2.5, 0.5, glowM(0xffe3a6, 0.55), dz + s * 0.74, 1.25, -0.25); }
  return Q;
}
export function frontWall(g, wl, o = {}) { const F = group(g, 0, 0, Z1, Math.PI); box(F, 12.4, HT, 0.24, wl, 0, HT / 2, -0.12); wainscot(F, -X, X, o); cornice(F, 12, o); return F; } // 걸어 다닐 때만

export function deskPC(g, shot) { // 옛 버전을 켜는 컴퓨터 (shot = 화면 그림)
  const brass = M(0xc99a4b, { metalness: 0.45, roughness: 0.35 });
  const desk = group(g, 5.2, 0, -1.75, -Math.PI / 2 + 0.12), dw = M(0xa9683c), dd = M(0x8f5530);
  box(desk, 2.4, 0.09, 1.05, dw, 0, 0.93, 0, 0.03); for (const s of [-1, 1]) { box(desk, 0.62, 0.86, 0.92, dd, s * 0.84, 0.45, 0, 0.03); for (let i = 0; i < 3; i++) { box(desk, 0.52, 0.23, 0.04, dw, s * 0.84, 0.2 + i * 0.265, 0.47, 0.015); sphere(desk, 0.026, brass, s * 0.84, 0.2 + i * 0.265, 0.5, 8); } } box(desk, 1.1, 0.5, 0.04, dd, 0, 0.62, -0.42);
  const pc = group(desk, 0.1, 0.975, -0.12), bg = M(0xddd3bf), bk = M(0xc8bda8); box(pc, 1.02, 0.2, 0.7, bg, 0, 0.1, 0, 0.03); box(pc, 0.34, 0.03, 0.02, M(0x6f675b), 0.27, 0.12, 0.355); box(pc, 0.05, 0.03, 0.02, glowM(0x6be08a), -0.4, 0.1, 0.355);
  box(pc, 0.98, 0.8, 0.34, bg, 0, 0.64, 0.12, 0.05); box(pc, 0.78, 0.64, 0.4, bk, 0, 0.62, -0.18, 0.06); box(pc, 0.84, 0.62, 0.02, M(0x4a463f), 0, 0.67, 0.292, 0.01);
  const tex = new THREE.TextureLoader().load(shot); tex.colorSpace = THREE.SRGBColorSpace; const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.55), new THREE.MeshBasicMaterial({ map: tex })); sc.position.set(0, 0.67, 0.306); pc.add(sc);
  const kb = group(desk, 0.0, 0.985, 0.36); kb.rotation.x = 0.06; box(kb, 0.86, 0.05, 0.26, bg, 0, 0.02, 0, 0.02); for (let a = 0; a < 4; a++) for (let b = 0; b < 12; b++) box(kb, 0.052, 0.025, 0.045, b % 11 ? M(0xf3ecdd) : bk, -0.36 + b * 0.0655, 0.055, -0.08 + a * 0.054);
  const dl = group(desk, -0.92, 0.975, -0.2), gm = M(0x7e828a, { metalness: 0.3 }); cyl(dl, 0.15, 0.17, 0.05, gm, 0, 0.025, 0, 20); rod(dl, [0, 0.04, 0], [-0.1, 0.42, 0], 0.02, gm); rod(dl, [-0.1, 0.42, 0], [0.16, 0.72, 0.06], 0.02, gm); const dh = group(dl, 0.22, 0.69, 0.08); dh.rotation.z = 0.7; cyl(dh, 0.06, 0.16, 0.2, gm, 0, 0, 0, 18); sphere(dh, 0.09, glowM(0xffedb8, 1.5), 0, -0.09, 0, 12);
  box(desk, 0.36, 0.05, 0.27, M(0xb9622f), 0.86, 1.0, 0.28, 0.01).rotation.y = 0.2; cyl(desk, 0.07, 0.06, 0.18, M(0x8f5530), 1.0, 1.06, -0.25, 14); for (const [a, c] of [[-0.03, 0xe0453a], [0.02, 0xf3c64b], [0.04, 0x2c6cb0]]) rod(desk, [1.0 + a, 1.1, -0.25], [1.0 + a * 2.4, 1.36, -0.25 + a], 0.012, M(c), 6);
  const ch = group(desk, 0.05, 0, 1.05, 0.25); box(ch, 0.56, 0.07, 0.54, dw, 0, 0.52, 0, 0.03); for (const a of [-0.23, 0.23]) for (const b of [-0.22, 0.22]) box(ch, 0.065, b > 0 ? 1.18 : 0.52, 0.065, dd, a, b > 0 ? 0.59 : 0.26, b, 0.015); for (const y of [0.78, 0.95, 1.12]) box(ch, 0.46, 0.09, 0.04, dw, 0, y, 0.22, 0.015);
  return desk;
}
export function fence(g, S, pairs, { pole = 0x6f7078, rope: rc = 0xb8482f, h = 0.86, metal = 0.25 } = {}) { // 줄 울타리
  const gp = M(pole, { metalness: metal, roughness: 0.45 }), k = h / 0.86; for (const [x, z] of S) { const q = group(g, x, 0, z); cyl(q, 0.17, 0.2, 0.06, gp, 0, 0.03, 0, 20); cyl(q, 0.045, 0.045, h, gp, 0, h / 2 + 0.03, 0, 12); cyl(q, 0.065, 0.065, 0.06, gp, 0, h - 0.02, 0, 14); sphere(q, 0.07, gp, 0, h + 0.07, 0, 12); }
  for (const [i, j] of pairs) { const a = S[i], b = S[j]; tube(g, [0, 0.25, 0.5, 0.75, 1].map((t) => [a[0] + (b[0] - a[0]) * t, (0.84 - 1.0 * t * (1 - t)) * k, a[1] + (b[1] - a[1]) * t]), 0.035, M(rc), 16); }
}
const glass = new THREE.MeshStandardMaterial({ color: 0xd8efe9, transparent: true, opacity: 0.13, roughness: 0.1, depthWrite: false });
export function glassCase(B, x, label, { w = 1.7, h = 1.25, d = 0.6 } = {}) { // 뒷벽 턱 위 유리 상자 → 안쪽 바닥 묶음을 돌려줌
  const g = group(B, x, 1.08, -BAY / 2 + 0.03), ed = M(0x9dbdb5, { roughness: 0.3 }), y0 = 0.17; box(g, w + 0.14, y0, d + 0.12, M(0x7a4a2c), 0, y0 / 2, 0, 0.03); tag(g, label, 0, y0 / 2, d / 2 + 0.05, 0.62, { frame: 0x5f3820 });
  for (const s of [-1, 1]) for (const t of [-1, 1]) { box(g, 0.02, h, 0.02, ed, (s * w) / 2, y0 + h / 2, (t * d) / 2); box(g, w, 0.02, 0.02, ed, 0, y0 + (s > 0 ? h : 0.01), (t * d) / 2); box(g, 0.02, 0.02, d, ed, (s * w) / 2, y0 + (t > 0 ? h : 0.01), 0); }
  const b = box(g, w, h, d, glass, 0, y0 + h / 2, 0); b.castShadow = b.receiveShadow = false; b.renderOrder = 3; return group(g, 0, y0 + 0.01, 0);
}
export function picLamp(L, x, y, col = 0xc99a4b) { const m = M(col, { metalness: 0.45, roughness: 0.35 }), pl = group(L, x, y, 0.04); cyl(pl, 0.1, 0.1, 0.05, m, 0, 0, 0, 16).rotation.x = Math.PI / 2; tube(pl, [[0, 0, 0], [0, 0.1, 0.14], [0, 0.08, 0.3], [0, 0.02, 0.36]], 0.022, m, 14); const ps = cyl(pl, 0.075, 0.075, 0.8, m, 0, 0, 0.36, 16); ps.rotation.z = Math.PI / 2; box(pl, 0.72, 0.02, 0.08, glowM(0xfff0c8, 1.4), 0, -0.07, 0.36); }
export function ribbon(g, pts, w, m, y, h = 0.02) { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), N = pts.length * 9, E = (o) => Array.from({ length: N + 1 }, (_, i) => { const p = c.getPointAt(i / N), t = c.getTangentAt(i / N); return [p.x - t.z * o, p.z + t.x * o]; }); slab(g, [...E(-w / 2), ...E(w / 2).reverse()], h, m, y); return c; }
export function peg(p, x, y, z, s = 1, ry = 0, col = 0xf6f5f1, paddle = 0) { // 작은 나무 인형
  const g = group(p, x, y, z, ry), m = M(col); g.scale.setScalar(s); const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.62, 3, 12), m); b.position.y = 0.5; b.castShadow = true; g.add(b); sphere(g, 0.16, M(0xf6f5f1), 0, 1.17, 0, 14); if (paddle) { const q = group(g, 0.33, 0.74, -0.2); q.scale.setScalar(1.25); q.rotation.set(0.25, 0.35, -0.4); const f = cyl(q, 0.16, 0.16, 0.035, M(paddle), 0, 0.14, 0, 18); f.rotation.x = Math.PI / 2; box(q, 0.05, 0.18, 0.04, M(0xc99a6a), 0, -0.07, 0); } return g;
}
export function warm(g, list) { for (const [x, y, z, i, d = 4.5, c = 0xffd79a] of list) { const p = new THREE.PointLight(c, i, d, 1.8); p.position.set(x, y, z); g.add(p); } }
export function beams(g, xs, ty = 1.7, i = 14, zf = 0) { for (const x of xs) { const s = new THREE.SpotLight(0xffe2b0, i, 6.5, 0.62, 0.7, 1.6); s.position.set(x, 3.6, Z0 + 1.7); s.target.position.set(x, ty, Z0 - 0.3 + zf); g.add(s, s.target); } }
export function nameSign(g, text) { const nm = group(g, 0, HT + 0.42, Z0 + 0.02); box(nm, 4.3, 0.78, 0.12, M(WOOD), 0, 0, 0, 0.04); board(nm, 4.14, 0.64, 0, 0, 0.065, (c, W, H) => { c.fillStyle = '#35506f'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff3dc'; c.textAlign = 'center'; c.textBaseline = 'middle'; fit(c, text, W * 0.92, H * 0.62, (q) => `700 ${q}px ${TITLE}`); c.fillText(text, W / 2, H * 0.53); }, { px: 1024 }); }
// 마무리: 안 움직이는 조각 합치기. walls = [묶음, 벽 위의 점 x·z, 안쪽 방향 x·z]
export function finish(g, { B, L, Q, F, desk, moved = [], tick = [] }) {
  bakeWithMoving(g, new Set([desk, B, L, Q, F, ...moved].filter(Boolean))); return { group: g, tick: (t) => tick.forEach((f) => f(t)), clicks: desk, walls: [[B, 0, Z0, 0, 1], [L, -X, 0, 1, 0], [Q, X, 0, -1, 0], ...(F ? [[F, 0, Z1, 0, -1]] : [])] };
}
/* 전시물 자리: 모든 방이 같이 쓰는 것 */
export const DOOR_IN = (id, act) => ({ id, act, at: [-5.2, DZ], r: 0.95, pin: [-5.9, 2.35, DZ], hit: [-6.2, -5.8, 0, 2.6, 1.3, 2.8] });
export const DOOR_NEXT = (id, act) => ({ id, act, at: [5.2, DZ], r: 0.95, pin: [5.9, 2.35, DZ], hit: [5.8, 6.2, 0, 2.6, 1.3, 2.8] });
export const PC = (old, act, at = [3.45, -1.75]) => ({ id: 'old', old, act, at, r: 1.0, pin: [5.0, 2.25, -1.8], hit: [4.4, 6, 0, 1.9, -3, -0.5] });
export const CASE = (id, i, t, d) => ({ id, act: '가까이 보기', at: [CX[i], -3.35], r: 0.95, pin: [CX[i], 1.45, -4], cam: [[CX[i], 2.1, -1.5], [CX[i], 1.68, -4.4]], hit: [CX[i] - 1.1, CX[i] + 1.1, 1.0, 3.0, -4.7, -3.9], t, d });
export const LOOK = (id, at, r, pin, cam, hit, t, d) => ({ id, act: '가까이 보기', at, r, pin, cam, hit, t, d });
export const PC_BLOCK = [{ x0: 4.45, x1: 6, z0: -3.1, z1: -0.45 }, { x: 4.15, z: -1.62, r: 0.36 }];
