// 😎 감정표현 (docs/dev/emotes.md, 목록 = docs/dev/emotes.xlsx). 1단계: 일반 9개(멈춘 포즈) + 고급 8개(3초 동작 + 소리) — 보기만 다름(판정·네트워크 그대로)
// 캐릭터 앞 = -z, 캐릭터 오른쪽 = +x(탁구채 손). 모든 자리는 char.body 기준(몸이 기울면 손도 같이 기울어짐)
// 떠 있는 손(hands.md)은 감정표현 동안 손가락이 돋은 손(브이·엄지·쫙 …)으로 바뀌고, 탁구채는 잠깐 숨김(사용자 12/3) — 끝나면 원래대로
// 얼굴은 비워 둠: 각자 낀 얼굴 아이템 그대로(사용자 12/3)
import * as THREE from 'three';
import { HAND_R } from './hands.js';
import { EMOTE_LIST } from './items.js';
import { createFx, fxTex } from './fx.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shared } from './util.js';
import { makeRod } from './games/fishing/world.js'; // 23 강태공: 낚시 게임의 낚싯대
import { makeModel } from './games/fishing/models.js'; // 23 강태공: 낚시 게임의 물고기 (🏓 황금 탁구공 물고기, 사용자 12/3)
import t1LogoUrl from './emotes/t1-logo.webp?url'; // 25 티~원 깃발 (사용자가 준 그림, 12/3)

const lerp = (a, b, k) => a + (b - a) * k;
const clamp01 = (k) => Math.max(0, Math.min(1, k));
const easeOutBack = (k) => { const c = 1.6; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
const easeInOut = (k) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);
const sm = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const ramp = (a, s, d = 0.25) => sm((a - s) / d); // a초가 s에서 d초 동안 0 → 1

// ── 손가락이 돋은 손. 반지름 HAND_R(4.5cm) 동그란 손 + 작은 손가락(캡슐)
// 손 기준: 손가락 = +y, 손바닥 = -z(앞), side = +1 오른손 / -1 왼손 (엄지는 몸 안쪽)
// kind: ball 공(지금 손) · fist 주먹 · v 브이 · thumb 엄지 · open 쫙 · point 가리키기 · heart 손 하트 반쪽
const R = HAND_R, FR = R * 0.3; // 손가락 굵기
const capGeo = new Map();
const cap = (len) => { const k = len.toFixed(4); if (!capGeo.has(k)) capGeo.set(k, new THREE.CapsuleGeometry(FR, len, 4, 8)); return capGeo.get(k); };
const palmGeo = new THREE.SphereGeometry(1, 20, 14);
const rollGeo = new THREE.CapsuleGeometry(R * 0.2, R * 0.75, 4, 8); // 주먹의 접은 손가락 한 줄
const thumbGeo = new THREE.CapsuleGeometry(R * 0.42, R * 0.95, 4, 10); // 굵은 엄지
export function makeHand(kind, side = 1, color = '#f6f5f1', merge = false) { // merge = 손가락을 한 모양으로 합침(그리기 2번: 손바닥 + 손가락, 모습 같음)
  const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color });
  const palm = new THREE.Mesh(palmGeo, m); palm.scale.setScalar(R); g.add(palm);
  const fingers = new THREE.Group(); g.add(fingers); // 감정표현이 시작되면 쑥 돋아남 (scale 0 → 1)
  // 손가락 하나: 뿌리 (x, y, z)에서 각도 a(z축, + = 바깥/-x쪽)로 len만큼
  const f = (x, y, z, a, len, rx = 0) => {
    const o = new THREE.Group(); o.position.set(x * side, y, z); o.rotation.set(rx, 0, a * side);
    const c = new THREE.Mesh(cap(len), m); c.position.y = len / 2; o.add(c); fingers.add(o); return o;
  };
  const thumbIn = (a = 0.9, len = R * 0.55) => f(-R * 0.75, R * 0.05, -R * 0.15, a, len); // 몸 안쪽으로 접은 엄지
  // 주먹: 살짝 네모난 손 + 앞쪽에 접은 손가락 4줄(가로 둥근 막대) — 앞에서 보면 '주먹'으로 읽힘
  const fist = () => {
    palm.scale.set(R * 1.0, R * 1.08, R * 0.9);
    for (let i = 0; i < 4; i++) {
      const o = new THREE.Mesh(rollGeo, m); o.rotation.z = Math.PI / 2;
      o.position.set(R * 0.12 * side, R * (0.5 - i * 0.33), -R * 0.62); fingers.add(o);
    }
  };
  // 굵은 엄지 (굵기 = 손가락의 1.4배) — 뿌리 (x, y)에서 방향 a(z축)로
  const bigThumb = (x, y, a) => {
    const o = new THREE.Group(); o.position.set(x * side, y, -R * 0.15); o.rotation.z = a * side;
    const c = new THREE.Mesh(thumbGeo, m); c.position.y = R * 0.65; o.add(c); fingers.add(o); return o;
  };
  if (kind === 'fist') { fist(); bigThumb(-R * 0.55, R * 0.1, 1.9).position.z = -R * 0.75; }
  else if (kind === 'v') { f(-R * 0.25, R * 0.7, 0, 0.22, R * 1.35); f(R * 0.25, R * 0.7, 0, -0.22, R * 1.35); thumbIn(1.6, R * 0.4); }
  else if (kind === 'thumb') { fist(); bigThumb(-R * 0.35, R * 0.75, 0.12); } // 따봉: 주먹 위로 굵은 엄지가 곧게
  else if (kind === 'open') { [-0.75, -0.25, 0.25, 0.75].forEach((x, i) => f(x * R, R * 0.7, 0, -0.18 + i * 0.12, R * (i === 1 || i === 2 ? 1.15 : 0.95))); thumbIn(1.0, R * 0.8); }
  else if (kind === 'point') { f(-R * 0.15, R * 0.7, 0, 0, R * 1.4); thumbIn(1.4, R * 0.45); }
  else if (kind === 'heart') { // 하트 반쪽: 손가락 묶음이 위로 둥글게 말려 하트 윗부분 · 엄지가 아래 뾰족한 끝으로 (양손을 맞대면 하트 한 개)
    const P = (x, y) => new THREE.Vector3(x * side, y, 0);
    const tube = (pts, rad) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, rad, 8), m); fingers.add(o); const cap = (v) => { const e = new THREE.Mesh(palmGeo, m); e.scale.setScalar(rad); e.position.copy(v); fingers.add(e); }; cap(pts.at(-1)); return o; };
    // 손 = 하트 바깥 옆. 하트 가운데는 손에서 안쪽(-x)으로 8.5cm
    tube([P(0, 0), P(0.004, 0.045), P(-0.025, 0.08), P(-0.06, 0.078), P(-0.082, 0.045)], R * 0.38);
    tube([P(-0.004, -0.02), P(-0.04, -0.05), P(-0.082, -0.075)], R * 0.32);
  }
  if (merge && fingers.children.length > 1) {
    fingers.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(fingers.matrixWorld).invert(), parts = [];
    fingers.traverse((o) => { if (o.isMesh) { const q = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)); for (const n of Object.keys(q.attributes)) if (n !== 'position' && n !== 'normal') q.deleteAttribute(n); parts.push(q.index ? q.toNonIndexed() : q); } });
    fingers.clear();
    const one = new THREE.Mesh(mergeGeometries(parts, false), m); one.userData.ownGeo = true; fingers.add(one);
    parts.forEach((q) => q.dispose());
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.userData = { kind, fingers, palm, mat: m };
  fingers.scale.setScalar(0.001);
  return g;
}

// ── 막대기 팔 (1번 자세, 사용자 12/3) · 근육 팔 (헬스 포징: 위팔에 알통이 볼록): 어깨 → 팔꿈치 → 손. 매 프레임 두 점 사이로 늘임
const segGeo = new THREE.CylinderGeometry(1, 1, 1, 8);
segGeo.translate(0, 0.5, 0);
const UP = new THREE.Vector3(0, 1, 0), tmp = new THREE.Vector3(), perp = new THREE.Vector3();
function makeStickArm(parent, color) {
  const m = new THREE.MeshLambertMaterial({ color });
  const a = new THREE.Mesh(segGeo, m), b = new THREE.Mesh(segGeo, m), knee = new THREE.Mesh(palmGeo, m), bicep = new THREE.Mesh(palmGeo, m);
  const all = [a, b, knee, bicep];
  for (const o of all) { o.castShadow = true; parent.add(o); }
  const seg = (o, p, q, r) => { tmp.subVectors(q, p); const len = tmp.length(); o.position.copy(p); o.quaternion.setFromUnitVectors(UP, tmp.normalize()); o.scale.set(r, Math.max(len, 0.001), r); return len; };
  return {
    // bulge = 알통 0~1 (위팔 가운데에서 팔 위쪽으로 볼록)
    set(sh, el, ha, r, bulge = 0) {
      for (const o of all) o.visible = r > 0.001;
      const len = seg(a, sh, el, r); seg(b, el, ha, r);
      knee.position.copy(el); knee.scale.setScalar(r);
      bicep.visible = bulge > 0.02 && r > 0.001;
      if (bicep.visible) {
        tmp.subVectors(el, sh).normalize();
        perp.copy(UP).addScaledVector(tmp, -UP.dot(tmp)); if (perp.lengthSq() < 1e-4) perp.set(0, 0, 1); perp.normalize();
        const br = r * (1 + 1.5 * bulge);
        bicep.position.copy(sh).lerp(el, 0.5).addScaledVector(perp, r * 0.9 * bulge);
        bicep.quaternion.copy(a.quaternion); bicep.scale.set(br, len * 0.34, br);
      }
    },
    remove() { for (const o of all) parent.remove(o); m.dispose(); },
  };
}

