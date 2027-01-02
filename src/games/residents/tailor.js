// 🧵 재단 도구 (docs/dev/residents.md 7-1): 옷 조각을 두께 있는 천으로 만들고, 색·결·바느질·그늘을 그림 한 장(아틀라스)에 모아 그린 뒤 한 덩어리로 합친다
// → 모양은 자세해져도 그리는 횟수는 '몸 1 + 머리 1'. 그늘은 그림에 미리 칠해 두어 게임 중 계산이 없음
// 자리 말하는 법: 몸 둘레 x(m, 앞 가운데 0, + = 오른손 쪽) · 높이 y(m). 앞 = -z
import * as THREE from 'three';
import { TessellateModifier } from 'three/examples/jsm/modifiers/TessellateModifier.js';
import { mergeGeometries, mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { rng } from '../../outfits.js';

const { sin, cos, min, max, ceil } = Math;
export const R0 = 0.19; // x(m)를 각도로 바꿀 때 쓰는 기준 반지름
export const ss = (a, b, x) => { const u = min(1, max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
// [[y, r], …] 사이를 부드럽게 (단조 에르미트 대신 간단한 스무스 이음)
export const curve = (P) => { const c = new THREE.SplineCurve(P.map(([y, r]) => new THREE.Vector2(y, r))), T = c.getPoints(160); return (y) => { if (y <= T[0].x) return T[0].y; for (let i = 1; i < T.length; i++) if (T[i].x >= y) { const a = T[i - 1], b = T[i]; return a.y + ((b.y - a.y) * (y - a.x)) / (b.x - a.x || 1); } return T.at(-1).y; }; };

// 천 결: 그 칸을 색으로 채우고 짜임을 얹음
export const CLOTH = {
  twill(g, x, y, w, h, c, r) { g.fillStyle = c; g.fillRect(x, y, w, h); g.lineWidth = 1; for (let i = -h; i < w; i += 4) { g.strokeStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.035 + r() * 0.045})`; g.beginPath(); g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); g.stroke(); } },
  felt(g, x, y, w, h, c, r) { g.fillStyle = c; g.fillRect(x, y, w, h); for (let i = 0; i < w * h * 0.035; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.055)'; g.fillRect(x + r() * w, y + r() * h, 1 + r() * 3, 1); } },
  plain(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); },
  hair(g, x, y, w, h, c, r) { g.fillStyle = c; g.fillRect(x, y, w, h); for (let i = 0; i < w / 2; i++) { g.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,.2)' : 'rgba(255,225,190,.14)'; g.lineWidth = 1 + r() * 2; const u = x + r() * w; g.beginPath(); g.moveTo(u, y); g.bezierCurveTo(u + 5, y + h * 0.3, u - 5, y + h * 0.7, u + 3, y + h); g.stroke(); } },
  linen(g, x, y, w, h, c, r) { g.fillStyle = c; g.fillRect(x, y, w, h); for (let i = 0; i < (w + h) * 0.9; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,70,40,.07)' : 'rgba(255,255,255,.12)'; if (i % 2) g.fillRect(x + r() * w, y, 1, h); else g.fillRect(x, y + r() * h, w, 1); } },
  denim(g, x, y, w, h, c, r) { CLOTH.twill(g, x, y, w, h, c, r); for (let i = 0; i < w * h * 0.02; i++) { g.fillStyle = 'rgba(235,243,255,.13)'; g.fillRect(x + r() * w, y + r() * h, 1, 2 + r() * 3); } },
  suede(g, x, y, w, h, c, r) { g.fillStyle = c; g.fillRect(x, y, w, h); for (let i = 0; i < w * h * 0.003 + 3; i++) { const u = x + r() * w, v = y + r() * h, q = 6 + r() * 16, d = g.createRadialGradient(u, v, 0, u, v, q), k = r() < 0.5; d.addColorStop(0, k ? 'rgba(50,20,0,.1)' : 'rgba(255,225,180,.1)'); d.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = d; g.fillRect(u - q, v - q, q * 2, q * 2); } },
  knit(g, x, y, w, h, c, r, c2 = 'rgba(60,35,10,.3)', n = 9) { g.fillStyle = c; g.fillRect(x, y, w, h); g.lineCap = 'round'; for (let v = -n; v < h + n; v += n * 0.8) for (let u = 0; u < w + n; u += n) { g.strokeStyle = c2; g.lineWidth = n * 0.3; g.beginPath(); g.moveTo(x + u, y + v); g.lineTo(x + u + n / 2, y + v + n * 0.62); g.lineTo(x + u + n, y + v); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = n * 0.14; g.beginPath(); g.moveTo(x + u, y + v + n * 0.3); g.lineTo(x + u + n / 2, y + v + n * 0.9); g.stroke(); } },
  plaid(g, x, y, w, h, c, r, c2 = '#fff') { CLOTH.twill(g, x, y, w, h, c, r); const n = 30; for (const [off, q, al] of [[0, 12, 0.34], [18, 3, 0.55]]) { g.globalAlpha = al; g.fillStyle = c2; for (let u = off; u < w; u += n) g.fillRect(x + u, y, q, h); for (let v = off; v < h; v += n) g.fillRect(x, y + v, w, q); } g.globalAlpha = 1; },
  stripe(g, x, y, w, h, c, r, c2 = '#fff') { g.fillStyle = c; g.fillRect(x, y, w, h); g.strokeStyle = c2; g.lineWidth = 5; for (let i = -h; i < w + h; i += 19) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + h, y + h); g.stroke(); } },
};

export function tailor({ size = 1024, dens = 640, seed = 3 } = {}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const g = cv.getContext('2d'), r = rng(seed); g.fillStyle = '#888'; g.fillRect(0, 0, size, size);
  const L = {}, soft = [], late = []; let free = [{ x: 2, y: 2, w: size - 4, h: size - 4 }], area = 0;
  // 남은 네모들 중 가장 작은 곳에 넣고 나머지를 둘로 자름
  const room = (w, h) => { w = ceil(w); h = ceil(h); const W = w + 3, H = h + 3, f = free.filter((q) => q.w >= W && q.h >= H).sort((a, b) => a.w * a.h - b.w * b.h)[0]; if (!f) throw new Error(`옷 그림 칸이 모자람 ${w}x${h}`); free = free.filter((q) => q !== f); area += W * H; const a = f.w - W, b = f.h - H, tall = a > b; if (a > 6) free.push({ x: f.x + W, y: f.y, w: a, h: tall ? f.h : H }); if (b > 6) free.push({ x: f.x, y: f.y + H, w: tall ? W : f.w, h: b }); return { x: f.x, y: f.y, w, h }; };
  const clip = (o, f) => { g.save(); g.beginPath(); g.rect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); g.clip(); f(); g.restore(); };
  const keep = (geo, to) => { for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); geo = geo.index ? geo.toNonIndexed() : geo; if (T.mat) geo.applyMatrix4(T.mat); (L[to] ||= []).push(geo); return geo; };
  const crease = (geo, a) => toCreasedNormals(geo.index ? geo.toNonIndexed() : geo, a);
  const cells = new Map(), T = {
    g, r, dens, size, mat: null, // mat = 지금부터 만드는 조각을 통째로 옮기기(기울어진 모자 등). 다 쓰면 null로
    // 격자 면: pos(u, v) → [x, y, z], 그림 칸 w×h(px)에 paint(g, 칸)
    grid(nu, nv, pos, { w, h, paint, to = 'body', edge = 1.2, flip = false }) { // 바깥 면만 그림: v가 커지는 쪽을 볼 때 오른쪽이 바깥. 안쪽부터 올라가 접는 깃은 flip
      const o = room(w, h), P = [], U = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv; P.push(...pos(u, v)); U.push((o.x + u * o.w) / size, 1 - (o.y + (1 - v) * o.h) / size); }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (flip) I.push(a, b, d, a, d, c); else I.push(a, d, b, a, c, d); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); clip(o, () => paint(g, o)); keep(crease(geo, edge), to); return o;
    },
    // 단색 부속(금속·나무 등): gloss면 방향에 따라 미리 칠한 윤기
    solid(geo, color, { p = [0, 0, 0], r: ro = [0, 0, 0], s = [1, 1, 1], gloss = 0, to = 'body', edge = 0.7, uv = null } = {}) {
      geo = geo.clone(); geo.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...ro)), new THREE.Vector3(...[].concat(s, s, s).slice(0, 3)))); geo = crease(geo, edge);
      const k = color + gloss; let o = uv || cells.get(k); if (!o) { o = room(gloss ? 40 : 10, gloss ? 40 : 10); cells.set(k, o); clip(o, () => { g.fillStyle = color; g.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); if (gloss) { let q = g.createLinearGradient(0, o.y, 0, o.y + o.h); q.addColorStop(0, `rgba(255,255,255,${0.3 * gloss})`); q.addColorStop(0.5, 'rgba(0,0,0,0)'); q.addColorStop(1, `rgba(0,0,0,${0.5 * gloss})`); g.fillStyle = q; g.fillRect(o.x - 1, o.y - 1, 44, 44); q = g.createRadialGradient(o.x + 13, o.y + 10, 0, o.x + 13, o.y + 10, 9); q.addColorStop(0, `rgba(255,255,255,${0.9 * gloss})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(o.x - 1, o.y - 1, 44, 44); } }); }
      if (!uv) { const N = geo.attributes.normal, U = []; for (let i = 0; i < N.count; i++) { const a = gloss ? N.getX(i) * 0.46 + 0.5 : 0.5, b = gloss ? N.getY(i) * 0.46 + 0.5 : 0.5; U.push((o.x + a * o.w) / size, 1 - (o.y + (1 - b) * o.h) / size); } geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); }
      return keep(geo, to);
    },
    // 몸에 두른 두께 있는 천 조각. pts = [[x, y], …] · surf(a, y) = 그 자리 반지름 · out = 띄우기 · th = 두께
    // stitch = 가장자리에서 안쪽으로 이만큼(m) 바느질 · shade = 아래에 지는 그늘(아래 천의 under에 칠함)
    panel(pts, surf, { color, cloth = 'twill', c2, out = 0.002, th = 0.005, bev = 0.003, stitch = 0.008, thread = 'rgba(255,255,255,.5)', round = 0, shade = 0.5, under = null, cut = 0.07, to = 'body', draw = null, tilt = 0, dens = T.dens }) { // dens = 1m에 그림 몇 칸(긴 조각은 낮춤)
      const S = new THREE.Shape(), n = pts.length, V = pts.map((p) => new THREE.Vector2(...p));
      if (THREE.ShapeUtils.area(V) < 0) V.reverse();
      for (let i = 0; i < n; i++) { const p = V[i], a = V[(i + n - 1) % n], b = V[(i + 1) % n], q = min(round, a.distanceTo(p) * 0.45, b.distanceTo(p) * 0.45), s = p.clone().lerp(a, q / a.distanceTo(p)), e = p.clone().lerp(b, q / b.distanceTo(p)); S[i ? 'lineTo' : 'moveTo'](s.x, s.y); if (q > 0) S.quadraticCurveTo(p.x, p.y, e.x, e.y); } S.closePath();
      const O = S.getPoints(3); let geo = new THREE.ExtrudeGeometry(S, { depth: th, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 3 });
      { const P = geo.attributes.position, A = []; for (let i = 0; i < P.count; i += 3) { if (max(P.getZ(i), P.getZ(i + 1), P.getZ(i + 2)) < -bev + 1e-5) continue; for (const j of [0, 2, 1]) A.push(P.getX(i + j), P.getY(i + j), P.getZ(i + j)); } geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); } // 안 보이는 뒷면 빼기
      geo = new TessellateModifier(cut, 9).modify(geo);
      const X = O.map((p) => p.x), Y = O.map((p) => p.y), x0 = min(...X), x1 = max(...X), y0 = min(...Y), y1 = max(...Y), m = 2, o = room((x1 - x0) * dens + m * 2, (y1 - y0) * dens + m * 2), px = (x) => o.x + m + (x - x0) * dens, py = (y) => o.y + m + (y1 - y) * dens;
      clip(o, () => { CLOTH[cloth](g, o.x - 1, o.y - 1, o.w + 2, o.h + 2, color, r, c2); draw?.(g, px, py, o); const path = () => { g.beginPath(); O.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](px(p.x), py(p.y))); g.closePath(); };
        path(); g.lineWidth = dens * 0.007; g.strokeStyle = 'rgba(0,0,0,.2)'; g.stroke(); path(); g.lineWidth = dens * 0.0025; g.strokeStyle = 'rgba(255,255,255,.2)'; g.stroke(); // 가장자리: 살짝 눌린 그늘과 빛
        if (stitch) { g.save(); path(); g.clip(); g.setLineDash([4, 2.6]); g.lineWidth = 1.5; g.strokeStyle = thread; g.beginPath(); inset(O, stitch).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](px(p.x), py(p.y))); g.closePath(); g.stroke(); g.restore(); } });
      const P = geo.attributes.position, U = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), a = x / R0, q = surf(a, y) + out + P.getZ(i) + bev + tilt * (y1 - y); U.push(px(x) / size, 1 - py(y) / size); P.setXYZ(i, sin(a) * q, y, -cos(a) * q); }
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo = crease(geo, 0.9); keep(geo, to);
      if (under && shade) soft.push(() => under.shadow(O.map((p) => [p.x / R0, p.y]), shade)); return geo;
    },
    // 번진 그늘: 그림 칸 안에 점들로 된 모양을 흐리게 어둡게
    blur(o, pts, k, px = 9, dy = 4) { clip(o, () => { g.shadowColor = `rgba(18,14,34,${k})`; g.shadowBlur = px; g.shadowOffsetX = 4000; g.shadowOffsetY = dy; g.fillStyle = '#000'; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x - 4000, y)); g.closePath(); g.fill(); }); },
    // 그림이 다 칠해진 뒤 할 일
    after(f) { late.push(f); },
    done() {
      for (const f of soft) f(); for (const f of late) f(); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; // 비스듬히 볼 때 선명하게(anisotropy)와 양면 그리기는 안 씀: 그리는 시간이 1.6배로 늘었음
      const out = { tex, used: area / size ** 2, mesh: {} }; for (const k of Object.keys(L)) { const m = new THREE.Mesh(mergeVertices(mergeGeometries(L[k]), 1e-5), new THREE.MeshLambertMaterial({ map: tex, shadowSide: THREE.DoubleSide })); m.castShadow = true; out.mesh[k] = m; } return out;
    },
  };
  return T;
}
// 둘레를 안쪽으로 d만큼
function inset(P, d) { const n = P.length, out = [], Q = P.filter((p, i) => p.distanceTo(P[(i + 1) % n]) > 1e-5), m = Q.length, s = THREE.ShapeUtils.area(Q) > 0 ? 1 : -1; for (let i = 0; i < m; i++) { const a = Q[(i + m - 1) % m], p = Q[i], b = Q[(i + 1) % m], e = p.clone().sub(a).normalize(), f = b.clone().sub(p).normalize(), k = new THREE.Vector2(-(e.y + f.y), e.x + f.x), l = k.length() || 1; k.multiplyScalar(1 / l); const c = max(0.45, k.x * -f.y + k.y * f.x); out.push(new THREE.Vector2(p.x + (k.x * d * s) / c, p.y + (k.y * d * s) / c)); } return out; }
export const turn = (a, r, y) => [sin(a) * r, y, -cos(a) * r];
