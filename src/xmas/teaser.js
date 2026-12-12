// 🎁 연말 예고: 광장 분수 위 커다란 포장 선물 상자 + D-day 표지판 (docs/dev/xmas.md 7장)
// - XMAS_TEASER(src/xmas/teaserTime.js)일 때만. 분수는 그대로 두고(동전 던지기 OK) 물받이 안에 상자를 얹음
// - 누르면 상자 앞으로 걸어가 덜컹 흔들리고 말풍선 (내 화면에서만)
// - 저사양 규칙: 실시간 조명 없음 · 그림자는 상자 몸통만 · 표지판 글은 바뀔 때만 다시 그림
import * as THREE from 'three';
import { XMAS_TEASER, XMAS_OPEN, teaserLines, teaserNow } from './teaserTime.js';
import { canvasTex } from '../arena-kit.js';
import { playUI } from '../audio.js';
import { FOUNTAIN } from '../campusLayout.js';
import { FONT } from '../campusShops.js';
import { registerAddon, plazaApi } from '../ui/plazaAddons.js';
import { world } from '../ui/state.js';

const W = 3.5, H = 2.75, Y0 = 0.62; // 물받이(반지름 3.0, 물 높이 0.6) 안, 가운데 기둥(높이 ~2.9)을 덮음
const LID = 0.42;
const SIGN_Y = 6.0;
const STAND = [FOUNTAIN[0] - 1.6, FOUNTAIN[1] + 4.9]; // 상자 앞(분수 남쪽), 캐릭터가 상자를 가리지 않게 살짝 옆

const SAYS = [
  '🔔 상자 안에서 방울 소리가 들려요…',
  '🦌 방금 뭔가 움직인 것 같아요!',
  '❄️ 틈새로 차가운 바람이 새어 나와요',
  '🎄 꽤 커요… 안에 뭐가 들어 있을까요?',
  '🍪 달콤한 쿠키 냄새가 나요',
];

let box = null, picker = false, clicks = 0, lastSay = -1;

function wrapTex() {
  const t = canvasTex(256, 256, (g) => {
    g.fillStyle = '#A31D1D'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(255,244,226,0.85)';
    for (let i = 0; i < 18; i++) {
      const x = (i * 71) % 256, y = (i * 113 + (i % 3) * 37) % 256, r = 5 + (i % 3) * 2;
      g.save(); g.translate(x, y); g.strokeStyle = 'rgba(255,244,226,0.85)'; g.lineWidth = 2.5;
      for (let k = 0; k < 3; k++) { g.rotate(Math.PI / 3); g.beginPath(); g.moveTo(-r, 0); g.lineTo(r, 0); g.stroke(); }
      g.restore();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.3);
  return t;
}

function drawSign(g, w, h, [big, small]) {
  g.clearRect(0, 0, w, h);
  const r = 46;
  g.fillStyle = 'rgba(31,69,41,0.92)';
  g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, r); g.fill();
  g.lineWidth = 10; g.strokeStyle = '#E5D0AC'; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffe08a'; g.font = FONT(big.length > 5 ? 92 : 128); g.fillText(big, w / 2, h * 0.43);
  g.fillStyle = '#fff6e6'; g.font = FONT(44); g.fillText(small, w / 2, h * 0.78);
}

let SOFT = null;
const softTex = () => (SOFT ||= canvasTex(64, 64, (g) => {
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,236,180,0.9)'); gr.addColorStop(0.4, 'rgba(255,214,140,0.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
}));

function build() {
  const root = world.plaza?.root;
  if (!root) return null;
  const g = new THREE.Group();
  g.position.set(FOUNTAIN[0], Y0, FOUNTAIN[1]);
  g.rotation.y = 0.35;
  const wrap = new THREE.MeshLambertMaterial({ map: wrapTex() });
  const lidM = new THREE.MeshLambertMaterial({ color: 0xB82626 });
  const rib = new THREE.MeshLambertMaterial({ color: 0xE5D0AC, emissive: 0x7a5f2e, emissiveIntensity: 0.3 });
  const body = new THREE.Group(); g.add(body);
  const b = new THREE.Mesh(new THREE.BoxGeometry(W, H, W), wrap); b.position.y = H / 2; b.castShadow = true; body.add(b);
  const rb = (w, h, d, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rib); m.position.y = y; body.add(m); return m; };
  rb(W * 1.01, H * 1.003, 0.42, H / 2); rb(0.42, H * 1.003, W * 1.01, H / 2);
  // 뚜껑 (덜컹 들썩임)
  const lid = new THREE.Group(); lid.position.y = H; body.add(lid);
  const lb = new THREE.Mesh(new THREE.BoxGeometry(W + 0.24, LID, W + 0.24), lidM); lb.position.y = LID / 2; lid.add(lb);
  for (const [w, d] of [[W + 0.26, 0.44], [0.44, W + 0.26]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, LID * 1.03, d), rib); m.position.y = LID / 2; lid.add(m); }
  // 리본 매듭: 큰 고리 2개 + 가운데 매듭 + 늘어진 꼬리 2개
  const loopG = new THREE.TorusGeometry(0.62, 0.16, 8, 20);
  for (const s of [-1, 1]) {
    const k = new THREE.Mesh(loopG, rib); k.position.set(s * 0.55, LID + 0.5, 0); k.rotation.set(0, Math.PI / 2, s * -0.6); k.scale.set(1, 1, 0.8); lid.add(k);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.05, 1.0), rib); tail.position.set(s * 0.32, LID + 0.05, 0.45); tail.rotation.set(0.25, s * 0.5, 0); lid.add(tail);
  }
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), rib); knot.position.y = LID + 0.2; knot.scale.set(1, 0.85, 1); lid.add(knot);
  // 은은한 금빛 (밤에 예쁘게)
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 }));
  halo.scale.set(7.5, 5.5, 1); halo.position.y = H * 0.55; g.add(halo);
  // D-day 표지판 (늘 카메라를 봄)
  let lines = teaserLines();
  const tex = canvasTex(640, 320, (c, w, h) => drawSign(c, w, h, lines));
  const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sign.scale.set(4.2, 2.1, 1); sign.position.set(FOUNTAIN[0], SIGN_Y, FOUNTAIN[1]);
  const redraw = () => {
    const next = teaserLines();
    if (next[0] === lines[0] && next[1] === lines[1]) return;
    lines = next;
    const cv = tex.image; drawSign(cv.getContext('2d'), cv.width, cv.height, lines); tex.needsUpdate = true;
  };
  g.traverse((o) => { if (o.isMesh) { o.userData.noBake = true; if (o !== b) { o.castShadow = false; o.userData.noCast = true; } } });
  root.add(g, sign);
  const hit = new THREE.Box3(new THREE.Vector3(FOUNTAIN[0] - W * 0.72, Y0, FOUNTAIN[1] - W * 0.72), new THREE.Vector3(FOUNTAIN[0] + W * 0.72, Y0 + H + 1.6, FOUNTAIN[1] + W * 0.72));
  return { g, body, lid, halo, sign, hit, redraw, shake: 0, nextWobble: 4, lastRedraw: 0, sayUntil: 0 };
}

