// 🛗 본관 엘리베이터 안 (docs/dev/study.md): 올라가는 동안 독서실을 짓고 창밖을 찍음. 준비가 늦으면 문이 조금 늦게 열릴 뿐
import * as THREE from 'three';
import { canvasTex } from '../../util.js';

const ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }, UP = 3.0, OPEN = 0.75; // 가장 짧은 시간 · 문 열리는 시간(초)
export function createLift(o) { // o = { me 내 캐릭터, ding() }
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(56, 1, 0.05, 20), root = new THREE.Group(), geos = [], mats = []; scene.background = new THREE.Color('#1c1712'); scene.add(root, new THREE.HemisphereLight('#fff0d8', '#7a5a44', 2.3)); const key = new THREE.DirectionalLight('#ffe2b8', 1.2); key.position.set(0.6, 3, 2); scene.add(key);
  const mat = (c, x) => { const m = new THREE.MeshLambertMaterial({ color: c, ...x }); mats.push(m); return m; }, wood = mat('#74503a'), dark = mat('#4b3427'), brass = mat('#c49a56'), steel = mat('#c8bca8'), floor = mat('#9a6c4c'), ceil = mat('#e9dcc6'), glow = new THREE.MeshBasicMaterial({ color: '#ffeccb' }); mats.push(glow);
  const box = (w, h, d, m, x, y, z, p = root) => { const g = new THREE.BoxGeometry(w, h, d), q = new THREE.Mesh(g, m); geos.push(g); q.position.set(x, y, z); p.add(q); return q; };
  box(2.5, 0.08, 2.8, floor, 0, -0.04, 0); box(2.5, 0.08, 2.8, ceil, 0, 2.74, 0); box(1.5, 0.03, 1.5, glow, 0, 2.69, 0.1);
  for (const k of [-1, 1]) { for (let i = 0; i < 4; i++) box(0.05, 2.62, 0.63, wood, k * 1.23, 1.35, -1.05 + i * 0.7); box(0.04, 2.7, 2.8, dark, k * 1.27, 1.35, 0); box(0.05, 0.05, 2.3, brass, k * 1.13, 0.98, 0); for (const z of [-0.9, 0.9]) box(0.1, 0.03, 0.03, brass, k * 1.17, 0.98, z); box(0.5, 2.7, 0.12, wood, k * 1.0, 1.35, -1.36); }
  box(1.52, 0.5, 0.12, wood, 0, 2.45, -1.36); box(0.03, 2.2, 0.14, brass, -0.755, 1.1, -1.36); box(0.03, 2.2, 0.14, brass, 0.755, 1.1, -1.36); box(1.54, 0.03, 0.14, brass, 0, 2.21, -1.36);
  // 층 숫자 · 단추 판
  let shown = 0; const tex = canvasTex(256, 96, () => {}), num = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.21), new THREE.MeshBasicMaterial({ map: tex })); num.position.set(0, 2.44, -1.295); root.add(num); geos.push(num.geometry); mats.push(num.material);
  const paint = (n) => { if (n === shown) return; shown = n; const c = tex.image.getContext('2d'); c.fillStyle = '#17120e'; c.fillRect(0, 0, 256, 96); c.fillStyle = '#ffca78'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = "700 62px 'Pretendard Variable', Pretendard, sans-serif"; c.fillText(String(n), 146, 52); c.beginPath(); c.moveTo(74, 62); c.lineTo(90, 34); c.lineTo(106, 62); c.fill(); tex.needsUpdate = true; }; paint(1);
  box(0.2, 0.52, 0.02, brass, 1.0, 1.28, -1.29); const btn = [1, 2, 3].map((n, i) => { const g = new THREE.CylinderGeometry(0.035, 0.035, 0.02, 18).rotateX(Math.PI / 2), m = mat('#efe3cd'), q = new THREE.Mesh(g, m); geos.push(g); q.position.set(1.0, 1.14 + i * 0.14, -1.275); root.add(q); return m; }); btn[2].emissive.set('#ff9d3c'); btn[2].emissiveIntensity = 0.7;
  // 문 두 짝(가는 유리 줄) · 유리 너머로 지나가는 층 · 열리면 카페 빛
  const shaft = new THREE.ShaderMaterial({ uniforms: { y: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec2 u;uniform float y,k;void main(){float f=fract(u.y*.8+y),b=smoothstep(.0,.08,f)*smoothstep(.62,.5,f);vec3 c=mix(vec3(.045,.03,.022),vec3(.9,.58,.28),b*.8);c=mix(c,vec3(1.,.83,.56),k);gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
  }` }); mats.push(shaft); const back = new THREE.Mesh(new THREE.PlaneGeometry(1.54, 2.24), shaft); back.position.set(0, 1.1, -1.47); root.add(back); geos.push(back.geometry);
  const doors = [-1, 1].map((k) => { const g = new THREE.Group(); root.add(g); box(0.3, 2.2, 0.05, steel, k * 0.155, 1.1, -1.4, g); box(0.3, 2.2, 0.05, steel, k * 0.6, 1.1, -1.4, g); for (const y of [0.25, 1.95]) box(0.15, 0.5, 0.05, steel, k * 0.38, y, -1.4, g); return g; });
  const v = new THREE.Vector3(); let t = 0, open = 0, rung = false, arrive = null; const done = new Promise((r) => { arrive = r; });
  return {
    scene, cam, done, // done = 문이 다 열림
    tick(dt, ready, now) {
      t += dt; const up = Math.min(1, t / UP), go = up >= 1 && ready; if (go || open) { if (!rung) { rung = true; o.ding?.(); } open += dt; if (open > OPEN + 0.15) arrive(); }
      const v0 = open ? 0 : 0.42 + 0.5 * ss(t / 0.8); shaft.uniforms.y.value += dt * v0 * (up > 0.9 && ready ? 0.4 : 1); shaft.uniforms.k.value = ss(open / 0.25); paint(rung ? 3 : up < 0.45 ? 1 : 2); // 준비가 늦으면 2층에서 조금 더 올라감
      const k = ss((open - 0.12) / OPEN); doors.forEach((g, i) => { g.position.x = (i ? 1 : -1) * 0.74 * k; }); glow.color.set('#ffeccb');
      const m = o.me; m.group.position.set(0, 0, -0.15 - 0.5 * ss((open - 0.45) / 0.5)); m.group.rotation.y = 0; m.body.position.y = Math.sin(now * 1.8) * 0.006; m.body.rotation.set(0, 0, 0);
      const tall = cam.aspect < 0.8; cam.fov = tall ? 68 : 56; cam.position.set(tall ? 0.15 : 0.42, 1.62 + Math.sin(now * 17) * (open ? 0 : 0.0016), 2.35 + (tall ? 0.5 : 0) - 0.25 * ss(t / 5)); v.set(0.02, 1.36, -1.2); cam.lookAt(v); cam.updateProjectionMatrix();
    },
    put() { scene.add(o.me.group); },
    dispose() { o.me.group.removeFromParent(); geos.forEach((g) => g.dispose()); mats.forEach((m) => m.dispose()); tex.dispose(); },
  };
}
