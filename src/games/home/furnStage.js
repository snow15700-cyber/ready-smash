// 🛋️ 가구점 3D 무대 — 가구 하나·묶음(원룸 1-A에 놓은 모습)·벽지/바닥 방 모서리를 짓고 카메라를 맞춤.
// 가구점 창(furnShop.js)의 돌아가는 미리보기와, 목록 그림 미리 찍기(npm run thumbs → src/thumbs/furn/<id>.webp)가 같이 씀.
import * as THREE from 'three';
import { houseKit, setGrid, toon, wall, COL } from './homeBuild.js';
import { HOUSE_PLANS } from './plans.js';
import { FURNITURE, makeFurniture } from './furniture.js';
import { WALLPAPERS, FLOORS } from './surfaces.js';

// 묶음 미리보기 자리: [가구 id, x, z, 돌림, 높이] — 원룸 1-A 안
export const PACK_SPOTS = {
  starter: [['bed', 1.5, -1.25], ['lamp', 2.25, -2.0], ['tank', -1.0, -1.95], ['deskB', -2.17, 0.5, Math.PI / 2], ['chair', -1.6, 0.5, -Math.PI / 2], ['rug', 0.25, 0.5], ['plant', -2.1, 1.85], ['frame', -2.42, -1.0, Math.PI / 2, 1.6]],
  set_pong: [['ppTable', -0.3, 0.2], ['ballLamp', -0.3, 0.2], ['paddleChair', -1.6, -1.5, 0.4], ['netDivider', 1.9, -0.6, Math.PI / 2], ['scoreClock', -0.9, -2.17, 0, 1.55]],
  set_winter: [['fireplace', -0.9, -1.95], ['furRug', -0.7, -0.4], ['rockingChair', 0.8, -0.6, -Math.PI / 2 - 0.4], ['firewood', -2.15, -1.1, Math.PI / 2], ['wallShelf', -2.42, 0.9, Math.PI / 2, 1.55]],
};
const byId = Object.fromEntries(FURNITURE.map((f) => [f.id, f]));
const surfById = Object.fromEntries([...WALLPAPERS.map((w) => [w.id, { ...w, kind: 'w' }]), ...FLOORS.map((f) => [f.id, { ...f, kind: 'f' }])]);
export const THUMB_IDS = () => [...Object.keys(PACK_SPOTS), ...FURNITURE.map((f) => f.id), ...Object.keys(surfById)];