// ── 전설 소품 (1-3단계). 모두 char.group에 붙음(몸이 돌거나 기울어도 그대로) — 끝나면 clear()가 치움
const GOLD = ['#ffd34d', '#fff2b0', '#ffb31f'], RAINBOW = ['#ff6b81', '#ffa94d', '#ffd43b', '#69db7c', '#4dabf7', '#b197fc', '#f783ac'];
// 금빛 글자 (항상 우리 쪽을 봄). 돌려줌 Sprite (가로 w m)
// 금빛 글자 그리기 (가로 1024 · 세로 256 칸, cy = 칸 가운데 높이)
function drawGold(g, text, cy = 128) {
  let px = 190; g.font = `bold ${px}px Jua, sans-serif`;
  const tw = g.measureText(text).width; if (tw > 940) { px = Math.floor(px * 940 / tw); g.font = `bold ${px}px Jua, sans-serif`; }
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  const gr = g.createLinearGradient(0, cy - px / 2, 0, cy + px / 2);
  gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.45, '#ffd23a'); gr.addColorStop(1, '#e07b00');
  g.shadowColor = 'rgba(255,200,60,0.9)'; g.shadowBlur = 30;
  g.lineWidth = 22; g.strokeStyle = '#6b3a00'; g.strokeText(text, 512, cy + 6);
  g.shadowBlur = 0; g.fillStyle = gr; g.fillText(text, 512, cy + 6);
  g.restore();
}
// 금빛 글자 (항상 우리 쪽을 봄). 돌려줌 Sprite (가로 w m)
function goldText(text, w = 1.6) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256;
  drawGold(cv.getContext('2d'), text);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(w, w / 4, 1); s.renderOrder = 7; s.userData.ownTex = tex;
  return s;
}
// 바닥에 퍼지는 충격파 링
function floorRing(color = '#ffd34d') {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 48), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; return m;
}
// 금빛 트로피 (밑바닥 = 0, 높이 약 0.31m, 손잡이 바깥 x ±0.16)
function makeTrophy() {
  const g = new THREE.Group();
  const gold = new THREE.MeshLambertMaterial({ color: '#f5c542', emissive: '#7a5200', emissiveIntensity: 0.55, side: THREE.DoubleSide });
  const pts = [[0, 0.05], [0.07, 0.05], [0.07, 0.07], [0.025, 0.09], [0.02, 0.15], [0.035, 0.17], [0.09, 0.21], [0.112, 0.3], [0.104, 0.31], [0.085, 0.235], [0.0, 0.2]].map(([x, y]) => new THREE.Vector2(x, y));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(pts, 28), gold));
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.011, 8, 16, Math.PI), gold); h.rotation.z = -s * Math.PI / 2; h.position.set(s * 0.1, 0.255, 0); g.add(h); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.05, 0.17), new THREE.MeshLambertMaterial({ color: '#5a3a22' })); base.position.y = 0.025; g.add(base);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}
// 위에서 내려오는 빛기둥 + 바닥 빛 (진짜 조명은 무거워서 반투명 원뿔로)
function lightPillar(color = '#fff1c2') {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.7, 3.4, 32, 1, true), mat); cone.position.y = 1.7; g.add(cone);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(0.7, 40), mat.clone()); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.015; g.add(disc);
  g.userData.set = (o) => { mat.opacity = o * 0.16; disc.material.opacity = o * 0.35; };
  return g;
}
// 펄럭이는 깃발: 막대(x0, 바닥~높이 poleH) + 천(w×h, 막대에서 -x쪽으로, 그림 면이 캐릭터 앞(-z)을 봄). draw(ctx, W, H)로 천 그림 (그림이 늦게 오면 redraw)
function makeFlag({ w = 1.7, h = 1.0, poleH = 2.7, draw }) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, poleH, 10), new THREE.MeshLambertMaterial({ color: '#d8d8de' }));
  pole.position.y = poleH / 2; g.add(pole);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshLambertMaterial({ color: '#ffd34d', emissive: '#6b4a00' })); knob.position.y = poleH + 0.03; g.add(knob);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const redraw = () => { draw(cv.getContext('2d'), cv.width, cv.height); tex.needsUpdate = true; };
  redraw();
  const geo = new THREE.PlaneGeometry(w, h, 28, 10); geo.rotateY(Math.PI); geo.translate(-w / 2, poleH - 0.06 - h / 2, 0);
  const base = geo.attributes.position.array.slice();
  const cloth = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: tex, side: THREE.DoubleSide }));
  cloth.castShadow = true; g.add(cloth); g.userData.ownTex = tex;
  return {
    group: g, redraw,
    tick(t, amp = 1) { // 막대에서 멀수록 크게 물결
      const p = geo.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        const u = -base[i] / w;
        p[i + 2] = Math.sin(u * 7 - t * 8) * 0.07 * u * amp + Math.sin(u * 3 - t * 5) * 0.03 * u * amp;
        p[i + 1] = base[i + 1] - u * u * 0.05 * amp;
      }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals();
    },
  };
}
// 바닥에 깔리는 둥근 빛 (fx.js 'glow' 그림, 같이 쓰는 그림이라 안 버림)
function floorGlow(color, r = 0.8) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.MeshBasicMaterial({ map: fxTex('glow'), color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.02; return m;
}
// 지글거리는 번개 오라 (몸 둘레 꺾은선 몇 가닥, 0.05초마다 새 모양)
function makeAura(color = '#9fe8ff', n = 9, segs = 5) {
  const pos = new Float32Array(n * segs * 2 * 3);
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const line = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  let next = 0;
  line.userData.tick = (t, power) => {
    line.material.opacity = power; line.visible = power > 0.02;
    if (t < next && t > next - 1) return; next = t + 0.05;
    let i = 0;
    for (let b = 0; b < n; b++) {
      const ang = Math.random() * Math.PI * 2, r = 0.24 + Math.random() * 0.1;
      let x = Math.cos(ang) * r, y = 0.1 + Math.random() * 1.2, z = Math.sin(ang) * r;
      for (let s = 0; s < segs; s++) {
        const nx = x + (Math.random() - 0.5) * 0.12 + Math.cos(ang) * 0.03, ny = y + 0.06 + Math.random() * 0.08, nz = z + (Math.random() - 0.5) * 0.12 + Math.sin(ang) * 0.03;
        pos.set([x, y, z, nx, ny, nz], i); i += 6; x = nx; y = ny; z = nz;
      }
    }
    geo.attributes.position.needsUpdate = true;
  };
  return line;
}
// 2단 단상 (위 높이 0.45m, 앞에 금빛 띠)
function makePodium() {
  const g = new THREE.Group();
  const navy = new THREE.MeshLambertMaterial({ color: '#2b3a67' }), white = new THREE.MeshLambertMaterial({ color: '#f4f1ea' }), gold = new THREE.MeshLambertMaterial({ color: '#f5c542', emissive: '#6b4a00', emissiveIntensity: 0.5 });
  const a = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.62, 0.25, 32), navy); a.position.y = 0.125; g.add(a);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.615, 0.615, 0.05, 32), gold); band.position.y = 0.2; g.add(band);
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.45, 0.2, 32), white); b.position.y = 0.35; g.add(b);
  const band2 = new THREE.Mesh(new THREE.CylinderGeometry(0.425, 0.425, 0.03, 32), gold); band2.position.y = 0.44; g.add(band2);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// 미러볼 (작은 거울 조각이 반짝, 줄에 매달림)
function makeMirrorBall() {
  const g = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(0.2, 2).toNonIndexed();
  const col = new Float32Array(geo.attributes.position.count * 3);
  for (let i = 0; i < col.length; i += 9) { const v = 0.55 + Math.random() * 0.45; for (let j = 0; j < 9; j++) col[i + j] = v * (j % 3 === 2 ? 1 : 0.96); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const ball = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#555566' })); g.add(ball);
  const str = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.6, 4), new THREE.MeshBasicMaterial({ color: '#888' })); str.position.y = 0.5; g.add(str);
  g.userData.ball = ball;
  return g;
}

// 그림 파일 한 번만 불러 두기 (깃발 로고 등). then = 늦게 도착했을 때 다시 그리기
const imgCache = {};
function loadImg(url, then) {
  let e = imgCache[url];
  if (!e) { e = imgCache[url] = { img: new Image(), ok: false, wait: [] }; e.img.onload = () => { e.ok = true; e.wait.splice(0).forEach((f) => f()); }; e.img.src = url; }
  if (!e.ok) e.wait.push(then); // 다 불렀으면 부르는 쪽이 바로 그림 (then은 처음 불러올 때만)
  return e.img;
}

// ── 💤 Zzz 글자 (꾸벅꾸벅 졸기)
let zTex = null;
function zTexture() {
  if (zTex) return zTex;
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.font = 'bold 104px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 14; g.strokeStyle = '#4b5fd0'; g.strokeText('Z', 64, 68); g.fillStyle = '#fff'; g.fillText('Z', 64, 68);
  zTex = new THREE.CanvasTexture(cv); zTex.colorSpace = THREE.SRGBColorSpace;
  return zTex;
}

// ── 몸 기울이기: 허리쯤(pivotY)을 축으로 돌림 (발 기준으로 돌리면 통째로 넘어지는 것처럼 보임)
const eul = new THREE.Euler(), piv = new THREE.Vector3();
function tilt(body, rx = 0, rz = 0, ry = 0, pivotY = 0.4) {
  body.rotation.set(rx, ry, rz);
  eul.set(rx, ry, rz);
  piv.set(0, pivotY, 0).applyEuler(eul);
  body.position.set(-piv.x, pivotY - piv.y, -piv.z);
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), Y1 = V(0, 1, 0), Z1 = V(0, 0, 1);

// 자신만만: 손 자리와 '엄지 끝이 등 한가운데를 향하는' 회전 (엄지 = 손 +y, 주먹 앞면 -z는 보는 사람(등 뒤 +z) 쪽으로)
const BACK_HAND = V(0.22, 1.02, 0.3), BACK_MID = V(0, 0.74, 0.19);
const BACK_ROT = (() => {
  const y = BACK_MID.clone().sub(BACK_HAND).normalize();
  const z = V(0, 0, -1).addScaledVector(y, y.z).normalize(); // 손 +z = 몸 쪽(-z) → 주먹 앞면이 등 뒤를 봄
  const x = new THREE.Vector3().crossVectors(y, z);
  const e = new THREE.Euler().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  return [e.x, e.y, e.z];
})();

