// 🏠 내 집 지붕 (home.md 9단계 2단계, 참고 그림 docs/dev/ref/home/R-1~R-4) — 집마다 모양이 다름.
// 보이는 곳: 밖에서 볼 때(부동산 미리보기·카드 그림) · 1인칭(안에서 올려다보면 나무 천장 + 서까래). 집 안 3인칭에선 숨김.
// 지붕은 그림자를 만들지 않음(방이 어두워지지 않게).
import * as THREE from 'three';
import { canvasTex } from '../../arena-kit.js';
import { rbox, toon, glassMat, COL, WALL_H, WALL_T } from './homeBuild.js';

const OV = 0.35; // 처마 내밈
const TH = 0.1; // 지붕판 두께

// ── 무늬 (지붕 위 = 기와·함석·나무판 / 지붕 아래 = 나무 천장)
const texCache = new Map();
function baseTex(kind) {
  if (texCache.has(kind)) return texCache.get(kind);
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256);
    if (kind === 'tile') { // 기와: 가로 줄 + 엇갈린 세로 틈 + 줄마다 아래 그늘
      for (let r = 0; r < 4; r++) {
        const y = r * 64;
        g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(0, y + 52, 256, 12);
        g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(0, y, 256, 8);
        g.fillStyle = 'rgba(0,0,0,0.2)';
        for (let c = 0; c < 4; c++) g.fillRect(c * 64 + (r % 2) * 32, y, 4, 64);
      }
    } else if (kind === 'metal') { // 함석: 세로 골
      for (let c = 0; c < 4; c++) { g.fillStyle = 'rgba(255,255,255,0.22)'; g.fillRect(c * 64, 0, 6, 256); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(c * 64 + 6, 0, 3, 256); }
    } else { // 나무판 (지붕 위 wood · 천장 ceil): 세로 판자 + 색 조금씩 다르게
      for (let c = 0; c < 4; c++) { const v = 228 + ((c * 37) % 27); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(c * 64, 0, 64, 256); g.fillStyle = 'rgba(70,45,25,0.3)'; g.fillRect(c * 64, 0, 3, 256); }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  texCache.set(kind, t);
  return t;
}
// 판 하나 크기에 맞춘 재질 (무늬 1칸 = 1m 안팎)
function surf(kind, color, w, d, cell = kind === 'tile' ? 1.1 : 1.0) {
  const t = baseTex(kind).clone(); t.needsUpdate = true;
  t.repeat.set(w / cell, d / cell);
  return toon(color, { map: t });
}