export function makeStage() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fff8ec', '#c9a57c', 1.6));
  const sun = new THREE.DirectionalLight('#fff0d8', 1.9); sun.position.set(-6, 14, 9); scene.add(sun);
  return { scene, cam: new THREE.PerspectiveCamera(30, 4 / 3, 0.1, 200) };
}
export function disposeTree(o) {
  o.traverse((m) => {
    m.geometry?.dispose?.();
    for (const mt of [].concat(m.material || [])) if (!mt.isMeshToonMaterial) { mt.map?.dispose(); mt.dispose?.(); } // 만화 재질은 같이 씀 → 지우지 않음
  });
}
// 가구 하나: 둥근 받침 위에(벽 가구는 작은 벽에 걸어서) → { root, span, cy }
function buildOne(id) {
  const it = byId[id], g = new THREE.Group();
  const tiny = it.npc && it.on, r = tiny ? 0.34 : Math.max(0.55, Math.hypot(it.w, it.d || 0.5) / 2 + 0.25);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(r, r + 0.04, 0.08, 40), toon(0xf8efdf)); base.position.y = -0.04; g.add(base);
  const f = makeFurniture(id);
  if (it.hang) { base.visible = false; g.add(f); return { root: g, span: 1.3, cy: 2.0, item: f, size: [0.8, 0.8, 0.8], base: 1.6, pivot: 2.0 }; } // 천장 등: 공 둘레만
  if (it.wall) { wall(g, [-0.55, -0.06], [0.55, -0.06], { h: 1.3, paint: COL.cream }); f.position.set(0, 0.68, 0.02); }
  g.add(f);
  return { root: g, span: tiny ? Math.max(0.45, it.h + 0.1) : Math.max(it.w, it.d || 0.3, it.wall ? 1.3 : it.h) + 0.5, cy: it.wall ? 0.68 : Math.max(0.12, it.h * 0.45),
    item: f, size: [Math.max(0.55, it.w + 0.1), it.wall ? 0.9 : Math.max(0.4, it.h + 0.06), Math.max(0.5, (it.d || 0.3) + 0.1)], base: it.wall ? 0.24 : 0 }; // item·size·base = 🎁 상자 (giftBox.js)
}
// 🎁 묶음: 원룸 1-A에 놓은 모습
function buildPack(id) {
  const kit = houseKit(); HOUSE_PLANS.find((p) => p.id === '1-A').build(kit);
  const r = kit.root, Y = 0.05;
  for (const [f, x, z, ry = 0, y = Y] of PACK_SPOTS[id]) { const o = makeFurniture(f); o.position.set(x, y, z); o.rotation.y = ry; r.add(o); }
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const q of kit.rooms) { x0 = Math.min(x0, q.x0); x1 = Math.max(x1, q.x1); z0 = Math.min(z0, q.z0); z1 = Math.max(z1, q.z1); }
  const g = new THREE.Group(); r.position.set(-(x0 + x1) / 2, 0, -(z0 + z1) / 2); g.add(r);
  return { root: g, span: Math.max(x1 - x0, z1 - z0), cy: 0.7, pack: true, item: g, size: [3.2, 2.2, 3.2] };
}
// 🎨 벽지·바닥: 작은 방 모서리 (바닥 2.5m + 뒤·왼쪽 벽) — 벽지는 나무 마루 위, 바닥은 크림 벽 안에서
function buildSurf(id) {
  const d = surfById[id], kit = houseKit(), S = 2.5;
  kit.room('', 0, 0, S, S, { color: COL.oak, seed: 41 });
  kit.wall([0, 0], [S, 0], { paint: COL.cream, h: 2.0 }).wall([0, S], [0, 0], { paint: COL.cream, h: 2.0 });
  kit.restyle([d.kind === 'w' ? { w: id } : { w: 'w_cream', f: id }]); setGrid(kit, false);
  const g = new THREE.Group(); kit.root.position.set(-S / 2, 0, -S / 2); g.add(kit.root);
  return { root: g, span: 2.2, cy: 0.55, dist: 7.4, up: 0.95, swing: true, item: g, size: [1.5, 1.1, 1.5] };
}
export const buildFor = (id) => (PACK_SPOTS[id] ? buildPack(id) : surfById[id] ? buildSurf(id) : buildOne(id));
export function aim(cam, o) {
  const d = o.dist ?? (o.pack ? o.span * 2.4 + 4.5 : o.span * 2.6 + 0.6);
  const dir = new THREE.Vector3(0, o.up ?? (o.pack ? 0.95 : 0.55), 1).normalize();
  cam.position.copy(dir.multiplyScalar(d)).add(new THREE.Vector3(0, o.cy, 0));
  cam.lookAt(0, o.cy, 0);
}
// 목록 그림 한 장 (렌더러 크기는 부르는 쪽이 맞춰 둠) → 캔버스에 그려진 채로
export function shootOne(ren, st, id) {
  const o = buildFor(id);
  o.root.rotation.y = o.swing ? -0.7 : -0.5; st.scene.add(o.root); aim(st.cam, o);
  ren.render(st.scene, st.cam);
  st.scene.remove(o.root); disposeTree(o.root);
}
// npm run thumbs 용: 240×180 그림을 모두 찍어 [id, dataURL(webp)] 목록으로
export function furnThumbShots(ids = THUMB_IDS()) {
  const ren = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  ren.setPixelRatio(1); ren.setSize(240, 180, false); ren.outputColorSpace = THREE.SRGBColorSpace; ren.setClearColor(0xf1e4cf, 1);
  const st = makeStage(); st.cam.aspect = 4 / 3; st.cam.updateProjectionMatrix();
  const out = [];
  for (const id of ids) { shootOne(ren, st, id); out.push([id, ren.domElement.toDataURL('image/webp', 0.85)]); }
  ren.dispose(); ren.forceContextLoss?.();
  return out;
}
