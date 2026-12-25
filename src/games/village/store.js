// 🛋️ 마을 가구점 안 (docs/dev/village.md 30장) — 마을·집과 따로 있는 장면. 걷기·카메라·그리기는 homeView.js, 여기는 짓기와 '무엇 앞에 있나'
// 층마다 같은 틀(네 칸 + 가운데 계단·통로), 칸 내용은 storeRooms.js 자료. 지금 있는 층만 그림 · 안 움직이는 가구는 한 덩어리로 합침
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { bubble } from '../../crowd.js';
import { GOLD, INK, QUIET, worldText } from '../../quietTag.js';
import { canvasTex } from '../../arena-kit.js';
import { houseKit, setGrid, rbox, toon, floorRect, wallpaperMat, COL, WALL_H } from '../home/homeBuild.js';
import { FURNITURE, makeFurniture } from '../home/furniture.js';
import { FURN_PRICE, SURF_PRICE } from '../home/rules.js';
import { WALLPAPERS, FLOORS as FLOOR_ITEMS } from '../home/surfaces.js';
import { THEMES, FLOORS, DESK_ROOM } from './storeRooms.js';
import { makeClerk } from './clerk.js';
import { createKid, ownerThanks, talkBubble } from './kid.js';

export const STORE_X = 7.5, STORE_Z = 5.7; // 안 크기 15 × 11.4m (12/25 사용자: 12 × 9에서 넓힘)
export const STORE_SPEED = 4.2, FLOOR_DX = 40; // 걷기 m/s · 👥 소식에 실을 때 층마다 x에 더하는 거리 (층 번호를 따로 안 보냄)
const AISLE = 1, Z0 = -4.4, Z1 = -1.4, Y = 0.05, T = 0.08, PART = 4.3, PART_H = 2; // 통로 반 폭 · 계단(뒤 → 앞) · 바닥 윗면 · 칸막이 반 두께·길이·높이
const byId = Object.fromEntries(FURNITURE.map((f) => [f.id, f])), surf = Object.fromEntries([...WALLPAPERS, ...FLOOR_ITEMS].map((s) => [s.id, s]));
const F = "Jua, 'Pretendard Variable', sans-serif", won = (n) => n.toLocaleString('ko-KR');
export const furnName = (id) => (byId[id]?.name || surf[id]?.name || '').replace(/ · .*/, '');
const { PI, sin, cos, abs, min, max, hypot } = Math, clamp = (v, a, b) => max(a, min(b, v));

// 글자판 [w × h m] (나무 판 + 크림 글자)
function sign(text, w, h, { sub = '', bg = '#7a4a2c', fg = '#fff3dc', size = 0.52 } = {}) {
  const px = 256, tex = canvasTex(Math.round(w * px), Math.round(h * px), (g) => {
    const W = w * px, HH = h * px; g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, W, HH, HH * 0.16); g.fill(); g.strokeStyle = 'rgba(255,243,220,.5)'; g.lineWidth = 5; g.beginPath(); g.roundRect(11, 11, W - 22, HH - 22, HH * 0.12); g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let s = HH * size; g.font = `400 ${s}px ${F}`; const tw = g.measureText(text).width; if (tw > W * 0.86) g.font = `400 ${s *= (W * 0.86) / tw}px ${F}`;
    g.fillText(text, W / 2, sub ? HH * 0.38 : HH * 0.53); if (sub) { let z = HH * size * 0.55; g.font = `400 ${z}px ${F}`; const q = g.measureText(sub).width; if (q > W * 0.84) g.font = `400 ${z *= (W * 0.84) / q}px ${F}`; g.globalAlpha = 0.85; g.fillText(sub, W / 2, HH * 0.74); }
  });
  const g = new THREE.Group(); rbox(g, w + 0.05, h + 0.05, 0.05, toon(0x5e3820), 0, 0, 0, 0.02);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); m.position.z = 0.027; g.add(m); return g;
}
// 이름표 (이름 + 값)
function priceTag(id) {
  if (QUIET()) { const s = worldText([[furnName(id), 46, INK], [`${won(FURN_PRICE[id] || SURF_PRICE)} 코인`, 38, GOLD]], 0.34); s.material.depthTest = false; s.renderOrder = 18; s.visible = false; return s; } // 🌙 PC: 상자 없이 글자만
  const c = document.createElement('canvas'), g = c.getContext('2d'), n = furnName(id), p = `${won(FURN_PRICE[id] || SURF_PRICE)} 코인`; g.font = `400 46px ${F}`;
  const w = c.width = Math.ceil(max(g.measureText(n).width, 150)) + 64; c.height = 128; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#fffaf0'; g.beginPath(); g.roundRect(4, 4, w - 8, 120, 26); g.fill(); g.strokeStyle = '#b9804e'; g.lineWidth = 6; g.stroke();
  g.fillStyle = '#2b3350'; g.font = `400 46px ${F}`; g.fillText(n, w / 2, 42); g.fillStyle = '#c4571c'; g.font = `400 38px ${F}`; g.fillText(p, w / 2, 91);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false })); s.scale.set((w / 128) * 0.34, 0.34, 1); s.renderOrder = 18; s.visible = false; return s;
}

