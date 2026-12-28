// 🛗 본관 엘리베이터 (docs/dev/study.md): 독서실과 같은 나무·놋쇠. 카페 벽 뒤에 진짜로 붙어 있음 → 올라가는 동안 방을 짓고, 문이 열리면 그대로 카페로 걸어 나감
// 자리: 문턱 = 카페 벽 x 35.1, 가운데 z −7.4. 만드는 좌표(b.frame) = 문 쪽이 +z, 문에서 안으로 −z
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { canvasTex } from '../../util.js';
import { Bag, KIND, sampler, bakeLight, bakedMat, resting, U } from './bake.js';

export const LIFT = { x: 35.1, z: -7.4, w: 1.5, h: 2.2, deep: 3.1, half: 1.18, top: 2.78, stand: 36.35 };
const C = { walnut: '#77573f', dark: '#4b3829', slat: '#8b6a4e', ceil: '#efe4d0', brass: '#c9a878', steel: '#cfc3ae', floor: '#8f6546', rug: '#5b3138', rug2: '#c9a066', shade: '#ffe2b0', cream: '#efe3cd' }, BOOK = ['#84463c', '#4f6b66', '#66748a', '#ab8c5a', '#7d8a68', '#c9b896', '#75464c', '#d6c9ae', '#4a566a', '#a0704f'];
const HALF = Math.PI / 2, ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, UP = 3.6, OPEN = 1.0; // 가장 짧은 시간 · 문 열리는 시간(초)
const BODY = "'Pretendard Variable', Pretendard, sans-serif", SERIF = "'Gowun Batang', serif";
let made = null; // 한 번 지으면 계속 씀 (같은 그림판)

