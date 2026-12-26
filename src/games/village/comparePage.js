// 나란히 보기 (village-mock.html?pair=1): 왼쪽 = 부동산 집 진짜 · 가운데 = 가벼운 집(눈 없이) · 오른쪽 = 겨울 이웃 집
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { houseKit } from '../home/homeBuild.js';
import { HOUSE_PLANS } from '../home/plans.js';
import { buildRoof } from '../home/roofs.js';
import { addHomeGarage } from '../home/homeGarage.js';
import { Pile } from './build.js';
import { LOOK } from './facade.js';
import { lodgeOf } from '../home/lodgeSkin.js';
import { liteHouse } from './liteHouse.js';

const tris = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && m.visible) n += ((m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3) * (m.count ?? 1); }); return Math.round(n); };
function real(id) {
  const lodge = lodgeOf(id);
  const kit = houseKit({ closed: true, frontWins: true, lodge }), g = new THREE.Group(); HOUSE_PLANS.find((p) => p.id === id).build(kit); addHomeGarage(kit, 'roadster', 0, null, lodge); kit.root.add(lodge ? lodge.roof() : buildRoof(id));
  kit.root.traverse((m) => { if (m.userData.eave) m.visible = false; }); for (const q of kit.grids) q.visible = false; g.add(kit.root); kit.root.rotation.y = -(kit.roadYaw || 0); g.position.y = 0.2; return g;
}
function lite(id, snow) {
  const P = new Pile(snow && LOOK, LOOK), g = new THREE.Group(); liteHouse(P, 'm', id, new THREE.Matrix4(), { snow, seed: 3 });
  for (const [k, gs] of P.k) { const m = new THREE.Mesh(mergeGeometries(gs), k === 'glow' ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON })); m.castShadow = m.receiveShadow = k !== 'glow'; g.add(m); } return g;
}
export function run({ scene, cam, orbit, ren, sun, snow, nav }) {
  snow.visible = false; nav.textContent = ''; document.getElementById('load').hidden = true; document.getElementById('hint').textContent = '왼쪽 부동산 집 · 가운데 가벼운 집 · 오른쪽 겨울 이웃 집';
  const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xf4f7fc })); floor.receiveShadow = true; scene.add(floor);
  let cur = null; const out = {};
  const show = (id, back = false) => {
    if (cur) scene.remove(cur); cur = new THREE.Group(); const list = [real(id), lite(id, false), lite(id, true)]; list.forEach((g, i) => { g.position.x += (i - 1) * 20 - 2.8; cur.add(g); }); scene.add(cur); out[id] = list.map(tris);
    const s = back ? -1 : 1; cam.fov = innerWidth / innerHeight > 2.6 ? 19 : 36; cam.updateProjectionMatrix(); cam.position.set(0, 13, s * 52); orbit.target.set(0, 1.4, 0); orbit.enabled = true; orbit.update(); sun.shadow.needsUpdate = true;
    for (const b of nav.children) b.classList.toggle('on', b.textContent === id);
  };
  for (const p of HOUSE_PLANS) { const b = document.createElement('button'); b.textContent = p.id; b.onclick = () => show(p.id); nav.append(b); }
  show('1-A'); window.__pair = { show, out };
  const f = () => { requestAnimationFrame(f); orbit.update(); }; f();
}
