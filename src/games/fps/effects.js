// 맞았을 때 튀는 불꽃·퍼지는 빛 고리 (fps.md 11장 ③). 미리 만들어 둔 묶음을 돌려 써서 가볍게
import * as THREE from 'three';
import { TUNE } from './tune.js';

const MAX = 600; // 한꺼번에 보일 수 있는 불꽃 수
function softTex(ring) {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  if (ring) { gr.addColorStop(0.55, 'rgba(255,255,255,0)'); gr.addColorStop(0.8, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); }
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
}

export function makeEffects(scene) {
  const pos = new Float32Array(MAX * 3), col = new Float32Array(MAX * 3);
  const vel = new Float32Array(MAX * 3), life = new Float32Array(MAX), life0 = new Float32Array(MAX), base = new Float32Array(MAX * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ size: TUNE.react.sparkSize, map: softTex(false), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  pts.frustumCulled = false; scene.add(pts);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -999; // 안 쓰는 건 땅 밑에
  let next = 0;
  const ringTex = softTex(true), rings = [];

  return {
    // 맞은 자리 p, 공이 날아온 방향 dir(길이 1), 색, 세기 s(0~1), 공 지름
    burst(p, dir, color, s, size) {
      const R = TUNE.react, n = Math.round(R.sparks + (R.sparksMax - R.sparks) * s);
      const sp = R.sparkSpeed + (R.sparkSpeedMax - R.sparkSpeed) * s, lf = R.sparkLife + (R.sparkLifeMax - R.sparkLife) * s;
      const c = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.25);
      for (let k = 0; k < n; k++) {
        const i = next; next = (next + 1) % MAX;
        // 사방으로 퍼지고 쏜 쪽으로 조금 더 (TUNE.react.sparkBack)
        let x = Math.random() * 2 - 1, y = Math.random() * 2 - 1, z = Math.random() * 2 - 1;
        const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
        const v = sp * (0.4 + Math.random() * 0.6);
        const bk = R.sparkBack;
        vel[i * 3] = (x - dir.x * bk) * v; vel[i * 3 + 1] = (y * 0.8 + 0.5) * v; vel[i * 3 + 2] = (z - dir.z * bk) * v;
        pos[i * 3] = p.x; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
        base[i * 3] = c.r; base[i * 3 + 1] = c.g; base[i * 3 + 2] = c.b;
        life[i] = life0[i] = lf * (0.5 + Math.random() * 0.5);
      }
      if (s >= R.ring) { // 퍼지는 빛 고리 (늘 나를 바라봄)
        const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ringTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
        m.position.copy(p); scene.add(m); rings.push({ m, t: 0, size: Math.max(0.6, size) * R.ringSize });
      }
    },
    tick(dt) {
      const g = TUNE.gravity * 0.6, drag = Math.exp(-dt * 3);
      for (let i = 0; i < MAX; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { pos[i * 3 + 1] = -999; col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = 0; continue; }
        vel[i * 3 + 1] -= g * dt;
        for (let a = 0; a < 3; a++) { vel[i * 3 + a] *= drag; pos[i * 3 + a] += vel[i * 3 + a] * dt; }
        if (pos[i * 3 + 1] < 0.02) { pos[i * 3 + 1] = 0.02; vel[i * 3 + 1] *= -0.4; }
        const k = life[i] / life0[i]; // 점점 어두워지며 사라짐 (더하기 빛이라 어두움 = 투명)
        col[i * 3] = base[i * 3] * k; col[i * 3 + 1] = base[i * 3 + 1] * k; col[i * 3 + 2] = base[i * 3 + 2] * k;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
      for (let j = rings.length - 1; j >= 0; j--) {
        const r = rings[j]; r.t += dt; const k = r.t / TUNE.react.ringTime;
        if (k >= 1) { scene.remove(r.m); r.m.material.dispose(); rings.splice(j, 1); continue; }
        r.m.scale.setScalar(r.size * (0.3 + 0.7 * (1 - (1 - k) ** 3))); r.m.material.opacity = 1 - k;
      }
    },
  };
}
