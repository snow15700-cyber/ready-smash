// 🌊 바닷가 재디자인 1단계 시안 페이지 (harbor.html, docs/dev/fishing/harbor.md 14장)
// 광장(지금 선착장만 뺌) + 새 바닷가(src/harborMock.js). 카메라 자리 · 낚시 화면 3곳 · 배 출항/귀항 · 찌 범위·배 길·이름표 켜고 끄기 · 낮/노을/밤
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildCampus } from './campusMock.js';
import { buildHarbor, fishCam, HB } from './harborMock.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, 1, 0.1, 900);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.49;

const hemi = new THREE.HemisphereLight(0xfffaf0, 0x9fb08a, 1.5);
const sun = new THREE.DirectionalLight(0xfff1dc, 1.8);
sun.position.set(-25, 45, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, far: 180 });
sun.target.position.set(-2, 0, 45);
scene.add(hemi, sun, sun.target);

const { root, anim } = buildCampus({ pier: false });
scene.add(root);
const H = buildHarbor(anim);
scene.add(H.group);

const SKY = {
  day: { bg: 0xbfe2f7, fog: 0xcfe8fb, hemi: [0xfffaf0, 1.5], sun: [0xfff1dc, 1.8], n: 0 },
  sunset: { bg: 0xf3b28a, fog: 0xf0c3a0, hemi: [0xffd2b0, 1.1], sun: [0xff9a5a, 1.4], n: 0.35 },
  night: { bg: 0x2a3560, fog: 0x2f3a62, hemi: [0x8090c0, 0.75], sun: [0xa8b8e8, 0.5], n: 1 }, // 밤도 어둡게 만들지 않음 (principles 2)
};
function setSky(k) {
  const s = SKY[k];
  scene.background = new THREE.Color(s.bg);
  scene.fog = new THREE.Fog(s.fog, 70, 280);
  hemi.color.set(s.hemi[0]); hemi.intensity = s.hemi[1];
  sun.color.set(s.sun[0]); sun.intensity = s.sun[1];
  scene.traverse((o) => {
    for (const m of [].concat(o.material || [])) if (m.userData?.glow) m.emissiveIntensity = m.userData.glow[0] + (m.userData.glow[1] - m.userData.glow[0]) * s.n;
    o.userData.nightFx?.(s.n);
  });
}

const CAMS = {
  top: { pos: [-2, 118, 74], look: [-2, -5, 66] }, // 위에서 내려다보기
  over: { pos: [-2, 34, 14], look: [-2, -6, 66] }, // 광장 남쪽 위에서 비스듬히
  plaza: { pos: [11, 4.2, 30], look: [8, -5, 72] }, // 광장 끝(전망대)에서 사람 눈높이
  quay: { pos: [20, HB.top + 2.2, 46.5], look: [-20, HB.top + 1.2, 43] }, // 부두 거리를 서쪽으로
  stairs: { pos: [-4, HB.top + 4, 54], look: [-3, HB.top + 1.5, 40] },
  port: { pos: [-14, 7, 50], look: [-32, -4, 62] }, // 대어잡이 항구
  ballad: fishCam('ballad', -1), // 항구 쪽(서쪽)에 섬
  jazz: fishCam('jazz', -1),
  rock: fishCam('rock', 1),
};
const FISH = new Set(['ballad', 'jazz', 'rock']);
let curCam = 'top';
function setCam(k) {
  const c = CAMS[k]; curCam = k;
  camera.position.set(...c.pos); controls.target.set(...c.look); controls.update();
  H.labels.visible = labelsOn && !FISH.has(k); // 낚시 화면에선 이름표 숨김 (실제 화면처럼)
  resize();
}
let labelsOn = true;

const q = new URLSearchParams(location.search);
setSky(SKY[q.get('sky')] ? q.get('sky') : 'day');
if (q.get('fan') === '0') H.overlay.visible = false;
setCam(CAMS[q.get('cam')] ? q.get('cam') : 'top');
for (const b of document.querySelectorAll('[data-k="cam"]')) b.classList.toggle('on', b.dataset.v === curCam);
if (q.get('boat')) setTimeout(() => H.go(q.get('boat')), 300);
if (q.get('boatu')) H.pin(+q.get('boatu')); // 점검용: 배를 길 위 한 곳에 (?boatu=0.4)
window.__harbor = { H, setCam, CAMS, HB }; // 점검용

document.getElementById('bar').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const k = b.dataset.k;
  if (k === 'boat') { H.go(b.dataset.v); return; }
  if (k === 'fan') { H.overlay.visible = !H.overlay.visible; b.classList.toggle('on', H.overlay.visible); return; }
  if (k === 'label') { labelsOn = !labelsOn; b.classList.toggle('on', labelsOn); H.labels.visible = labelsOn && !FISH.has(curCam); return; }
  for (const o of document.querySelectorAll(`[data-k="${k}"]`)) o.classList.toggle('on', o === b);
  if (k === 'cam') setCam(b.dataset.v); else setSky(b.dataset.v);
});

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? (FISH.has(curCam) ? 72 : 70) : 55; // 낚시 화면과 같은 시야 (세로 72 · 가로 55)
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

renderer.setAnimationLoop((ms) => {
  const t = ms / 1000;
  for (const f of anim) f(t);
  controls.update();
  renderer.render(scene, camera);
});