// 안 움직이는 색칠 모형을 한 덩어리로 (무늬·비침·움직이는 것은 그대로 둠)
const tone = new Map(), white = new THREE.Color(1, 1, 1);
const toneMat = (side) => { if (!tone.has(side)) tone.set(side, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON, side })); return tone.get(side); };
function bake(root) {
  root.updateMatrixWorld(true);
  const piles = new Map(), gone = [], inv = root.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  (function walk(o) {
    if (o.userData.live) return;
    const m = o.material;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !Array.isArray(m) && m.isMeshToonMaterial && !m.map && !m.transparent && !(m.emissive?.getHex() && m.emissiveIntensity) && !o.children.length) {
      const key = `${m.side}|${o.castShadow ? 1 : 0}`; let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
      g.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); if (m.flatShading || !g.attributes.normal) g.computeVertexNormals();
      const n = g.attributes.position.count, c = new Uint8Array(n * 3), k = m.color.clone(); for (let i = 0; i < n; i++) { c[i * 3] = Math.round(k.r * 255); c[i * 3 + 1] = Math.round(k.g * 255); c[i * 3 + 2] = Math.round(k.b * 255); }
      g.setAttribute('color', new THREE.BufferAttribute(c, 3, true)); if (!piles.has(key)) piles.set(key, []); piles.get(key).push(g); gone.push(o);
    }
    for (const c of [...o.children]) walk(c);
  })(root);
  for (const o of gone) { o.removeFromParent(); o.geometry.dispose(); }
  for (const [key, gs] of piles) { const [side, cast] = key.split('|'), m = new THREE.Mesh(mergeGeometries(gs), toneMat(+side)); gs.forEach((g) => g.dispose()); m.castShadow = cast === '1'; m.receiveShadow = true; root.add(m); }
}
// 가구에서 스스로 움직이는 부분 찾기: 두 때로 움직여 보고 달라진 것에 표시
function markLive(g) {
  const tick = g.userData.tick; if (!tick) return;
  const snap = () => { const l = []; g.traverse((o) => { o.updateMatrix(); l.push([o, `${o.matrix.elements.map((e) => e.toFixed(5))}|${o.visible}|${o.material?.opacity}|${o.material?.color?.getHex()}|${o.material?.emissiveIntensity}`]); }); return l; };
  tick(0.3); const a = snap(); tick(1.9); const b = snap(); a.forEach(([o, k], i) => { if (k !== b[i][1]) o.userData.live = true; });
}

