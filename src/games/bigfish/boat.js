// 🐋 대어잡이 배 한 척 (docs/dev/bigfish.md 2b, 사용자 12/5: 참고 그림 두 장 — 흰 선체 + 남색 난간·바닥 + 주황 띠, 주황·흰 조타실, 돛대·밧줄, 상자·그물·밧줄 뭉치·낚싯대 거치대·작은 기중기)
// 낮은 폴리곤(면이 각진 MeshStandard, flatShading) · 세 사람이 +z 쪽 난간에 나란히 서서 낚시. 뱃머리 = +x, 갑판 높이 = DECK(0.66), 배 가운데 z = 0
import * as THREE from 'three';
import { std } from '../../arena-kit.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const BOAT = { deck: 0.66, half: 1.7, rail: 1.08 }; // 갑판 높이 · 배 폭 절반 · 난간 꼭대기 높이

const M = (c, o = {}) => std(c, { flatShading: true, roughness: 0.7, ...o });
// 갑판 테두리 (위에서 본 배 모양): 각진 뒤쪽 + 뾰족한 뱃머리
const OUTLINE = [[-4.9, -1.15], [-4.65, -1.62], [2.5, -1.7], [4.4, -1.1], [5.7, 0], [4.4, 1.1], [2.5, 1.7], [-4.65, 1.62], [-4.9, 1.15]];
function shapeOf(k = 1, dx = 0) {
  const s = new THREE.Shape();
  OUTLINE.forEach(([x, z], i) => (i ? s.lineTo(x * k + dx, z * k) : s.moveTo(x * k + dx, z * k)));
  s.closePath();
  return s;
}
// 테두리 모양을 y0~y1 높이로 세움 (hole = 안쪽을 비운 벽)
function slab(k, y0, y1, mat, hole = 0, dx = 0) {
  const s = shapeOf(k, dx);
  if (hole) { const h = new THREE.Path(); OUTLINE.slice().reverse().forEach(([x, z], i) => (i ? h.lineTo(x * hole + dx, z * hole) : h.moveTo(x * hole + dx, z * hole))); h.closePath(); s.holes.push(h); }
  const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false });
  g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); // 모양의 y → 배의 −z (좌우 대칭이라 그대로), 뽑은 방향 → 위
  const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const box = (p, w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; p.add(b); return b; };
