// 🌫️ 광장 ↔ 마을 사이 화면 = 바다 안개 (docs/dev/village.md 26-11의 2-2). ?cross=old 면 예전 눈보라 화면
//  이음새 없애는 법: 넘어가는 순간 양쪽 모두 화면에 '안개색 + 내 차'만 남고, 차가 같은 자리에 있게 함
//   1) 안개가 짙어지는 동안 카메라가 차에 고정된 자리(crossCam)로 모임 → 휠로 고른 거리·1인칭·화면 크기와 상관없이 늘 같음. 걷힐 때 원래 거리로 돌아감
//   2) 다 짙어지면 차 말고는 모두 안개색 (차는 안개를 덜 먹음, spare)
//   3) 그때 찍은 차 그림(snapCar)을 막에 놓음 → 불러옴 → 도착한 쪽에서 다시 찍은 차로 겹쳐 바꿈(crossArrive) → 막을 걷음
//   4) 흐르는 안개·지나가는 등(.cx-over)은 처음부터 끝까지 한 겹으로 이어짐 (화면 요소라 불러오는 동안에도 움직임)
import * as THREE from 'three';

export const CROSS = typeof location === 'undefined' || new URLSearchParams(location.search).get('cross') !== 'old';
export const MIST_IN = 1.0, MIST_OUT = 1.5; // 짙어지는 시간 · 걷히는 시간 (초)
const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
const DAY = new THREE.Color(0xe3ebf1), NIGHT = new THREE.Color(0x4d5f8c), NEAR = 0.5, FAR = 3.2; // 안개 낮 색 · 밤 색 · 가장 짙을 때 시작·끝(m)
const BACK = 9.5, CAR_FOG = [8, 45]; // 차 바로 뒤에 세우는 안개 벽 · 차가 먹는 안개
const color = (night) => DAY.clone().lerp(NIGHT, night);

/* ── 차에 고정된 카메라: w = 0 원래 카메라 ~ 1 고정 자리 (cam을 그 자리에서 고침) */
const EYE = [0, 2.45, 6.7], LOOK = [0, 1.0, -2.2], v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
export function crossCam(cam, car, w) {
  if (w <= 0) return;
  v1.set(...EYE).applyQuaternion(car.quaternion).add(car.position); v2.set(...LOOK).applyQuaternion(car.quaternion).add(car.position); q1.setFromRotationMatrix(m1.lookAt(v1, v2, UP));
  cam.position.lerp(v1, w); cam.quaternion.slerp(q1, w);
  const fov = Math.min(80, Math.max(55, (2 * Math.atan(Math.tan(0.4) / cam.aspect) * 180) / Math.PI)); cam.fov += (fov - cam.fov) * w; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
export const camPull = (k) => ss(k * 1.35);

/* ── 짙어지는 안개. cars() = 안개를 덜 먹는 것들(내 차·나), 첫 번째가 차 · lights() = 안개를 안 먹는 불빛(바닥 빛·번짐) → 안개만큼 흐려짐 */
let shadeTex = null;
function shade() { // 안개 속에서 차가 떠 보이지 않게 바퀴 밑 그림자
  if (!shadeTex) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.scale(1, 2); const r = g.createRadialGradient(32, 32, 8, 32, 32, 31); r.addColorStop(0, 'rgba(20,28,48,1)'); r.addColorStop(1, 'rgba(20,28,48,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); shadeTex = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, fog: false, opacity: 0 })); m.position.y = 0.06; m.renderOrder = 901; m.userData.noBake = true; return m;
}
export function createHaze(scene, cars, lights = () => []) {
  const col = new THREE.Color(), keep = { c: new THREE.Color(), n: 0, f: 0 }; let k = 0, on = false, spared = [], blob = null;
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { color: { value: col }, dist: { value: 100 }, a: { value: 0 } },
    vertexShader: 'uniform float dist; void main(){ gl_Position = projectionMatrix * vec4(position.x / projectionMatrix[0][0] * dist, position.y / projectionMatrix[1][1] * dist, -dist, 1.0); }',
    fragmentShader: 'uniform vec3 color; uniform float a; void main(){ gl_FragColor = vec4(color, a);\n#include <colorspace_fragment>\n}' }));
  wall.frustumCulled = false; wall.renderOrder = 900; wall.userData.noBake = true; wall.visible = false; scene.add(wall);
  // 안개는 '그리는 순간'에만 바꿈 → 하늘·날씨 코드가 매 프레임 정하는 값과 안 싸움
  const b0 = scene.onBeforeRender, a0 = scene.onAfterRender, now = { n: 0, f: 0 }, dim = [];
  scene.onBeforeRender = function (...a) { b0.apply(this, a); const F = scene.fog; if (!k || on || !F) return; on = true; keep.c.copy(F.color); keep.n = F.near; keep.f = F.far; const e = Math.pow(k, 0.75); now.f = F.far = keep.f * Math.pow(FAR / keep.f, e); now.n = F.near = keep.n * Math.pow(NEAR / keep.n, e); F.color.lerp(col, ss(k * 2.5)); wall.material.uniforms.dist.value = Math.max(BACK, F.far * 0.98); for (const o of lights()) if (o) { dim.push([o.material, o.material.opacity]); o.material.opacity *= 1 - ss(k * 1.3); } };
  scene.onAfterRender = function (...a) { if (on) { on = false; for (const [m, v] of dim) m.opacity = v; dim.length = 0; scene.fog.color.copy(keep.c); scene.fog.near = keep.n; scene.fog.far = keep.f; } a0.apply(this, a); };
  const free = () => { for (const [o, b, a] of spared) { o.onBeforeRender = b; o.onAfterRender = a; } spared = []; if (blob) { blob.removeFromParent(); blob.geometry.dispose(); blob.material.dispose(); blob = null; } };
  function spare() {
    const L = cars(); blob = shade(); L[0].add(blob);
    for (const g of L) g.traverse((o) => { if (!o.isMesh) return; const b = o.onBeforeRender, a = o.onAfterRender; spared.push([o, b, a]);
      o.onBeforeRender = function (...r) { if (on) { scene.fog.near = Math.max(now.n, CAR_FOG[0]); scene.fog.far = Math.max(now.f, CAR_FOG[1]); } b.apply(this, r); }; o.onAfterRender = function (...r) { if (on) { scene.fog.near = now.n; scene.fog.far = now.f; } a.apply(this, r); }; });
  }
  return {
    set(t, night) { // t = 0 맑음 ~ 1 다 덮임
      k = ss(t); if (k < 0.002) k = 0; wall.visible = k > 0; over(k); if (!k) { if (spared.length) free(); return; }
      if (!spared.length) spare(); col.copy(color(night)); wall.material.uniforms.a.value = ss(k * 1.35); blob.material.opacity = 0.42 * k;
    },
    dispose() { k = 0; free(); over(0); wall.removeFromParent(); wall.geometry.dispose(); wall.material.dispose(); scene.onBeforeRender = b0; scene.onAfterRender = a0; },
  };
}

