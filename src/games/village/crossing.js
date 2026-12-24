// 🌫️ 광장 ↔ 마을 사이 화면 = 바다 안개 (docs/dev/village.md 26-11의 2-2). ?cross=old 면 예전 눈보라 화면
//  이음새 없애는 법: 넘어가는 순간 양쪽 모두 화면에 '안개색 + 흘러가는 도로 + 내 차'만 남고, 셋 다 같은 자리에 있게 함
//   1) 안개가 짙어지는 동안 카메라가 차에 고정된 자리(crossCam)로 모임 → 휠로 고른 거리·1인칭·화면 크기와 상관없이 늘 같음. 걷힐 때 원래 거리로 돌아감
//   2) 다 짙어지면 차 말고는 모두 안개색 (차는 안개를 덜 먹음, spare). 도로는 진짜 대신 차에 붙은 한 벌(RO)을 깖 = 광장·마을·막이 같은 그림, 같은 시계(flow)로 흐름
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
const EYE = [0, 2.45, 6.7], LOOK = [0, 1.0, -2.2], v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), m1 = new THREE.Matrix4(), q1 = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
export function crossCam(cam, car, w) {
  if (w <= 0) return;
  v1.set(...EYE).applyQuaternion(car.quaternion).add(car.position); v2.set(...LOOK).applyQuaternion(car.quaternion).add(car.position); q1.setFromRotationMatrix(m1.lookAt(v1, v2, UP));
  cam.position.lerp(v1, w); cam.quaternion.slerp(q1, w);
  const fov = Math.min(80, Math.max(55, (2 * Math.atan(Math.tan(0.4) / cam.aspect) * 180) / Math.PI)); cam.fov += (fov - cam.fov) * w; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
}
export const camPull = (k) => ss(k * 1.35);