const cyl = (p, rt, rb, h, m, x, y, z, seg = 8) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = true; p.add(c); return c; };
// 두 점을 잇는 가는 줄 (돛대 밧줄)
function rope(p, a, b, m, r = 0.018) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A);
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 5), m);
  c.position.copy(A).addScaledVector(d, 0.5); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); p.add(c);
  return c;
}
// 그물 무늬 (초록빛 회색 + 격자)
function netTex() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#4f6a6a'; x.fillRect(0, 0, 64, 64); x.strokeStyle = '#a9c2bd'; x.lineWidth = 2;
  for (let i = 0; i <= 64; i += 8) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + 16, 64); x.stroke(); x.beginPath(); x.moveTo(i + 16, 0); x.lineTo(i, 64); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(2, 2); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeFishingBoat() {
  const boat = new THREE.Group(); boat.name = 'fishingBoat';
  const white = M(0xf3f4f6), navy = M(0x243a6b), orange = M(0xf07a22), deckM = M(0x8d8179), deckD = M(0x766b63), grey = M(0x9aa3ad, { roughness: 0.5 }),
    glass = M(0x9fd6e0, { roughness: 0.15 }), frame = M(0x6f7780), wood = M(0xb07a45), woodD = M(0x8a5a30), rope_ = M(0xd8c48e), mast = M(0x4a5f8a);
  const D = BOAT.deck;

  // ── 선체: 남색 바닥(좁게) → 주황 띠 → 흰 옆벽(안은 비움) → 남색 난간 덮개(조금 넓게)
  boat.add(slab(0.9, -0.55, 0.06, navy));
  boat.add(slab(0.97, 0.06, 0.2, orange));
  boat.add(slab(1.0, 0.2, BOAT.rail - 0.1, white, 0.93));
  boat.add(slab(1.025, BOAT.rail - 0.1, BOAT.rail, navy, 0.915));
  boat.add(slab(0.94, D - 0.12, D, deckM)); // 갑판
  // 갑판 판 무늬 (조금 어두운 판 몇 장 + 뚜껑)
  for (const [x, z, w, d] of [[-3.3, -0.5, 1.6, 1.1], [1.2, 0.55, 1.4, 0.9], [3.1, -0.3, 1.0, 1.0]]) box(boat, w, 0.02, d, deckD, x, D + 0.005, z);
  box(boat, 0.9, 0.06, 0.9, M(0x6b6158), 3.1, D + 0.03, -0.3); // 뚜껑
  // 옆구리 작은 창(현창)
  for (const x of [-3.5, -1.5, 0.5, 2.5]) for (const sz of [1, -1]) box(boat, 0.32, 0.08, 0.02, M(0xb8c0c8), x, 0.55, sz * 1.69);

  // ── 조타실 (뒤쪽 가운데, 사람들 등 뒤): 흰 벽 + 주황 아래 띠 + 남색 지붕 테 + 흰 지붕 + 작은 레이더·안테나
  const cab = new THREE.Group(); cab.position.set(-1.6, D, -0.55); boat.add(cab);
  box(cab, 2.3, 0.55, 1.55, orange, 0, 0.275, 0);
  box(cab, 2.2, 0.95, 1.45, white, 0, 1.02, 0);
  box(cab, 2.5, 0.16, 1.75, navy, 0, 1.56, 0);
  box(cab, 2.3, 0.08, 1.55, white, 0, 1.67, 0);
  glass.emissive = new THREE.Color(0xffd890); glass.emissiveIntensity = 0; // 2·3막 박자 실내등
  for (const x of [-0.65, 0, 0.65]) { box(cab, 0.46, 0.4, 0.04, frame, x, 1.08, 0.74); box(cab, 0.38, 0.32, 0.05, glass, x, 1.08, 0.75); } // 앞(+z) 창 셋
  for (const sx of [1, -1]) { box(cab, 0.04, 0.4, 0.5, frame, sx * 1.11, 1.08, 0.2); box(cab, 0.05, 0.32, 0.42, glass, sx * 1.115, 1.08, 0.2); } // 옆 창
  box(cab, 0.05, 0.95, 0.5, M(0xe6e8eb), 1.12, 0.75, -0.35); box(cab, 0.06, 0.28, 0.3, glass, 1.125, 1.0, -0.35); // 문(뱃머리 쪽)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M(0xe6e8eb)); dome.position.set(-0.4, 1.71, -0.2); cab.add(dome);
  cyl(cab, 0.03, 0.03, 0.5, grey, 0.2, 1.95, -0.2, 6); const radar = box(cab, 0.6, 0.06, 0.1, M(0xe6e8eb), 0.2, 2.2, -0.2);
  cyl(cab, 0.015, 0.015, 1.0, grey, 0.75, 2.2, 0.4, 5); cyl(cab, 0.015, 0.015, 0.7, grey, 0.55, 2.05, 0.4, 5); // 안테나
  const noShadow = [];
  // 지붕 앞 처마(남색 테) 양쪽 등 2개 — 칸 0·1 화면 상단에 또렷하게 보임 (박자 점멸 + 3막 반격 빨간 경광등)
  const cabLamps = [-0.95, 0.95].map((lx) => {
    box(cab, 0.22, 0.16, 0.14, grey, lx, 1.56, 0.86);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffd27a, emissiveIntensity: 0.4, roughness: 0.2 }));
    lens.position.set(lx, 1.56, 0.94); cab.add(lens); noShadow.push(lens);
    return lens;
  });

  // ── 돛대 (뱃머리 쪽): 가로대 + 밧줄 + 꼭대기 깃발 + 중간 작업등(칸 2 시야 안)
  const MX = 2.3, MZ = -0.6, MH = 4.2;
  cyl(boat, 0.11, 0.13, 0.35, mast, MX, D + 0.17, MZ, 8);
  cyl(boat, 0.07, 0.08, MH, mast, MX, D + MH / 2, MZ, 8);
  box(boat, 0.1, 0.1, 1.5, grey, MX, D + MH * 0.72, MZ);
  box(boat, 0.08, 0.08, 1.0, grey, MX, D + MH * 0.88, MZ);
  const ropeM = M(0x8a8f96);
  for (const [x, z] of [[4.6, 0], [0.9, -1.5], [0.9, 1.4], [3.9, -1.15]]) rope(boat, [MX, D + MH * 0.95, MZ], [x, BOAT.rail, z], ropeM);
  for (const sz of [1, -1]) rope(boat, [MX, D + MH * 0.72, MZ + sz * 0.72], [MX + 0.3, BOAT.rail, MZ + sz * 0.9 + (sz > 0 ? 0.6 : -0.2)], ropeM, 0.012);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.38), new THREE.MeshStandardMaterial({ color: 0xf07a22, side: THREE.DoubleSide }));
  flag.geometry.translate(-0.3, 0, 0); flag.position.set(MX, D + MH - 0.15, MZ); boat.add(flag);
  box(boat, 0.2, 0.16, 0.16, grey, MX, D + 1.85, MZ + 0.12);
  const mastLamp = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), new THREE.MeshStandardMaterial({ color: 0xfff5d6, emissive: 0xffd27a, emissiveIntensity: 0.4, roughness: 0.2 }));
  mastLamp.position.set(MX, D + 1.85, MZ + 0.21); boat.add(mastLamp); noShadow.push(mastLamp);

  // ── 전구 줄 (조타실 처마 ↔ 돛대 / 조타실 ↔ 고물 기중기) — 3칸 상단 시야 안에 고르게 보임
  const bulbs = [];
  const wireM = M(0x3a4250);
  const bulbGeo = new THREE.SphereGeometry(0.068, 7, 5);
  function addBulbString(A, B, count, sag) {
    const pts = [];
    for (let i = 0; i <= count + 1; i++) {
      const u = i / (count + 1);
      pts.push([A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u - sag * 4 * u * (1 - u), A[2] + (B[2] - A[2]) * u]);
    }
    for (let i = 0; i < pts.length - 1; i++) { const r = rope(boat, pts[i], pts[i + 1], wireM, 0.011); noShadow.push(r); }
    for (let i = 1; i <= count; i++) {
      const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: 0xfff0c2 }));
      b.position.set(...pts[i]); boat.add(b); noShadow.push(b); bulbs.push(b);
    }
  }
  addBulbString([-4.85, D + 1.65, -1.12], [-2.7, D + 1.62, 0.1], 4, 0.2); // 고물 기중기 ↔ 조타실 왼쪽 (칸 0 뒤)
  addBulbString([-0.5, D + 1.62, 0.2], [MX, D + 2.35, -0.25], 6, 0.24); // 조타실 오른쪽 ↔ 돛대 중간 (칸 1·2 뒤)

  // ── 뱃머리 갑판(돛대 둘레·뒤쪽 −z): 나무 상자 · 그물 더미 · 밧줄 뭉치 · 감는 틀(윈치)
  const crate = (x, z, s = 0.55, ry = 0, y = D) => {
    const c = box(boat, s, s * 0.8, s, wood, x, y + s * 0.4, z); c.rotation.y = ry;
    for (const sy of [1, -1]) { const b = box(boat, s * 1.02, 0.05, 0.06, woodD, 0, 0, 0); b.position.set(x, y + s * 0.4 + sy * s * 0.3, z); b.rotation.y = ry; }
    return c;
  };
  crate(3.4, -0.9, 0.6, 0.2); crate(3.95, -0.45, 0.5, -0.1); crate(3.45, -0.9, 0.48, 0.5, D + 0.48);
  crate(-4.1, -1.05, 0.5, 0.1);
  const net = new THREE.Mesh(new THREE.SphereGeometry(0.55, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2), M(0xffffff, { map: netTex() }));
  net.scale.set(1.3, 0.55, 0.9); net.position.set(1.15, D, -1.0); net.castShadow = true; boat.add(net);
  const coil = (x, z, r = 0.24) => { const c = new THREE.Mesh(new THREE.TorusGeometry(r, 0.06, 5, 12), rope_); c.rotation.x = Math.PI / 2; c.position.set(x, D + 0.06, z); boat.add(c); const c2 = c.clone(); c2.scale.setScalar(0.75); c2.position.y += 0.08; boat.add(c2); };
  coil(4.4, 0.35); coil(-0.1, -1.15, 0.2); coil(-3.6, -0.05, 0.22);
  const winch = new THREE.Group(); winch.position.set(1.4, D, -0.15); boat.add(winch);
  box(winch, 0.5, 0.35, 0.5, grey, 0, 0.18, 0);
  const winchDrum = new THREE.Group(); winchDrum.position.set(0, 0.5, 0); winch.add(winchDrum);
  const drum = cyl(winchDrum, 0.18, 0.18, 0.55, M(0xc8cdd2), 0, 0, 0, 10); drum.rotation.x = Math.PI / 2;
  for (const sz of [1, -1]) { const d = cyl(winchDrum, 0.24, 0.24, 0.04, grey, 0, 0, sz * 0.29, 10); d.rotation.x = Math.PI / 2; }

  // ── 고물(뒤, −x): 낚싯대 거치대(대 세 개) + 작은 기중기
  const rods = [];
  for (let i = 0; i < 3; i++) {
    const z = -0.2 - i * 0.35; cyl(boat, 0.05, 0.05, 0.45, grey, -4.45, D + 0.22, z, 6);
    const rg = new THREE.Group(); rg.position.set(-4.45, D + 0.4, z); boat.add(rg);
    const r = cyl(rg, 0.012, 0.02, 1.9, M(0x222831), 0, 0.8, 0, 5); r.rotation.z = 0.12;
    const reel = cyl(rg, 0.05, 0.05, 0.06, orange, 0.03, 0.2, 0.05, 8); reel.rotation.x = Math.PI / 2;
    rods.push(rg);
  }
  const crane = new THREE.Group(); crane.position.set(-4.0, D, -1.15); boat.add(crane);
  box(crane, 0.35, 0.5, 0.35, grey, 0, 0.25, 0); cyl(crane, 0.08, 0.1, 0.9, grey, 0, 0.9, 0, 8);
  const arm = box(crane, 1.3, 0.1, 0.1, grey, -0.4, 1.4, 0); arm.rotation.z = 0.5;
  const craneRope = new THREE.Group(); craneRope.position.set(-0.95, 1.7, 0); crane.add(craneRope);
  rope(craneRope, [0, 0, 0], [0, -0.65, 0], ropeM, 0.012);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.018, 5, 10, Math.PI * 1.4), grey); hook.position.set(0, -0.72, 0); craneRope.add(hook);
  // 부표 셋 (뒤쪽 난간에 매달림) — 예전 항구 배의 빨강·노랑·초록
  const buoys = [0xe0483e, 0xffd23f, 0x48b06a].map((c, i) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 6), M(c));
    f.position.set(-2.9 + i * 0.5, BOAT.rail - 0.25, -1.78);
    f.userData.y0 = BOAT.rail - 0.25;
    boat.add(f);
    return f;
  });

  boat.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  for (const o of noShadow) { o.castShadow = false; o.receiveShadow = false; }
  mergeStill(boat, [flag, radar, ...cabLamps, mastLamp, ...bulbs, ...buoys, ...rods, craneRope, winchDrum]);
  return { boat, flag, radar, fx: { cabLamps, mastLamp, bulbs, cabGlass: glass, buoys, rods, craneRope, winchDrum } };
}

