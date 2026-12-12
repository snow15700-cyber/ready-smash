// 🚶🎄 광장 바깥 둘레길 — 시안 (docs/dev/xmas.md 8-4 ①). 주소에 ?trail=a|b|c 를 붙였을 때만 불러옴(main.js).
// 사용자가 고르기 전엔 실제 광장에 넣지 않는다 → 고른 뒤 이 파일은 지우고 진짜 길은 campusLayout.js·campusBuild.js에.
//   ?trail=a|b|c   길 모양 (ⓐ 네모 둘레 · ⓑ 구불구불 숲길 + 본관 기둥 사이 · ⓒ 서·동 반쪽 고리 2개)
//   ?deco=1|2      둘레길 연말 장식 (1안 따뜻한 눈길 · 2안 반짝 빛 아치 길) — 동쪽 둘레길 한 구간에만
//   ?tcam=top|deco 스크린샷용 고정 카메라 (top = 위에서 본 지도 · deco = 동쪽 둘레길 걷는 눈높이)
// 성능 규칙(3장)을 시안부터 지킴: 반복 장식은 InstancedMesh · 실시간 조명 없음(빛 나는 재질 + 빛 번짐 점) · 작은 장식 그림자 끔
import * as THREE from 'three';
import { canvasTex, seeded } from '../arena-kit.js';
import { pathMat } from '../campusFloor.js';
import { setNameTagsHidden } from '../scene.js';

const Q = new URLSearchParams(location.search);
const SHAPE = Q.get('trail') || 'a';
const DECO = Q.get('deco');
const CAM = Q.get('tcam');
const PW = 2.2; // 길 폭 (m)

// 본관 유리 막대 ①·② 바닥 자리 (campusBuilding.js) — 이 아래를 지나는 길은 '지붕 있는 길'
const ROOF = [{ x0: -36, x1: 8, z0: -30, z1: -17 }, { x0: 0, x1: 40, z0: -25, z1: -14.5 }];
const underRoof = (x, z) => ROOF.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);