// 지붕판 한 장 (구멍 뚫린 판): 2D 모양(x, y, 단위 m) → 위 = 기와 등 · 아래 = 나무 천장, 천창 자리는 진짜 구멍 + 유리 (안에서도 하늘이 보임)
//  holes: [[x, y], …] 천창 가운데 (크기 SKY_W × SKY_H) · 돌려주는 그룹은 로컬 xy 평면, +z = 바깥(위)
const SKY_W = 0.5, SKY_H = 0.66;
function slab(pts, holes, topM, botM, edgeM) {
  const g = new THREE.Group();
  const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const [hx, hy] of holes) {
    const hp = new THREE.Path(); hp.moveTo(hx - SKY_W / 2, hy - SKY_H / 2); hp.lineTo(hx - SKY_W / 2, hy + SKY_H / 2); hp.lineTo(hx + SKY_W / 2, hy + SKY_H / 2); hp.lineTo(hx + SKY_W / 2, hy - SKY_H / 2); hp.lineTo(hx - SKY_W / 2, hy - SKY_H / 2);
    sh.holes.push(hp);
  }
  const geo = new THREE.ShapeGeometry(sh); // uv = m 좌표 (무늬는 repeat = 1/칸)
  const up = new THREE.Mesh(geo, topM); up.position.z = TH / 2; up.receiveShadow = true; g.add(up);
  const dn = new THREE.Mesh(geo, botM); dn.position.z = -TH / 2; g.add(dn);
  // 판 두께 테두리
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], l = Math.hypot(bx - ax, by - ay);
    const e = new THREE.Mesh(new THREE.BoxGeometry(l, 0.02, TH), edgeM); e.position.set((ax + bx) / 2, (ay + by) / 2, 0); e.rotation.z = Math.atan2(by - ay, bx - ax); g.add(e);
  }
  // 천창: 판을 뚫는 틀(안팎으로 보임) + 유리 한 장
  const fm = toon(0x5d6470), fw = 0.07, fd = TH + 0.12;
  for (const [hx, hy] of holes) {
    for (const [w, h, x, y] of [[SKY_W + fw * 2, fw, hx, hy - SKY_H / 2 - fw / 2], [SKY_W + fw * 2, fw, hx, hy + SKY_H / 2 + fw / 2], [fw, SKY_H, hx - SKY_W / 2 - fw / 2, hy], [fw, SKY_H, hx + SKY_W / 2 + fw / 2, hy]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, fd), fm); b.position.set(x, y, 0.03); g.add(b);
    }
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(SKY_W, SKY_H), glassMat()); gl.position.set(hx, hy, 0.02); g.add(gl);
  }
  return g;
}
// m 좌표 uv용 재질 (무늬 1칸 = cell m)
function surfM(kind, color, cell = kind === 'tile' ? 1.1 : kind === 'ceil' ? 0.9 : 1.0) {
  const m = surf(kind, color, 1 / cell, 1 / cell, 1); m.side = THREE.DoubleSide; return m;
}

/* 박공지붕 한 덩이: 방 네모(x0..x1, z0..z1, 벽 안쪽 기준) 위, 용마루 = along('x' | 'z') 방향
   o: { rise, style: 'tile'|'metal'|'wood'|'rafters', color, ends: [앞/뒤 박공벽 모양 'wall'|'timber'|'glass'|null, …], wall: 박공벽 색, skylight: [[u, v], …] (지붕판 위 자리, u = 용마루 따라 −0.5~0.5 · v = 0 용마루 ~ 1 처마 · 판 s=±1) } */