/* o = { walkRules(kit), segCross(a, b, c, d) } → 층마다 필요할 때 짓는 가게 */
export function createStore(o) {
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#5b6c9c');
  scene.add(new THREE.HemisphereLight('#fff6e6', '#c9a07a', 1.55));
  const sun = new THREE.DirectionalLight('#fff0d8', 1.85); sun.position.set(-4.5, 14, 8.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.035; sun.shadow.autoUpdate = false;
  Object.assign(sun.shadow.camera, { left: -10.6, right: 10.6, top: 10.6, bottom: -10.6, near: 1, far: 36 }); scene.add(sun);
  let ground; { const t = canvasTex(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 50, 128, 128, 128); r.addColorStop(0, '#c2cde6'); r.addColorStop(0.45, 'rgba(158,174,212,.8)'); r.addColorStop(1, 'rgba(91,108,156,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); }); const m = ground = new THREE.Mesh(new THREE.PlaneGeometry(44, 40), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.rotation.x = -PI / 2; m.position.y = -0.3; m.renderOrder = -1; scene.add(m); } // 가게 둘레 눈밭
  const built = []; let at = -1, cur = null, dirty = true;

  let glassDoor = null, doorHid = false; // 앞 유리문 (🎬 문 연출 동안은 doorCut.js가 똑같은 문을 대신 세움)
  function build(n) {
    const D = FLOORS[n], up = n < FLOORS.length - 1, down = n > 0, rooms = D.rooms.map((k) => (k === 'desk' ? DESK_ROOM : THEMES[k]) || null), X = STORE_X, Z = STORE_Z;
    const S = rooms.map((r) => ({ w: r?.wall || 'w_cream', f: r?.floor || 'f_oak' })), hall = { w: 'w_cream', f: 'f_pale' };
    const kit = houseKit({ deco: [...S, hall] }), root = new THREE.Group(); root.add(kit.root); root.visible = false; scene.add(root);
    const items = [], ticks = [];
    kit.room('a', -X, -Z, -AISLE, 0, { seed: 3 }).room('b', AISLE, -Z, X, 0, { seed: 5 }).room('c', -X, 0, -AISLE, Z, { seed: 7 }).room('d', AISLE, 0, X, Z, { seed: 9 });
    kit.room('통로', -AISLE, Z1, AISLE, Z, { seed: 11 }).room('', -AISLE, -Z, AISLE, Z0, { seed: 13 }); // 계단 자리(Z0 ~ Z1)는 비움
    // 벽: 뒤 셋 · 옆 둘씩 · 앞(문·창) · 칸막이
    const W = [], wall = (a, b, h = {}, out = null) => { const i = kit.walls.length, before = new Set(kit.root.children); kit.wall(a, b, h); const w = kit.walls[i]; W.push({ w, out, mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], a, b, k: 1, mats: [], extra: [], base: kit.root.children.filter((q) => !before.has(q) && q !== w.mesh && q !== w.mesh.userData.trim) }); return W.at(-1); };
    const back = [wall([-X, -Z], [-AISLE, -Z], {}, [0, -1]), wall([AISLE, -Z], [X, -Z], {}, [0, -1])], mid = wall([-AISLE, -Z], [AISLE, -Z], {}, [0, -1]);
    const side = [wall([-X, 0], [-X, -Z], {}, [-1, 0]), wall([X, -Z], [X, 0], {}, [1, 0]), wall([-X, Z], [-X, 0], {}, [-1, 0]), wall([X, 0], [X, Z], {}, [1, 0])];
    const win = [{ k: 'win', u: 3.25, w: 3.2, y0: 0.95, y1: 2.15, cols: 3, rows: 1 }];
    const f1 = wall([-AISLE, Z], [-X, Z], { holes: win }, [0, 1]), f2 = wall([X, Z], [AISLE, Z], { holes: win }, [0, 1]), f3 = wall([AISLE, Z], [-AISLE, Z], { holes: n ? [{ k: 'win', u: 1, w: 1.1, y0: 0.95, y1: 2.15, cols: 1, rows: 1 }] : [{ k: 'door', u: 1, w: 1.5, h: 2.1 }] }, [0, 1]);
    const part = [wall([-X, 0], [-X + PART, 0], { h: PART_H, both: true }), wall([X - PART, 0], [X, 0], { h: PART_H, both: true })];
    setGrid(kit, false);
    if (!n) { // 유리문 두 짝 (밖 = 눈 오는 마을)
      const g = new THREE.Group(); g.position.set(0, 0, Z + T); f3.extra.push(g); root.add(g); glassDoor = { g, W: f3 }; const fr = toon(0x3f8f86);
      for (const s of [-1, 1]) { for (const [w, h, x, y] of [[0.08, 2.05, 0.04, 1.03], [0.08, 2.05, 0.7, 1.03], [0.66, 0.1, 0.37, 2.0], [0.66, 0.5, 0.37, 0.26], [0.66, 0.06, 0.37, 1.15]]) rbox(g, w, h, 0.07, fr, s * x, y, 0, 0.015); rbox(g, 0.035, 0.42, 0.05, toon(0xf2c14e), s * 0.14, 1.15, -0.07, 0.015); }
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(1.46, 1.5), new THREE.MeshBasicMaterial({ color: 0x7f97c8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })); gl.position.set(0, 1.25, 0); g.add(gl); bake(g);
      const mt = rbox(root, 1.5, 0.02, 0.8, toon(0x3f8f86), 0, Y + 0.008, Z - 0.6, 0.01); mt.castShadow = false; const mi = rbox(root, 1.36, 0.02, 0.66, toon(0x59b0a4), 0, Y + 0.011, Z - 0.6, 0.01); mi.castShadow = false; // 발 매트
    }
    // 칸 자리 → 세상 자리. q = 칸 번호(0 뒤왼 · 1 뒤오 · 2 앞왼 · 3 앞오)
    const place = (q, u, v, ry = 0) => { const L = !(q & 1); return { x: L ? -X + u : X - u, z: (q < 2 ? -Z : T) + v, ry: L ? ry : -ry }; };
    const wallOf = (q, sideWall) => (sideWall ? side[q] : q < 2 ? back[q] : part[q - 2]);
    function put(q, [id, u, v, ry0 = 0, y = Y]) {
      const d = byId[id], p = place(q, u, v, ry0), g = makeFurniture(id), c = abs(cos(p.ry)), s = abs(sin(p.ry)), hx = (d.w * c + (d.d || 0.12) * s) / 2, hz = (d.w * s + (d.d || 0.12) * c) / 2;
      if (d.wall) { p.x += sin(p.ry) * 0.006; p.z += cos(p.ry) * 0.006; }
      g.position.set(p.x, y, p.z); g.rotation.y = p.ry; markLive(g); if (g.userData.tick) ticks.push(g.userData.tick);
      const lo = d.wall ? y - d.h / 2 : d.hang ? 1.7 : y, hi = d.wall ? y + d.h / 2 : d.hang ? 2.35 : y + d.h;
      const it = { id, key: 'it:' + id, box: new THREE.Box3(new THREE.Vector3(p.x - hx, lo, p.z - hz), new THREE.Vector3(p.x + hx, hi, p.z + hz)), top: hi, x: p.x, z: p.z, face: [sin(p.ry), cos(p.ry)], soft: (id === 'chair' ? 0.25 : 0) + (d.flat ? 0.55 : 0) + (d.hang ? 0.5 : 0) + (d.wall ? 0.3 : 0), flat: !!d.flat };
      items.push(it); root.add(g);
      if (!d.wall && !d.flat && !d.hang && y < 0.3) kit.blocks.push([p.x - hx + 0.06, p.z - hz + 0.06, p.x + hx - 0.06, p.z + hz - 0.06]);
      if (d.wall) { bake(g); const w = wallOf(q, abs(sin(p.ry)) > 0.5); w.extra.push(g); it.wall = w; return null; }
      return g;
    }
    const still = new THREE.Group(); root.add(still); let clerk = null, bub = null, bubT = -9;
    D.rooms.forEach((k, q) => {
      const r = rooms[q], u0 = q < 2 ? 3.2 : 2.15;
      if (r) { const p = place(q, u0, 0), s = sign(r.name, 1.15 + r.name.length * 0.1, 0.36, { sub: '', size: 0.6, bg: r.lim ? '#3f78b8' : '#7a4a2c' }); s.position.set(p.x, q < 2 ? 2.34 : PART_H + 0.16, q < 2 ? p.z + 0.03 : 0); root.add(s); if (q < 2) back[q].extra.push(s); else part[q - 2].extra.push(s); }
      if (k === 'desk') counter(q); else if (r) for (const e of r.items) { const g = put(q, e); if (g) still.add(g); } else soon(q);
    });
    // 🧾 계산대 칸: 뒤 칸막이 = 벽지 견본, 옆벽 = 바닥 견본, 계산대 옆에 점원
    function counter(q) {
      const put1 = (id, w, x, y, z, ry, mesh) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; rbox(g, 0.66, 0.6, 0.05, toon(COL.trim), 0, 0, 0.025, 0.02); mesh(g); root.add(g); bake(g); w.extra.push(g);
        const hx = abs(cos(ry)) * 0.33 + 0.04, hz = abs(sin(ry)) * 0.33 + 0.04; items.push({ id, key: 'it:' + id, wall: w, box: new THREE.Box3(new THREE.Vector3(x - hx, y - 0.3, z - hz), new THREE.Vector3(x + hx, y + 0.3, z + hz)), top: y + 0.22, x, z, face: [sin(ry), cos(ry)], soft: 0.3 }); };
      WALLPAPERS.forEach((w, i) => { const p = place(q, 0.65 + (i % 4) * 1, 0); put1(w.id, part[q - 2], p.x, i < 4 ? 1.58 : 0.86, p.z, 0, (g) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.52), wallpaperMat(w.id)), uv = m.geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.58, uv.getY(k) * 0.52); m.position.z = 0.053; g.add(m); }); });
      FLOOR_ITEMS.forEach((f, i) => { const p = place(q, 0, 1.4 + (i % 3) * 1.1, PI / 2); put1(f.id, side[q], p.x, i < 3 ? 1.58 : 0.86, p.z, p.ry, (g) => { const h = new THREE.Group(); floorRect(h, -0.29, -0.25, 0.29, 0.25, { seed: 4 + i }, f.id); h.rotation.x = PI / 2; h.position.z = 0.03; h.traverse((m) => { m.userData.live = true; }); g.add(h); }); });
      const c = place(q, 3.9, 2.6), wd = toon(0xb9804e), dk = toon(0x8f5b36), g = new THREE.Group(); g.position.set(c.x, Y, c.z); still.add(g);
      rbox(g, 0.62, 0.84, 2.1, toon(0x59b0a4), 0, 0.42, 0, 0.03); rbox(g, 0.78, 0.07, 2.28, wd, 0, 0.875, 0, 0.03); rbox(g, 0.7, 0.1, 2.16, dk, 0, 0.05, 0, 0.02);
      const s = q & 1 ? -1 : 1; for (let i = 0; i < 3; i++) rbox(g, 0.03, 0.5, 0.56, toon(0xe9f3ec), s * 0.315, 0.46, -0.66 + i * 0.66, 0.02);
      rbox(g, 0.36, 0.2, 0.42, toon(0xe0333c), 0, 1.01, -0.5, 0.05); const sc = rbox(g, 0.05, 0.22, 0.34, toon(0x2f3a5c), -s * 0.02, 1.2, -0.5, 0.02); sc.rotation.z = s * 0.25; rbox(g, 0.4, 0.05, 0.46, toon(0x9c2027), 0, 0.935, -0.5, 0.02); // 금전 등록기
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 9, 0, PI * 2, 0, PI / 2), toon(0xf2c14e)); bell.position.set(s * 0.12, 0.925, 0.25); bell.castShadow = true; g.add(bell); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), toon(0xf2c14e)); kn.position.set(s * 0.12, 1.008, 0.25); g.add(kn);
      for (let i = 0; i < 4; i++) rbox(g, 0.24, 0.035, 0.32, toon([0x3f6fb5, 0xff8a3d, 0x59b0a4, 0xfff3dc][i]), 0, 0.93 + i * 0.036, 0.72, 0.01).rotation.y = (i - 1.5) * 0.12; // 견본 책
      kit.blocks.push([c.x - 0.36, c.z - 1.1, c.x + 0.36, c.z + 1.1]);
      clerk = makeClerk(); clerk.group.position.set(c.x + s * 0.95, Y, c.z + 0.35); clerk.group.rotation.y = s * 0.75; clerk.group.userData.live = true; root.add(clerk.group);
      const p = clerk.group.position; kit.blocks.push([p.x - 0.18, p.z - 0.18, p.x + 0.18, p.z + 0.18]);
      const sh = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.16, depthWrite: false })); sh.rotation.x = -PI / 2; sh.position.set(p.x, Y + 0.012, p.z); root.add(sh); clerk.group.traverse((m) => { m.castShadow = false; });
      items.push({ id: 'clerk', key: 'ck', box: new THREE.Box3(new THREE.Vector3(p.x - 0.36, 0, p.z - 0.36), new THREE.Vector3(p.x + 0.36, 1.35, p.z + 0.36)), top: 1.3, x: p.x, z: p.z, face: [sin(clerk.group.rotation.y), cos(clerk.group.rotation.y)], soft: -0.25 });
      bub = bubble(); bub.sizeAttenuation = true; bub.position.set(p.x, 1.42, p.z); bub.scale.multiplyScalar(1.55); root.add(bub);
    }
    // 🪜 다음 테마 준비 중: 천 덮은 가구 · 상자 · 페인트 · 안내판
    function soon(q) {
      const cloth = [toon(0xf4efe4), toon(0xe6e9f2)], g = new THREE.Group(); still.add(g);
      const drape = (u, v, w, d, h, ry, m) => { const p = place(q, u, v, ry), N = 44, prof = [[0, h, 0.5], [0.55, h, 0.62], [0.92, h * 0.97, 0.9], [1, h * 0.86, 1], [1.03, h * 0.45, 1], [1.1, 0.02, 1]], pos = [], idx = [];
        prof.forEach(([r, y, k], j) => { for (let i = 0; i <= N; i++) { const a = (i / N) * PI * 2, e = 4, c = cos(a), s = sin(a), R = r / ((abs(c) ** e + abs(s) ** e) ** (1 / e)), f = 1 + (j > 3 ? (j - 3) * 0.028 * sin(a * 11 + u) : 0); pos.push(c * R * f * w / 2, y + (j === 5 ? 0.025 * abs(sin(a * 5.5)) : 0), s * R * f * d / 2); } });
        for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + N + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); const o2 = new THREE.Mesh(geo, m); o2.position.set(p.x, Y, p.z); o2.rotation.y = p.ry; o2.castShadow = true; g.add(o2); const r = max(w, d) / 2; kit.blocks.push([p.x - r + 0.05, p.z - r + 0.05, p.x + r - 0.05, p.z + r - 0.05]); };
      drape(1.3, 0.75, 1.5, 0.9, 0.95, 0, cloth[0]); drape(0.6, 3.0, 0.8, 0.9, 1.35, 0.1, cloth[1]); drape(3.4, 0.65, 0.8, 0.75, 1.6, 0.08, cloth[1]); drape(2.7, 3.0, 1.1, 1.1, 0.6, 0.3, cloth[0]);
      const box = (u, v, s, y, ry) => { const p = place(q, u, v, ry), b = new THREE.Group(); b.position.set(p.x, Y + y, p.z); b.rotation.y = p.ry; rbox(b, s, s * 0.8, s, toon(0xd9a86c), 0, s * 0.4, 0, 0.015); rbox(b, s * 0.18, s * 0.81, s * 1.01, toon(0xf2d9a8), 0, s * 0.405, 0, 0.005); g.add(b); if (!y) kit.blocks.push([p.x - s / 2, p.z - s / 2, p.x + s / 2, p.z + s / 2]); };
      box(0.6, 4.8, 0.62, 0, 0.2); box(0.62, 4.78, 0.42, 0.5, -0.3); box(1.4, 4.9, 0.5, 0, -0.15);
      const p = place(q, 4.9, 2.0, PI / 2 * 0.72), b = new THREE.Group(), wd = toon(0xb9804e); b.position.set(p.x, Y, p.z); b.rotation.y = p.ry; root.add(b);
      for (const s of [-1, 1]) { rbox(b, 0.05, 1.5, 0.05, wd, s * 0.52, 0.75, 0, 0.012); rbox(b, 0.05, 1.4, 0.05, wd, s * 0.52, 0.68, -0.28, 0.012).rotation.x = 0.36; } const s = sign('다음 테마 준비 중', 1.25, 0.62, { sub: '어떤 방이 될까요?', bg: '#3f8f86', size: 0.34 }); s.position.set(0, 1.12, 0.04); b.add(s); kit.blocks.push([p.x - 0.42, p.z - 0.42, p.x + 0.42, p.z + 0.42]);
      for (const [i, c] of [0xe0333c, 0x3f6fb5, 0xffd23f].entries()) { const k = place(q, 4.0 + i * 0.27, 0.3 + (i % 2) * 0.12), can = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.2, 18), toon(0xcfd6e2)), pt = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.01, 18), toon(c)); can.position.set(k.x, Y + 0.1, k.z); pt.position.set(k.x, Y + 0.205, k.z); can.castShadow = true; g.add(can, pt); }
    }
    // 계단: 올라가는 층 = 앞(Z1)에서 뒤로 13칸 · 내려가는 층 = 바닥 구멍 + 난간
    const wood = toon(0xc98f5c), wood2 = toon(0xa86f42), cream = toon(COL.trim), st = new THREE.Group(); still.add(st);
    const SN = 13, dz = (Z1 - Z0) / SN, dy = WALL_H / SN, rail = (x, z0, y0, z1, y1) => { const L = hypot(z1 - z0, y1 - y0), m = rbox(st, 0.07, 0.07, L + 0.06, wood2, x, (y0 + y1) / 2, (z0 + z1) / 2, 0.03); m.rotation.x = Math.atan2(-(y1 - y0), z1 - z0); };
    const post = (x, z, y0, h) => rbox(st, 0.05, h, 0.05, cream, x, y0 + h / 2, z, 0.012), newel = (x, z, y0, h = 1.02) => { rbox(st, 0.12, h, 0.12, wood2, x, y0 + h / 2, z, 0.025); const b = new THREE.Mesh(new THREE.SphereGeometry(0.075, 14, 10), wood); b.position.set(x, y0 + h + 0.05, z); b.castShadow = true; st.add(b); };
    if (up) {
      for (let i = 0; i < SN; i++) { const z = Z1 - dz * (i + 0.5), y = dy * (i + 1); rbox(st, AISLE * 2 - 0.16, y - 0.05, dz, cream, 0, (y - 0.05) / 2, z, 0); rbox(st, AISLE * 2 - 0.1, 0.05, dz + 0.04, wood, 0, y - 0.025, z + 0.02, 0.015); if (i % 2 === 0) for (const s of [-1, 1]) post(s * 0.9, z, y, 0.86); }
      rbox(st, AISLE * 2, WALL_H - 0.02, Z0 + STORE_Z, toon(0xf0e2c8), 0, WALL_H / 2, (Z0 - STORE_Z) / 2, 0); rbox(st, AISLE * 2 + 0.02, 0.07, Z0 + STORE_Z, wood, 0, WALL_H, (Z0 - STORE_Z) / 2, 0.01);
      for (const s of [-1, 1]) { newel(s * 0.9, Z1 + 0.04, Y); rail(s * 0.9, Z1 - dz * 0.5, dy + 0.9, Z0 + dz * 0.5, WALL_H + 0.88); }
      kit.blocks.push([-AISLE + 0.02, -STORE_Z, AISLE - 0.02, Z1 + 0.06]);
      items.push({ id: 'up', key: 'up', box: new THREE.Box3(new THREE.Vector3(-AISLE, 0, Z0), new THREE.Vector3(AISLE, 1.9, Z1)), top: 1.7, x: 0, z: Z1 + 0.1, face: [0, 1], nb: [-0.9, Z1, 0.9, Z1 + 0.9], soft: -0.1 });
      const b = new THREE.Group(), next = FLOORS[n + 1].rooms.map((k) => THEMES[k]).filter(Boolean); b.position.set(1.32, Y, Z1 + 1.02); b.rotation.y = -0.22; root.add(b); // 층 안내판
      for (const s of [-1, 1]) rbox(b, 0.045, 1.42, 0.045, wood2, s * 0.43, 0.71, 0, 0.012); rbox(b, 1.0, 0.05, 0.34, wood2, 0, 0.05, 0, 0.015); const s1 = sign(`↑ ${FLOORS[n + 1].name}`, 0.98, 0.56, { sub: next.map((t) => t.name).join(' · '), bg: '#2f5aa8', size: 0.36 }); s1.position.set(0, 1.12, 0.03); b.add(s1); kit.blocks.push([0.98, Z1 + 0.88, 1.68, Z1 + 1.16]); bake(b);
    }
    if (down) {
      for (let i = 0; i < 9; i++) { const z = Z0 + dz * (i + 0.5), y = -dy * (i + 1); rbox(st, AISLE * 2, 0.06, dz + 0.04, wood, 0, y, z, 0.012); rbox(st, AISLE * 2, dy, 0.03, cream, 0, y + dy / 2, z - dz / 2, 0); }
      for (const s of [-1, 1]) { rbox(st, 0.05, WALL_H * 0.75, Z1 - Z0, toon(0xe9d9bd), s * (AISLE + 0.02), -WALL_H * 0.375, (Z0 + Z1) / 2, 0); newel(s * AISLE, Z0, Y); newel(s * AISLE, Z1, Y); rail(s * AISLE, Z0, Y + 0.95, Z1, Y + 0.95); for (let z = Z0 + 0.3; z < Z1 - 0.1; z += 0.3) post(s * AISLE, z, Y, 0.93); kit.blocks.push(s < 0 ? [-AISLE - 0.02, Z0, -AISLE + 0.02, Z1] : [AISLE - 0.02, Z0, AISLE + 0.02, Z1]); }
      rbox(st, AISLE * 2, 0.07, 0.07, wood2, 0, Y + 0.95, Z1, 0.03); for (let x = -0.7; x < 0.8; x += 0.35) post(x, Z1, Y, 0.93); kit.blocks.push([-AISLE, Z1 - 0.02, AISLE, Z1 + 0.02]);
      { // 아래층은 그리지 않고 노란 빛만 (12/25 사용자): 아래로 갈수록 밝아지는 네 벽 + 바닥
        const H = WALL_H * 0.72, g = new THREE.BoxGeometry(AISLE * 2 - 0.02, H, Z1 - Z0 - 0.02), n = g.attributes.position, c = new Float32Array(n.count * 3), lo = new THREE.Color(0xffe0a0), hi = new THREE.Color(0xe9c78c); g.setIndex([...g.index.array].filter((_, i) => i < 12 || i >= 18)); // 윗면은 뺌
        for (let i = 0; i < n.count; i++) (n.getY(i) > 0 ? hi : lo).toArray(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
        const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })); m.position.set(0, -H / 2, (Z0 + Z1) / 2); m.userData.live = true; root.add(m); }
      items.push({ id: 'dn', key: 'dn', box: new THREE.Box3(new THREE.Vector3(-AISLE, -1, Z0), new THREE.Vector3(AISLE, 0.9, Z1)), top: 1.2, x: 0, z: Z0 - 0.4, face: [0, -1], nb: [-0.7, -STORE_Z, 0.7, Z0], soft: 0 });
      const s1 = sign('↓ 1층 · 나가는 길', 1.3, 0.34, { bg: '#2f5aa8', size: 0.56 }); s1.position.set(0, 1.98, -STORE_Z + 0.03); root.add(s1); mid.extra.push(s1);
    } else { const s1 = sign('마을 가구점', 1.7, 0.42, { size: 0.62, bg: '#3f8f86' }); s1.position.set(0, 2.42, Z - 0.03); s1.rotation.y = PI; root.add(s1); f3.extra.push(s1); }
    if (!n) items.push({ id: 'out', key: 'sx', box: new THREE.Box3(new THREE.Vector3(-0.8, 0, Z - 0.05), new THREE.Vector3(0.8, 2.1, Z + 0.3)), top: 2, x: 0, z: Z - 0.35, face: [0, -1], soft: 0 });
    bake(still);
    // 천장 (1인칭일 때만): 계단 위는 뚫림 · 동그란 등
    const ceil = new THREE.Group(); ceil.visible = false; root.add(ceil); { const m = new THREE.MeshBasicMaterial({ color: 0xf3e6cd }), hole = up ? [Z0, Z1] : [0, 0], pl = (x0, z0, x1, z1) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m); p.rotation.x = PI / 2; p.position.set((x0 + x1) / 2, WALL_H, (z0 + z1) / 2); ceil.add(p); };
      pl(-X, -Z, -AISLE, Z); pl(AISLE, -Z, X, Z); pl(-AISLE, hole[1], AISLE, Z); if (up) { const p = new THREE.Mesh(new THREE.BoxGeometry(AISLE * 2, 2.4, Z1 - Z0), new THREE.MeshBasicMaterial({ color: 0xfbf0db, side: THREE.BackSide })); p.position.set(0, WALL_H + 1.2, (Z0 + Z1) / 2); ceil.add(p); } else pl(-AISLE, -Z, AISLE, 0);
      const l = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.28, 0.08, 24), new THREE.MeshBasicMaterial({ color: 0xfffbe8 }), 9), M = new THREE.Matrix4(); [[-4.3, -3.8], [4.3, -3.8], [-4.3, 4.1], [4.3, 4.1], [-4.3, 1.5], [4.3, 1.5], [0, 1.2], [0, 3.9], [-4.3, -1.4]].forEach(([x, z], i) => l.setMatrixAt(i, M.makeTranslation(x, WALL_H - 0.04, z))); ceil.add(l); }
    // 벽마다 흐려질 재질 (벽지는 여러 벽이 같이 써서 복사)
    for (const w of W) { const own = new Map(); for (const g of [w.w.mesh, w.w.mesh.userData.trim, ...w.base]) g?.traverse((m) => { if (!m.isMesh) return; const f = (mt) => { if (!own.has(mt)) { const c = mt.clone(); c.userData.op = mt.opacity; c.userData.tr = mt.transparent; own.set(mt, c); } return own.get(mt); }; m.material = Array.isArray(m.material) ? m.material.map(f) : f(m.material); }); w.mats = [...own.values()]; }
    const tags = items.filter((i) => i.key.startsWith('it:')).map((it) => ({ it, s: null, k: 0 }));
    root.traverse((m) => { if (m.isMesh && !m.material.transparent) m.receiveShadow = true; });
    const rules = o.walkRules(kit), kid = createKid(n % 2 ? 0x3aa36b : 0xf2b632); { const p = rules.nearest(n ? -2.4 : 2.2, n ? -0.9 : 3.4); kid.put(p[0], p[1], PI); } root.add(kid.root); // 🐧 층마다 꼬마 펭귄 (1층 노란 나비넥타이 · 2층 초록)
    return { root, kit, items, ticks, walls: W, kid, part, ceil, tags, clerk, rules, say(t, now) { if (!bub) return; bub.draw(t); bub.visible = true; bubT = now; }, bubTick(now) { if (bub?.visible && now - bubT > 3.6) bub.visible = false; } };
  }

  const dBox = (b, x, z) => hypot(max(b.min.x - x, 0, x - b.max.x), max(b.min.z - z, 0, z - b.max.z));
  const nearD = (it, x, z) => (it.nb ? hypot(max(it.nb[0] - x, 0, x - it.nb[2]), max(it.nb[1] - z, 0, z - it.nb[3])) : dBox(it.box, x, z));
  const seen = (it, x, z) => !cur.part.some((W) => o.segCross([x, z], [it.x + it.face[0] * 0.15, it.z + it.face[1] * 0.15], W.a, W.b)); // 칸막이 너머 것은 뺌
  const spot = (it) => { if (it.key === 'dn') return [0, (Z0 - STORE_Z) / 2]; if (it.key === 'up') return [0, Z1 + 0.55]; if (it.key === 'sx') return [0, STORE_Z - 0.45]; const hx = (it.box.max.x - it.box.min.x) / 2, hz = (it.box.max.z - it.box.min.z) / 2, d = abs(it.face[0]) * hx + abs(it.face[1]) * hz + 0.45; return cur.rules.nearest(it.x + it.face[0] * d, it.z + it.face[1] * d); }; // 그 앞에 서는 곳
  // 🐧 꼬마가 자랑할 물건: 자세히 본 것 → 바로 앞의 것 → (이미 말했으면) 손 닿는 둘레의 것. 위아래로 걸린 견본·책상 위 액자도 차례가 옴
  function talkOf(near, me) {
    const T = cur.kid.told, it = cur.items.find((i) => i.key === near); if (asked && !busy) { const a = cur.items.find((i) => i.key === asked); if (a && !T.has(asked) && hypot(a.x - me.x, a.z - me.z) < 3) return a; asked = ''; }
    if (!it || (it.key.startsWith('it:') && !T.has(it.key))) return it; let best = null, bd = 1.5; for (const q of cur.items) { if (!q.key.startsWith('it:') || T.has(q.key)) continue; const d = dBox(q.box, me.x, me.z); if (d < bd && seen(q, me.x, me.z)) { bd = d; best = q; } } return best || it;
  }
  const pt = new THREE.Vector3(), floorY = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y);
  let greetAt = -99, palAt = -99, owe = 0, busy = false, asked = '', ty = null, tyT = 0; // owe = 주인이 '감사합니다' 할 때 (0 = 없음, -1 = 1층에 내려오면)
  const S = {
    scene, spot, floors: FLOORS, get at() { return at; }, get cur() { return cur; }, get rules() { return cur.rules; },
    build(n) { return (built[n] ||= build(n)); },
    show(n) { S.build(n); if (cur) cur.root.visible = false; at = n; cur = built[n]; cur.root.visible = true; ground.position.y = n ? -3.4 : -0.3; dirty = true; if (!n && owe < 0) owe = performance.now() / 1000 + 1.6; return cur; },
    // 🐧 꼬마 펭귄 (kid.js): 가게에 새로 들어옴 · 창이 열린 동안 · 사고 창을 닫음 → 꼬마 '고맙시오' + 주인 '감사합니다'
    visit() { owe = tyT = 0; busy = false; asked = ''; if (ty) ty.s.visible = false; for (const b of built) if (b) { b.kid.fresh(); if (b.kid.root.parent !== b.root) { b.kid.end(); b.root.add(b.kid.root); const p = b.rules.nearest(2.2, 3.4); b.kid.put(p[0], p[1], PI); } } },
    busy(on, id) { busy = on; if (on) asked = id ? 'it:' + id : ''; }, // id = 자세히 본 물건 → 안 사고 닫으면 그 물건 자랑
     thanks(now) { asked = ''; const t = cur.kid.thanks(!!cur.clerk); owe = cur.clerk ? now + t : -1; }, get kid() { return cur?.kid; },
    // 들어올 때 서는 곳 (from: 'door' 문 안쪽 · 'up' 아래층에서 올라옴 · 'dn' 위층에서 내려옴) → { x, z, yaw, look: 3인칭 카메라가 보는 쪽 } (2층은 뒤쪽 테마 방 두 칸이 바로 보이게)
    enterAt: (from) => (from === 'up' ? { x: 0, z: (Z0 - STORE_Z) / 2, yaw: PI, look: 0 } : from === 'dn' ? { x: 0, z: Z1 + 0.7, yaw: PI, look: 0 } : { x: 0, z: STORE_Z - 0.75, yaw: 0 }),
    hello(now) { if (!cur.clerk || now - greetAt < 60) return; greetAt = now; cur.clerk.tick(now, 0.016, null); cur.clerk.greet(); cur.say('어서 오세요! 천천히 보세요', now + 0.6); },
    // 🪜 계단 연출 (doorCut.js): way 'up'·'dn' × 'go' 떠나는 층 · 'arrive' 도착한 층 → 계단 위를 걷는 길 { from, to, y(z) }
    stairAt(way, phase) {
      const dz = (Z1 - Z0) / 13, dy = WALL_H / 13, F = (z) => Math.max(Y, dy * ((Z1 - z) / dz + 0.5)), H = (z) => Math.min(Y, -dy * ((z - Z0) / dz + 0.5));
      return way === 'up' ? (phase === 'go' ? { from: Z1 + 0.2, to: Z1 - dz * 7, y: F } : { from: Z0 + dz * 4.5, y: H }) : phase === 'go' ? { from: Z0 - 0.15, to: Z0 + dz * 7, y: H } : { from: Z1 - dz * 5, y: F };
    },
    doorAt: { x: 0, y: 0, z: STORE_Z + T, rot: 0 },
    hideDoor(on) { if (!glassDoor || (!on && !doorHid)) return; doorHid = on; glassDoor.g.visible = !on && glassDoor.W.k > 0.9; },
    say: (t, now) => cur.say(t, now),
    palIn(now) { if (!cur.clerk || now - palAt < 8 || now - greetAt < 6) return; palAt = now; cur.clerk.greet(); cur.say('어서 오세요!', now); }, // 👥 친구가 문으로 들어옴
    // 가장 가까운 것 (보는 쪽 우선) → 'it:bed' | 'ck' | 'up' | 'dn' | 'sx' | null
    near(st) { let best = null, bd = 1.05; const fx = -sin(st.yaw), fz = -cos(st.yaw); for (const it of cur.items) { const d = nearD(it, st.x, st.z); if (d > (it.nb ? 0.6 : 1.2) || !seen(it, st.x, st.z)) continue; const dx = it.x - st.x, dz = it.z - st.z, l = hypot(dx, dz) || 1, s = d + it.soft - 0.4 * ((dx * fx + dz * fz) / l); if (s < bd) { bd = s; best = it; } } return best?.key || null; },
    item: (key) => cur.items.find((i) => i.key === key),
    // 누른 것: 가구·점원·계단·문이 바닥·벽보다 먼저 닿으면 그것, 아니면 바닥 [x, z]
    hit(ray) { let best = null, bd = 1e9; for (const it of cur.items) { if (it.flat || (it.wall && it.wall.k < 0.6)) continue; const p = ray.intersectBox(it.box, pt); if (!p) continue; const d = p.distanceTo(ray.origin); if (d < bd) { bd = d; best = it; } } const f = ray.intersectPlane(floorY, pt); if (best && (!f || f.distanceTo(ray.origin) > bd - 0.02)) return { it: best }; return f ? { at: [f.x, f.z] } : null; },
    tick(now, dt, me, cp, fp, near, cam) {
      if (owe > 0 && now >= owe && cur.clerk && !busy) { owe = 0; cur.clerk.greet(); ty ||= talkBubble(); scene.add(ty.s); ty.set((cam && ty.pin(cam, pt.copy(cur.clerk.group.position).setY(1.45)) ? '주인 펭귄: ' : '') + ownerThanks()); tyT = 4.6; } // 주인이 화면 밖이면 그쪽 가장자리에 뜸
      if (tyT > 0 && cam) { tyT -= dt; if (tyT <= 0 || !cur.clerk) { tyT = 0; ty.s.visible = false; } else { ty.pin(cam, pt.copy(cur.clerk.group.position).setY(1.45)); ty.fit(cam, dt); } }
      if (cam && cur.kid.root.parent === cur.root) cur.kid.tick(now, dt, me, cam, cur.rules, talkOf(near, me), busy);
      for (const f of cur.ticks) f(now); cur.clerk?.tick(now, dt, me); cur.bubTick(now); cur.ceil.visible = fp > 0.55;
      const c = [cp.x, cp.z], m = [me.x, me.z];
      for (const W of cur.walls) {
        const f = W.out ? (c[0] - W.mid[0]) * W.out[0] + (c[1] - W.mid[1]) * W.out[1] > -0.1 : cp.y > 0.5 && o.segCross(c, m, W.a, W.b), want = fp < 0.5 && f ? (W.out ? 0.08 : 0.2) : 1;
        if (abs(W.k - want) < 0.004) continue; W.k += (want - W.k) * (1 - Math.exp(-dt * 10)); if (abs(W.k - want) < 0.01) W.k = want;
        for (const q of W.mats) { const tr = W.k < 1 || q.userData.tr; if (q.transparent !== tr) { q.transparent = tr; q.needsUpdate = true; } q.opacity = q.userData.op * W.k; q.depthWrite = W.k > 0.5 && !q.userData.tr; } for (const e of W.extra) e.visible = W.k > 0.9; if (W.out) for (const e of [W.w.mesh.userData.trim, ...W.base]) if (e) e.visible = W.k > 0.5;
      }
      const L = cur.tags.map((t) => ({ t, d: dBox(t.it.box, me.x, me.z) })).filter((q) => q.d < 1.7 && seen(q.t.it, me.x, me.z) && (!q.t.it.wall || q.t.it.wall.k > 0.9)).sort((a, b) => (b.t.it.key === near) - (a.t.it.key === near) || a.d - b.d).slice(0, 3).map((q) => q.t);
      for (const t of cur.tags) { const w = L.includes(t) ? 1 : 0; if (!w && !t.k) continue; if (!t.s) { t.s = priceTag(t.it.id); t.s.position.set(t.it.x + t.it.face[0] * 0.12, t.it.top + 0.26, t.it.z + t.it.face[1] * 0.12); cur.root.add(t.s); } t.k += (w - t.k) * (1 - Math.exp(-dt * 12)); if (!w && t.k < 0.02) t.k = 0; t.s.visible = t.k > 0; t.s.material.opacity = t.k * (t.it.key === near ? 1 : 0.8); const z = (t.it.key === near ? 0.38 : 0.29) * (0.7 + 0.3 * t.k) * (fp > 0.5 ? 0.62 : 1), r = t.s.material.map.image.width / t.s.material.map.image.height; t.s.scale.y += (z - t.s.scale.y) * min(1, dt * 12); t.s.scale.x = t.s.scale.y * r; }
    },
    draw(ren, camera, hide) { if (dirty) { dirty = false; sun.shadow.needsUpdate = true; const v = hide.map((h) => h.visible); hide.forEach((h) => { h.visible = false; }); const fl = cur.walls.map((w) => w.w.mesh.castShadow); for (const w of cur.walls) if (w.out) { w.w.mesh.castShadow = false; w.w.mesh.userData.trim?.traverse((q) => { q.castShadow = false; }); } ren.render(scene, camera); cur.walls.forEach((w, i) => { w.w.mesh.castShadow = fl[i]; }); hide.forEach((h, i) => { h.visible = v[i]; }); } ren.render(scene, camera); },
    redraw() { dirty = true; },
    dispose() { for (const b of built) { if (!b) continue; b.clerk?.dispose(); b.kid.dispose(); b.root.traverse((m) => { m.geometry?.dispose?.(); for (const mt of [].concat(m.material || [])) if (!mt.isMeshToonMaterial) { mt.map?.dispose(); mt.dispose(); } }); for (const w of b.walls) w.mats.forEach((q) => q.dispose()); } sun.shadow.map?.dispose(); ty?.dispose(); built.length = 0; cur = null; },
  };
  return S;
}