// ── 감정표현 목록. no = 엑셀 번호
// hands: [왼손, 오른손] 모양 (null = 그 손은 안 바꿈 — 탁구채 번쩍의 오른손처럼 탁구채를 쥠, 배열 = 동작 중에 c.R.set(모양)으로 바꿈)
// paddle: 없음 = 숨김 · 'raise' 탁구채 쥐고 움직임 · 'spin' 손끝에서 돌리기 · go: 포즈로 가는 시간(초)
// 고급(grade 'rare'): len = 동작 길이(초) · sfx = [[동작 시각, 소리 이름(audio.js playEmoteSfx)], …]
// pose(c, k, t): k = 0(서 있기) → 1(포즈). c.a = 동작 시작부터 지난 초(고급). c.L·c.R = 손 { to(pos, rot), rest(), set(모양) }, c.body, c.char
export const EMOTES = {
  v: { hands: ['ball', 'v'],
    pose(c, k, t) {
      tilt(c.body, 0, -0.09 * k);
      c.R.to(V(0.21, 1.16, -0.15), [0, 0, -0.25 + Math.sin(t * 5) * 0.05 * k]);
      c.L.rest();
    } },
  thumb: { hands: ['ball', 'thumb'],
    pose(c, k, t) {
      tilt(c.body, 0.08 * k);
      c.R.to(V(0.09, 0.95, -0.34), [0, 0, 0.08]);
      c.L.rest(); // 반대 손은 기본 손 (12/3 사용자)
    } },
  heart: { hands: ['heart', 'heart'],
    pose(c, k, t) {
      tilt(c.body, 0, Math.sin(t * 2.6) * 0.05 * k, 0, 0.2);
      c.L.to(V(-0.083, 1.5, -0.03)); c.R.to(V(0.083, 1.5, -0.03)); // 두 반쪽이 머리 위 가운데서 만나 하트
    } },
  bow: { hands: ['ball', 'ball'], go: 0.5, back: true,
    pose(c, k) {
      tilt(c.body, -0.785 * k, 0, 0, 0.35);
      c.L.to(V(-0.06, 0.5, -0.25)); c.R.to(V(0.06, 0.5, -0.25));
    } },
  flex: { hands: ['ball', 'ball'], arms: 'stick',
    pose(c, k, t) {
      tilt(c.body, 0.07 * k);
      const shake = Math.sin(t * 38) * 0.003 * k; // 힘줘서 부들부들
      c.L.to(V(-0.4, 1.12 + shake, -0.03), [0, 0, -0.35]);
      c.R.to(V(0.4, 1.12 - shake, -0.03), [0, 0, 0.35]);
      c.elbow = [V(-0.4, 0.84, 0), V(0.4, 0.84, 0)];
    } },
  paddleUp: { hands: ['ball', null], paddle: 'raise',
    pose(c, k, t) {
      tilt(c.body, 0.05 * k, 0.07 * k);
      c.paddle(V(0.15, 1.44, 0), [0, Math.PI, 0.12 + Math.sin(t * 4) * 0.03 * k]);
      c.L.rest();
    } },
  hello: { hands: ['ball', 'open'],
    pose(c, k, t) {
      tilt(c.body, 0, -0.04 * k);
      c.R.to(V(0.25, 1.17, -0.1), [0, 0, -0.15 + Math.sin(t * 9) * 0.4 * Math.min(1, k)]);
      c.L.rest();
    } },
  backThumb: { hands: ['fist', 'thumb'], go: 0.5,
    pose(c, k) {
      tilt(c.body, 0.05 * k, 0, Math.PI * k);
      c.look(-2.0 * clamp01(k * 1.4 - 0.4), 0); // 얼굴만 오른쪽 어깨 너머로
      c.R.to(BACK_HAND, BACK_ROT); // 등 오른쪽 위에서 엄지 끝이 등 한가운데(등번호 자리)를 향함
      c.L.to(V(-0.22, 0.6, -0.02), [0, 0, 0.3]);
    } },
  gyaru: { hands: ['ball', 'v'],
    pose(c, k, t) {
      tilt(c.body, -0.17 * k);
      c.look(0, 0.17 * k); // 고개 갸웃
      c.R.to(V(0.08, 1.05, -0.44), [-Math.PI * 0.75, 0, Math.sin(t * 4) * 0.04 * k]); // 거꾸로 브이 — 손끝이 우리 쪽 아래(45°)를 향함, 손등이 위·앞
      c.L.rest();
    } },

  // ─── 고급: 3초 움직이는 동작 + 소리 (1-2단계, 엑셀 9~16번)
  muscle: { len: 3, hands: ['fist', ['ball', 'fist']], arms: 'muscle', armR: 0.022,
    sfx: [[0.15, 'huff'], [1.15, 'huff'], [2.15, 'huff']],
    pose(c, k, t) {
      const a = c.a, wa = ramp(a, 2, 0.3); // 2초부터 양손 허리로
      const lu = ramp(a, 0, 0.3), ru = ramp(a, 1, 0.3); // 왼손 0초 · 오른손 1초에 머리 옆으로
      const HEAD = (s) => V(0.36 * s, 1.2, -0.03), EL_UP = (s) => V(0.44 * s, 0.88, 0.02);
      const WAIST = (s) => V(0.2 * s, 0.55, -0.08), EL_W = (s) => V(0.4 * s, 0.72, 0.04);
      c.R.set(a >= 1 ? 'fist' : 'ball');
      const sh = (s) => V(0.15 * s, 0.84, 0);
      const pulse = (s0) => ramp(a, s0 + 0.25, 0.2) * (1 + 0.06 * Math.sin(t * 30)); // 알통 볼록 + 부르르
      c.L.to(c.L.from.clone().lerp(HEAD(-1), lu).lerp(WAIST(-1), wa), [0, 0, -0.4 * (1 - wa)]);
      c.R.to(c.R.from.clone().lerp(HEAD(1), ru).lerp(WAIST(1), wa), [0, 0, 0.4 * (1 - wa) * ru]);
      c.elbow = [sh(-1).lerp(EL_UP(-1), lu).lerp(EL_W(-1), wa), sh(1).lerp(EL_UP(1), ru).lerp(EL_W(1), wa)];
      c.armW = [Math.max(lu, wa), Math.max(ru, wa)];
      c.bulge = [pulse(0) * (1 - 0.35 * wa), pulse(1) * (1 - 0.35 * wa)];
      tilt(c.body, (0.1 * wa) * k, (0.05 * lu - 0.1 * ru + 0.05 * wa) * k * (1 - wa)); // 3: 가슴 펴기
      c.lift(0.03 * wa * Math.abs(Math.sin((a - 2) * Math.PI * 3)) * k); // 들썩
      c.body.scale.x *= 1 + 0.06 * wa * k;
    } },
  dance: { len: 3, hands: ['open', 'open'], sfx: [[0, 'beat']],
    pose(c, k, t) {
      const a = c.a, lean = -Math.cos(2 * Math.PI * a); // 0.5초마다 왼쪽 ↔ 오른쪽
      tilt(c.body, 0, 0.17 * lean * k);
      c.lift(0.06 * Math.abs(Math.sin(2 * Math.PI * a)) * k); // 통통
      const w = Math.sin(4 * Math.PI * a) * 0.15;
      c.L.to(V(-0.2 - 0.04 * lean, 1.5, -0.06), [0, 0, 0.35 + w]);
      c.R.to(V(0.2 - 0.04 * lean, 1.5, -0.06), [0, 0, -0.35 + w]);
    } },
  clap: { len: 3, hands: ['open', 'open'],
    sfx: [0, 1, 2, 3, 4, 5].map((i) => [2.5 / 12 + i * 2.5 / 6, 'clap']),
    pose(c, k, t) {
      const a = c.a, T = 2.5 / 6, H = 2.5 / 3;
      const d = a < 2.5 ? 0.5 + 0.5 * Math.cos(2 * Math.PI * a / T) : 0.6; // 손 사이 (0 = 짝!)
      tilt(c.body, 0.04 * k);
      c.lift(a < 2.5 ? 0.13 * Math.sin(Math.PI * (a % H) / H) * k : 0); // 깡총 3번
      const x = 0.045 + 0.08 * d;
      c.L.to(V(-x, 0.92, -0.3), [0, -1.1, 0.2]); c.R.to(V(x, 0.92, -0.3), [0, 1.1, -0.2]); // 손바닥끼리 비스듬히 마주 봄 (앞에서 손가락이 보이게)
    } },
  spinPaddle: { len: 3, hands: ['ball', 'point'], paddle: 'spin', sfx: [[0.1, 'twirl']],
    pose(c, k, t) {
      const a = c.a, w = 2 * Math.PI * 2.6, tau = Math.max(0, a - 2.5);
      const ang = w * Math.min(a, 2.5) + w * (tau - tau * tau); // 2.5초부터 천천히 멈춤
      tilt(c.body, 0.03 * k, Math.sin(t * 2.5) * 0.03 * k);
      c.look(0, 0, 0.18 * k); // 탁구채를 올려다봄
      c.R.to(V(0.3, 1.1, -0.14));
      c.L.to(V(-0.22, 0.6, -0.04));
      const g = c.R.g, tip = V(-0.007, 0.108, 0).multiplyScalar(g.scale.x).add(g.position).add(V(0, 0, -0.012)); // 가리키는 손가락 끝 바로 앞 (판 뒷면이 손가락에 닿음)
      c.spin(tip, ang);
    } },
  shoulder: { len: 3, hands: ['open', 'open'], sfx: [[0, 'janggu']],
    pose(c, k, t) {
      const a = c.a, ph = 2 * Math.PI * a / 0.75, s = Math.sin(ph); // 한 마디 0.75초
      tilt(c.body, -0.04 * k, 0.07 * s * k, 0.12 * Math.sin(ph / 2) * k);
      c.lift(0.035 * Math.abs(s) * k); // 들썩들썩
      c.L.to(V(-0.3, 1.0 + 0.06 * s, -0.12), [0.2, 0, 0.25]);
      c.R.to(V(0.3, 1.0 - 0.06 * s, -0.12), [0.2, 0, -0.25]);
    } },
  doze: { len: 3, hands: ['ball', 'ball'], sfx: [[0.15, 'snore'], [1.45, 'snore']],
    pose(c, k, t) {
      const a = c.a;
      // 고개가 스르르 떨어졌다(1.2초) 번쩍(0.1초) × 2
      const d = a < 1.2 ? sm(a / 1.2) ** 1.4 : a < 1.3 ? 1 - (a - 1.2) / 0.1 : a < 2.6 ? sm((a - 1.3) / 1.3) ** 1.4 : a < 2.7 ? 1 - (a - 2.6) / 0.1 : 0;
      const jolt = (s) => (a > s && a < s + 0.25 ? Math.sin(Math.PI * (a - s) / 0.25) : 0);
      tilt(c.body, (-0.26 * d + 0.06 * (jolt(1.2) + jolt(2.6))) * k, 0.05 * d * k);
      c.lift(0.03 * (jolt(1.2) + jolt(2.6)) * k);
      c.look(0.1 * d * k, 0.1 * d * k, -0.35 * d * k);
      c.L.to(c.L.from.clone().add(V(0, -0.04 * d, 0))); c.R.to(c.R.from.clone().add(V(0, -0.04 * d, 0)));
      c.zzz(clamp01(d * 2.5) * k, a);
    } },
  twirl: { len: 3, hands: ['open', 'open'], sfx: [[0, 'whirl'], [1, 'tada']],
    pose(c, k, t) {
      const a = c.a, u = a < 1 ? 0 : easeOutBack(clamp01((a - 1) / 0.3)); // 1초에 손 쫙
      const stop = a > 0.8 && a < 1 ? Math.sin(Math.PI * (a - 0.8) / 0.2) : 0; // 0.8초 멈칫
      tilt(c.body, 0.1 * u * k, 0, 2 * Math.PI * easeInOut(clamp01(a / 0.8)));
      c.body.scale.y *= 1 - 0.06 * stop;
      const side = (s) => V(0.3 * s, 0.82, -0.04), SKY = (s) => V(0.3 * s, 1.6, -0.05);
      c.L.to(c.L.from.clone().lerp(side(-1), clamp01(a / 0.3)).lerp(SKY(-1), u), [0, 0, 0.45 * u]);
      c.R.to(c.R.from.clone().lerp(side(1), clamp01(a / 0.3)).lerp(SKY(1), u), [0, 0, -0.45 * u]);
    } },
  slump: { len: 3, hands: ['ball', 'ball'],
    sfx: [1, 2, 3].map((i) => [0.3 + i * 2.2 / 3, 'thud']),
    pose(c, k, t) {
      const a = c.a, f = ramp(a, 0, 0.3), P = 2.2 / 3; // 0~0.3 털썩 · 0.3~2.5 땅 3번
      const p = a > 0.3 && a < 2.5 ? ((a - 0.3) % P) / P : 1;
      const up = p < 0.7 ? sm(p / 0.7) : 1 - ((p - 0.7) / 0.3) ** 2; // 천천히 들었다 쾅
      tilt(c.body, (-0.72 + 0.1 * up) * f * k, 0, 0, 0.12);
      c.lift(-0.12 * f * k);
      c.body.scale.y *= 1 - 0.08 * f * k;
      c.look(0, 0, -0.2 * f * k);
      const hy = 0.05 + 0.3 * up * f;
      c.L.to(c.at(-0.13, hy, -0.5)); c.R.to(c.at(0.13, hy, -0.5)); // 몸 앞 바닥
    } },

  // ─── 전설: 동작 + 내 주변 배경 효과 (1-3단계 ⓐ, 엑셀 17·18·19·25번)
  // 달려와서(앞으로 run m, 기본 2m) 웅크림 → 점프 반 바퀴 → 쿵 착지 + 녹음 (사용자 12/3). 효과는 착지 자리(앞으로 run m)에
  // 승리 포즈(4단계)는 카메라 뒤쪽에서 달려오게: 캐릭터를 카메라 쪽에 두고 카메라 반대쪽을 보게 + playEmote의 run을 크게
  siu: { len: 4, hands: ['open', 'open'], // 호날두 세리머니 참고 (사용자 12/3)
    sfx: [[1.9, 'siu'], [1.9, 'thud'], [1.95, 'roar']],
    build: (c) => ({ text: c.add(goldText('SIUUUUUU', 1.7)), ring: c.add(floorRing()), ring2: c.add(floorRing('#ffffff')) }),
    fx: [[1.9, (c) => {
      const z = -c.run;
      c.emit([0, 0.06, z], { tex: 'puff', n: 12, color: '#efe6d2', size: 0.16, grow: 2.6, life: 0.8, speed: 2.0, up: 0.15, drag: 3, alpha: 0.6, spread: 0.2 });
      c.emit([0, 1.95, z], { tex: 'star4', n: 16, color: GOLD, size: 0.09, life: 1.0, speed: 1.8, up: 0.2, g: 0.8, drag: 2, add: true, spin: 4, spread: 0.3 });
    }]],
    pose(c, k, t) {
      const a = c.a, P = c.p, L = 1.9; // L = 착지 시각
      const runW = 1 - ramp(a, 0.85, 0.2); // 0~0.9 달려옴
      const go = a < 0.9 ? 0.8 * a / 0.9 : 0.8 + 0.2 * sm((a - 0.9) / 0.4); // 달린 비율 (웅크리며 조금 더 미끄러짐)
      const crouch = ramp(a, 0.9, 0.3) * (1 - ramp(a, 1.26, 0.06)); // 0.9~1.3 웅크림
      const p = clamp01((a - 1.3) / 0.6), air = a > 1.3 && a < L; // 1.3~1.9 점프 1m + 반 바퀴
      const sq = a >= L && a < L + 0.3 ? Math.sin(Math.PI * (a - L) / 0.3) : 0; // 쿵 착지 (멈칫)
      const step = Math.sin(a * Math.PI * 7); // 달리는 발걸음
      tilt(c.body, (-0.18 * runW - 0.28 * crouch + 0.07 * ramp(a, L + 0.05, 0.2)) * k, 0.04 * step * runW * k, Math.PI * easeInOut(p));
      c.lift(((air ? 4 * p * (1 - p) : 0) + 0.05 * Math.abs(step) * runW - 0.06 * crouch - 0.07 * sq) * k);
      c.body.position.z -= c.run * go * k;
      c.body.scale.y *= 1 - (0.12 * crouch + 0.1 * sq) * k; c.body.scale.x *= 1 + 0.06 * (crouch + sq) * k;
      // 손: 달릴 때 앞뒤로 → 웅크릴 때 뒤로 → 점프 때 위·옆 → 착지하며 아래·옆으로 쫙 (손끝이 바닥 쪽)
      const up = ramp(a, 1.26, 0.18) * (1 - ramp(a, L - 0.12, 0.12)), down = ramp(a, L - 0.08, 0.12);
      const hand = (s, from) => from.clone().lerp(V(0.26 * s, 0.72, -0.05 + 0.16 * s * step), runW).lerp(V(0.24 * s, 0.58, 0.16), crouch).lerp(V(0.4 * s, 1.3, 0), up).lerp(V(0.46 * s, 0.42, 0.06), down);
      const rz = 0.6 * up * (1 - down) + 2.5 * down;
      c.L.to(hand(-1, c.L.from), [0, 0, rz]); c.R.to(hand(1, c.R.from), [0, 0, -rz]);
      // 착지 자리 머리 위 금빛 글자 · 바닥 충격파 2겹
      const pop = a >= L ? easeOutBack(clamp01((a - L) / 0.25)) : 0;
      P.text.visible = pop > 0.01; P.text.scale.set(1.7 * pop, 1.7 / 4 * pop, 1); P.text.position.set(0, 1.95 + Math.sin(t * 3) * 0.03, -c.run * k); P.text.material.opacity = k;
      [[P.ring, 0, 3.2], [P.ring2, 0.12, 2.4]].forEach(([r, d, big]) => { const q = clamp01((a - L - d) / 0.7); r.visible = q > 0 && q < 1; r.scale.setScalar(0.3 + big * q); r.position.z = -c.run; r.material.opacity = (1 - q) * 0.9 * k; });
    } },
  trophy: { len: 3, hands: ['fist', 'fist'], sfx: [[0.5, 'fanfare']],
    build: (c) => ({ cup: (() => { const g = makeTrophy(); c.body.add(g); g.userData.onBody = true; return g; })(), pillar: c.add(lightPillar()) }),
    fx: Array.from({ length: 18 }, (_, i) => [0.5 + i * 0.13, (c) => c.emit([0, 2.4, 0], { tex: i % 2 ? 'star4' : 'dot', n: 3, color: GOLD, size: 0.045, life: 1.8, speed: 0.25, up: -0.5, g: 0.25, drag: 0.6, add: true, wob: 0.15, spin: 2, spread: 0.6 })]),
    pose(c, k, t) {
      const a = c.a, P = c.p;
      const show = easeOutBack(clamp01(a / 0.2)), rise = easeInOut(clamp01((a - 0.15) / 0.4)); // 0~0.5 아래에서 꺼내 머리 위로
      const hop = a > 0.6 ? Math.abs(Math.sin(Math.PI * (a - 0.6) / 0.5)) : 0; // 통통
      tilt(c.body, 0.06 * rise * k, Math.sin(t * 4) * 0.03 * rise * k);
      c.lift(0.06 * hop * k);
      const tp = V(0, 0.42, -0.3).lerp(V(0, 1.42, -0.04), rise);
      P.cup.position.copy(tp); P.cup.scale.setScalar(Math.max(0.001, show * clamp01(k * 1.5))); P.cup.rotation.set(0, 0, Math.sin(t * 5) * 0.06 * rise);
      P.cup.visible = k > 0.02;
      c.L.to(tp.clone().add(V(-0.17, 0.24, 0)), [0, 0, -0.4]); c.R.to(tp.clone().add(V(0.17, 0.24, 0)), [0, 0, 0.4]); // 두 주먹이 손잡이를 쥠
      c.look(0, 0, 0.25 * rise * k);
      P.pillar.userData.set(ramp(a, 0.4, 0.4) * k);
    } },
  stage: { len: 3, hands: ['open', 'open'],
    sfx: [[0.3, 'roar'], ...[0.15, 0.6, 1.05, 1.5, 1.95].flatMap((s) => [[s, 'launch'], [s + 0.42, 'firework']])],
    fx: [...[[0.15, -0.9, 2.4], [0.6, 0.8, 2.65], [1.05, -0.25, 2.85], [1.5, 0.45, 2.5], [1.95, -0.65, 2.7]].flatMap(([s, x, y], i) => [
      [s, (c) => c.rocket(x, 1.2, [RAINBOW[i * 2 % 7]])], [s + 0.42, (c) => c.firework(x, y, 1.2, [RAINBOW[i * 2 % 7], RAINBOW[(i * 2 + 3) % 7], '#ffffff'])]]),
      [0.7, (c) => c.confetti()], [1.5, (c) => c.confetti()], [2.2, (c) => c.confetti()]],
    pose(c, k, t) {
      const a = c.a, lean = Math.sin(2 * Math.PI * a); // 좌우로 흔듦
      tilt(c.body, 0.05 * k, 0.09 * lean * k);
      c.lift(0.03 * Math.abs(Math.sin(2 * Math.PI * a)) * k);
      c.L.to(V(-0.3 - 0.07 * lean, 1.55, -0.04), [0, 0, 0.45 + 0.3 * lean]);
      c.R.to(V(0.3 - 0.07 * lean, 1.55, -0.04), [0, 0, -0.45 + 0.3 * lean]);
    } },
  t1: { len: 3, hands: ['ball', 'point'], // 쉿 포즈 + T1 깃발 (사용자 12/3)
    sfx: [[0.25, 'shh'], [0.8, 'roar'], ...[0.5, 1.1, 1.7].flatMap((s) => [[s, 'launch'], [s + 0.42, 'firework']])],
    build: (c) => {
      let flag = null;
      flag = makeFlag({ w: 1.7, h: 0.95, poleH: 2.55, draw(g, W, H) {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
        const img = loadImg(t1LogoUrl, () => flag?.redraw());
        if (img.complete && img.naturalWidth) { const w = W * 0.78, h = w * img.naturalHeight / img.naturalWidth; g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); }
      } });
      flag.group.position.set(0.85, 0, 0.6); c.add(flag.group);
      return { flag };
    },
    fx: [[0.5, -0.9, 2.5], [1.1, 0.9, 2.75], [1.7, 0, 2.95]].flatMap(([s, x, y]) => [
      [s, (c) => c.rocket(x, 1.3, ['#ff3b5c'])], [s + 0.42, (c) => c.firework(x, y, 1.3, ['#e2012d', '#ffffff', '#ffd34d'])]]),
    pose(c, k, t) {
      const a = c.a, P = c.p;
      const rise = easeOutBack(clamp01(a / 0.7)); // 깃발이 바닥에서 쑥
      P.flag.group.position.y = -2.9 * (1 - rise); P.flag.group.visible = k > 0.02; P.flag.group.scale.setScalar(Math.max(0.001, clamp01(k * 1.5)));
      P.flag.tick(t, 0.6 + 0.4 * rise);
      tilt(c.body, -0.06 * k, 0.03 * k);
      c.look(0.12 * k, 0.05 * k, -0.08 * k); // 고개 살짝 숙이고 비스듬히
      c.R.to(V(0.007, 1.0 + Math.sin(t * 2) * 0.004, -0.21)); // 손가락을 입 앞에 세워 '쉿'
      c.L.rest();
    } },

  // ─── 전설 ⓑ (1-3단계, 엑셀 20~23번)
  charge: { len: 3, hands: ['ball', 'ball'], sfx: [[0, 'charge'], [1, 'boom']],
    build: (c) => ({ aura: c.add(makeAura('#9fe8ff')), aura2: c.add(makeAura('#fff27a', 5, 4)), glow: c.add(floorGlow('#6fd6ff', 1.0)), ring: c.add(floorRing('#9fe8ff')),
      orb: c.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex('glow'), color: '#bff4ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))) }),
    fx: [[1, (c) => {
      c.emit([0, 0.85, -0.2], { tex: 'glow', n: 1, color: '#ffffff', size: 0.6, grow: 4, life: 0.35, add: true, spread: 0 }); // 펑 섬광
      c.emit([0, 0.85, 0], { tex: 'star4', n: 22, color: ['#9fe8ff', '#fff27a', '#ffffff'], size: 0.08, life: 0.8, speed: 3, up: 0.3, g: 0, drag: 2.5, add: true, spin: 5, spread: 0.1 });
      c.emit([0, 0.1, 0], { tex: 'puff', n: 10, color: '#dff6ff', size: 0.15, grow: 2.4, life: 0.7, speed: 2.2, up: 0.1, drag: 3, alpha: 0.5, spread: 0.2 });
    }], ...Array.from({ length: 10 }, (_, i) => [1.1 + i * 0.19, (c) => c.emit([0, 0.4 + c.lifted, 0], { tex: 'dot', n: 3, color: ['#9fe8ff', '#fff27a'], size: 0.04, life: 0.7, speed: 0.5, up: 1.2, add: true, spread: 0.3 })])],
    pose(c, k, t) {
      const a = c.a, P = c.p;
      const hold = ramp(a, 0, 0.3) * (1 - ramp(a, 0.95, 0.08)); // 0~1 웅크리고 떨림
      const boom = a >= 1 ? Math.exp(-(a - 1) * 10) : 0;
      const fl = ramp(a, 1.0, 0.7); // 1~3 둥실
      const shake = Math.sin(t * 70) * 0.012 * hold * (0.4 + a);
      tilt(c.body, (-0.18 * hold + 0.08 * fl) * k, shake * 2 * k);
      c.lifted = (0.4 * fl + Math.sin(t * 3) * 0.04 * fl) * k;
      c.lift(c.lifted - 0.08 * hold * k + 0.1 * boom * k);
      c.body.position.x += shake * k;
      c.body.scale.y *= 1 - 0.1 * hold * k; c.body.scale.x *= 1 + 0.05 * hold * k;
      const sp = 0.06 + 0.22 * boom + 0.08 * fl; // 펑 하면 손이 벌어졌다 다시 가슴 앞
      c.L.to(V(-sp, 0.82, -0.24), [0, 0, 0.3]); c.R.to(V(sp, 0.82, -0.24), [0, 0, -0.3]);
      c.look(0, 0, (-0.15 * hold + 0.1 * fl) * k);
      // 손 사이 기 덩어리 · 번개 오라 · 바닥 빛
      P.orb.position.set(0, 0.84 + c.lifted - 0.08 * hold * k, -0.26); P.orb.scale.setScalar((0.12 + 0.2 * clamp01(a) + 0.03 * Math.sin(t * 20)) * (1 - 0.6 * fl) * k); P.orb.material.opacity = k;
      const power = (0.35 * clamp01(a) + 0.65 * (a >= 1 ? 1 : 0)) * k;
      for (const au of [P.aura, P.aura2]) { au.userData.tick(t, power); au.position.y = c.lifted; }
      P.glow.material.opacity = (0.25 * clamp01(a) + 0.5 * (a >= 1 ? 1 : 0) + 0.15 * Math.sin(t * 9)) * k;
      const q = clamp01((a - 1) / 0.6); P.ring.visible = q > 0 && q < 1; P.ring.scale.setScalar(0.3 + 3 * q); P.ring.material.opacity = (1 - q) * k;
    } },
  mvp: { len: 3, hands: ['ball', 'open'], sfx: [[0, 'rumble'], [1, 'crowdClap'], [2, 'crowdClap']],
    build: (c) => {
      const flag = makeFlag({ w: 1.2, h: 0.72, poleH: 2.3, draw(g, W, H) {
        const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b3a67'); gr.addColorStop(1, '#1a2448'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.strokeStyle = '#f5c542'; g.lineWidth = 22; g.strokeRect(24, 24, W - 48, H - 48);
        g.font = `bold ${Math.round(H * 0.55)}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 16; g.strokeStyle = '#6b3a00'; g.strokeText('MVP', W / 2, H * 0.54); g.fillStyle = '#ffd34d'; g.fillText('MVP', W / 2, H * 0.54);
      } });
      flag.group.position.set(0.8, 0, 0.5); c.add(flag.group);
      return { podium: c.add(makePodium()), flag };
    },
    fx: [[1, (c) => c.emit([0, 1.8, 0], { tex: 'star4', n: 14, color: GOLD, size: 0.08, life: 1.0, speed: 1.4, up: 0.4, g: 0.8, drag: 2, add: true, spin: 4, spread: 0.3 })]],
    pose(c, k, t) {
      const a = c.a, P = c.p;
      const rise = sm(a / 1.0); // 0~1 단상이 솟음
      P.podium.position.y = -0.45 * (1 - rise * k); P.podium.visible = k > 0.02;
      P.flag.group.position.y = -2.4 * (1 - easeOutBack(clamp01((a - 0.3) / 0.7)) * k); P.flag.group.visible = k > 0.02; P.flag.tick(t, 0.8);
      const shake = a < 1 ? Math.sin(t * 50) * 0.004 * (1 - rise) : 0;
      tilt(c.body, 0.04 * k, shake * k);
      c.lift(0.45 * rise * k);
      const wave = ramp(a, 1, 0.3); // 1~3 손 흔들기
      c.R.to(c.R.from.clone().lerp(V(0.27, 1.2, -0.1), wave), [0, 0, (-0.15 + Math.sin(t * 9) * 0.4) * wave]);
      c.L.rest();
    } },
  disco: { len: 3, hands: ['ball', 'point'], sfx: [[0, 'disco']],
    build: (c) => {
      const ball = c.add(makeMirrorBall()); ball.position.y = 2.05;
      const COLS = ['#ff4fd8', '#3ee0ff', '#ffe14d', '#9b6bff'];
      const spots = COLS.map((col) => c.add(floorGlow(col, 0.42)));
      return { ball, spots, COLS };
    },
    fx: Array.from({ length: 12 }, (_, i) => [i * 0.25, (c) => c.emit([0, 2.05, 0], { tex: 'star4', n: 2, color: ['#ffffff', '#bff4ff', '#ffd6f5'], size: 0.06, life: 0.5, speed: 1.2, up: -0.3, add: true, spin: 3, spread: 0.15 })]),
    pose(c, k, t) {
      const a = c.a, P = c.p, ph = 2 * Math.PI * a / 0.5; // 0.5초 박자
      const hip = Math.sin(ph / 2); // 엉덩이 좌우
      tilt(c.body, 0.04 * k, -0.11 * hip * k);
      c.body.position.x += 0.07 * hip * k; // 아래(엉덩이)는 반대로
      c.lift(0.03 * Math.abs(Math.sin(ph / 2)) * k);
      const pump = Math.max(0, Math.sin(ph)) * 0.04; // 박자마다 손가락을 쿡쿡
      c.R.to(V(0.3, 1.58 + pump, -0.05), [0, 0, -0.35]);
      c.L.to(V(-0.2, 0.6, -0.06), [0, 0, 0.3]);
      c.look(-0.2 * k, 0, 0.25 * k); // 하늘(손가락) 쪽을 봄
      P.ball.userData.ball.rotation.y = t * 1.6; P.ball.visible = k > 0.02; P.ball.scale.setScalar(Math.max(0.001, clamp01(k * 1.3)));
      P.spots.forEach((s, i) => {
        const an = t * 1.3 + i * Math.PI / 2, r = 0.65 + 0.25 * Math.sin(t * 2 + i);
        s.position.set(Math.cos(an) * r, 0.02 + i * 0.001, Math.sin(an) * r);
        s.material.color.set(P.COLS[(i + Math.floor(a / 0.5)) % 4]);
        s.material.opacity = (0.6 + 0.3 * Math.sin(ph + i)) * k;
      });
    } },
  angler: { len: 3, hands: ['fist', 'fist'], sfx: [[0, 'reel'], [1.5, 'splash'], [1.9, 'roar']],
    build: (c) => {
      const rod = makeRod(); rod.root.scale.setScalar(0.7); rod.root.userData.onBody = true; c.body.add(rod.root);
      const fish = makeModel('goldball'); fish.scale.setScalar(1.3); fish.userData.onBody = true; fish.userData.keep = true; c.body.add(fish); // 낚시 모형은 그림·재질을 같이 쓰므로 안 버림
      const line = c.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(0, 0, 0), V(0, 0, 0)]), new THREE.LineBasicMaterial({ color: '#f4f4f4' })));
      return { rod, rodRoot: rod.root, fish, line };
    },
    fx: [[1.5, (c) => {
      c.emit([0, 0.05, -2.4], { tex: 'drop', n: 26, color: ['#8fdcff', '#c9f0ff', '#5cc4f5'], size: 0.06, life: 0.9, speed: 1.6, up: 2.6, g: 7, spread: 0.2 }); // 물보라
      c.emit([0, 0.05, -2.4], { tex: 'ring', n: 1, color: '#ffffff', size: 0.3, grow: 5, life: 0.6, add: true, spread: 0 });
    }], [1.9, (c) => c.emit([0, 1.75, 0], { tex: 'star4', n: 16, color: GOLD, size: 0.09, life: 1.0, speed: 1.5, up: 0.4, g: 0.6, drag: 2, add: true, spin: 4, spread: 0.4 })]],
    pose(c, k, t) {
      const a = c.a, P = c.p;
      const fight = 1 - ramp(a, 1.45, 0.1); // 0~1.5 버팀
      const yank = ramp(a, 1.45, 0.15) * (1 - ramp(a, 1.75, 0.2)); // 1.5 확 당김
      const show = ramp(a, 1.7, 0.3); // 물고기를 머리 위로
      const bob = Math.sin(t * 17) * fight;
      tilt(c.body, (0.17 * fight + 0.25 * yank - 0.05 * show) * k, 0.03 * bob * k); // 뒤로 10° 젖힘 → 확 당김
      c.lift((0.015 * Math.abs(bob) + 0.06 * Math.max(0, Math.sin(Math.PI * clamp01((a - 1.9) / 0.4)))) * k);
      // 낚싯대: 가슴 앞에서 앞으로 40° → 당길 때 거의 세움 → 사라짐
      const pitch = -(Math.PI / 2 - 0.7) * (1 - yank) - 0.15 * yank;
      P.rod.pose(pitch, (0.75 + 0.15 * bob) * fight + 0.3 * yank, 0.4 * Math.sin(t * 6) * fight, bob);
      const root = V(0.02, 0.72, -0.2);
      P.rodRoot.position.copy(root); P.rodRoot.visible = k > 0.02 && show < 0.6; P.rodRoot.scale.setScalar(0.7 * Math.max(0.001, (1 - show) * clamp01(k * 1.5)));
      const dir = V(0, Math.cos(pitch), Math.sin(pitch));
      // 물고기: 1.5에 앞 물에서 튀어나와 1.9에 머리 위로
      const fp = clamp01((a - 1.5) / 0.4), from = c.at(0, 0.1, -2.4), top = V(0, 1.78, -0.04);
      const fpos = from.clone().lerp(top, fp); fpos.y += Math.sin(Math.PI * fp) * 0.9;
      P.fish.visible = a >= 1.5 && k > 0.02; P.fish.position.copy(fpos);
      P.fish.rotation.set(0, 0, (1 - fp) * 1.2 + Math.sin(t * 14) * 0.08 * show); P.fish.userData.anim?.(t); // 낚시 모형 그대로 꼬리·지느러미 움직임
      // 손: 낚싯대 손잡이 → 물고기 몸 양옆
      const gL = root.clone().addScaledVector(dir, 0.05), gR = root.clone().addScaledVector(dir, 0.3);
      c.L.to(gL.lerp(fpos.clone().add(V(-0.38, -0.16, -0.06)), show), [0, 0, 0.4 * show]);
      c.R.to(gR.lerp(fpos.clone().add(V(0.38, -0.16, -0.06)), show), [0, 0, -0.4 * show]);
      c.look(0, 0, (-0.05 * fight + 0.25 * show) * k);
      // 낚싯줄: 대 끝 → 앞 물 (당기면 물고기 입)
      P.line.visible = k > 0.02 && a < 1.75;
      if (P.line.visible) {
        c.char.group.updateMatrixWorld(true);
        const tip = c.char.group.worldToLocal(P.rod.tip.getWorldPosition(new THREE.Vector3()));
        const end = a < 1.5 ? V(0, 0.02, -2.4) : c.char.group.worldToLocal(P.fish.localToWorld(V(0.5, 0, 0)));
        P.line.geometry.setFromPoints([tip, end]);
      }
    } },

  /* ═════════════ 🎄 크리스마스 한정 감정표현 3종 ═════════════ */
  // 26 선물 내밀기 (일반): 두 손으로 빨간 선물 상자를 앞으로 쏙 내밀며 살짝 인사
  xmas_gift: { hands: ['open', 'open'],
    build: (c) => {
      const box = new THREE.Group();
      const red = new THREE.MeshLambertMaterial({ color: '#d62828', flatShading: true });
      const grn = new THREE.MeshLambertMaterial({ color: '#2b7d42', flatShading: true });
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.2, 0.22), red); b.castShadow = true; box.add(b);
      box.add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.21, 0.23), grn));
      box.add(new THREE.Mesh(new THREE.BoxGeometry(0.23, 0.21, 0.05), grn));
      for (const s of [-1, 1]) {
        const lp = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 6, 10), grn);
        lp.position.set(s * 0.045, 0.13, 0); lp.rotation.z = -s * 0.4; box.add(lp);
      }
      box.userData.onBody = true;
      c.body.add(box);
      return { box };
    },
    pose(c, k, t) {
      const bob = Math.sin(t * 3.5) * 0.015;
      tilt(c.body, -0.14 * k, 0);
      c.L.to(V(-0.14, 0.84 + bob, -0.34), [0.3, 0.2, 0.2]);
      c.R.to(V(0.14, 0.84 + bob, -0.34), [0.3, -0.2, -0.2]);
      c.look(0, 0, -0.06 * k);
      const { box } = c.p;
      box.visible = k > 0.05;
      box.position.set(0, 0.86 + bob, -0.35);
      box.scale.setScalar(Math.max(0.001, easeOutBack(clamp01(k))));
      box.rotation.y = Math.sin(t * 2.4) * 0.14;
    } },

  // 🎬 소원 달기 컷씬 전용 (상점·목록에 없음, xmas/wishCut.js): 두 손을 머리 위로 — 오너먼트를 들어 올림 (오너먼트는 컷씬이 손 사이에 띄움)
  xmas_wish: { len: 1.5, hands: ['open', 'open'],
    pose(c, k, t) {
      tilt(c.body, 0.1 * k, 0);
      const bob = Math.sin(t * 4) * 0.01 * k;
      c.L.to(V(-0.1, 1.46 + bob, -0.1), [0, 0, 0.5]);
      c.R.to(V(0.1, 1.46 + bob, -0.1), [0, 0, -0.5]);
      c.look(0, 0, 0.22 * k); // 위를 올려다봄
    } },

  // 27 눈사람 만들기 (고급): 앞에서 눈을 뭉쳐 미니 눈사람을 2단으로 짠! 완성
  xmas_snowman: { len: 3, hands: ['open', 'open'], sfx: [[0.4, 'whirl'], [1.7, 'tada']],
    build: (c) => {
      const snow = new THREE.MeshLambertMaterial({ color: '#f4f8ff', flatShading: true });
      const coal = new THREE.MeshLambertMaterial({ color: '#222428', flatShading: true });
      const red = new THREE.MeshLambertMaterial({ color: '#d62828', flatShading: true });
      const bot = c.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), snow));
      bot.position.set(0, 0.2, -0.58); bot.castShadow = true;
      const head = c.add(new THREE.Group());
      head.position.set(0, 0.5, -0.58);
      const hb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 1), snow); hb.castShadow = true; head.add(hb);
      for (const s of [-1, 1]) {
        const e = new THREE.Mesh(new THREE.IcosahedronGeometry(0.02, 0), coal);
        e.position.set(s * 0.05, 0.03, 0.13); head.add(e);
      }
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.08, 6), new THREE.MeshLambertMaterial({ color: '#f28c28', flatShading: true }));
      nose.rotation.x = Math.PI / 2; nose.position.set(0, 0, 0.17); head.add(nose);
      const sc = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.028, 6, 12), red);
      sc.rotation.x = Math.PI / 2; sc.position.y = -0.12; head.add(sc);
      return { bot, head };
    },
    fx: [
      [0.7, (c) => c.emit([0, 0.25, -0.58], { tex: 'puff', n: 6, color: '#f2f9ff', size: 0.08, grow: 1.6, life: 0.55, speed: 0.4, up: 0.35, alpha: 0.6 })],
      [1.7, (c) => {
        c.emit([0, 0.55, -0.58], { tex: 'star4', n: 12, color: ['#ffffff', '#9be2ff', '#ffd859'], size: 0.07, life: 0.85, speed: 1.2, up: 0.6, g: 1.4, add: true, spin: 5 });
        c.emit([0, 0.4, -0.58], { tex: 'dot', n: 12, color: '#ffffff', size: 0.025, life: 0.9, speed: 0.8, up: 0.9, g: 2.2, wob: 0.25 });
      }],
    ],
    pose(c, k, t) {
      const a = c.a, P = c.p;
      const roll = 1 - ramp(a, 1.55, 0.2);
      const show = ramp(a, 1.6, 0.25);
      const s1 = easeOutBack(clamp01((a - 0.25) / 0.65));
      const s2 = easeOutBack(clamp01((a - 1.05) / 0.55));
      P.bot.visible = a > 0.25 && k > 0.02; P.bot.scale.setScalar(Math.max(0.001, s1 * k));
      P.head.visible = a > 1.05 && k > 0.02; P.head.scale.setScalar(Math.max(0.001, s2 * k));
      P.head.rotation.y = Math.sin(t * 3) * 0.2 * show;
      tilt(c.body, (-0.28 * roll + 0.06 * show) * k, Math.sin(t * 8) * 0.06 * roll * k);
      c.lift(Math.abs(Math.sin(t * 7)) * 0.1 * show * k);
      const pat = Math.sin(t * 14) * 0.04 * roll;
      c.L.to(V(-0.2 - 0.12 * show, 0.62 + pat + 0.72 * show, -0.34 + 0.2 * show), [0, 0, 0.5 * show]);
      c.R.to(V(0.2 + 0.12 * show, 0.62 - pat + 0.72 * show, -0.34 + 0.2 * show), [0, 0, -0.5 * show]);
      c.look(0, 0, (-0.22 * roll + 0.15 * show) * k);
    } },

  // 28 산타 선물 뿌리기 (전설): 빨간 선물 보따리에서 알록달록 선물 6개가 사방으로 팡팡 + MERRY X-MAS!
  xmas_santa: { len: 3.2, hands: ['open', 'open'], sfx: [[0.2, 'fanfare'], [0.7, 'launch'], [1.1, 'firework'], [1.6, 'firework']],
    build: (c) => {
      const sack = c.add(new THREE.Group());
      sack.position.set(-0.46, 0.34, 0.1);
      const red = new THREE.MeshLambertMaterial({ color: '#c8232c', flatShading: true });
      const gold = new THREE.MeshLambertMaterial({ color: '#f2c037', flatShading: true });
      const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), red);
      body.scale.set(1, 1.15, 1); body.castShadow = true; sack.add(body);
      const neck = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 6, 10), gold);
      neck.rotation.x = Math.PI / 2; neck.position.y = 0.28; sack.add(neck);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.2, 7), red);
      top.rotation.x = Math.PI; top.position.y = 0.38; sack.add(top);

      // 사방으로 튀어나가는 미니 선물 상자 6개
      const cols = ['#e03131', '#2b8a3e', '#3898e8', '#f59f00', '#ae3ec9', '#ff6b81'];
      const gifts = cols.map((col, i) => {
        const g = c.add(new THREE.Group());
        const m = new THREE.MeshLambertMaterial({ color: col, flatShading: true });
        const rib = new THREE.MeshLambertMaterial({ color: '#fff4d2', flatShading: true });
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.15), m));
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.16), rib));
        g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.035), rib));
        g.visible = false;
        const ang = (i / 6) * Math.PI * 2 + 0.3;
        return { g, ang, delay: 0.45 + i * 0.22 };
      });
      const banner = c.add(goldText('MERRY X-MAS!', 1.85));
      banner.position.set(0, 2.05, 0);
      return { sack, gifts, banner };
    },
    fx: [
      [0.7, (c) => c.emit([0, 1.35, -0.1], { tex: 'star5', n: 18, color: ['#ff4d4d', '#38b058', '#ffd859', '#ffffff'], size: 0.075, life: 1.0, speed: 1.7, up: 1.4, g: 2.6, add: true, spin: 7 })],
      [1.3, (c) => c.emit([0, 1.85, 0], { tex: 'dot', n: 28, color: ['#ffffff', '#d8f4ff'], size: 0.035, life: 1.4, speed: 1.2, up: 0.8, g: 1.0, wob: 0.35, spread: 0.8 })],
      [1.7, (c) => c.confetti(2.5, 0.1)],
    ],
    pose(c, k, t) {
      const a = c.a, P = c.p;
      P.sack.visible = k > 0.02;
      P.sack.scale.setScalar(Math.max(0.001, easeOutBack(clamp01(k * 1.4))));
      P.sack.rotation.z = Math.sin(t * 6) * 0.08;

      const hop = Math.abs(Math.sin(t * 7.5));
      tilt(c.body, 0.06 * k, Math.sin(t * 6) * 0.12 * k);
      c.lift(hop * 0.16 * k);
      const toss = Math.sin(t * 9);
      c.L.to(V(-0.34, 1.15 + toss * 0.16, -0.12), [0, 0, 0.55 + toss * 0.3]);
      c.R.to(V(0.34, 1.25 - toss * 0.16, -0.14), [0, 0, -0.55 + toss * 0.3]);
      c.look(Math.sin(t * 3) * 0.15 * k, 0, 0.14 * k);

      for (const it of P.gifts) {
        const u = clamp01((a - it.delay) / 1.15);
        it.g.visible = u > 0 && u < 1 && k > 0.05;
        if (it.g.visible) {
          const dist = 0.25 + u * 1.15;
          it.g.position.set(Math.cos(it.ang) * dist, 1.05 + Math.sin(u * Math.PI) * 1.15 - u * 0.55, Math.sin(it.ang) * dist);
          it.g.rotation.set(t * 4 + it.ang, t * 5, it.ang);
          it.g.scale.setScalar(Math.sin(u * Math.PI) * 1.15 * k);
        }
      }
      const bk = ramp(a, 0.8, 0.35);
      P.banner.visible = bk > 0.02 && k > 0.02;
      P.banner.material.opacity = bk * k;
      P.banner.position.y = 2.0 + Math.sin(t * 3) * 0.06;
    } },
};
/* ── 🎅 산타 선물 뿌리기 다시 만들기 (xmas-legend.md 9) — 하는 동안만 그리기 2번, 끝나면 0 ──
   ① 보따리·선물 10개(·B: 산타 모자)를 처음부터 한 모양으로 합침 → 1번. 선물이 날아가 바닥에 통통 튀는 움직임은 그래픽 카드가 계산(uA = 동작 시각)
   ② 별 터짐·눈가루·선물 사라지는 반짝·MERRY X-MAS! 글자(금빛 훑기)·(B: 루돌프 썰매 + 빛 꼬리)를 판 하나로 한 번에 → 1번
   (예전 효과 풀은 입자 하나가 그리기 1번이라 하는 동안 +40~87 → 같은 모양 입자를 한 번에 그리는 판으로 바꿈)
   매 프레임 새 물체 0 · 그림자 끔 · 끝나면 clear()가 치움 */
const SANTA_N = 10;
const SANTA_SACK = [-0.46, 0.34, 0.1];
const SANTA_GIFT = [['#e03131', '#ffe08a'], ['#2b8a3e', '#ffffff'], ['#3898e8', '#ffe08a'], ['#f59f00', '#e03131'], ['#ae3ec9', '#ffffff'],
  ['#ff6b81', '#ffffff'], ['#ffffff', '#e03131'], ['#12b886', '#ffe08a'], ['#c8232c', '#ffffff'], ['#4263eb', '#ffd43b']];
const santaHash = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// 착지 자리: 캐릭터 둘레에 고르게 (앞쪽 -z가 조금 더 많이 보이게)
const santaLand = (i) => { const a = (i / SANTA_N) * Math.PI * 2 + 0.3 + (santaHash(i) - 0.5) * 0.4, d = 0.7 + santaHash(i + 9) * 0.55; return [Math.cos(a) * d, 0, Math.sin(a) * d]; };
let santaAtlas = null; // 위 반 = MERRY X-MAS! 금빛 글자 · 아래 반 = 루돌프 썰매 실루엣 (한 번 그려 계속 씀)
function santaTex() {
  if (santaAtlas) return santaAtlas;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
  const g = cv.getContext('2d');
  drawGold(g, 'MERRY X-MAS!', 128);
  // 썰매 + 사슴 2마리 (왼쪽을 보고 달림), 금빛 실루엣 + 빛 번짐
  g.save(); g.translate(0, 256);
  g.shadowColor = 'rgba(255,214,90,0.95)'; g.shadowBlur = 18; g.fillStyle = '#ffe9a8'; g.strokeStyle = '#ffe9a8'; g.lineCap = 'round'; g.lineJoin = 'round';
  const deer = (x, y) => {
    g.beginPath(); g.ellipse(x, y, 62, 24, -0.08, 0, Math.PI * 2); g.fill(); // 몸
    g.lineWidth = 11; g.beginPath(); g.moveTo(x - 48, y - 8); g.lineTo(x - 70, y - 44); g.stroke(); // 목
    g.beginPath(); g.ellipse(x - 80, y - 50, 20, 12, 0.3, 0, Math.PI * 2); g.fill(); // 머리
    g.lineWidth = 6; g.beginPath(); g.moveTo(x - 74, y - 60); g.lineTo(x - 62, y - 92); g.lineTo(x - 48, y - 98); g.moveTo(x - 64, y - 84); g.lineTo(x - 78, y - 100); g.stroke(); // 뿔
    g.lineWidth = 8; for (const [a, b] of [[-40, -70], [-26, -10], [30, 60], [44, 10]]) { g.beginPath(); g.moveTo(x + a, y + 14); g.lineTo(x + a + (b < 0 ? -30 : 26), y + 58); g.stroke(); } // 다리 (뛰는 모양)
  };
  deer(250, 128); deer(430, 120);
  g.lineWidth = 4; g.beginPath(); g.moveTo(480, 118); g.lineTo(600, 150); g.moveTo(300, 124); g.lineTo(600, 150); g.stroke(); // 고삐
  g.beginPath(); g.moveTo(600, 110); g.lineTo(820, 110); g.quadraticCurveTo(860, 110, 860, 70); g.lineTo(900, 70); g.lineTo(880, 190); g.lineTo(640, 190); g.quadraticCurveTo(600, 190, 600, 150); g.closePath(); g.fill(); // 썰매
  g.lineWidth = 9; g.beginPath(); g.moveTo(580, 214); g.lineTo(890, 214); g.quadraticCurveTo(930, 214, 930, 190); g.stroke(); // 썰매 날
  g.beginPath(); g.arc(760, 82, 34, 0, Math.PI * 2); g.fill(); // 산타
  g.beginPath(); g.ellipse(820, 70, 46, 40, 0, 0, Math.PI * 2); g.fill(); // 선물 보따리
  g.restore();
  santaAtlas = shared(new THREE.CanvasTexture(cv)); santaAtlas.colorSpace = THREE.SRGBColorSpace;
  return santaAtlas;
}
// ① 한 덩어리: aG = 선물 번호(0~9) · -1 보따리 · -2 산타 모자(B)
function santaSolid(hat) {
  const parts = [];
  const push = (geo, col, gid, land = [0, 0, 0], h = 0, m = null) => {
    let g2 = geo.clone(); if (m) g2.applyMatrix4(m);
    for (const n of Object.keys(g2.attributes)) if (n !== 'position') g2.deleteAttribute(n);
    g2 = g2.index ? g2.toNonIndexed() : g2;
    const n = g2.attributes.position.count, c = new THREE.Color(col);
    g2.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, k) => [c.r, c.g, c.b][k % 3]), 3));
    g2.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(n).fill(gid), 1));
    g2.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, k) => land[k % 3]), 3));
    g2.setAttribute('aH', new THREE.BufferAttribute(new Float32Array(n).fill(h), 1));
    parts.push(g2);
  };
  const M = (x, y, z, rx = 0, ry = 0, rz = 0, s = [1, 1, 1]) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(...s));
  // 보따리 (바닥 기준)
  push(new THREE.IcosahedronGeometry(0.32, 1), '#c8232c', -1, undefined, 0, M(0, 0, 0, 0, 0, 0, [1, 1.15, 1]));
  push(new THREE.TorusGeometry(0.14, 0.03, 6, 10), '#f2c037', -1, undefined, 0, M(0, 0.28, 0, Math.PI / 2));
  push(new THREE.ConeGeometry(0.18, 0.2, 7), '#c8232c', -1, undefined, 0, M(0, 0.38, 0, Math.PI));
  // 선물 10개: 상자 + 리본 두 줄 + 매듭 고리 2개 (가운데 = 0)
  const box = new THREE.BoxGeometry(0.14, 0.14, 0.14), rib = new THREE.BoxGeometry(0.03, 0.146, 0.146), loop = new THREE.TorusGeometry(0.026, 0.009, 5, 10);
  for (let i = 0; i < SANTA_N; i++) {
    const [bc, rc] = SANTA_GIFT[i], L = santaLand(i), h = santaHash(i + 3);
    push(box, bc, i, L, h);
    push(rib, rc, i, L, h);
    push(rib, rc, i, L, h, M(0, 0, 0, 0, Math.PI / 2));
    for (const d of [-1, 1]) push(loop, rc, i, L, h, M(d * 0.022, 0.09, 0, 0, 0, d * 0.7));
  }
  if (hat) { // 산타 모자 (머리 기준, 살짝 뒤로 꺾인 고깔 + 흰 털 테 + 방울)
    push(new THREE.ConeGeometry(0.135, 0.26, 10), '#d62828', -2, undefined, 0, M(0, 0.2, 0.03, -0.35));
    push(new THREE.TorusGeometry(0.14, 0.035, 6, 14), '#ffffff', -2, undefined, 0, M(0, 0.1, 0, Math.PI / 2 - 0.12));
    push(new THREE.IcosahedronGeometry(0.04, 1), '#ffffff', -2, undefined, 0, M(0, 0.31, 0.12));
  }
  const geo = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose()); box.dispose(); rib.dispose(); loop.dispose();
  return geo;
}
const SANTA_SOLID_VS = `
attribute float aG; attribute vec3 aL; attribute float aH;
uniform float uA, uT, uK, uHat, uSackR; uniform vec3 uSackS, uSack0; uniform mat4 uHead;
mat3 rotAx(vec3 a, float t) { float c = cos(t), s = sin(t), k = 1.0 - c; return mat3(c + a.x*a.x*k, a.y*a.x*k + a.z*s, a.z*a.x*k - a.y*s, a.x*a.y*k - a.z*s, c + a.y*a.y*k, a.z*a.y*k + a.x*s, a.x*a.z*k + a.y*s, a.y*a.z*k - a.x*s, c + a.z*a.z*k); }
`;
const SANTA_SOLID_BV = `
vec3 transformed = vec3(position);
if (aG < -1.5) transformed = (uHead * vec4(position * uHat, 1.0)).xyz;
else if (aG < -0.5) transformed = rotAx(vec3(0.0, 0.0, 1.0), uSackR) * (position * uSackS) + uSack0;
else {
  float u = uA - (0.62 + aG * 0.09), F = 0.55, s = 0.0, f = 1.0;
  vec3 st = uSack0 + vec3(0.0, 0.45, 0.0), p = st;
  if (u > 0.0) {
    if (u < F) { f = u / F; p = mix(st, aL, f); p.y = mix(st.y, 0.07, f) + sin(3.14159 * f) * (0.75 + 0.35 * aH); s = smoothstep(0.0, 0.1, u); }
    else { float v = u - F, b1 = 0.3 + 0.1 * aH; p = aL; p.y = 0.07;
      if (v < b1) p.y += (0.16 + 0.08 * aH) * sin(3.14159 * v / b1); else if (v < b1 + 0.2) p.y += 0.06 * sin(3.14159 * (v - b1) / 0.2);
      s = 1.0; }
    float tv = 2.45 + aG * 0.06; s *= 1.0 - smoothstep(tv, tv + 0.18, uA) * 1.0; s *= 1.0 + 0.35 * smoothstep(tv - 0.12, tv, uA) * (1.0 - step(tv, uA)); // 사라지기 직전 살짝 부풂
  }
  mat3 R = rotAx(vec3(0.0, 1.0, 0.0), aH * 6.0) * rotAx(normalize(vec3(1.0, 0.4, 0.3 + aH)), f * 12.566);
  transformed = R * (position * s * uK) + p;
}
`;
const SANTA_FX_VS = `
attribute float aK; attribute float aI; attribute vec3 aP;
uniform float uA, uT, uK, uSleigh; uniform vec3 uSack0;
varying vec2 vUv; varying float vA; varying vec3 vC; varying float vS; varying float vN; varying float vSw;
float h(float n) { return fract(sin(n * 127.1 + 311.7) * 43758.5453); }
float fade(float k) { return k < 0.12 ? k / 0.12 : 1.0 - (k - 0.12) / 0.88; }
vec3 pal(float i) { float m = mod(i, 4.0); return m < 0.5 ? vec3(1.0, 0.3, 0.3) : m < 1.5 ? vec3(0.22, 0.69, 0.35) : m < 2.5 ? vec3(1.0, 0.85, 0.35) : vec3(1.0); }
vec3 sled(float f) { return vec3(mix(2.8, -2.8, f), 2.3 + sin(f * 3.14159) * 0.35, 0.55); }
void main() {
  vec3 p = vec3(0.0); vec2 size = vec2(0.06); float a = 0.0, rot = 0.0, shape = 0.0, n = 0.0; vec3 col = vec3(1.0); vSw = -9.0;
  if (aK < 0.5) { // 보따리가 열리며 별 터짐
    float age = uA - 0.62, life = 0.8 + 0.4 * h(aI), k = age / life, an = h(aI + 1.0) * 6.2832;
    vec3 v = vec3(cos(an) * 1.5 * (0.5 + h(aI + 2.0)), 1.2 + 1.0 * h(aI + 3.0), sin(an) * 1.5 * (0.5 + h(aI + 2.0)));
    p = uSack0 + vec3(0.0, 0.5, 0.0) + v * age + vec3(0.0, -1.3 * age * age, 0.0);
    size = vec2(0.12); a = (age >= 0.0 && k < 1.0) ? fade(k) : 0.0; col = pal(aI); shape = 2.0; n = 0.5; rot = age * 7.0 + aI;
  } else if (aK < 1.5) { // 눈가루가 머리 위에서 살랑 내림
    float age = uA - 1.25 - h(aI) * 0.4, life = 1.4 + 0.5 * h(aI + 1.0), k = age / life, an = h(aI + 2.0) * 6.2832, r = 0.2 + 0.75 * h(aI + 3.0);
    p = vec3(cos(an) * r + sin(age * 3.0 + aI) * 0.08, 2.0 + 0.2 * h(aI + 4.0) - age * 0.55, sin(an) * r);
    size = vec2(0.045); a = (age >= 0.0 && k < 1.0) ? fade(k) : 0.0; col = vec3(0.92, 0.97, 1.0); shape = 0.0; n = 0.8;
  } else if (aK < 2.5) { // 선물이 반짝 사라짐 (선물 자리에서)
    float age = uA - (2.45 + aI * 0.06 + 0.1), k = age / 0.5;
    p = aP + vec3(0.0, 0.1, 0.0); size = vec2(0.08 + 0.18 * k); a = (age >= 0.0 && k < 1.0) ? 1.0 - k : 0.0; col = mix(vec3(1.0, 0.88, 0.4), vec3(1.0), 0.4); shape = 1.0; rot = k * 1.5;
  } else if (aK < 3.5) { // MERRY X-MAS! (금빛이 왼쪽 → 오른쪽으로 훑음)
    float bk = smoothstep(0.0, 1.0, clamp((uA - 0.8) / 0.35, 0.0, 1.0));
    p = vec3(0.0, 2.0 + sin(uT * 3.0) * 0.06, 0.0); size = vec2(1.85, 0.4625); a = bk; shape = 3.0; n = 1.0;
    float sw = (uA - 1.1) / 0.9; vSw = (sw > 0.0 && sw < 2.0) ? fract(sw) * 1.5 - 0.25 : -9.0;
  } else if (aK < 4.5) { // B: 루돌프 썰매가 머리 위로 휙
    float f = (uA - 1.95) / 1.15;
    p = sled(f); size = vec2(1.5, 0.375); a = uSleigh * ((f > 0.0 && f < 1.0) ? min(1.0, min(f, 1.0 - f) * 8.0) : 0.0); shape = 4.0; n = 1.0;
  } else { // B: 썰매 빛 꼬리 (뒤따르는 반짝이)
    float f = (uA - 1.95) / 1.15 - 0.02 - aI * 0.028;
    p = sled(clamp(f, 0.0, 1.0)) + vec3(0.6, -0.08 + sin(aI * 1.7 + uT * 9.0) * 0.03, 0.0);
    size = vec2(0.1 * (1.0 - aI / 18.0)); a = uSleigh * ((f > 0.0 && f < 1.0) ? (1.0 - aI / 16.0) * (0.6 + 0.4 * sin(uT * 20.0 + aI)) : 0.0);
    col = mod(aI, 3.0) < 1.0 ? vec3(1.0) : vec3(1.0, 0.85, 0.4); shape = 1.0; rot = aI;
  }
  a *= uK; vUv = position.xy + 0.5; vA = a; vC = col; vS = shape; vN = n;
  if (a <= 0.002) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 mv = modelViewMatrix * vec4(p, 1.0); float c = cos(rot), sn = sin(rot);
  mv.xy += mat2(c, sn, -sn, c) * (position.xy * size) * length(modelMatrix[0].xyz);
  gl_Position = projectionMatrix * mv;
}`;
const SANTA_FX_FS = `
uniform sampler2D uMap; varying vec2 vUv; varying float vA; varying vec3 vC; varying float vS; varying float vN; varying float vSw;
void main() {
  vec2 q = vUv * 2.0 - 1.0; float r = length(q), f = 0.0; vec3 col = vC;
  if (vS < 0.5) f = exp(-r * r * 6.0);
  else if (vS < 1.5) { vec2 aq = abs(q); f = exp(-r * r * 30.0) + max(0.0, 1.0 - aq.x * 10.0) * max(0.0, 1.0 - aq.y) + max(0.0, 1.0 - aq.y * 10.0) * max(0.0, 1.0 - aq.x); f *= 1.0 - smoothstep(0.85, 1.0, r); }
  else if (vS < 2.5) { float an = atan(q.y, q.x) + 1.5708, k = abs(mod(an, 1.2566) - 0.6283) / 0.6283; f = 1.0 - smoothstep(-0.04, 0.04, r - mix(0.85, 0.38, k)); }
  else { vec4 t = texture2D(uMap, vec2(vUv.x, vS < 3.5 ? 0.5 + vUv.y * 0.5 : vUv.y * 0.5)); col = t.rgb; f = t.a;
    float band = 1.0 - smoothstep(0.0, 0.07, abs(vUv.x - vSw - (vUv.y - 0.5) * 0.25)); col += vec3(1.0, 0.95, 0.7) * band * 0.9 * step(0.35, t.a); }
  float A = clamp(f, 0.0, 1.0) * vA;
  gl_FragColor = vec4(col * A, A * vN);
}`;
function santaBuild(c, sleigh) {
  const U = { uA: { value: 0 }, uT: { value: 0 }, uK: { value: 0 }, uHat: { value: 0 }, uSackR: { value: 0 }, uSleigh: { value: sleigh ? 1 : 0 },
    uSackS: { value: V(0, 0, 0) }, uSack0: { value: V(...SANTA_SACK) }, uHead: { value: new THREE.Matrix4() } };
  const sm = new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, flatShading: true });
  sm.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = SANTA_SOLID_VS + sh.vertexShader.replace('#include <begin_vertex>', SANTA_SOLID_BV);
  };
  sm.customProgramCacheKey = () => 'xmas-santa-solid';
  const solid = c.add(new THREE.Mesh(santaSolid(sleigh), sm));
  solid.frustumCulled = false; // 모양은 그래픽 카드가 옮김
  const list = [];
  for (let i = 0; i < 20; i++) list.push([0, i, [0, 0, 0]]);
  for (let i = 0; i < 24; i++) list.push([1, i, [0, 0, 0]]);
  for (let i = 0; i < SANTA_N; i++) list.push([2, i, santaLand(i)]);
  list.push([3, 0, [0, 0, 0]]);
  if (sleigh) { list.push([4, 0, [0, 0, 0]]); for (let i = 0; i < 16; i++) list.push([5, i, [0, 0, 0]]); }
  const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1);
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  geo.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(list.map((l) => l[0])), 1));
  geo.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(list.map((l) => l[1])), 1));
  geo.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l[2])), 3));
  geo.instanceCount = list.length;
  const fm = new THREE.ShaderMaterial({ vertexShader: SANTA_FX_VS, fragmentShader: SANTA_FX_FS, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, uMap: { value: santaTex() } } });
  const fxm = c.add(new THREE.Mesh(geo, fm));
  fxm.frustumCulled = false; fxm.renderOrder = 7;
  return { U, hat: sleigh, solid, fxm };
}
const santaInv = new THREE.Matrix4();
function santaPose(c, k, t) {
  const a = c.a, P = c.p, U = P.U;
  U.uA.value = a; U.uT.value = t; U.uK.value = Math.max(0, k);
  P.solid.visible = P.fxm.visible = k > 0.15; // 준비·돌아오기 끝(손·탁구채가 바뀌는 순간)엔 아예 안 그림
  // 보따리: 쑥 나타나 흔들 → 0.62초에 '팡'(납작했다 부풂)
  const s0 = easeOutBack(clamp01(k * 1.4)), pop = Math.sin(clamp01((a - 0.5) / 0.3) * Math.PI);
  U.uSackS.value.set(s0 * (1 + 0.12 * pop), s0 * (1 - 0.15 * pop), s0 * (1 + 0.12 * pop));
  U.uSackR.value = Math.sin(t * 6) * 0.08;
  const hop = Math.abs(Math.sin(t * 7.5));
  tilt(c.body, 0.06 * k, Math.sin(t * 6) * 0.12 * k);
  c.lift(hop * 0.16 * k);
  const toss = Math.sin(t * 9);
  c.L.to(V(-0.34, 1.15 + toss * 0.16, -0.12), [0, 0, 0.55 + toss * 0.3]);
  c.R.to(V(0.34, 1.25 - toss * 0.16, -0.14), [0, 0, -0.55 + toss * 0.3]);
  c.look(Math.sin(t * 3) * 0.15 * k, 0, 0.14 * k);
  if (P.hat) { // B: 산타 모자 (원래 모자가 있으면 그 위로)
    U.uHat.value = easeOutBack(clamp01((a - 0.1) / 0.35)) * clamp01(k);
    c.char.group.updateMatrixWorld(true);
    const hatOn = c.char.parts?.().hat;
    santaInv.copy(P.solid.parent.matrixWorld).invert();
    U.uHead.value.multiplyMatrices(santaInv, c.char.hatAt.matrixWorld);
    if (hatOn) U.uHead.value.multiply(new THREE.Matrix4().makeTranslation(0, 0.1, 0));
  }
}
const santaDef = (sleigh) => ({ len: 3.2, hands: ['open', 'open'], oneHand: true,
  sfx: [[0.2, 'fanfare'], [0.62, 'launch'], [1.0, 'firework'], [1.5, 'firework'], ...(sleigh ? [[1.95, 'whirl']] : [])],
  build: (c) => santaBuild(c, sleigh), pose: santaPose });
EMOTES.xmas_santa_a = santaDef(false); // 시안 (사용자 고르기 전)
EMOTES.xmas_santa_b = santaDef(true);
// 이름·번호·이모지·등급은 아이템 목록(items.js EMOTE_LIST) 한 곳에서
for (const e of EMOTE_LIST) Object.assign(EMOTES[e.key], { no: e.no, name: e.name, emo: e.emo, grade: e.grade });
export const EMOTE_IDS = EMOTE_LIST.map((e) => e.key).filter((k) => EMOTES[k]); // 시안 순서 = 목록 순서

// ── 시간표 (대원칙 3장: 준비 → 맞는 순간 잠깐 멈춤 → 돌아오기)
// 준비 0.25초(살짝 움츠림) → 포즈로 0.35초(살짝 넘쳤다 돌아옴) → 유지 → 돌아오기 0.4초
export const TIME = { ready: 0.25, go: 0.35, back: 0.4 };
// age = 시작부터 지난 초, hold = 유지 시간(일반은 원하는 만큼, 고급은 len으로 정해짐)
// 돌려줌 { k(0~1, 넘칠 수 있음), dip(준비 움츠림 0~1), a(동작 시작부터 지난 초, 0~len), done }
export function emoteCurve(id, age, hold) {
  const def = EMOTES[id], go = def.go ?? TIME.go, { ready, back } = TIME;
  if (def.len) hold = def.len - go; // 고급: 준비 → len초 동작(처음 go초에 자세로) → 돌아오기
  const a = clamp01((age - ready) / (go + hold)) * (go + hold);
  if (age < 0) return { k: 0, dip: 0, a: 0, done: false };
  if (age < ready) return { k: 0, dip: Math.sin((age / ready) * Math.PI), a: 0, done: false };
  if (age < ready + go) return { k: easeOutBack((age - ready) / go), dip: 0, a, done: false };
  if (age < ready + go + hold) return { k: 1, dip: 0, a, done: false };
  const b = (age - ready - go - hold) / back;
  return { k: 1 - easeInOut(clamp01(b)), dip: 0, a, done: b >= 1 };
}
// 동작 시각 a0 → a1 사이에 울릴 소리 이름들 (고급만, 소리는 부르는 쪽이 audio.js playEmoteSfx로)
export function emoteSfx(id, a0, a1) {
  return (EMOTES[id].sfx || []).filter(([s]) => s > a0 && s <= a1 || (a0 <= 0 && s === 0 && a1 > 0)).map(([, kind]) => kind);
}

// ── 캐릭터에 감정표현 걸기. handScale = 감정표현 동안 손 크기 배수(시안에서 비교). 돌려줌 { tick(t, k, dip), clear() }
export function playEmote(char, id, { handScale = 1, run = 2 } = {}) { // run = 달려오는 거리(m, 17 SIUUUUUU)
  const def = EMOTES[id], body = char.body, h = char.hands;
  // 팔 있는 옷(곰 인형탈·곰젤리·병아리·펭귄): 손 없이 몸 동작만 + 포즈 순간·효과음 박자마다 옷이 '짠!' 반응(char.cheerT, outfits.js) — 사용자 확정 12/4
  const own = !!h.own;
  let cheered = false, sPrev = -1;
  const cheer = () => { char.cheerT = (char.cheerT || 0) + 1; };
  char.group.updateMatrixWorld(true);
  // 시작 자리: 지금 손 자리(몸 기준)
  const L0 = h.off.parent === body ? h.off.position.clone() : V(-0.27, 0.8, -0.1);
  const R0 = body.worldToLocal(h.paddle.getWorldPosition(new THREE.Vector3()));
  const color = '#' + h.off.material.color.getHexString();
  const save = { off: h.off.visible, pad: h.paddle.visible, arm: char.arm.visible, armPos: char.arm.position.clone(), armRot: char.arm.rotation.clone(), armQ: char.arm.quaternion.clone() };
  const mk = (kinds, side, from) => {
    if (!kinds) return null;
    const gs = {};
    for (const kind of [].concat(kinds)) { const g = makeHand(kind, side, color, !!def.oneHand); body.add(g); g.position.copy(from); g.visible = false; gs[kind] = g; }
    const s = {
      g: gs[[].concat(kinds)[0]], all: Object.values(gs), from,
      to(pos, rot = [0, 0, 0]) { s.g.position.lerpVectors(from, pos, c.k); s.g.rotation.set(rot[0] * c.k, rot[1] * c.k, rot[2] * c.k); },
      rest() { s.g.position.set(from.x, from.y + Math.sin(c.t * 2.2) * 0.01, from.z); s.g.rotation.set(0, 0, 0); },
      set(kind) { const n = gs[kind]; if (n && n !== s.g) { n.userData.fingers.scale.copy(s.g.userData.fingers.scale); n.scale.copy(s.g.scale); s.g = n; } }, // 동작 중에 손 모양 바꾸기
    };
    return s;
  };
  const inv = new THREE.Matrix4();
  let zs = null; // 💤 글자 3개
  // 전설: 배경 소품·입자는 몸이 아닌 char.group 아래 props에 (몸이 돌아도 그대로)
  let props = null, fx = null, lastT = null, aPrev = -1;
  const getProps = () => { if (!props) { props = new THREE.Group(); char.group.add(props); } return props; };
  const c = {
    char, body, run, k: 0, t: 0, a: 0, dt: 0, lifted: 0, elbow: null, armW: null, bulge: null, p: null,
    add(o) { getProps().add(o); return o; },
    // 입자 하나 묶음 (fx.js의 emit 옵션 그대로: tex·n·color·size·grow·life·speed·up·g·drag·add·spin·spread·wob)
    emit(pos, o) { if (!fx) fx = createFx(getProps(), 320); fx.hit((e) => e(o), pos, 0, 1); },
    rocket(x, z, colors = GOLD) { c.emit([x, 0.3, z], { tex: 'glow', n: 1, color: colors[0], size: 0.12, life: 0.42, speed: 0, up: 5.6, spread: 0, add: true }); },
    firework(x, y, z, colors = RAINBOW) {
      c.emit([x, y, z], { tex: 'dot', n: 34, color: colors, size: 0.05, life: 1.1, speed: 2.4, up: 0.2, g: 1.3, drag: 1.7, add: true, spread: 0.02 });
      c.emit([x, y, z], { tex: 'star4', n: 8, color: '#ffffff', size: 0.09, life: 0.6, speed: 1.6, add: true, spin: 3, spread: 0.02 });
      c.emit([x, y, z], { tex: 'glow', n: 1, color: colors[0], size: 0.45, grow: 2.4, life: 0.35, add: true, alpha: 0.8, spread: 0 });
    },
    confetti(y = 2.6, z = 0.2) { c.emit([0, y, z], { tex: 'pix', n: 36, color: RAINBOW, size: 0.045, life: 2.4, speed: 0.7, up: 0.4, g: 1.1, drag: 2.4, wob: 0.5, spin: 9, spread: 1.0 }); },
    L: mk(def.hands[0], -1, L0), R: mk(def.hands[1], 1, R0),
    look(ry, rz, rx = 0) { for (const o of [char.faceAt, char.hatAt, char.accAt]) if (o) o.rotation.set(rx, ry, rz); }, // rx + = 위를 봄
    lift(y) { body.position.y += y; }, // 몸 통째로 위아래 (tilt 다음에)
    at(x, y, z) { body.updateMatrix(); return V(x, y, z).applyMatrix4(inv.copy(body.matrix).invert()); }, // 발밑(캐릭터) 기준 자리 → 몸 기준 (몸이 기울어도 바닥을 짚게)
    spin(pos, ang) { // 탁구채를 세워 앞을 보게 하고 가운데(손잡이 끝 ~ 판 끝의 가운데)가 pos에 오게 해서 바람개비처럼 ang만큼 빙글 (사용자 12/3: 세워서)
      qA.setFromAxisAngle(Z1, ang).multiply(qB.setFromAxisAngle(Y1, Math.PI)); // 반 바퀴 돌려 빨간 면이 앞
      char.arm.quaternion.slerpQuaternions(save.armQ, qA, clamp01(c.k));
      const b = V(0, 0.114, char.blade.position.z).applyQuaternion(char.arm.quaternion); // arm 안 탁구채 가운데 (setHold면 앞뒤 자리가 다름)
      char.arm.position.lerpVectors(save.armPos, V(pos.x - b.x, pos.y - b.y, pos.z - b.z), clamp01(c.k));
    },
    zzz(on, a) {
      if (!zs) zs = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zTexture(), transparent: true, depthWrite: false })); body.add(s); return s; });
      zs.forEach((s, i) => {
        const p = (a * 0.8 + i / 3) % 1; // 머리 옆에서 오른쪽 위로 둥실
        s.position.set(0.14 + 0.16 * p + Math.sin(p * 9 + i) * 0.02, 1.32 + 0.32 * p, -0.02);
        s.scale.setScalar(0.06 + 0.08 * p);
        s.material.opacity = on * Math.sin(Math.PI * p);
        s.visible = on > 0.01;
      });
    },
    paddle(pos, rot) { // 탁구채 쥔 손이 pos로 (돌린 arm 안의 손 자리만큼 빼서) · 반 바퀴 돌려 빨간 면이 앞으로
      const e = new THREE.Euler(lerp(save.armRot.x, rot[0], c.k), lerp(save.armRot.y, rot[1], c.k), lerp(save.armRot.z, rot[2], c.k));
      const hand = h.paddle.position.clone().applyEuler(e);
      char.arm.rotation.copy(e);
      char.arm.position.lerpVectors(save.armPos, V(pos.x - hand.x, pos.y - hand.y, pos.z - hand.z), c.k);
    },
  };
  const arms = def.arms ? [makeStickArm(body, color), makeStickArm(body, color)] : null;
  const reset = () => { body.rotation.set(0, 0, 0); body.position.set(0, 0, 0); body.scale.set(1, 1, 1); c.look(0, 0); };
  // a = 동작 시작부터 지난 초 (고급, emoteCurve가 줌)
  const tick = (t, k, dip = 0, a = 0) => {
    c.dt = lastT == null ? 0 : Math.max(0, Math.min(0.1, t - lastT)); lastT = t;
    c.t = t; c.k = k; c.a = a;
    reset();
    if (def.build && !c.p) c.p = def.build(c);
    // 전설 효과 시각표: a가 지나간 시각의 효과를 한 번씩 (다시 처음부터면 되감음)
    if (a < aPrev - 0.001) aPrev = -1;
    if (def.fx && k > 0.02) for (const [s, f] of def.fx) if (s > aPrev && s <= a) f(c);
    if (k > 0.02) aPrev = a;
    fx?.update(c.dt);
    const on = k > 0.02;
    // 손: 감정표현 손이 원래 손 자리에서 나와 손가락이 쑥 돋음 · 탁구채는 처음 15%에서 쏙 숨김
    h.off.visible = save.off && !(on && c.L);
    const fs = Math.max(0.001, clamp01((k - 0.25) / 0.5)), hs = lerp(1, handScale, clamp01(k));
    for (const s of [c.L, c.R]) if (s) for (const g of s.all) { g.userData.fingers.scale.setScalar(fs); g.scale.setScalar(hs); }
    if (!def.paddle) char.arm.visible = save.arm && !(on && k > 0.15);
    if (def.paddle === 'spin') h.paddle.visible = save.pad && !(on && k > 0.15); // 탁구채만 손끝 위로 (쥔 손은 가리키는 손으로)
    if (dip) { body.scale.set(1 + 0.03 * dip, 1 - 0.05 * dip, 1 + 0.03 * dip); }
    def.pose(c, k, t);
    for (const s of [c.L, c.R]) if (s) for (const g of s.all) g.visible = on && g === s.g && !own; // 팔 있는 옷은 손 없음 (탁구채 두 개는 탁구채만 공중에)
    if (own) {
      if (k >= 0.95 && !cheered) { cheered = true; cheer(); } // 포즈에 닿는 순간
      if (k < 0.05) cheered = false; // 시안 반복 재생
      if (a < sPrev - 0.001) sPrev = -1;
      if (def.sfx && on) { for (const [s] of def.sfx) if (s > 0.05 && s > sPrev && s <= a) cheer(); sPrev = a; } // 고급·전설: 효과음 박자마다
    }
    if (arms && c.elbow) {
      const r = (def.armR ?? 0.018) * clamp01(k * 1.5); // 막대기 팔 굵기 1.8cm (12/3 사용자: 조금 더 두껍게) · 근육 팔 2.2cm
      [c.L, c.R].forEach((s, i) => {
        const sh = V(i ? 0.15 : -0.15, 0.84, 0), w = c.armW?.[i] ?? 1;
        arms[i].set(sh, sh.clone().lerp(c.elbow[i], clamp01(k)), s.g.position, !own && r * w > 0.001 ? r * w : 0, (c.bulge?.[i] ?? 0) * clamp01(k));
      });
    }
  };
  const clear = () => {
    reset();
    for (const s of [c.L, c.R]) if (s) for (const g of s.all) { body.remove(g); g.userData.mat.dispose(); g.traverse((o) => { if (o.userData.ownGeo) o.geometry.dispose(); }); }
    arms?.forEach((a) => a.remove());
    zs?.forEach((s) => { body.remove(s); s.material.dispose(); });
    if (c.p) for (const o of Object.values(c.p)) if (o?.userData?.onBody) { body.remove(o); if (!o.userData.keep) o.traverse((m) => { m.geometry?.dispose(); for (const x of [].concat(m.material || [])) x.dispose(); }); }
    if (props) { // 전설 소품: 같이 쓰는 그림(입자·Z)은 남기고 나머지 버림
      char.group.remove(props);
      props.traverse((o) => { o.geometry?.dispose(); for (const m of [].concat(o.material || [])) m.dispose(); o.userData.ownTex?.dispose(); });
    }
    h.off.visible = save.off; h.paddle.visible = save.pad; char.arm.visible = save.arm;
    char.arm.position.copy(save.armPos); char.arm.rotation.copy(save.armRot);
  };
  return { tick, clear, id, def };
}