function gable(p, x0, z0, x1, z1, o) {
  if (LS) o = { ...o, style: 'tile', color: LS.roof };
  const g = new THREE.Group();
  const alongX = o.along === 'x';
  const len = (alongX ? x1 - x0 : z1 - z0) + WALL_T * 2; // 바깥면까지
  const half = (alongX ? z1 - z0 : x1 - x0) / 2 + WALL_T;
  const rise = o.rise ?? Math.min(1.9, half * 0.78);
  const ang = Math.atan2(rise, half);
  const top = WALL_H + rise;
  // 처마 내밈: 옆방 쪽(cut = 판 s 목록)·옆 지붕에 붙는 끝(inner = ends 번호)은 안 내밂 (옆방 천장 안으로 삐져나오지 않게)
  const ends = o.ends || ['wall', 'wall'], cut = o.cut || [], inner = o.inner || [];
  // 박공벽 없는 끝(null = 원래 솟은 벽)도 처마는 내밂 — 벽 윗면이 지붕 끝에 드러나지 않게
  const ovE = [0, 1].map((i) => (!inner.includes(i) ? OV : 0)), W = len + ovE[0] + ovE[1], cx0 = (ovE[0] - ovE[1]) / 2;
  const style = o.style || 'tile', col = o.color ?? 0xd4683c;
  g.position.set((x0 + x1) / 2, 0, (z0 + z1) / 2);
  if (!alongX) g.rotation.y = Math.PI / 2; // 안에서는 늘 용마루 = 로컬 x
  p.add(g);
  const beamM = toon(COL.beam);
  for (const s of [1, -1]) {
    const run = half + (cut.includes(s) ? 0 : OV), L = run / Math.cos(ang);
    const cx = s > 0 ? cx0 : -cx0; // s = −1 판은 y로 반 바퀴 돌아 있어 x가 뒤집힘
    const side = new THREE.Group(); side.position.set(0, top, 0); side.rotation.y = s > 0 ? 0 : Math.PI; g.add(side);
    const pan = new THREE.Group(); pan.position.set(0, -Math.sin(ang) * L / 2, Math.cos(ang) * L / 2); pan.rotation.x = ang; side.add(pan);
    if (style !== 'rafters') {
      // 판 로컬: x = 용마루 따라 · z = 용마루(−L/2) → 처마(+L/2) · y = 바깥. slab(2D x, y)를 눕힘: 2D y = −z
      const edgeM = toon(style === 'metal' ? 0x2c2f36 : 0x8a5a3a);
      const holes = (o.skylight || []).filter((q) => (q[2] ?? 1) === s).map(([u, v]) => [cx + u * W, -((v - 0.5) * L)]);
      const sl = slab([[cx - W / 2, L / 2], [cx + W / 2, L / 2], [cx + W / 2, -L / 2], [cx - W / 2, -L / 2]], holes, surfM(style, col), surfM('ceil', 0xe2b98a), edgeM);
      sl.rotation.x = -Math.PI / 2; pan.add(sl);
      // 처마 끝 물받이 같은 테두리
      if (!cut.includes(s)) rbox(pan, W + 0.02, TH * 1.6, 0.1, toon(style === 'metal' ? 0x2c2f36 : LS?.edge ?? 0xb85d38), cx, 0, L / 2 - 0.05, 0.03);
    }
    // 서까래 (안에서 올려다보면 보이는 나무 보 · rafters 모양은 이것만 = 빛이 들어오는 뼈대 지붕)
    const n = Math.max(3, Math.round(len / 0.9));
    for (let i = 0; i <= n; i++) rbox(pan, 0.1, 0.13, L, beamM, -len / 2 + (len * i) / n, -TH / 2 - 0.065, 0, 0.02);
    if (style === 'rafters') rbox(pan, W, 0.14, 0.14, beamM, cx, 0, L / 2 - 0.07, 0.02); // 처마 도리
  }
  rbox(g, W + 0.06, 0.2, 0.22, style === 'rafters' ? beamM : toon(style === 'metal' ? 0x2c2f36 : LS?.roof2 ?? 0xa94f30), cx0, top + 0.06, 0, 0.05); // 용마루
  rbox(g, len, 0.16, 0.18, beamM, 0, top - 0.2, 0, 0.03); // 안쪽 용마루 보
  // 박공벽 (지붕과 벽 사이 세모)
  ends.forEach((kind, i) => { // ends[0] = 로컬 +x 끝 (along 'x' → 오른쪽 · 'z' → 뒤) · ends[1] = 반대
    if (!kind) return;
    const sx = (i === 0 ? 1 : -1) * (len / 2 - WALL_T / 2);
    // 세모 2D: −x = 판 s=1 쪽 · +x = s=−1 쪽. 옆방 쪽(cut)은 벽 두께만큼 줄임 — 나란한 박공의 세모끼리 같은 면에서 겹치면 깜빡임
    const hl = cut.includes(1) ? half - WALL_T - 0.005 : half, hr = cut.includes(-1) ? half - WALL_T - 0.005 : half;
    const yAt = (d) => rise * (1 - d / half) - 0.04;
    const tri = new THREE.Shape(); tri.moveTo(-hl, 0); tri.lineTo(hr, 0); tri.lineTo(hr, Math.max(0, yAt(hr))); tri.lineTo(0, rise - 0.04); tri.lineTo(-hl, Math.max(0, yAt(hl))); tri.lineTo(-hl, 0);
    const geo = new THREE.ExtrudeGeometry(tri, { depth: WALL_T, bevelEnabled: false }); geo.translate(0, 0, -WALL_T / 2);
    const wallM = kind === 'glass' ? glassMat() : toon(o.wall ?? COL.cream);
    const m = new THREE.Mesh(geo, wallM); m.position.set(sx, WALL_H, 0); m.rotation.y = Math.PI / 2; g.add(m);
    const fr = new THREE.Group(); fr.position.copy(m.position); fr.rotation.y = Math.PI / 2; g.add(fr);
    const tm = toon(kind === 'glass' ? 0x4a5363 : 0x8a5a3a), d = WALL_T + 0.04;
    const edge = (ax, ay, bx, by, w = 0.11) => { const l = Math.hypot(bx - ax, by - ay); const b = rbox(fr, l, w, d, tm, (ax + bx) / 2, (ay + by) / 2, 0, 0.02); b.rotation.z = Math.atan2(by - ay, bx - ax); };
    if (kind === 'timber' || kind === 'glass') { // 반목조 / 유리 박공: 테두리 + 가운데 기둥 + 빗살
      edge(-hl, 0.05, hr, 0.05); edge(0, 0, 0, rise - 0.06);
      if (kind === 'timber') { edge(-Math.min(hl, half * 0.55), 0.05, 0, rise * 0.55); edge(Math.min(hr, half * 0.55), 0.05, 0, rise * 0.55); }
      else { edge(-half * 0.6, rise * 0.4, half * 0.6, rise * 0.4, 0.07); } // 가로살 (그 높이 세모 폭만큼)
    }
  });
  return { g, top, len, half, rise };
}