function roundRect(x0, z0, x1, z1, r) {
  const out = [];
  const arc = (cx, cz, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; out.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
  arc(x1 - r, z0 + r, -Math.PI / 2); // 북동
  arc(x1 - r, z1 - r, 0); // 남동
  arc(x0 + r, z1 - r, Math.PI / 2); // 남서
  arc(x0 + r, z0 + r, Math.PI); // 북서
  return out;
}

// 길 모양 후보 — 점은 [x, z] (위가 북쪽 −z). closed = 한 바퀴 고리
const SHAPES = {
  a: {
    name: 'ⓐ 네모 둘레',
    note: '광장 바깥을 반듯하게 한 바퀴 · 북쪽은 본관 앞(막대 ② 지붕 아래)을 곧게',
    lines: [{ closed: true, straight: true, pts: roundRect(-34.8, -14.6, 28.9, 34.4, 4) }],
  },
  b: {
    name: 'ⓑ 구불구불 숲길 + 본관 기둥 사이 길',
    note: '동·서는 숲길처럼 굽이굽이 · 북쪽은 본관 밑 검은 기둥 사이로 깊이 들어가는 지붕 길(줄전구 터널 자리)',
    lines: [{
      closed: true,
      pts: [
        [-33.6, -12.2], [-24, -14.8], [-13, -15.4], [-3, -16.2], [4.6, -21], [6.2, -26.4], [13, -27.4], [19.6, -25.6], [23.4, -19.5], [28.2, -13.4],
        [27.2, -4], [29.4, 4.5], [27.4, 13], [29.4, 21.5], [27.6, 29.5], [21.5, 34.5], [11, 34.5], [1.4, 34.1], [-8, 34.7], [-18.5, 34.8],
        [-27.2, 35.2], [-33.4, 32.6], [-35, 24], [-34.4, 14], [-35, 4], [-34.6, -5],
      ],
    }],
  },
  c: {
    name: 'ⓒ 서·동 반쪽 고리 2개',
    note: '광장 서쪽·동쪽 바깥에 따로 도는 고리 2개(광장을 지나 이어짐) · 북쪽 본관 쪽은 안 감',
    lines: [
      { closed: false, pts: [[-21.2, -12.2], [-29.5, -13.6], [-34.6, -8], [-34.8, 6], [-35, 20], [-34.2, 31.5], [-28.5, 34.9], [-19.5, 34.6]] },
      { closed: false, pts: [[21.2, -12.2], [26.6, -13.3], [28.9, -7], [28, 6], [29.2, 18], [28.2, 30], [24, 34.6], [18.2, 34.6]] },
    ],
  },
};

// 길 선 → 촘촘한 점 (0.5m 간격) + 앞 방향
function sample(line) {
  const v = line.pts.map(([x, z]) => new THREE.Vector3(x, 0, z));
  let pts;
  if (line.straight) {
    pts = [];
    const n = v.length;
    for (let i = 0; i < (line.closed ? n : n - 1); i++) {
      const a = v[i], b = v[(i + 1) % n], L = a.distanceTo(b), k = Math.max(1, Math.ceil(L / 0.5));
      for (let j = 0; j < k; j++) pts.push(a.clone().lerp(b, j / k));
    }
    if (line.closed) pts.push(pts[0].clone()); else pts.push(v[n - 1].clone());
  } else {
    const c = new THREE.CatmullRomCurve3(v, line.closed, 'centripetal');
    pts = c.getSpacedPoints(Math.ceil(c.getLength() / 0.5));
  }
  let len = 0;
  const out = pts.map((p, i) => {
    if (i) len += p.distanceTo(pts[i - 1]);
    const q = pts[Math.min(pts.length - 1, i + 1)], o = pts[Math.max(0, i - 1)];
    const d = new THREE.Vector3().subVectors(q, o).setY(0).normalize();
    return { x: p.x, z: p.z, s: len, dx: d.x, dz: d.z, roof: underRoof(p.x, p.z) };
  });
  out.len = len;
  return out;
}

// 점 줄 → 띠 메시 (폭 w, 높이 y). worldUV면 광장 좌표 UV(막돌 무늬가 광장 길과 같은 크기)
function ribbon(S, w, y, mat, { worldUV = false, colors = null } = {}) {
  const pos = [], uv = [], col = [], idx = [];
  S.forEach((p, i) => {
    const nx = -p.dz, nz = p.dx;
    for (const side of [-1, 1]) {
      const x = p.x + nx * side * w / 2, z = p.z + nz * side * w / 2;
      pos.push(x, y, z);
      if (worldUV) uv.push(x / 5, -z / 5); else uv.push(side < 0 ? 0 : 1, p.s / w);
      if (colors) { const c = colors(p); col.push(c.r, c.g, c.b); }
    }
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // 띠 방향이 반대로 감기면 아래를 보게 되므로 양면
  const m = new THREE.Mesh(g, mat);
  return m;
}

const softTex = () => canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
});
// 빛 번짐 점 (Points 한 번 그리기)
function halos(list, size) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((h) => h.p), 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(list.flatMap((h) => { const c = new THREE.Color(h.c); return [c.r, c.g, c.b]; }), 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: softTex(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, opacity: 0.9 }));
  p.renderOrder = 3;
  return p;
}
// 같은 모양 여러 개 = InstancedMesh 하나
function inst(geo, mat, list) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D();
  list.forEach((t, i) => {
    o.position.set(t.x, t.y || 0, t.z); o.rotation.set(t.rx || 0, t.ry || 0, t.rz || 0);
    o.scale.set(t.sx ?? t.s ?? 1, t.sy ?? t.s ?? 1, t.sz ?? t.s ?? 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    if (t.c != null) m.setColorAt(i, new THREE.Color(t.c));
  });
  m.userData.noCast = true; m.castShadow = false;
  return m;
}
const basic = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

// 장식할 구간: 동쪽 둘레길 (세 모양 모두 지나는 곳)
const inDecoZone = (p) => p.x > 24 && p.z > -4 && p.z < 30;
const side = (p, d) => [p.x - p.dz * d, p.z + p.dx * d]; // 길 가운데에서 왼(+)·오른(−)쪽으로 d m