async function build() {
  const { half: H, deep: D, top: T, w, h } = LIFT, root = new THREE.Group(), b = new Bag(), at = (q = b) => q.frame(LIFT.x, 0, LIFT.z, -HALF); at(); let s = 7; const rnd = () => { s = (s * 16807 + 11) % 2147483647; return (s & 0xfffffff) / 0x10000000; };
  const wood = (x, y, z, X, Y, Z, c = C.walnut, step = 0.14) => b.box(X, Y, Z, c, x, y, z, { k: 'wood', step }), brass = (x, y, z, X, Y, Z) => b.box(X, Y, Z, C.brass, x, y, z, { k: KIND.metal, step: 0.2 }), zm = -D / 2 - 0.06;
  // 바닥: 마루 + 놋쇠 테 + 양탄자
  b.box(H * 2, 0.08, D + 0.1, C.floor, 0, -0.04, zm, { k: KIND.floor, step: 0.1 }); b.box(1.66, 0.014, 1.72, C.rug, 0, 0.006, zm - 0.02, { k: KIND.cloth, step: 0.09 }); for (const [X, Z, d] of [[1.5, 1.56, 0.022], [1.36, 1.42, 0.01]]) for (const k of [-1, 1]) { b.box(X, 0.004, d, C.rug2, 0, 0.015, zm - 0.02 + (k * Z) / 2, { k: KIND.cloth }); b.box(d, 0.004, Z, C.rug2, (k * X) / 2, 0.015, zm - 0.02, { k: KIND.cloth }); } brass(0, 0.004, -0.03, w, 0.012, 0.1);
  // 옆벽: 아래 = 액자 판, 가운데 = 놋쇠 손잡이, 위 = 세로 살
  for (const k of [-1, 1]) {
    const x = k * H, z0 = -D + 0.02, L = D - 0.16, mid = z0 + L / 2; wood(x + k * 0.03, T / 2, mid, 0.05, T, L + 0.2, C.dark); wood(x - k * 0.02, 0.07, mid, 0.06, 0.14, L, C.dark); wood(x - k * 0.03, 1.0, mid, 0.08, 0.045, L, C.walnut); wood(x - k * 0.02, T - 0.09, mid, 0.07, 0.18, L, C.walnut);
    for (let i = 0; i < 3; i++) { const z = z0 + (L / 3) * (i + 0.5), W = L / 3 - 0.1; wood(x - k * 0.005, 0.56, z, 0.03, 0.72, W + 0.02, C.walnut); for (const [y, Y, zz, Z] of [[0.24, 0.035, 0, W - 0.1], [0.88, 0.035, 0, W - 0.1], [0.56, 0.67, -(W / 2 - 0.06), 0.035], [0.56, 0.67, W / 2 - 0.06, 0.035]]) wood(x - k * 0.028, y, z + zz, 0.03, Y, Z, C.slat); }
    const book = k > 0, n0 = z0 + 0.42, n1 = z0 + L - 0.42; for (let z = z0 + 0.03; z < z0 + L; z += 0.062) if (!book || z < n0 || z > n1) wood(x - k * 0.012, 1.81, z, 0.036, 1.55, 0.036, C.slat, 0.2); // 세로 살
    b.put(new THREE.CylinderGeometry(0.019, 0.019, L - 0.3, 14, 10).rotateX(HALF), C.brass, KIND.metal, x - k * 0.1, 0.93, mid); for (const z of [-1, 0, 1]) { b.put(new THREE.CylinderGeometry(0.011, 0.011, 0.09, 10).rotateZ(HALF), C.brass, KIND.metal, x - k * 0.055, 0.93, mid + z * (L / 2 - 0.3)); } for (const z of [-1, 1]) b.put(new THREE.SphereGeometry(0.027, 14, 10), C.brass, KIND.metal, x - k * 0.1, 0.93, mid + (z * (L - 0.3)) / 2);
    if (book) { // 벽 속 작은 책장
      const Z = n1 - n0, zc = (n0 + n1) / 2; wood(x + 0.0, 1.78, zc, 0.02, 1.3, Z, C.dark, 0.1); for (const z of [n0, n1]) wood(x - 0.075, 1.78, z, 0.17, 1.34, 0.045, C.walnut); for (const y of [1.13, 1.55, 1.97, 2.43]) { wood(x - 0.075, y, zc, 0.17, 0.035, Z, C.walnut, 0.08); }
      for (const y of [1.55, 1.97, 2.43]) b.box(0.012, 0.012, Z - 0.1, C.shade, x - 0.14, y - 0.024, zc, { k: KIND.glow });
      for (const y of [1.147, 1.567, 1.987]) { let z = n0 + 0.035; const stop = n1 - 0.05 - rnd() * 0.22, tone = BOOK[Math.floor(rnd() * 10)]; while (z < stop) { const t = 0.024 + rnd() * 0.026, tall = 0.23 + rnd() * 0.09, c = rnd() < 0.35 ? tone : BOOK[Math.floor(rnd() * 10)]; b.box(0.11, tall, t * 0.94, c, x - 0.075, y + tall / 2, z + t / 2, { step: 0.1 }); for (const q of [0.2, 0.8]) b.box(0.002, 0.005, t * 0.95, '#b79a6a', x - 0.131, y + tall * q, z + t / 2); z += t; } }
    }
  }
  // 문 쪽 벽 · 문틀
  for (const k of [-1, 1]) { const W = H - w / 2, x = k * (w / 2 + W / 2); wood(x, T / 2, -0.075, W, T, 0.05, C.walnut); wood(x, 0.07, -0.11, W, 0.14, 0.04, C.dark); brass(k * (w / 2 + 0.02), h / 2, -0.095, 0.08, h + 0.06, 0.11); } wood(0, (T + h) / 2, -0.075, w, T - h, 0.05, C.walnut, 0.1); brass(0, h + 0.02, -0.095, w + 0.12, 0.08, 0.11); wood(0, T - 0.05, -0.12, H * 2, 0.1, 0.06, C.walnut);
  // 천장: 우물천장 + 큰 등 + 둘레 간접등
  b.box(H * 2 + 0.1, 0.05, D + 0.1, C.ceil, 0, T + 0.12, zm, { step: 0.12 }); for (const k of [-1, 1]) { wood(k * (H - 0.17), T + 0.02, zm, 0.34, 0.1, D, C.walnut); wood(0, T + 0.02, zm + k * (D / 2 - 0.17), H * 2, 0.1, 0.34, C.walnut); b.box(0.02, 0.02, D - 0.72, C.shade, k * (H - 0.35), T + 0.045, zm, { k: KIND.glow }); }
  b.put(new RoundedBoxGeometry(1.0, 0.07, 1.1, 5, 0.03), '#fff0d2', KIND.glow, 0, T + 0.07, zm); for (const k of [-1, 1]) { brass(k * 0.525, T + 0.06, zm, 0.03, 0.09, 1.18); brass(0, T + 0.06, zm + k * 0.575, 1.08, 0.09, 0.03); }
  // 단추 판 (보는 쪽에서 오른쪽) · 층 바늘
  b.put(new RoundedBoxGeometry(0.29, 0.72, 0.025, 3, 0.012), C.brass, KIND.metal, -(w / 2 + 0.24), 1.38, -0.112, 0, 0, 0);
  b.put(new THREE.TorusGeometry(0.27, 0.02, 10, 40, Math.PI), C.brass, KIND.metal, 0, h + 0.13, -0.115); brass(0, h + 0.115, -0.115, 0.6, 0.03, 0.045);

  const boxes = [], hide = (x0, y0, z0, x1, y1, z1) => boxes.push([LIFT.x - z1, y0, LIFT.z + x0, LIFT.x - z0, y1, LIFT.z + x1]); hide(-H - 0.3, -0.3, -D - 0.2, H + 0.3, -0.02, 0.2); hide(-H - 0.3, T + 0.16, -D - 0.2, H + 0.3, T + 0.4, 0.2); for (const k of [-1, 1]) { const q = k > 0 ? [H + 0.02, H + 0.3] : [-H - 0.3, -H - 0.02]; hide(q[0], 0, -D, q[1], T, 0); } hide(-H, 0, 0, H, T, 0.2); hide(-H, 0, -D - 0.3, H, T, -D - 0.1); hide(H - 0.17, 1.1, -D + 0.44, H, 1.15, -0.56); hide(-0.75, 0, zm - 0.2, 0.75, 0.001, zm);
  const lamps = [], lamp = (x, y, z, i, r) => lamps.push({ p: [LIFT.x - z, y, LIFT.z + x], i, r }); for (const x of [-0.33, 0, 0.33]) for (const z of [-0.36, 0, 0.36]) lamp(x, T - 0.02, zm + z, 0.27, 5); for (const k of [-1, 1]) for (const z of [-0.8, 0, 0.8]) lamp(k * (H - 0.2), T - 0.09, zm + z, 0.13, 2.4); for (const y of [1.5, 1.92, 2.38]) for (const z of [-0.45, 0, 0.45]) lamp(H - 0.2, y, zm + z, 0.018, 0.7); lamp(0, 1.0, zm, 0.34, 3.4);
  const sample = sampler({ boxes, lamps, rooms: [{ x0: 30, x1: 40, top: 3 }], suns: [[0, 1, -1], [0, 1, -1], [0, 1, -1]] }); const rest = resting(12);
  const u = { ...U, uLamp: { value: new THREE.Color('#ffe0b8') }, uAmb: { value: new THREE.Color(0.2, 0.17, 0.145) }, uSky: { value: new THREE.Color(0, 0, 0) }, uSun: { value: new THREE.Color(0, 0, 0) }, uLampK: { value: 1.05 }, uGlow: { value: 1.35 }, uExp: { value: 1.05 }, uPass: { value: new THREE.Vector2(0, 0) } }, mat = bakedMat(true, u), mesh = async (q) => { const m = new THREE.Mesh(await bakeLight(q.merge(), sample, rest), mat); m.frustumCulled = false; return m; };
  root.add(await mesh(b));
  // 문 두 짝: 놋쇠빛 쇠 + 세로 유리 + 선 장식 (양쪽 다 보임)
  const doors = []; for (const k of [-1, 1]) { const q = new Bag(); at(q); const W = w / 2, x = k * (W / 2), gx = k * 0.3, bx = (X, Y, Z, xx, y, z, kk = 9, c = C.steel) => q.box(X, Y, Z, c, xx, y, z, { k: kk, step: 0.12 }); // 유리 자리만 비움: x 0.23~0.37, y 0.55~1.85
    bx(0.23, h, 0.045, k * 0.115, h / 2, 0); bx(W - 0.37, h, 0.045, k * (0.37 + (W - 0.37) / 2), h / 2, 0); bx(0.14, 0.55, 0.045, gx, 0.275, 0); bx(0.14, h - 1.85, 0.045, gx, (h + 1.85) / 2, 0); for (const z of [-0.026, 0.026]) { for (const e of [0.225, 0.375]) bx(0.012, 1.33, 0.012, k * e, 1.2, z, KIND.metal, C.brass); for (const y of [0.545, 1.855]) bx(0.16, 0.012, 0.012, gx, y, z, KIND.metal, C.brass); for (const y of [0.12, 0.16, 2.06, 2.1]) bx(W - 0.02, 0.008, 0.008, x, y, z, KIND.metal, C.brass); for (const e of [0.55, 0.6, 0.65]) bx(0.006, 1.9, 0.006, k * e, 1.11, z, KIND.metal, C.brass); }
    const g = new THREE.Group(); g.add(await mesh(q)); root.add(g); doors.push([g, k]); }
  // 뒷벽: 타고 있을 때는 카메라가 그 뒤에 있어서 감추고, 카페에서 볼 때만 보임
  const rq = new Bag(); at(rq); const rw = (x, y, z, X, Y, Z, c) => rq.box(X, Y, Z, c, x, y, z, { k: 'wood', step: 0.2 }), rz = -D + 0.02; rw(0, T / 2, rz, H * 2, T, 0.05, C.walnut); rw(0, 0.07, rz + 0.04, H * 2, 0.14, 0.05, C.dark); rw(0, 1.0, rz + 0.05, H * 2, 0.045, 0.08, C.walnut); for (const x of [-0.76, 0, 0.76]) for (const [X, Y, xx, y] of [[0.62, 0.035, 0, 0.24], [0.62, 0.035, 0, 0.88], [0.035, 0.67, -0.3, 0.56], [0.035, 0.67, 0.3, 0.56]]) rw(x + xx, y, rz + 0.035, X, Y, 0.03, C.slat); for (let x = -H + 0.04; x < H; x += 0.09) rw(x, 1.86, rz + 0.035, 0.045, 1.65, 0.036, C.slat);
  rq.put(new THREE.CylinderGeometry(0.019, 0.019, H * 2 - 0.5, 14, 10).rotateZ(HALF), C.brass, KIND.metal, 0, 0.93, rz + 0.12); const rear = await mesh(rq); rear.visible = false; root.add(rear);
  // 유리 너머로 지나가는 층
  const shaft = new THREE.ShaderMaterial({ uniforms: { y: { value: 0 } }, side: THREE.DoubleSide, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float y;void main(){float f=fract((u.y*2.2-y)/3.4);float b=smoothstep(.02,.1,f)*smoothstep(.74,.66,f);vec3 c=mix(vec3(.035,.026,.022),vec3(.95,.66,.36)*(.55+.45*smoothstep(.05,.6,f)),b);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
  }` }), back = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shaft); back.position.set(LIFT.x - 0.05, h / 2, LIFT.z); back.rotation.y = HALF; root.add(back);
  // 글자: 단추 판 · 층 반달 판 · 벽 그림
  const flat = (W, HH, tex, x, y, z, side = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(W, HH), new THREE.MeshBasicMaterial({ map: tex, transparent: true })); m.position.set(LIFT.x - z, y, LIFT.z + x); m.rotation.y = side ? (side > 0 ? Math.PI : 0) : HALF; root.add(m); return m; };
  const plate = canvasTex(290, 720, () => {}), face = canvasTex(640, 330, () => {}), art = canvasTex(620, 860, () => {}); flat(0.29, 0.72, plate, -(w / 2 + 0.24), 1.38, -0.127); flat(0.54, 0.278, face, 0, h + 0.265, -0.111); flat(0.62, 0.86, art, -H + 0.047, 1.78, zm + 0.04, -1);
  const frame = new Bag(); at(frame); for (const [Y, Z, y, z] of [[0.05, 0.74, 1.78 + 0.45, 0], [0.05, 0.74, 1.78 - 0.45, 0], [0.95, 0.05, 1.78, 0.345], [0.95, 0.05, 1.78, -0.345]]) frame.box(0.05, Y, Z, C.brass, -H + 0.05, y, zm + 0.04 + z, { k: KIND.metal, step: 0.2 }); frame.box(0.02, 0.9, 0.7, C.dark, -H + 0.03, 1.78, zm + 0.04, { step: 0.3 }); root.add(await mesh(frame));
  const needle = new THREE.Group(); { const m = new THREE.MeshBasicMaterial({ color: '#7a2f22' }), g = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.01).translate(0, 0.09, 0), m), c = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 20).rotateX(HALF), new THREE.MeshBasicMaterial({ color: '#8a6430' })); needle.add(g, c); const hub = new THREE.Group(); hub.position.set(LIFT.x + 0.123, h + 0.14, LIFT.z); hub.rotation.y = HALF; hub.add(needle); root.add(hub); }
  let lit = 0; const paint = () => {
    let c = plate.image.getContext('2d'); c.clearRect(0, 0, 290, 720); c.textAlign = 'center'; c.textBaseline = 'middle'; [['3', '독서실 · 카페', 150], ['2', '교실', 360], ['1', '로비', 570]].forEach(([n, t, y], i) => { const on = i === 0; c.beginPath(); c.arc(145, y - 20, 50, 0, 7); c.fillStyle = on ? '#fff1cf' : '#f0e4cc'; if (on) { c.shadowColor = '#ffb14a'; c.shadowBlur = 16; } c.fill(); c.shadowBlur = 0; c.lineWidth = 7; c.strokeStyle = on ? '#ffa22e' : '#8a642f'; c.stroke(); c.fillStyle = on ? '#b85a10' : '#5b4326'; c.font = `700 50px ${BODY}`; c.fillText(n, 145, y - 17); c.fillStyle = '#3d2912'; c.font = `700 34px ${BODY}`; c.fillText(t, 145, y + 66); }); plate.needsUpdate = true;
    c = face.image.getContext('2d'); c.clearRect(0, 0, 640, 330); c.beginPath(); c.arc(320, 330, 316, Math.PI, 0); c.closePath(); const g = c.createRadialGradient(320, 320, 20, 320, 330, 320); g.addColorStop(0, '#fff3d6'); g.addColorStop(1, '#f3d8a4'); c.fillStyle = g; c.fill(); c.fillStyle = '#4a3018'; c.font = `700 84px ${SERIF}`; [[1, 0.8], [2, 0], [3, -0.8]].forEach(([n, a]) => { c.fillText(n, 320 - Math.sin(a) * 236, 330 - Math.cos(a) * 236 + 6); }); c.strokeStyle = '#8a642f'; c.lineWidth = 5; for (let i = -6; i <= 6; i++) { const a = i * 0.133, r = i % 6 ? 172 : 160; if (i % 6 === 0) continue; c.beginPath(); c.moveTo(320 - Math.sin(a) * r, 330 - Math.cos(a) * r); c.lineTo(320 - Math.sin(a) * 186, 330 - Math.cos(a) * 186); c.stroke(); } face.needsUpdate = true;
    c = art.image.getContext('2d'); { const W = 620, G = 860, q = c.createLinearGradient(0, 0, 0, G); q.addColorStop(0, '#2c3358'); q.addColorStop(0.42, '#8c6f92'); q.addColorStop(0.6, '#eeb48c'); c.fillStyle = q; c.fillRect(0, 0, W, G); c.fillStyle = '#fff4d8'; let z = 5; for (let i = 0; i < 34; i++) { z = (z * 16807) % 2147483647; const x = z % W; z = (z * 16807) % 2147483647; c.globalAlpha = 0.35 + (i % 4) * 0.15; c.fillRect(x, z % 260, 3, 3); } c.globalAlpha = 1; c.beginPath(); c.arc(455, 170, 44, 0, 7); c.fill();
      c.fillStyle = '#5d5678'; c.beginPath(); c.moveTo(0, 520); for (const [x, y] of [[90, 440], [170, 500], [270, 400], [370, 490], [470, 430], [620, 510]]) c.lineTo(x, y); c.lineTo(620, 640); c.lineTo(0, 640); c.fill(); c.fillStyle = '#eef0f8'; c.beginPath(); c.moveTo(0, 590); c.bezierCurveTo(200, 540, 380, 620, 620, 560); c.lineTo(620, G); c.lineTo(0, G); c.fill();
      for (const [x, y, k, t] of [[110, 560, 1.1, '#8d5147'], [230, 575, 0.9, '#5f7385'], [500, 560, 1.15, '#a07a4e']]) { c.fillStyle = t; c.fillRect(x - 40 * k, y - 50 * k, 80 * k, 56 * k); c.fillStyle = '#f7f8fd'; c.beginPath(); c.moveTo(x - 54 * k, y - 46 * k); c.lineTo(x, y - 98 * k); c.lineTo(x + 54 * k, y - 46 * k); c.fill(); c.fillStyle = '#ffd37c'; for (const d of [-20, 8]) c.fillRect(x + d * k, y - 34 * k, 14 * k, 18 * k); }
      c.fillStyle = '#6d4630'; c.fillRect(0, 690, W, 170); c.fillStyle = '#8a5b3f'; c.fillRect(0, 690, W, 16); c.save(); c.translate(250, 742); for (const k of [-1, 1]) { c.fillStyle = k < 0 ? '#fbf3e0' : '#f1e5cc'; c.beginPath(); c.moveTo(0, -26); c.quadraticCurveTo(k * 60, -56, k * 142, -30); c.lineTo(k * 160, 34); c.quadraticCurveTo(k * 70, 8, 0, 38); c.fill(); c.strokeStyle = '#c9b48f'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(k * 22, -16 + i * 13); c.quadraticCurveTo(k * 70, -36 + i * 13, k * 132, -18 + i * 13); c.stroke(); } } c.restore();
      c.fillStyle = '#c8974f'; c.fillRect(492, 600, 9, 130); c.beginPath(); c.ellipse(497, 734, 42, 9, 0, 0, 7); c.fill(); const l = c.createRadialGradient(497, 640, 10, 497, 640, 240); l.addColorStop(0, 'rgba(255,214,138,.6)'); l.addColorStop(1, 'rgba(255,214,138,0)'); c.fillStyle = l; c.fillRect(200, 400, 420, 460); c.fillStyle = '#ffe3ac'; c.beginPath(); c.moveTo(466, 556); c.lineTo(528, 556); c.lineTo(560, 624); c.lineTo(434, 624); c.fill(); c.fillStyle = '#fff1d2'; c.textAlign = 'center'; c.font = `700 52px ${SERIF}`; c.fillText('집중하시고, 스터디!', 310, 818); } art.needsUpdate = true; lit++;
  }; paint(); Promise.all([document.fonts?.load(`700 52px ${SERIF}`, '집중하시고, 스터디!123'), document.fonts?.load(`700 34px ${BODY}`, '독서실카페로비교실')]).then(paint).catch(() => {});
  return { root, doors, rear, back, shaft, needle, u };
}

/* o = { me 내 캐릭터, ding() } */
export async function createLift(o) {
  const L = await (made ||= build().catch((e) => { made = null; throw e; })), cam = new THREE.Vector3(), aim = new THREE.Vector3(); let t = 0, open = 0, rung = false, shut = 0, arrive = null, k = 0, riding = true; const done = new Promise((r) => { arrive = r; });
  const doors = (q) => { k = q; for (const [g, s] of L.doors) g.position.z = s * (LIFT.w / 2 - 0.03) * q; }; doors(0); L.back.visible = L.root.visible = true; L.rear.visible = false;
  return {
    root: L.root, done, get riding() { return riding; }, get opening() { return open > 0; }, cam, aim, get gap() { return k; }, // done = 문이 열려 걸어 나갈 수 있음
    ride(dt, ready, now, aspect) { // 올라가는 동안: 자리·카메라
      t += dt; const go = t >= UP && ready; if (go || open) { if (!rung) { rung = true; o.ding?.(); } open += dt; if (open > 0.35) L.back.visible = false; }
      const v = open ? 0 : ss(t / 0.9) * (ready ? 1 - 0.75 * ss((t - UP + 0.7) / 0.7) : 1); L.shaft.uniforms.y.value += dt * v * 3.1; const f = (((-L.shaft.uniforms.y.value / 3.4) % 1) + 1) % 1; L.u.uPass.value.set(f, v);
      const want = rung ? 1 : Math.min(0.93, 0.06 + 0.87 * Math.min(1, t / UP)); L.needle.rotation.z = 0.8 - 1.6 * want + (rung ? Math.sin(open * 26) * 0.05 * Math.exp(-open * 5) : 0); // 준비가 늦으면 3층 바로 앞에서 기다림
      doors(ss((open - 0.35) / OPEN)); if (open > 0.35 + OPEN * 0.72) arrive();
      const m = o.me; m.group.position.set(LIFT.stand, 0.012 + (open ? 0 : Math.sin(now * 23) * 0.0012 * v), LIFT.z + 0.08); m.group.rotation.y = HALF; m.body.position.y = Math.sin(now * 1.8) * 0.006; m.body.rotation.set(0, 0, 0); m.hands?.sway?.(now, 0, 0);
      const tall = aspect < 0.8, wide = Math.min(1, Math.max(0, (aspect - 1.2) / 0.6)), z = ss(t / 5); cam.set(LIFT.x + (tall ? 4.75 : 4.3) - 0.22 * z, (tall ? 1.72 : 1.78) + Math.sin(now * 19) * (open ? 0 : 0.0012 * v), LIFT.z - 0.34 * wide); aim.set(LIFT.x, tall ? 1.4 : 1.27, LIFT.z + 0.1 * wide); return tall ? 50 : 47;
    },
    off() { riding = false; shut = 1; doors(1); L.back.visible = false; L.u.uPass.value.set(0, 0); },
    look(x) { L.root.visible = x > 21; L.rear.visible = !riding && x < LIFT.x + LIFT.deep - 0.3; }, // 카메라가 어디 있나
    want: 0, // 내린 뒤: 0 닫힘 · 1 열림
    tick(dt) { if (riding || shut === this.want) return; shut = this.want > shut ? Math.min(1, shut + dt / 0.8) : Math.max(0, shut - dt / 1.1); doors(ss(shut)); },
    dispose() { L.root.removeFromParent(); },
  };
}
