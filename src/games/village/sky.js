// 🌅 겨울 마을 하늘과 빛 (docs/dev/village.md 11장): 낮 · 해 질 무렵(기본) · 밤
// setTime('night' | 'dusk' | null(낮)) = homeVillage.js와 같은 부르는 법 → 5단계에서 그대로 연결
// 때마다 숫자 한 줄(TIMES)만 다름 · 바꿀 땐 숫자를 섞어 스르륵 · 진짜 불빛 추가 0 · 그림자는 바뀔 때 한 번만 다시 그림
import * as THREE from 'three';
import { VSKIN } from './vskin.js';

const TIMES = { // sky = 하늘 높이별 색 5칸 · fog · 위/아래 하늘빛 · 해(달)빛 · glow = 창·등 색에 곱하는 값(낮 = 하늘 비친 유리) · pool = 바닥 빛 · halo = 등불 번짐 · star 별 · aurora 오로라
  day: { sky: [0xdde9f5, 0xe6f1f9, 0xc0def4, 0x8bc0ec, 0x5595d8], fog: 0xdde9f5, near: 130, far: 520, up: 0xe4efff, down: 0xd3dcec, hemi: 1.95, sun: 0xfff0d2, sunI: 1.9, at: [-95, 130, 95], glow: [0.6, 0.86, 1.55], pool: 0, halo: 0, star: 0, aurora: 0, smoke: [1, 1, 1] },
  dusk: { sky: [0xe9c9c4, 0xf6cdb4, 0xe8b9c4, 0xa9b0dc, 0x7e97d0], fog: 0xe9c9c4, near: 110, far: 470, up: 0xcfdcfb, down: 0xdcd2de, hemi: 1.95, sun: 0xffc596, sunI: 1.75, at: [-150, 78, 105], glow: [1, 1, 1], pool: 0.7, halo: 0.35, star: 0, aurora: 0, smoke: [1, 0.955, 0.95] },
  night: { sky: [0x34467c, 0x3d5190, 0x2c3d7e, 0x1a2760, 0x0d1644], fog: 0x34467c, near: 90, far: 430, up: 0x86a2f0, down: 0x5665a6, hemi: 1.15, sun: 0xb9ccff, sunI: 0.95, at: [105, 125, 75], glow: [1.06, 1.02, 0.98], pool: 1, halo: 1, star: 1, aurora: 1, smoke: [0.55, 0.62, 0.85] },
};
// 🎨 32장: 새 표면일 때 밤하늘·달빛을 목표 그림처럼 보라기 없는 남색으로 (?skin=0 = 예전)
if (VSKIN) Object.assign(TIMES.night, { sky: [0x2b4672, 0x2d4c80, 0x1c3868, 0x102450, 0x091535], fog: 0x2b4672, up: 0x8db4ee, down: 0x5a74a8, hemi: 1.3, sun: 0xc4d8ff });
const H = [-0.1, 0.03, 0.16, 0.38, 1];
const flat = (t) => { const c = (h) => new THREE.Color(h).toArray(); return [...t.sky.flatMap(c), ...c(t.fog), ...c(t.up), ...c(t.down), ...c(t.sun), ...t.glow, ...t.smoke, t.near, t.far, t.hemi, t.sunI, t.pool, t.halo, t.star, t.aurora]; };

function dot() { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,.8)'); g.addColorStop(0.18, 'rgba(255,255,255,.3)'); g.addColorStop(0.5, 'rgba(255,255,255,.08)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv); }