/* ── 다 짙어진 자리에서 찍기 → { full 그 순간의 화면 그대로, car 거기서 차만 오린 것 }
      투명도 = 차만 따로 그릇에 검은 바탕·흰 바탕 두 번(화면엔 안 보임) · 색 = 게임이 진짜로 그린 화면에서 (광장은 그리는 순간에만 색 보정이 켜져서 따로 그리면 색이 다름)
      live(grab) = 진짜 화면이 그려진 바로 그때 grab()을 부름 */
const LAYER = 9;
export async function snapCar(ren, scene, cam, groups, live) {
  const cv = ren.domElement, s = Math.min(1, 1600 / cv.width), w = Math.round(cv.width * s), h = Math.round(cv.height * s), canvas = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const bg = scene.background, mask = cam.layers.mask, cc = ren.getClearColor(new THREE.Color()).clone(), ca = ren.getClearAlpha(), sh = ren.shadowMap.autoUpdate, was = ren.getRenderTarget(), rt = new THREE.WebGLRenderTarget(w, h, { samples: 4 });
  for (const o of groups) o.traverse((m) => m.layers.enable(LAYER)); scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); });
  scene.background = null; ren.shadowMap.autoUpdate = false; cam.layers.set(LAYER);
  const shot = (hex) => { const d = new Uint8Array(w * h * 4); ren.setRenderTarget(rt); /* 읽고 나면 풀려서 매번 다시 잡음 */ ren.setClearColor(hex, 1); ren.clear(); ren.render(scene, cam); ren.readRenderTargetPixels(rt, 0, 0, w, h, d); return d; }, a = shot(0x000000), b = shot(0xffffff);
  ren.setRenderTarget(was); rt.dispose(); scene.background = bg; ren.shadowMap.autoUpdate = sh; cam.layers.mask = mask; ren.setClearColor(cc, ca); for (const o of groups) o.traverse((m) => m.layers.disable(LAYER));
  const full = canvas(), car = canvas(), g = car.getContext('2d', { willReadFrequently: true });
  await live(() => { full.getContext('2d').drawImage(cv, 0, 0, w, h); });
  g.drawImage(full, 0, 0); const L = g.getImageData(0, 0, w, h), p = L.data, k = (Math.round(h * 0.3) * w + Math.round(w * 0.2)) * 4, F = [p[k], p[k + 1], p[k + 2]]; // F = 안개색
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, q8 = ((h - 1 - y) * w + x) * 4 + 1, al = 255 - Math.max(0, b[q8] - a[q8]); if (al < 3) { p[i + 3] = 0; continue; } const q = al / 255; for (let j = 0; j < 3; j++) p[i + j] = Math.min(255, Math.max(0, (p[i + j] - F[j] * (1 - q)) / q)); p[i + 3] = al; }
  g.putImageData(L, 0, 0); return { car, full };
}
// 게임이 scene을 cam으로 화면에 다음번 그릴 때 fn (0.4초 안에 안 그리면 그냥 부름)
export const onNextDraw = (ren, scene, cam, fn) => new Promise((ok) => {
  const b0 = scene.onAfterRender, end = () => { clearTimeout(T); scene.onAfterRender = b0; fn(); ok(); }, T = setTimeout(end, 400);
  scene.onAfterRender = function (r, s, c, ...z) { b0.call(this, r, s, c, ...z); if (c === cam && !ren.getRenderTarget()) end(); };
});