// ⚡ 최적화(12/8): 안 움직이는 조각(선체·조타실·상자·밧줄…)을 재질마다 하나로 합침 — 겉모습 그대로, 그리기 약 117 → 50번.
// 움직이는 것(keep: 깃발·레이더·등·전구·부표·낚싯대·기중기 줄·윈치)과 그 안은 그대로 둠. 재질은 그대로 같이 써서 창 실내등(박자) 등도 그대로.
// ?boatmerge=0 이면 안 함(비교용)
function mergeStill(boat, keep) {
  if (new URLSearchParams(location.search).get('boatmerge') === '0') return;
  const kept = new Set(keep);
  const inKeep = (o) => { for (let x = o; x && x !== boat; x = x.parent) if (kept.has(x)) return true; return false; };
  boat.updateMatrixWorld(true);
  const inv = boat.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  const by = new Map(), drop = [];
  boat.traverse((o) => {
    if (!o.isMesh || inKeep(o) || o.children.some((c) => c.isMesh || c.children.length)) return;
    const k = `${o.material.uuid}|${o.castShadow ? 1 : 0}${o.receiveShadow ? 1 : 0}`;
    if (!by.has(k)) by.set(k, { mat: o.material, cast: o.castShadow, recv: o.receiveShadow, geos: [] });
    m4.multiplyMatrices(inv, o.matrixWorld);
    let g = o.geometry.clone().applyMatrix4(m4);
    if (g.index) g = g.toNonIndexed();
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    g.clearGroups();
    by.get(k).geos.push(g); drop.push(o);
  });
  for (const o of drop) o.parent.remove(o);
  for (const { mat, cast, recv, geos } of by.values()) {
    const merged = mergeGeometries(geos, false); geos.forEach((g) => g.dispose());
    if (!merged) { console.warn('[boat] 합치기 실패'); continue; }
    const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = cast; mesh.receiveShadow = recv; mesh.name = 'boatStill';
    boat.add(mesh);
  }
}