/* 등불 번짐: 점 한 덩어리 (카메라 쪽으로 살짝 당겨 등 갓에 안 가림) */
export function halos(list) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((v) => [v.x, v.y, v.z]), 3));
  const m = new THREE.PointsMaterial({ size: 5, map: dot(), color: 0xff9d4a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xyz *= max(0., 1. - .6 / max(1., -mvPosition.z)); gl_Position = projectionMatrix * mvPosition;'); };
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 3; return o;
}

function stars() {
  let s = 77; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, pos = [], col = [];
  for (let i = 0; i < 700; i++) { const y = 0.06 + r() * 0.92, a = r() * 6.283, q = Math.sqrt(1 - y * y), b = 0.35 + r() ** 3 * 0.65; pos.push(Math.cos(a) * q * 590, y * 590, Math.sin(a) * q * 590); col.push(b, b, b * (0.9 + r() * 0.2)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const o = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false })); o.frustumCulled = false; return o;
}
// 오로라: 북쪽 하늘에 걸린 띠 두 장 (물결은 그래픽 카드가 계산)
function aurora() {
  const pos = [], uv = [], idx = []; let base = 0;
  for (const [r, a0, a1, y, h] of [[540, -62, 38, 118, 150], [560, -20, 70, 165, 120]]) { const n = 60; for (let i = 0; i <= n; i++) { const t = i / n, a = ((a0 + (a1 - a0) * t) * Math.PI) / 180, R = r - Math.sin(t * 9 + r) * 26, Y = y + Math.sin(t * 5 + r) * 16; for (const q of [0, 1]) { pos.push(R * Math.sin(a), Y + q * h, -R * Math.cos(a)); uv.push(t, q); } if (i < n) { const b = base + i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } } base += (n + 1) * 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: { value: 0 }, k: { value: 0 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float t,k;varying vec2 u;void main(){float w=u.x*26.+sin(u.x*11.+t*.18)*1.6;float r=.5+.28*sin(w+t*.25)+.22*sin(w*2.3-t*.4);float e=smoothstep(0.,.16,u.x)*smoothstep(1.,.84,u.x);float v=smoothstep(0.,.08,u.y)*pow(1.-u.y,1.7);vec3 c=mix(vec3(.25,.95,.66),vec3(.5,.42,1.),smoothstep(.1,.75,u.y));gl_FragColor=vec4(c*r*e*v*k*.62,1.);}' });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}

export function makeSky(scene, start = 'dusk') {
  scene.fog = new THREE.Fog(0, 1, 2); scene.background = new THREE.Color();
  const g = new THREE.SphereGeometry(620, 24, 24), p = g.attributes.position, hs = []; for (let i = 0; i < p.count; i++) hs.push(p.getY(i) / 620); g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(p.count * 3), 3));
  const dome = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })); dome.renderOrder = -3;
  const st = stars(), au = aurora(), moon = new THREE.Group(); st.renderOrder = -2; au.renderOrder = -1;
  { const d = new THREE.Vector3(...TIMES.night.at).setY(74).normalize().multiplyScalar(560); moon.position.copy(d); moon.lookAt(0, 0, 0); const a = new THREE.Mesh(new THREE.CircleGeometry(15, 32), new THREE.MeshBasicMaterial({ color: 0xfff6dc, fog: false, transparent: true, depthWrite: false })), b = new THREE.Mesh(new THREE.PlaneGeometry(190, 190), new THREE.MeshBasicMaterial({ map: dot(), color: 0x9fb6ff, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); a.renderOrder = -1; b.renderOrder = -2; moon.add(b, a); }
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(); sun.target.position.set(0, 0, -20); for (const o of [dome, st, au, moon]) o.name = 'vill-sky'; scene.add(dome, st, au, moon, hemi, sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -135, right: 135, top: 95, bottom: -95, near: 10, far: 420 }); sun.shadow.normalBias = 0.32; sun.shadow.bias = -0.0008; sun.shadow.autoUpdate = false;
  let village = null, wish = null, cur = flat(TIMES[start]), from = cur, to = cur, k = 1, next = start, swapped = true, kind = start; const c1 = new THREE.Color();
  const place = (n) => { sun.position.set(...TIMES[n].at); sun.shadow.needsUpdate = true; };
  function apply() {
    const v = cur, col = g.attributes.color; for (let i = 0; i < hs.length; i++) { let q = 0; while (q < 3 && hs[i] > H[q + 1]) q++; const f = Math.max(0, Math.min(1, (hs[i] - H[q]) / (H[q + 1] - H[q]))); col.setXYZ(i, ...[0, 1, 2].map((j) => v[q * 3 + j] + (v[q * 3 + 3 + j] - v[q * 3 + j]) * f)); } col.needsUpdate = true;
    scene.fog.color.fromArray(v, 15); scene.background.fromArray(v, 15); hemi.color.fromArray(v, 18); hemi.groundColor.fromArray(v, 21); sun.color.fromArray(v, 24);
    const [near, far, hI, sI, pool, halo, star, aur] = v.slice(33); scene.fog.near = near; scene.fog.far = far; hemi.intensity = hI; sun.intensity = sI * (k < 1 ? Math.abs(2 * k - 1) : 1); // 해 자리가 바뀌는 순간엔 빛을 잠깐 줄임 → 그림자가 튀지 않음
    st.visible = moon.visible = star > 0.01; st.material.opacity = star; wish?.set(star * 0.95); moon.children[0].material.opacity = star * 0.75; moon.children[1].material.opacity = star; au.visible = aur > 0.01; au.material.uniforms.k.value = aur;
    if (village) { village.glow.color.fromArray(v, 27); village.smoke.tint(c1.fromArray(v, 30)); village.pool.visible = pool > 0.01; village.pool.material.opacity = pool; village.halo.visible = halo > 0.01; village.halo.material.opacity = halo; village.farNight.value = halo; village.skin?.sky(pool, scene.fog.color, sun.color); }
  }
  place(start); apply();
  return {
    sun, hemi, get kind() { return kind; }, setWish(w) { wish = w; scene.add(w.root); apply(); }, /* 🌟 소원 별자리 (stars/skyStars.js) */ bind(v) { village = v; sun.shadow.needsUpdate = true; apply(); },
    setTime(t, now = false) { const n = t || 'day'; if (!TIMES[n]) return; kind = n; from = cur; to = flat(TIMES[n]); next = n; if (now) { k = 1; cur = to; place(n); apply(); } else { k = 0; swapped = false; } },
    tick(dt, t) { au.material.uniforms.t.value = t; if (k >= 1) return; k = Math.min(1, k + dt / 1.6); const e = k * k * (3 - 2 * k); cur = from.map((a, i) => a + (to[i] - a) * e); if (!swapped && k >= 0.5) { swapped = true; place(next); } apply(); },
  };
}
