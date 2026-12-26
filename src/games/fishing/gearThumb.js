// 🎣 낚시 아이템 작은 그림 찍기 (npm run thumbs -- --gear → src/thumbs/gear/<id>.webp). 게임에서는 안 불러옴
// 낚싯대는 2.5m로 길고 가늘어서 통째로 찍으면 안 보임 → 알아보기 쉬운 부분(y0~y1)만 비스듬히 크게
import * as THREE from 'three';
import { makeBobber, makeRod } from './world.js';
import { GEAR } from './gear.js';

const ROD_PART = { '': [-0.3, 1.1], rod_scallion: [0.35, 1.75], rod_selfie: [1.75, 2.75], rod_whale: [0.3, 1.8] }; // 그 밖은 손잡이 쪽
const LEAN = { rod_skewer: 0.8 }; // 앞으로 눕힌 각 — 꼬치에 꽂힌 채가 납작하게 누워 있어서
export function gearShots(px = 256, only = []) {
  const canvas = document.createElement('canvas'), renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(px, px, false);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(20, 1, 0.05, 50), sun = new THREE.DirectionalLight('#fff4e0', 2);
  sun.position.set(2, 3, 4); scene.add(new THREE.HemisphereLight('#ffffff', '#a89a86', 1.9), sun);
  const out = [];
  for (const g of [{ id: 'rod_basic', slot: 'rod' }, { id: 'bob_basic', slot: 'bob' }, ...GEAR]) {
    if (only.length && !only.includes(g.id)) continue;
    const rod = g.slot === 'rod', o = rod ? makeRod(g.id) : makeBobber(g.id), root = rod ? o.root : o, holder = new THREE.Group();
    holder.add(root); scene.add(holder);
    if (rod) { o.pose(0, 0); root.rotation.set(0, 0.75, 0); for (let i = 0; i < 40; i++) o.tick(1 + i / 30, 1 / 30, { heat: 2, pulse: 0.5 }); }
    else { root.rotation.y = 0.35; for (let i = 0; i < 40; i++) root.userData.tick?.(1 + i / 30, 1 / 30, 0); root.traverse((m) => { if (m.geometry?.type === 'PlaneGeometry') m.visible = false; }); } // 물에 비친 빛은 빼고
    const [y0, y1] = rod ? ROD_PART[g.id] || ROD_PART[''] : [0.02, 0.88], tilt = rod ? -0.72 : -0.22;
    holder.rotation.set(LEAN[g.id] || 0, 0, tilt); holder.updateMatrixWorld(true);
    const c = holder.localToWorld(new THREE.Vector3(0, (y0 + y1) / 2, 0)), h = (y1 - y0) * (rod ? 0.8 : 1.12);
    cam.position.set(c.x, c.y + h * 0.25, c.z + h / 2 / Math.tan(Math.PI / 18)); cam.lookAt(c);
    renderer.setClearColor(0, 0); renderer.render(scene, cam);
    out.push([g.id, renderer.domElement.toDataURL()]);
    scene.remove(holder);
  }
  renderer.dispose();
  return out;
}