// 1안: 🕯️ 따뜻한 눈길 — 눈 덮인 잔디 + 촛불 랜턴 줄 + 오너먼트 단 작은 눈 소나무 + 눈사람·선물 더미
function decoWarm(S, root) {
  const rnd = seeded(812);
  const Z = S.filter(inDecoZone);
  const lanterns = [], frames = [], pines = [], caps = [], orns = [], mounds = [], hl = [];
  Z.forEach((p, i) => {
    if (i % 5 === 0) for (const s of [-1, 1]) { // 2.5m마다 양쪽 랜턴
      const [x, z] = side(p, s * (PW / 2 + 0.35));
      frames.push({ x, z, y: 0.28, ry: rnd() }); lanterns.push({ x, z, y: 0.3 });
      hl.push({ p: [x, 0.3, z], c: '#ffb04a' });
    }
    if (i % 12 === 6) { // 6m마다 엇갈려 작은 눈 소나무
      const s = (i / 12) % 2 < 1 ? 1 : -1, [x, z] = side(p, s * (PW / 2 + 1.6 + rnd() * 0.6)), k = 0.75 + rnd() * 0.45;
      pines.push({ x, z, s: k }); caps.push({ x, z, s: k });
      const cs = ['#d6262d', '#f2c14e', '#e8e8f0', '#2a6fc2'];
      for (let j = 0; j < 9; j++) { const a = j * 2.4 + rnd(), h = 0.7 + (j / 9) * 1.5, r = (1 - (h - 0.5) / 2.2) * 0.75 * k; orns.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, y: h * k, s: 0.09 + rnd() * 0.04, c: cs[j % 4] }); }
      // 작은 전구 몇 개도 나무에 (빛 점)
      for (let j = 0; j < 6; j++) { const a = j * 1.9 + rnd(), h = 0.6 + (j / 6) * 1.6, r = (1 - (h - 0.5) / 2.2) * 0.8 * k; hl.push({ p: [x + Math.cos(a) * r, h * k, z + Math.sin(a) * r], c: j % 2 ? '#fff1c4' : '#ffd27a' }); }
    }
    if (i % 7 === 3) for (const s of [-1, 1]) { const [x, z] = side(p, s * (PW / 2 + 0.9 + rnd() * 1.4)); mounds.push({ x, z, y: 0, sx: 0.6 + rnd() * 0.6, sy: 0.18 + rnd() * 0.1, sz: 0.5 + rnd() * 0.5 }); }
  });
  // 랜턴: 검은 쇠 틀(상자) + 안쪽 촛불(빛 나는 작은 상자)
  root.add(inst(new THREE.BoxGeometry(0.28, 0.08, 0.28), lam(0x2b2a30), frames.map((f) => ({ ...f, y: 0.04 })))); // 받침
  root.add(inst(new THREE.BoxGeometry(0.2, 0.36, 0.2), basic('#ffc768'), lanterns)); // 불 켜진 유리
  root.add(inst(new THREE.ConeGeometry(0.2, 0.14, 4), lam(0x2b2a30), lanterns.map((l) => ({ ...l, y: 0.54, ry: Math.PI / 4 }))));
  // 눈 소나무 (원뿔 3단을 한 모양으로) + 눈 모자
  const pineGeo = mergeCones([[0.8, 1.1, 0.75], [0.62, 0.95, 1.3], [0.42, 0.8, 1.8]]);
  root.add(inst(new THREE.CylinderGeometry(0.07, 0.09, 0.5, 6).translate(0, 0.25, 0), lam(0x6d4a2e), pines));
  root.add(inst(pineGeo, lam(0x2f6b3c, { flatShading: true }), pines));
  root.add(inst(mergeCones([[0.5, 0.35, 1.95], [0.3, 0.3, 2.25]]), lam(0xf4f8fb, { flatShading: true }), caps));
  root.add(inst(new THREE.SphereGeometry(1, 8, 6), lam(0xffffff, { emissive: 0x331100 }), orns));
  root.add(inst(new THREE.SphereGeometry(1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xf4f8fb), mounds));
  // 넓은 자리 하나: 눈사람 + 선물 상자 더미
  const mid = Z[Math.floor(Z.length * 0.45)], [sx, sz] = side(mid, -(PW / 2 + 1.5));
  root.add(snowman(sx, sz, mid));
  const [gx, gz] = side(mid, PW / 2 + 1.3);
  root.add(giftPile(gx, gz, rnd));
  root.add(halos(hl, 0.9));
}