// 모임지붕 (네모 원룸 1-B: 네 면이 꼭짓점 하나로) — 위 = 기와, 안 = 나무 천장
function hip(p, x0, z0, x1, z1, o) {
  if (LS) o = { ...o, color: LS.roof };
  const hx = (x1 - x0) / 2 + WALL_T + OV, hz = (z1 - z0) / 2 + WALL_T + OV, rise = o.rise ?? 1.7;
  const drop = OV * (rise / (hx - OV)); // 처마가 벽 위보다 조금 아래
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, y0 = WALL_H - drop + 0.1, apex = WALL_H + rise + 0.1; // +0.1 = 벽 윗면과 겹쳐 하얀 줄이 비치지 않게
  const g = new THREE.Group(); p.add(g);
  const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
  const topM = surfM('tile', o.color ?? 0xe0713f), ceilM = surfM('ceil', 0xe2b98a), edgeM = toon(0x8a5a3a);
  const A = new THREE.Vector3(cx, apex, cz);
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i], [bx, bz] = corners[(i + 1) % 4];
    const P = new THREE.Vector3(cx + ax, y0, cz + az), Q = new THREE.Vector3(cx + bx, y0, cz + bz);
    const O = P.clone().add(Q).multiplyScalar(0.5), ex = Q.clone().sub(P).normalize(), ey = A.clone().sub(O).normalize();
    const ez = new THREE.Vector3().crossVectors(ey, ex).normalize(); // 바깥(위) 쪽
    const a = P.distanceTo(Q) / 2, h = A.distanceTo(O);
    // 천창 (u = 가로 −0.5~0.5 · v = 0 꼭대기 ~ 1 처마) — 앞면(+z, i = 2)에만
    const holes = i === 2 ? (o.skylight || []).map(([u, v]) => { const W = new THREE.Vector3(cx + u * hx, apex - (apex - y0) * v, cz + hz * v).sub(O); return [W.dot(ex), W.dot(ey)]; }) : [];
    const face = slab([[-a, 0], [a, 0], [0, h]], holes, topM, ceilM, edgeM);
    face.matrixAutoUpdate = false; face.matrix.makeBasis(ex, ey, ez).setPosition(O.clone().addScaledVector(ez, -TH / 2 + 0.01)); g.add(face);
    // 모서리 마루
    const e = rbox(g, 0.14, 0.14, Math.hypot(hx, hz, rise), toon(LS?.roof2 ?? 0xa94f30), 0, 0, 0, 0.03);
    e.position.set(cx + ax / 2, (y0 + apex) / 2 + 0.05, cz + az / 2); e.lookAt(cx, apex + 0.05, cz);
  }
  return { g, top: apex, y0, rise, hx, hz, cx, cz };
}