/* ── 안개 속 도로: 차에서 본 자리(m, 앞 = −z). 3D(roadMesh)와 막(roadLayer)이 같은 무늬·같은 자리·같은 때 */
const RO = { x0: -4.6, x1: 1.6, z0: -32, z1: 5.2, y: 0.035, p: 4, mid: -1.5, half: 3, a: 0.66, far: 20 }, PX = 64, V = 10; // p = 점선 간격 · mid = 길 가운데(오른쪽 차선이라 왼쪽) · a = 진하기 · far = 앞으로 보이는 거리 · V = 막에서 달리는 빠르기
export const SHAPE = { plaza: [-0.95, 2.1], village: [-1.5, 3] }; // 진짜 다리 [차에서 본 길 가운데, 반폭] — 광장 다리가 좁음. 무늬는 마을 폭으로 그리고 가로로 줄여 씀 → 막에서 달리는 동안 닿는 쪽 폭으로 서서히
const fit = ([mid, half]) => { const s = half / RO.half; return [s, mid - RO.mid * s]; }; // x → x·s + o
const roadFade = (z) => 1 - ss((-z - 1) / (RO.far - 1)), flow = { p: 0, t0: 0 }, MIX = [[0x6a7482, 0x242e50], [0xfdfaf0, 0xc3cdea], [0xf2f4f7, 0x8d9bc6], [0x59626f, 0x1c2542], [0xf4f7fb, 0x6f7eae]]; // 색 [낮, 밤]: 아스팔트 · 점선 · 연석 · 이음매 · 길가 눈
const flowed = () => (hold ? ((performance.now() - flow.t0) / 1000) * V : flow.p) % RO.p;
function paintRoad(night, tiles = 1) { // 무늬 한 칸(점선 간격)을 tiles번 (위 = 앞쪽)
  const c = document.createElement('canvas'), g = c.getContext('2d'), W = RO.x1 - RO.x0, X = (x) => x - RO.x0, [asp, line, curb, gap, snow] = MIX.map(([a, b]) => new THREE.Color(a).lerp(new THREE.Color(b), night).getStyle()), L = RO.mid - RO.half, R = RO.mid + RO.half; c.width = Math.round(W * PX); c.height = RO.p * PX * tiles;
  for (let i = 0; i < tiles; i++) {
    g.setTransform(PX, 0, 0, PX, 0, i * RO.p * PX); const box = (col, x, z, w, h) => { g.fillStyle = col; g.fillRect(X(x), z, w, h); };
    box(asp, L, 0, RO.half * 2, RO.p); box(curb, L, 0, 0.16, RO.p); box(curb, R - 0.16, 0, 0.16, RO.p); box(gap, L, 0.1, RO.half * 2, 0.07);
    g.globalAlpha = 0.35; for (const [x, z, w, h] of [[0.7, 1, 0.5, 0.16], [-0.9, 2.9, 0.34, 0.12], [1.1, 3.3, 0.3, 0.2], [-2.6, 0.8, 0.5, 0.14], [-3.7, 2.4, 0.44, 0.2]]) { g.fillStyle = snow; g.beginPath(); g.ellipse(X(x), z, w / 2, h, 0, 0, 7); g.fill(); } g.globalAlpha = 1; // 녹다 만 눈
    box(line, RO.mid - 0.08, 1.1, 0.16, 1.9);
  }
  return c;
}
let roadTex = null;
function roadMesh(shape, edge) { // edge = 다리 시작 [x, z 방향, 거리]: 그 안쪽(다리 위)에만 그림 → 다리에 오르기 전 돌길 위엔 도로가 안 보임
  const [sx, ox] = fit(shape);
  roadTex ||= [0, 1].map((n) => { const t = new THREE.CanvasTexture(paintRoad(n)); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; });
  const G = new THREE.PlaneGeometry(RO.x1 - RO.x0, RO.z1 - RO.z0, 1, 48).rotateX(-Math.PI / 2).translate((RO.x0 + RO.x1) / 2, RO.y, (RO.z0 + RO.z1) / 2);
  const m = new THREE.Mesh(G, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { day: { value: roadTex[0] }, dark: { value: roadTex[1] }, night: { value: 0 }, edge: { value: new THREE.Vector3(...edge) }, free: { value: 0 }, a: { value: 0 }, ph: { value: 0 } },
    // 깊이만 멀수록 앞으로 당김 → 굽은 다리 바닥이 뚫고 올라오지 않고, 차는 그대로 앞에 보임
    vertexShader: `uniform vec3 edge; varying vec2 q; varying float on; void main(){ q = position.xz; vec4 P = vec4(position.x * ${sx.toFixed(4)} + ${ox.toFixed(4)}, position.yz, 1.0), v = modelViewMatrix * P; on = dot((modelMatrix * P).xz, edge.xy) - edge.z; gl_Position = projectionMatrix * v; float d = -v.z; d = min(d - 0.12, 9.0 + (d - 9.0) * 0.6); vec4 c = projectionMatrix * vec4(v.xy, -max(d, 0.05), 1.0); if (v.z < -0.1) gl_Position.z = c.z / c.w * gl_Position.w; }`,
    fragmentShader: `uniform sampler2D day, dark; uniform float night, a, ph, free; varying vec2 q; varying float on; void main(){ vec2 u = vec2((q.x - ${RO.x0.toFixed(2)}) / ${(RO.x1 - RO.x0).toFixed(2)}, (q.y - ph) / ${RO.p.toFixed(1)}); vec4 c = mix(texture2D(day, u), texture2D(dark, u), night); c.a *= a * smoothstep(0.0, 0.6, on + free) * (1.0 - smoothstep(0.0, 1.0, (-q.y - 1.0) / ${(RO.far - 1).toFixed(1)})); gl_FragColor = c;\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; m.renderOrder = 900.5; m.userData.noBake = true; m.visible = false; return m;
}
function roadLayer(night, from, to) { // 막에 까는 같은 도로: 고정 카메라(crossCam)로 본 모양을 matrix3d로, 흐름은 transform만
  const W = innerWidth, H = innerHeight, cam = new THREE.PerspectiveCamera(55, W / H, 0.1, 100); crossCam(cam, { position: new THREE.Vector3(), quaternion: new THREE.Quaternion() }, 1);
  const E = m1.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements, at = (x, y, z, w) => { const c = [0, 1, 3].map((i) => E[i] * x + E[i + 4] * y + E[i + 8] * z + E[i + 12] * w); return [((c[0] + c[2]) * W) / 2, ((c[2] - c[1]) * H) / 2, 0, c[2]]; };
  const q = 40, X = at(1 / q, 0, 0, 0), Y = at(0, 0, 1 / q, 0), O = at(RO.x0, RO.y, RO.z0, 1), stops = [];
  for (let z = RO.z1; z >= -RO.far; z -= z > -4 ? 1.5 : 1) { const c = at(0, RO.y, z, 1), y = (c[1] / c[3] / H) * 100; if (c[3] > 0.2) stops.push(`rgba(0,0,0,${(RO.a * roadFade(z)).toFixed(3)}) ${(100 - y).toFixed(2)}%`); }
  const mask = `linear-gradient(to top, ${stops.join(', ')}, transparent ${(100 - (at(0, RO.y, -RO.far, 1)[1] / at(0, RO.y, -RO.far, 1)[3] / H) * 100).toFixed(2)}%)`, el = document.createElement('div'), pl = document.createElement('div'), len = RO.z1 - RO.z0, strip = paintRoad(night, Math.ceil(len / RO.p) + 1);
  el.className = 'cx-road'; el.style.maskImage = el.style.webkitMaskImage = mask; pl.style.cssText = `width:${(RO.x1 - RO.x0) * q}px;height:${len * q}px;transform:matrix3d(${[...X, ...Y, 0, 0, 1, 0, ...O].map((v) => +v.toFixed(7)).join()})`; strip.style.cssText = `width:${(RO.x1 - RO.x0) * q}px;height:${(strip.height / PX) * q}px;top:${-RO.p * q}px`;
  const wide = document.createElement('div'), tf = (f) => { const [k, o] = fit(f); return `translateX(${((o + RO.x0 * k - RO.x0) * q).toFixed(2)}px) scaleX(${k.toFixed(4)})`; }; wide.className = 'cx-wide'; wide.append(strip); pl.append(wide); el.append(pl);
  return { el, run() { wide.animate([{ transform: tf(from) }, { transform: tf(to) }], { duration: 2400, delay: 300, easing: 'ease-in-out', fill: 'both' }); const a = strip.animate([{ transform: 'translateY(0)' }, { transform: `translateY(${RO.p * q}px)` }], { duration: (RO.p / V) * 1000, iterations: Infinity }); a.startTime = flow.t0; } };
}

/* ── 짙어지는 안개. cars() = 안개를 덜 먹는 것들(내 차·나), 첫 번째가 차 · lights() = 안개를 안 먹는 불빛(바닥 빛·번짐) → 안개만큼 흐려짐 */
let shadeTex = null;
function shade() { // 안개 속에서 차가 떠 보이지 않게 바퀴 밑 그림자
  if (!shadeTex) { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); g.scale(1, 2); const r = g.createRadialGradient(32, 32, 8, 32, 32, 31); r.addColorStop(0, 'rgba(20,28,48,1)'); r.addColorStop(1, 'rgba(20,28,48,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); shadeTex = new THREE.CanvasTexture(c); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 5.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadeTex, transparent: true, depthWrite: false, fog: false, opacity: 0 })); m.position.y = 0.06; m.renderOrder = 901; m.userData.noBake = true; return m;
}
export function createHaze(scene, shape, edge, cars, lights = () => []) {
  const col = new THREE.Color(), keep = { c: new THREE.Color(), n: 0, f: 0 }; let k = 0, on = false, spared = [], blob = null, who = ''; const road = roadMesh(shape, edge), was = new THREE.Vector3(); scene.add(road);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { color: { value: col }, dist: { value: 100 }, a: { value: 0 } },
    vertexShader: 'uniform float dist; void main(){ gl_Position = projectionMatrix * vec4(position.x / projectionMatrix[0][0] * dist, position.y / projectionMatrix[1][1] * dist, -dist, 1.0); }',
    fragmentShader: 'uniform vec3 color; uniform float a; void main(){ gl_FragColor = vec4(color, a);\n#include <colorspace_fragment>\n}' }));
  wall.frustumCulled = false; wall.renderOrder = 900; wall.userData.noBake = true; wall.visible = false; scene.add(wall);
  // 안개는 '그리는 순간'에만 바꿈 → 하늘·날씨 코드가 매 프레임 정하는 값과 안 싸움
  const b0 = scene.onBeforeRender, a0 = scene.onAfterRender, now = { n: 0, f: 0 }, dim = [];
  scene.onBeforeRender = function (...a) { b0.apply(this, a); const F = scene.fog; if (!k || on || !F) return; on = true; keep.c.copy(F.color); keep.n = F.near; keep.f = F.far; const e = Math.pow(k, 0.75); now.f = F.far = keep.f * Math.pow(FAR / keep.f, e); now.n = F.near = keep.n * Math.pow(NEAR / keep.n, e); F.color.lerp(col, ss(k * 2.5)); wall.material.uniforms.dist.value = Math.max(BACK, F.far * 0.98); { const g = cars()[0]; road.matrixWorld.compose(g.position, g.quaternion, ONE); road.material.uniforms.ph.value = flowed(); } for (const o of lights()) if (o) { dim.push([o.material, o.material.opacity]); o.material.opacity *= 1 - ss(k * 1.3); } };
  scene.onAfterRender = function (...a) { if (on) { on = false; for (const [m, v] of dim) m.opacity = v; dim.length = 0; scene.fog.color.copy(keep.c); scene.fog.near = keep.n; scene.fog.far = keep.f; } a0.apply(this, a); };
  const free = () => { for (const [o, b, a] of spared) { o.onBeforeRender = b; o.onAfterRender = a; } spared = []; if (blob) { blob.removeFromParent(); blob.geometry.dispose(); blob.material.dispose(); blob = null; } };
  const names = () => cars().map((g) => g.id).join();
  function spare() {
    const L = cars(); who = names(); blob = shade(); L[0].add(blob);
    for (const g of L) g.traverse((o) => { if (!o.isMesh) return; const b = o.onBeforeRender, a = o.onAfterRender; spared.push([o, b, a]);
      o.onBeforeRender = function (...r) { if (on) { scene.fog.near = Math.max(now.n, CAR_FOG[0]); scene.fog.far = Math.max(now.f, CAR_FOG[1]); } b.apply(this, r); }; o.onAfterRender = function (...r) { if (on) { scene.fog.near = now.n; scene.fog.far = now.f; } a.apply(this, r); }; });
  }
  return {
    set(t, night) { // t = 0 맑음 ~ 1 다 덮임
      k = ss(t); if (k < 0.002) k = 0; wall.visible = k > 0; over(k); road.visible = k > 0; const at = cars()[0].position, go = at.distanceTo(was); was.copy(at); if (!hold && go < 3) flow.p = (flow.p + go) % RO.p; if (!k) { if (spared.length) free(); return; }
      if (spared.length && who !== names()) free(); if (!spared.length) spare(); /* 늦게 온 친구가 앉으면 다시 */ col.copy(color(night)); wall.material.uniforms.a.value = ss(k * 1.35); blob.material.opacity = 0.42 * k; road.material.uniforms.a.value = RO.a * ss(k * 1.7 - 0.5); road.material.uniforms.night.value = night; road.material.uniforms.free.value = 60 * ss((k - 0.88) / 0.12); /* 다 덮이면 막과 똑같게 끝까지 */
    },
    dispose() { k = 0; free(); over(0); for (const o of [road]) { o.removeFromParent(); o.geometry.dispose(); o.material.dispose(); } wall.removeFromParent(); wall.geometry.dispose(); wall.material.dispose(); scene.onBeforeRender = b0; scene.onAfterRender = a0; },
  };
}

/* ── 다 짙어진 자리에서 찍기 → { car 차만 오린 것, fog 그 순간의 안개색 }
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
  const car = canvas(), g = car.getContext('2d', { willReadFrequently: true });
  await live(() => { g.drawImage(cv, 0, 0, w, h); });
  const L = g.getImageData(0, 0, w, h), p = L.data, k = (Math.round(h * 0.3) * w + Math.round(w * 0.2)) * 4, fog = `rgb(${p[k]},${p[k + 1]},${p[k + 2]})`, mid = (l) => l.sort((x, y) => x - y)[2];
  for (let y = 0; y < h; y++) { const r8 = (h - 1 - y) * w * 4 + 1, alpha = (x) => 255 - Math.max(0, b[r8 + x * 4] - a[r8 + x * 4]); let xr = w - 1; while (xr >= 0 && alpha(xr) < 3) xr--;
    const F = [0, 1, 2].map((j) => mid([3, 6, 9, 12, 15].map((d) => p[(y * w + Math.min(w - 1, xr + d)) * 4 + j]))); // F = 그 줄에서 차 바로 옆 바탕색 (안개나 도로, 눈송이는 가운데값으로 걸러짐)
    for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, al = alpha(x); if (al < 3) { p[i + 3] = 0; continue; } const q = al / 255; for (let j = 0; j < 3; j++) p[i + j] = Math.min(255, Math.max(0, (p[i + j] - F[j] * (1 - q)) / q)); p[i + 3] = al; } }
  g.putImageData(L, 0, 0); return { car, fog };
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
export function crossCover(cover, shot, from, to, home) { // home = 마을로 가는 중
  const s = cover.querySelector('.hm-storm'); s.querySelector('.cx')?.remove(); s.classList.add('cx-on'); if (!hold) flow.t0 = performance.now() - (flow.p / V) * 1000; hold = true; over(live);
  const el = document.createElement('div'); el.className = 'cx'; el.innerHTML = `<div class="cx-bg cx-from" style="background:${color(from).getStyle()}"></div><div class="cx-bg cx-to" style="background:${color(to).getStyle()}"></div><div class="cx-car"></div>`;
  const way = home ? [SHAPE.plaza, SHAPE.village] : [SHAPE.village, SHAPE.plaza], roads = (Math.abs(to - from) > 0.05 ? [from, to] : [to]).map((n) => roadLayer(n, ...way)); roads.forEach((r, i) => { if (roads[1]) r.el.classList.add(i ? 'cx-to' : 'cx-out'); el.querySelector('.cx-car').before(r.el); });
  const car = shot?.car; if (car) { el.querySelector('.cx-from').style.background = shot.fog; const w = el.querySelector('.cx-car'); w.append(car);
    if (Math.abs(to - from) > 0.2) { const b = document.createElement('canvas'), g = b.getContext('2d'); b.width = car.width; b.height = car.height; b.className = 'cx-to'; if (to < from) g.filter = 'brightness(1.5)'; g.drawImage(car, 0, 0); g.filter = 'none'; if (to > from) { g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(26,36,78,.5)'; g.fillRect(0, 0, b.width, b.height); } w.append(b); } } // 가는 동안 닿는 쪽 밝기로 서서히
  s.insertBefore(el, s.querySelector('.hs-sky').nextSibling); roads.forEach((r) => r.run());
}
const ARRIVE = 450;
export async function crossArrive(cover, shot) { // 다 불러옴 → 막을 지금 3D 화면 그대로로 겹쳐 바꿈
  const el = cover.querySelector('.cx'); if (!el || !shot) return;
  const d = document.createElement('div'); d.className = 'cx-bg cx-now'; d.style.background = shot.fog; el.querySelector('.cx-road').before(d); shot.car.className = 'cx-now'; el.append(shot.car); await new Promise((r) => setTimeout(r, ARRIVE + 40));
}
export function crossOff(cover) { const s = cover.querySelector('.hm-storm'); s?.classList.remove('cx-on'); s?.querySelector('.cx')?.remove(); if (hold) { flow.p = flowed(); hold = false; over(live); } }