// 2안: ✨ 반짝 빛 아치 길 — 길 위로 빛 아치 줄줄이(빛 터널) + 지팡이 사탕 말뚝 + 루돌프 빛 조형물 + 큰 오너먼트 공
function decoArch(S, root) {
  const rnd = seeded(913);
  const Z = S.filter(inDecoZone);
  const arches = [], bulbs = [], canes = [], balls = [], hl = [];
  const BC = ['#fff3cf', '#ffd27a', '#ff5a5a', '#7dff9a', '#fff3cf', '#8fd0ff'];
  Z.forEach((p, i) => {
    if (i % 7 === 0) { // 3.5m마다 아치
      const yaw = Math.atan2(p.dx, p.dz);
      arches.push({ x: p.x, z: p.z, y: 0, ry: yaw }); // 고리의 x축 = 길을 가로지르는 쪽
      const R = PW / 2 + 0.35;
      for (let j = 0; j <= 14; j++) {
        const a = (j / 14) * Math.PI, lx = Math.cos(a) * R, ly = Math.sin(a) * R * 1.45 + 0.9;
        const x = p.x - p.dz * lx, z = p.z + p.dx * lx, c = BC[(j + i) % BC.length];
        bulbs.push({ x, z, y: ly, s: 0.055, c }); hl.push({ p: [x, ly, z], c });
      }
    }
    if (i % 7 === 3) for (const s of [-1, 1]) { // 아치 사이 양쪽 지팡이 사탕
      const [x, z] = side(p, s * (PW / 2 + 0.3));
      canes.push({ x, z, ry: Math.atan2(p.dx, p.dz) + (s > 0 ? 0 : Math.PI) });
    }
    if (i % 22 === 11) { const s = rnd() < 0.5 ? 1 : -1, [x, z] = side(p, s * (PW / 2 + 1.6)), r = 0.45 + rnd() * 0.25; balls.push({ x, z, y: r, s: r, c: ['#c81f2a', '#f2c14e', '#e8e8f0'][balls.length % 3] }); }
  });
  // 아치 틀: 반원 고리 (반지름 맞춰 세로로 늘림) — 하얀 철사 틀
  const R = PW / 2 + 0.35;
  const archGeo = new THREE.TorusGeometry(R, 0.035, 5, 24, Math.PI).scale(1, 1.45, 1).translate(0, 0.9, 0);
  const legGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.9, 5);
  root.add(inst(archGeo, lam(0xf6f1e4), arches));
  const legs = [];
  for (const a of arches) for (const s of [-1, 1]) legs.push({ x: a.x + Math.cos(a.ry) * R * s, z: a.z - Math.sin(a.ry) * R * s, y: 0.45 });
  root.add(inst(legGeo, lam(0xf6f1e4), legs));
  root.add(inst(new THREE.SphereGeometry(1, 6, 4), basic('#ffffff'), bulbs));
  // 지팡이 사탕: 줄무늬 막대 + 위 고리
  const stripe = canvasTex(32, 128, (g) => { g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 128); g.fillStyle = '#d6262d'; for (let k = -2; k < 10; k++) { g.beginPath(); g.moveTo(0, k * 16); g.lineTo(32, k * 16 - 12); g.lineTo(32, k * 16 - 4); g.lineTo(0, k * 16 + 8); g.fill(); } });
  stripe.wrapT = THREE.RepeatWrapping;
  const caneMat = lam(0xffffff, { map: stripe });
  root.add(inst(new THREE.CylinderGeometry(0.05, 0.05, 1.0, 8).translate(0, 0.5, 0), caneMat, canes));
  root.add(inst(new THREE.TorusGeometry(0.13, 0.05, 6, 10, Math.PI).translate(0.13, 1.0, 0), caneMat, canes));
  root.add(inst(new THREE.SphereGeometry(1, 16, 12), lam(0xffffff, { emissive: 0x220a00 }), balls));
  root.add(inst(new THREE.CylinderGeometry(0.12, 0.12, 0.14, 10), lam(0xd9b35a), balls.map((b) => ({ x: b.x, z: b.z, y: b.y * 2 + 0.05, s: b.s * 0.6 }))));
  // 루돌프 빛 조형물 2마리 (철사 빛 틀)
  const mid = Z[Math.floor(Z.length * 0.42)];
  const [rx, rz] = side(mid, -(PW / 2 + 2.3));
  root.add(wireDeer(rx, rz, Math.atan2(mid.dx, mid.dz) + 0.6, 1));
  root.add(wireDeer(rx - mid.dx * 2.2, rz - mid.dz * 2.2, Math.atan2(mid.dx, mid.dz) + 0.9, 0.75));
  root.add(halos(hl, 0.55));
}