// 굴뚝 (벽돌 · 함석 지붕은 쇠 연통)
// 굴뚝 (벽돌 · 함석 지붕은 쇠 연통) — 아래 끝 = 그 자리 지붕판 속(안에서 올려다봐도 안 보임), 위 끝 = 용마루보다 조금 위
function chimney(p0, x, z, baseY, topY, kind = 'brick') {
  const p = new THREE.Group(); p.userData.outside = true; p0.add(p); // 1인칭(집 안)에선 숨김 — 지붕을 뚫고 천장 밑으로 보이지 않게
  if (kind === 'pipe') {
    const h = topY - baseY + 0.5;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, h, 12), toon(0x6c727c)); m.position.set(x, baseY + h / 2, z); p.add(m);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.16, 12), toon(0x6c727c)); cap.position.set(x, baseY + h + 0.08, z); p.add(cap);
    return;
  }
  const h = topY - baseY + 0.45;
  rbox(p, 0.5, h, 0.5, toon(0xb5654a), x, baseY + h / 2, z, 0.03);
  rbox(p, 0.62, 0.12, 0.62, toon(0xd8cfc4), x, baseY + h, z, 0.03);
}
// 박공 위 굴뚝: u = 용마루 따라(−0.5~0.5) · d = 용마루에서 떨어진 거리 m(+ = s=1 쪽)
function gableChimney(r, u, d, kind) {
  const x = u * r.len, y = r.top - (Math.abs(d) * r.rise) / r.half;
  chimney(r.g, x, d, y - TH * 0.4, r.top, kind);
}