/* ── 흐르는 안개·등: 3D 장면과 막 위에 걸쳐 이어지는 한 겹 (움직임은 CSS = home.css .cx-*) */
let ov = null, hold = false, live = 0;
function puffPic() { // 안개 덩이 그림 한 장
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), lat = {}; let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const f of [4, 8, 16, 32]) lat[f] = Float32Array.from({ length: f * f }, rnd);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = 0, a = 0.5; for (const f of [4, 8, 16, 32]) { const u = (x / n) * f, w = (y / n) * f, i = Math.floor(u), j = Math.floor(w), p = ss(u - i), r = ss(w - j), L = (I, J) => lat[f][(J % f) * f + (I % f)]; v += a * ((L(i, j) * (1 - p) + L(i + 1, j) * p) * (1 - r) + (L(i, j + 1) * (1 - p) + L(i + 1, j + 1) * p) * r); a *= 0.5; }
    const i = (y * n + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = 255; im.data[i + 3] = 255 * ss(1 - Math.hypot(x - n / 2, y - n / 2) / (n / 2)) * ss((v * 1.06 - 0.3) * 2.2);
  }
  g.putImageData(im, 0, 0); return c.toDataURL();
}
function over(k) {
  live = k; const a = hold ? 1 : ss(k * 1.5 - 0.35);
  if (!ov) { if (!a) return; const n = (c, f) => Array.from({ length: c }, (_, i) => f(i)).join(''), pic = puffPic(); ov = document.createElement('div'); ov.className = 'cx-over'; ov.setAttribute('aria-hidden', 'true');
    ov.innerHTML = n(6, (i) => `<i class="cx-lamp" style="--i:${i >> 1};--s:${i % 2 ? 1 : -1}"></i>`) + n(6, (i) => `<i class="cx-puff" style="--i:${i};--x:${[-34, 30, -12, 38, -40, 10][i]};--y:${[8, -6, 22, 18, -10, -16][i]};background-image:url(${pic})"></i>`); document.body.append(ov); }
  ov.style.opacity = a.toFixed(3); ov.classList.toggle('on', a > 0);
}

/* ── 막 (stormScreen.js의 막 안에 넣음). shot = snapCar (건너뛰면 null) · from·to = 떠나는 쪽·닿는 쪽의 밤 정도 */
export function crossCover(cover, shot, from, to) {
  const s = cover.querySelector('.hm-storm'); s.querySelector('.cx')?.remove(); s.classList.add('cx-on'); hold = true; over(live);
  const el = document.createElement('div'); el.className = 'cx'; el.innerHTML = `<div class="cx-bg cx-from" style="background:${color(from).getStyle()}"></div><div class="cx-bg cx-to" style="background:${color(to).getStyle()}"></div><div class="cx-car"></div>`;
  const car = shot?.car; if (car) { el.querySelector('.cx-from').append(shot.full); const w = el.querySelector('.cx-car'); w.append(car);
    if (Math.abs(to - from) > 0.2) { const b = document.createElement('canvas'), g = b.getContext('2d'); b.width = car.width; b.height = car.height; b.className = 'cx-to'; if (to < from) g.filter = 'brightness(1.5)'; g.drawImage(car, 0, 0); g.filter = 'none'; if (to > from) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(26,36,78,.5)'; g.fillRect(0, 0, b.width, b.height); } w.append(b); } } // 가는 동안 닿는 쪽 밝기로 서서히
  s.insertBefore(el, s.querySelector('.hs-sky').nextSibling);
}
const ARRIVE = 450;
export async function crossArrive(cover, shot) { // 다 불러옴 → 막을 지금 3D 화면 그대로로 겹쳐 바꿈
  const el = cover.querySelector('.cx'); if (!el || !shot) return;
  const d = document.createElement('div'); d.className = 'cx-now'; d.append(shot.full); el.append(d); await new Promise((r) => setTimeout(r, ARRIVE + 40));
}
export function crossOff(cover) { const s = cover.querySelector('.hm-storm'); s?.classList.remove('cx-on'); s?.querySelector('.cx')?.remove(); if (hold) { hold = false; over(live); } }