function mergeCones(list) { // [반지름, 높이, 가운데 높이]
  const gs = list.map(([r, h, y]) => new THREE.ConeGeometry(r, h, 7).translate(0, y, 0).toNonIndexed());
  const n = gs.reduce((a, g) => a + g.attributes.position.count, 0), pos = new Float32Array(n * 3);
  let o = 0; for (const g of gs) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}
function snowman(x, z, p) {
  const g = new THREE.Group(), w = lam(0xf7fafc);
  for (const [r, y] of [[0.48, 0.42], [0.34, 1.08], [0.24, 1.55]]) { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), w); b.position.y = y; g.add(b); }
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 8), lam(0xff7a1a)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.56, 0.3); g.add(nose);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.06, 6, 16), lam(0xc81f2a)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.33; g.add(scarf);
  const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.26, 12), lam(0x222226)); hat.position.y = 1.86; g.add(hat);
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.03, 14), lam(0x222226)); brim.position.y = 1.74; g.add(brim);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), lam(0x111111)); e.position.set(s * 0.08, 1.62, 0.21); g.add(e); }
  g.position.set(x, 0, z); g.lookAt(p.x, 0, p.z); // 길 쪽을 봄
  return g;
}
function giftPile(x, z, rnd) {
  const g = new THREE.Group();
  const C = [[0xc81f2a, 0xf2c14e], [0x2f6b3c, 0xf4ead2], [0xf4ead2, 0xc81f2a], [0x2a5db0, 0xf4ead2], [0xd9b35a, 0xc81f2a]];
  [[0, 0, 0.6], [0.65, 0.1, 0.45], [-0.5, 0.25, 0.42], [0.15, -0.55, 0.38], [0.1, 0.05, 0.36]].forEach(([dx, dz, s], i) => {
    const [a, b] = C[i % C.length], y = i === 4 ? 0.6 + s / 2 : s / 2;
    const box = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), lam(a)); box.position.set(dx, y, dz); box.rotation.y = rnd() * 1.5; g.add(box);
    const r1 = new THREE.Mesh(new THREE.BoxGeometry(s * 1.02, s * 1.02, s * 0.16), lam(b)); r1.position.copy(box.position); r1.rotation.copy(box.rotation); g.add(r1);
    const r2 = new THREE.Mesh(new THREE.BoxGeometry(s * 0.16, s * 1.02, s * 1.02), lam(b)); r2.position.copy(box.position); r2.rotation.copy(box.rotation); g.add(r2);
  });
  g.position.set(x, 0, z);
  return g;
}
// 철사 빛 루돌프: 몸·목·머리·다리·뿔을 선(LineSegments 하나)으로 — 낮엔 하얀 틀, 밤엔 빛
function wireDeer(x, z, yaw, s) {
  const seg = [];
  const L = (a, b) => seg.push(...a, ...b);
  const ring = (cx, cy, cz, rx, ry, n = 10) => { for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2; L([cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry, cz], [cx + Math.cos(a1) * rx, cy + Math.sin(a1) * ry, cz]); } };
  // 몸통: 옆에서 본 타원 2장 + 잇는 줄
  ring(0, 1.15, -0.22, 0.75, 0.3); ring(0, 1.15, 0.22, 0.75, 0.3);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; L([Math.cos(a) * 0.75, 1.15 + Math.sin(a) * 0.3, -0.22], [Math.cos(a) * 0.75, 1.15 + Math.sin(a) * 0.3, 0.22]); }
  // 다리
  for (const [lx, lz] of [[-0.5, -0.18], [-0.5, 0.18], [0.5, -0.18], [0.5, 0.18]]) { L([lx, 0.95, lz], [lx + 0.05, 0.45, lz]); L([lx + 0.05, 0.45, lz], [lx, 0, lz]); }
  // 목·머리
  L([0.6, 1.3, 0], [0.85, 1.85, 0]); L([0.7, 1.1, 0], [0.95, 1.75, 0]);
  ring(1.0, 1.9, 0, 0.22, 0.14, 8); L([1.18, 1.86, 0], [1.32, 1.78, 0]);
  // 뿔
  for (const sz of [-0.08, 0.08]) { L([0.92, 2.0, sz], [0.82, 2.45, sz * 3]); L([0.86, 2.25, sz * 2], [1.02, 2.4, sz * 2.5]); L([0.84, 2.38, sz * 2.8], [0.66, 2.55, sz * 3.4]); }
  // 꼬리
  L([-0.75, 1.25, 0], [-0.92, 1.4, 0]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(seg, 3));
  const line = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: '#fff3c8', toneMapped: false }));
  // 선 위 빛 점 (빛 번짐)
  const hp = []; for (let i = 0; i < seg.length; i += 6) hp.push({ p: [seg[i], seg[i + 1], seg[i + 2]], c: '#fff1c0' });
  const grp = new THREE.Group(); grp.add(line, halos(hp, 0.32));
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), basic('#ff3030')); nose.position.set(1.34, 1.78, 0); grp.add(nose);
  grp.add(halos([{ p: [1.34, 1.78, 0], c: '#ff3030' }], 0.6));
  grp.position.set(x, 0, z); grp.rotation.y = yaw; grp.scale.setScalar(s);
  return grp;
}