/* 집마다 지붕 (plans.js 방 네모 그대로 · 참고 그림 R-1 원룸 · R-2 투룸 · R-3 쓰리룸) */
const ROOFS = {
  // R-1 왼쪽: 민트 판자 오두막 — 가파른 검은 함석 박공(용마루 앞뒤), 앞 박공 = 벽, 뒤는 원래 솟은 벽(꼭대기 3.7m — 지붕 높이 1.22는 이 벽 윗면이 지붕을 뚫지 않는 최소) · 쇠 연통
  '1-A'(p) {
    const r = gable(p, -2.5, -2.25, 2.5, 2.25, { along: 'z', rise: 1.22, style: 'metal', color: 0x3d4049, ends: [null, 'wall'], wall: COL.mint });
    gableChimney(r, -0.22, -1.2, 'pipe');
  },
  // R-1 가운데: 크림 네모 집 — 주황 기와 모임지붕 · 천창 · 벽돌 굴뚝
  '1-B'(p) {
    const r = hip(p, -2.5, -2.5, 2.5, 2.5, { rise: 1.75, color: 0xe0713f, skylight: [[0.05, 0.42]] });
    chimney(p, 1.2, -1.0, r.top - (r.rise * 1.2) / (r.hz - 0.35) - TH * 0.4, r.top - 0.35);
  },
  // R-1 오른쪽: 분홍 ㄱ자 — 큰 박공(앞을 봄) + 창가 칸 작은 박공 · 갈색 기와 · 굴뚝
  '1-C'(p) {
    const r = gable(p, -2.5, -2.25, 1.5, 2.25, { along: 'z', rise: 1.6, color: 0xc8743e, wall: COL.blush, cut: [1] });
    gable(p, 1.5, -2.25, 3.5, 0, { along: 'x', rise: 0.95, color: 0xc8743e, wall: COL.blush, ends: ['wall', 'wall'], inner: [1] });
    gableChimney(r, 0.2, -1.1);
  },
  // R-2 왼쪽: 나란히 투룸 — 거실·침실 모두 나무판 지붕(12/20 사용자: 뼈대만 있던 거실 위도 채움) · 박공 반목조
  '2-A'(p) {
    gable(p, -5, -2.5, 1, 2.5, { along: 'x', rise: 1.6, style: 'wood', color: 0xc98f5c, ends: [null, 'timber'], inner: [0], wall: COL.cream });
    gable(p, 1, -2.5, 5, 2.5, { along: 'x', rise: 1.6, style: 'wood', color: 0xc98f5c, ends: ['timber', null], inner: [1], wall: COL.cream });
  },
  // R-2 가운데: 앞뒤 투룸 — 빨간 기와 십자 박공(거실 가로 · 침실 세로) · 크림 박공 · 굴뚝
  '2-B'(p) {
    const r = gable(p, -4, -0.5, 3, 3.5, { along: 'x', rise: 1.45, color: 0xd4603a, wall: COL.cream, ends: ['timber', 'timber'], cut: [-1] }); // 뒤 처마는 침실 천장 안으로 들어가니 없앰
    gable(p, -4, -4, 0, -0.5, { along: 'z', rise: 1.35, color: 0xd4603a, wall: COL.sky, ends: ['glass', 'wall'], inner: [1] });
    gableChimney(r, -0.2, -0.9);
  },
  // R-2 오른쪽: 모서리 통창 투룸 — 나무판 박공 하나 · 천창 · 쇠 연통
  '2-C'(p) {
    const r = gable(p, -5, -2.5, 5, 2.5, { along: 'x', rise: 1.5, style: 'wood', color: 0xc98f5c, wall: COL.mint, ends: ['wall', 'glass'], skylight: [[0.22, 0.45, 1]] });
    gableChimney(r, 0.32, -1.1, 'pipe');
  },
  // R-3 왼쪽: ㄱ자 거실 쓰리룸 — 거실 큰 박공(왼쪽 = 유리 박공) + 가운데 세로 박공 + 취미방 박공 · 반목조 · 천창 · 굴뚝
  '3-A'(p) {
    const C = 0xb4573a;
    gable(p, -5, -3.5, -1.5, 3.5, { along: 'x', rise: 1.5, color: C, ends: ['wall', 'glass'], inner: [0], wall: COL.cream, skylight: [[0.1, 0.4, -1]] });
    const r = gable(p, -1.5, -3.5, 2, 3.5, { along: 'z', rise: 1.7, color: C, ends: ['timber', 'timber'], cut: [1, -1], wall: COL.cream, skylight: [[0.15, 0.45, 1]] });
    gable(p, 2, -3.5, 5, 3.5, { along: 'x', rise: 1.35, color: C, ends: ['timber', 'wall'], inner: [1], wall: COL.cream });
    gableChimney(r, 0.3, -0.8);
  },
  // R-3 오른쪽: 가운데 거실 쓰리룸 — 앞을 보는 박공 셋(가운데 높게, 뒤 = 유리 박공) · 반목조 · 천창 · 굴뚝
  '3-B'(p) {
    const C = 0xb4573a;
    gable(p, -6.5, -3.5, -2.5, 3.5, { along: 'z', rise: 1.45, color: C, ends: ['wall', 'timber'], cut: [1], wall: COL.cream, skylight: [[0.1, 0.45, 1]] });
    const r = gable(p, -2.5, -3.5, 2.5, 3.5, { along: 'z', rise: 1.95, color: C, ends: ['glass', 'timber'], cut: [1, -1], wall: COL.cream });
    gable(p, 2.5, -3.5, 6.5, 3.5, { along: 'z', rise: 1.45, color: C, ends: ['wall', 'timber'], cut: [-1], wall: COL.cream });
    gableChimney(r, 0.25, -1.0);
  },
};

let LS = null; // 산장 색 (짓는 동안만)
export function buildRoof(planId, lodge = null) { // lodge = 🏔️ lodgeSkin.js: 지붕 색만 (집 안 1인칭용 — 밖에서 보는 지붕은 lodge.roof())
  LS = lodge?.S || null; const g = new THREE.Group(); g.name = 'roof';
  (ROOFS[planId] || ROOFS['1-B'])(g);
  LS = null; g.traverse((o) => { if (o.isMesh) { o.castShadow = false; } });
  return g;
}
