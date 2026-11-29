// 🚗 광장 주차장 시안 페이지 (parking.html, docs/dev/commute.md 3장) — 실제 광장(시안 모형) 옆에 3안을 바꿔 끼워 보기
// 주소 ?look=open|under|garage&cam=plaza|near|top
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCampus } from '../../campusMock.js';
import { buildParkingLot, LOT } from './parkingLot.js';

await document.fonts.load('40px Jua').catch(() => {});
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfe2f7); scene.fog = new THREE.Fog(0xcfe8fb, 60, 260);
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.49;
const hemi = new THREE.HemisphereLight(0xfffaf0, 0x9fb08a, 1.5);
const sun = new THREE.DirectionalLight(0xfff1dc, 1.8);
sun.position.set(-20, 40, 25); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, far: 160 });
sun.target.position.set(-10, 0, 10);
scene.add(hemi, sun, sun.target);

const { root, anim } = buildCampus();
scene.add(root);
// 주차장 자리의 서쪽 소나무는 뺌 (실제 광장에서도 campusMock.js에서 뺄 예정)
root.traverse((o) => { if (o.userData.prop === 'tree' && o.position.x < -22 && o.position.z > LOT.z - LOT.w / 2 - 1.5 && o.position.z < LOT.z + LOT.w / 2 + 1.5) o.visible = false; });

let lot = null;
const mark = (k, v) => { for (const x of document.querySelectorAll(`#bar button[data-k="${k}"]`)) x.classList.toggle('on', x.dataset.v === v); };
function setLook(k) { if (lot) scene.remove(lot); lot = buildParkingLot(k); scene.add(lot); mark('look', k); }
const CAMS = {
  plaza: { pos: [-10, 4.6, 26], look: [-28, 1.5, 24] }, // 광장 서쪽 끝 경기 구역에서 바라봄
  near: { pos: [-18.5, 6.5, 33], look: [-28, 1.2, 24] },
  top: { pos: [-14, 48, 42], look: [-16, 0, 18] },
};
function setCam(k) { const c = CAMS[k] || CAMS.plaza; camera.position.set(...c.pos); controls.target.set(...c.look); controls.update(); mark('cam', k); }
const q = new URLSearchParams(location.search);
setLook(q.get('look') || 'open'); setCam(q.get('cam') || 'plaza');
document.getElementById('bar').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.k === 'look') setLook(b.dataset.v); else setCam(b.dataset.v);
});
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
renderer.setAnimationLoop((ms) => { for (const f of anim) f(ms / 1000); controls.update(); renderer.render(scene, camera); });
window.__parking = { setLook, setCam, camera, controls };