function onClick() {
  plazaApi.walkNear(STAND, () => {
    if (!box) return;
    box.shake = 1;
    box.sayUntil = performance.now() / 1000 + 4.2; // 말풍선이 표지판 자리에 뜨는 동안 표지판은 잠깐 숨김
    playUI(clicks % 2 ? 'coin' : 'qm');
    let i;
    if (clicks === 0) { i = -1; } else { do { i = Math.floor(Math.random() * SAYS.length); } while (i === lastSay && SAYS.length > 1); }
    lastSay = i; clicks++;
    plazaApi.view.spotSay({ id: 'xmas_teaser', x: FOUNTAIN[0], z: FOUNTAIN[1] }, teaserNow() >= XMAS_OPEN ? '🎄 크리스마스가 열렸어요! 새로고침(F5) 해 주세요' : i < 0 ? '🎁 12월 14일(월) 오전 9시에 열려요!' : SAYS[i], SIGN_Y - 0.4);
  });
}

const hitP = new THREE.Vector3();
function addPicker() {
  if (picker || !box || !plazaApi.view?.addPicker) return;
  picker = true;
  plazaApi.view.addPicker((ray) => (ray.intersectBox(box.hit, hitP) ? { d: hitP.distanceTo(ray.origin), click: onClick } : null));
}

let lastT = 0;
function frame3d(t) {
  const dt = Math.min(0.1, lastT ? t - lastT : 0.016); lastT = t;
  if (t - box.lastRedraw > 20) { box.lastRedraw = t; box.redraw(); }
  // 가끔 혼자 들썩 (안에 뭔가 있는 듯) + 누르면 크게 덜컹
  if (t > box.nextWobble) { box.shake = Math.max(box.shake, 0.45); box.nextWobble = t + 5 + Math.random() * 5; }
  box.shake = Math.max(0, box.shake - dt * 1.4);
  const s = box.shake;
  box.body.rotation.z = Math.sin(t * 26) * 0.035 * s;
  box.body.rotation.x = Math.cos(t * 21) * 0.025 * s;
  box.lid.position.y = H + Math.abs(Math.sin(t * 18)) * 0.22 * s;
  box.halo.material.opacity = 0.32 + Math.sin(t * 1.8) * 0.1 + s * 0.25;
  box.sign.position.y = SIGN_Y + Math.sin(t * 1.6) * 0.12;
  box.sign.visible = !(t < box.sayUntil);
}

if (XMAS_TEASER) {
  registerAddon({
    id: 'xmas_teaser',
    frame() {
      if (!box) box = build();
      if (!box) return;
      addPicker();
      frame3d(performance.now() / 1000);
    },
  });
}

export const xmasTeaserDebug = XMAS_TEASER ? { click: onClick, get box() { return box; } } : null;