// 눈 덮인 잔디 띠 (길 양옆, 가장자리는 흐리게)
function snowStrip(S) {
  const t = canvasTex(64, 8, (g) => {
    const gr = g.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, 'rgba(244,248,251,0)'); gr.addColorStop(0.22, 'rgba(244,248,251,0.92)'); gr.addColorStop(0.78, 'rgba(244,248,251,0.92)'); gr.addColorStop(1, 'rgba(244,248,251,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 8);
  });
  const m = ribbon(S, PW + 5.5, 0.008, new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.renderOrder = 1;
  return m;
}

// 위에서 본 지도용 굵은 선 (건물 지붕 위로 보이게) + 번호 핀
function mapLine(S) {
  const m = ribbon(S, 1.4, 60, new THREE.MeshBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, opacity: 0.92, side: THREE.DoubleSide, toneMapped: false }), {
    colors: (p) => new THREE.Color(p.roof ? '#4fc3ff' : '#ff8a3d'),
  });
  m.renderOrder = 10;
  return m;
}
function pin(text, x, z, color = '#ffffff', bg = 'rgba(20,24,40,0.85)') {
  const t = canvasTex(512, 128, (g, w, h) => {
    g.fillStyle = bg; g.beginPath(); g.roundRect(4, 14, w - 8, h - 28, 40); g.fill();
    g.fillStyle = color; g.font = 'bold 54px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false }));
  s.scale.set(12, 3, 1); s.position.set(x, 62, z); s.renderOrder = 11;
  return s;
}
const PINS = {
  a: [['📸 본관 앞 지붕 길', 14, -20], ['📸 바다 언덕', 27, 38.5], ['🪑 축구장 옆', -29, 9]],
  b: [['📸 줄전구 터널', 9.5, -31], ['📸 바다 언덕', 27, 38.5], ['🪑 축구장 옆', -29, 9], ['🌲 동쪽 숲길', 31, 8]],
  c: [['🔁 서쪽 고리', -29, 9], ['🔁 동쪽 고리', 31, 8], ['📸 바다 언덕', 27, 38.5]],
};

export function initTrailMock(world) {
  const shape = SHAPES[SHAPE] || SHAPES.a;
  const lines = shape.lines.map(sample);
  const total = lines.reduce((a, l) => a + l.len, 0);
  const roofLen = lines.reduce((a, l) => a + l.filter((p) => p.roof).length * 0.5, 0);
  const root = new THREE.Group(); root.name = 'trailMock';
  const mat = pathMat().clone(); mat.side = THREE.DoubleSide;
  for (const S of lines) {
    root.add(ribbon(S, PW, 0.03, mat, { worldUV: true }));
    if (CAM === 'top') root.add(mapLine(S));
  }
  if (CAM === 'top') for (const [t, x, z] of PINS[SHAPE] || []) root.add(pin(t, x, z));
  const east = lines.reduce((best, l) => (l.filter(inDecoZone).length > (best?.filter(inDecoZone).length || 0) ? l : best), null);
  if (DECO && east) {
    root.add(snowStrip(east.filter(inDecoZone)));
    (DECO === '2' ? decoArch : decoWarm)(east, root);
  }
  world.scene.add(root);

  // 안내 글 (시안 표시)
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:14px;top:14px;z-index:99999;background:rgba(18,22,36,0.86);color:#fff;font:600 15px/1.45 Jua,sans-serif;padding:10px 14px;border-radius:12px;max-width:520px;pointer-events:none';
  const deco = DECO === '2' ? '✨ 2안 반짝 빛 아치 길' : DECO ? '🕯️ 1안 따뜻한 눈길' : '';
  box.innerHTML = CAM === 'deco' && deco
    ? `<b style="font-size:19px">${deco}</b><br><span style="opacity:.85">동쪽 둘레길 한 구간 · 시안(실제 광장엔 아직 없음)</span>`
    : `<b style="font-size:19px">${shape.name}</b><br>${shape.note}<br>${lines.length > 1 ? '두 고리 합쳐' : '한 바퀴'} 약 <b>${Math.round(total / 10) * 10}m</b> · 걸어서 약 <b>${Math.round(total / 5)}초</b>${roofLen ? ` · 지붕 아래 약 ${Math.round(roofLen)}m` : ''}<br><span style="color:#ff8a3d">━</span> 하늘이 열린 길 &nbsp; <span style="color:#4fc3ff">━</span> 본관 지붕 아래 길`;
  document.body.appendChild(box);

  // 스크린샷용 고정 카메라: 그리기 직전에 카메라를 바꿔 끼움 (광장 카메라 코드는 그대로)
  if (CAM) {
    const render = world.render.bind(world);
    const cam = world.camera;
    let at = null, from = null;
    if (CAM === 'deco' && east) {
      const Z = east.filter(inDecoZone), pick = (fx, fz) => Z.reduce((b, p) => (Math.hypot(p.x - fx, p.z - fz) < Math.hypot(b.x - fx, b.z - fz) ? p : b), Z[0]);
      const a = pick(28.5, 25), b = pick(28.5, 9);
      from = new THREE.Vector3(a.x + 0.3, 1.9, a.z + 2); at = new THREE.Vector3(b.x - 0.3, 1.1, b.z);
    }
    world.render = function () {
      if (CAM === 'top') {
        // 아주 먼 곳에서 아주 좁게 = 거의 평평한 지도 (지붕 위 선이 땅의 길과 같은 자리에 보이게)
        cam.up.set(0, 0, -1); cam.position.set(-1, 2500, 5); cam.lookAt(-1, 0, 5); cam.fov = 2 * Math.atan(39 / 2500) * 180 / Math.PI; cam.near = 2400; cam.far = 2600;
        if (world.scene.fog) { world.scene.fog.near = 1e5; world.scene.fog.far = 2e5; }
        setNameTagsHidden(true);
      } else if (from) {
        cam.up.set(0, 1, 0); cam.position.copy(from); cam.lookAt(at); cam.fov = 55; cam.far = 600;
      }
      cam.updateProjectionMatrix(); cam.updateMatrixWorld();
      return render();
    };
  }
  return { total, roofLen };
}
