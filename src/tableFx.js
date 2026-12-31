// 🏓 탁구 바운드·기본 스매시 효과 '또렷한 물결' (docs/dev/smash.md 6장, 사용자 확정 12/31). scene.js가 부름. 보기만 다름, 판정·궤적과 상관없음
//  공을 안 가리게 고리는 탁구대에 납작하게·짧게. 흰색만(공 꼬리 색 = 스핀·팡! 신호라 겹치지 않게), 스매시만 금빛 조금
import * as THREE from 'three';
import { NOISE, pool } from './instPool.js';
import { lite } from './plazaLook.js';
import { HALF_L, HALF_W, TY } from './physics.js';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>';
const rnd = (a, b) => a + Math.random() * (b - a);

export function makeTableFx(scene) {
  const mat = (vertexShader, fragmentShader) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  // ① 탁구대·바닥에 납작하게 깔리는 자국. k: 0 물결 · 1 스매시 물결
  const marks = pool(scene, new THREE.PlaneGeometry(2, 2), 10, mat(`
    attribute vec4 aA, aB; varying vec2 vQ, vW; varying vec4 vB;
    void main() { vQ = position.xy; vB = aB; vec3 p = aA.xyz + vec3(position.x, 0.0, position.y) * aA.w; vW = p.y > 0.3 ? p.xz : vec2(0.0);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); gl_Position.z -= 0.0004 * gl_Position.w; }`, `
    varying vec2 vQ, vW; varying vec4 vB; ${NOISE}
    float band(float d, float w) { float f = fwidth(d); return 1.0 - smoothstep(w - f, w + f, abs(d)); }
    void main() {
      if (abs(vW.x) > ${HALF_W.toFixed(4)} || abs(vW.y) > ${HALF_L.toFixed(4)}) discard;                         // 탁구대 밖으로 안 삐져나오게
      float r = length(vQ), a = atan(vQ.y, vQ.x), t = vB.x, sd = vB.y * 30.0, e = 1.0 - pow(1.0 - t, 3.0), out1 = 1.0 - smoothstep(0.45, 1.0, t);
      vec3 c = vec3(1.0); float k = 0.0, edge = 0.0;
      float R = 0.14 + 0.78 * e, w = mix(0.085, 0.012, e);
      k = band(r - R, w) * out1; edge = band(r - R, w + 0.035) * out1 * 0.35;                                  // 짙은 테: 밝은 탁구대에서도 보이게
      k = max(k, (1.0 - smoothstep(0.0, 0.2, r)) * (1.0 - smoothstep(0.0, 0.35, t)) * 0.9);                     // 닿은 자리 반짝
      if (vB.w > 0.5) {
        float R2 = 0.62 * (1.0 - pow(1.0 - clamp((t - 0.1) / 0.9, 0.0, 1.0), 3.0)); float g = band(r - R2, w * 0.8) * out1 * step(0.1, t);
        float n = 14.0, seg = abs(fract(a / 6.28318 * n + sd) - 0.5), in0 = mix(0.16, 0.72, e), len = mix(0.42, 0.1, t);  // 바깥으로 튀는 빛줄기
        float ray = (1.0 - smoothstep(0.05, 0.09, seg / max(0.2, 1.0 - (r - in0) / len))) * step(in0, r) * step(r, in0 + len) * (1.0 - smoothstep(0.3, 0.75, t));
        c = mix(c, vec3(1.0, 0.82, 0.42), clamp(g + ray * smoothstep(0.2, 0.8, r), 0.0, 1.0)); k = max(k, max(g, ray));
      }
      float al = max(k * 0.92, edge); if (al < 0.01) discard;
      gl_FragColor = vec4(mix(vec3(0.05, 0.08, 0.2), c, k / max(k, edge)), al); ${OUT}
    }`), 3);
  // ② 떠 있는 것(카메라를 봄). k: 1 빠르기 줄(날아가는 쪽으로 늘어남) · 2 공기 고리
  const air = pool(scene, new THREE.PlaneGeometry(2, 2), 72, mat(`
    attribute vec4 aA, aB; attribute vec3 aC; varying vec2 vQ; varying vec4 vB;
    void main() { vQ = position.xy; vB = aB; vec4 mv = viewMatrix * vec4(aA.xyz, 1.0); vec2 o = position.xy * aA.w;
      if (aB.w > 0.5 && aB.w < 1.5) { vec3 d = (viewMatrix * vec4(aC, 0.0)).xyz; float l = length(d) * 0.03 * (1.0 - aB.x * 0.6);
        vec2 u = length(d.xy) > 0.001 ? normalize(d.xy) : vec2(0.0, 1.0); mv.xyz += d / max(0.001, length(d)) * position.y * l; o = vec2(-u.y, u.x) * position.x * aA.w * (1.0 - aB.x); }
      mv.xy += o; gl_Position = projectionMatrix * mv; }`, `
    varying vec2 vQ; varying vec4 vB; ${NOISE}
    void main() {
      float r = length(vQ), a = atan(vQ.y, vQ.x), t = vB.x, sd = vB.y * 30.0, e = 1.0 - pow(1.0 - t, 3.0), al = 0.0; vec3 c = vec3(1.0);
      if (vB.w < 1.5) { al = (1.0 - smoothstep(0.5, 1.0, abs(vQ.x) + vQ.y * vQ.y * 0.6)) * (1.0 - t); c = mix(vec3(1.0, 0.84, 0.46), vec3(1.0), smoothstep(-0.2, 0.7, vQ.y)); }
      else { float R = 0.12 + 0.82 * e, w = mix(0.13, 0.012, e); al = (1.0 - smoothstep(w * 0.7, w, abs(r - R))) * (1.0 - smoothstep(0.4, 1.0, t)); c = mix(vec3(1.0), vec3(1.0, 0.85, 0.5), step(0.5, vB.z)); }
      if (al < 0.01) discard;
      gl_FragColor = vec4(c, al * 0.95); ${OUT}
    }`), 7);

  marks.mesh.userData.noFocus = air.mesh.userData.noFocus = true;
  const sparks = (p, n, v, up, dur, dir = 0) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, q = rnd(0.5, 1.2);
    air.add({ k: 1, x: p[0], y: p[1] + 0.01, z: p[2], s: rnd(0.006, 0.011), dur: dur * rnd(0.7, 1.2), vx: Math.cos(a) * v * q, vz: Math.sin(a) * v * q * (dir ? 0.4 : 1) + dir * v * q, vy: up * rnd(0.5, 1.2), drag: 2.5, g: 7 }); } };
  return {
    // 탁구대·바닥에 튈 때. p = [x, y, z], fast = 팡!, smash = 💥 기본 스매시의 첫 바운드
    bounce(p, { smash = false, fast = false, floor = false } = {}) {
      const q = [p[0], (floor ? 0 : TY) + 0.004, p[2]], x = q[0], y = q[1], z = q[2];
      marks.add({ x, y, z, s: smash ? 0.46 : fast ? 0.2 : 0.14, dur: smash ? 0.5 : fast ? 0.34 : 0.3, k: smash ? 1 : 0 });
      if (lite.step >= 3) return; // 화질 '하'부터 불꽃 줄 없음 (고리만)
      if (smash) sparks(q, 14, 1.8, 2, 0.45); else if (fast) sparks(q, 5, 0.9, 0.9, 0.24);
    },
    // 💥 기본 스매시 출발. dir = 공이 날아가는 쪽 z 부호
    launch(p, dir) {
      const [x, y, z] = p;
      air.add({ k: 2, x, y, z, s: 0.22, dur: 0.32 }); air.add({ k: 2, x, y, z: z + dir * 0.25, s: 0.17, dur: 0.34, wait: 0.03, pow: 0 }); air.add({ k: 2, x, y, z: z + dir * 0.55, s: 0.12, dur: 0.34, wait: 0.06 }); if (lite.step < 3) sparks(p, 16, 3, 0.8, 0.4, dir);
    },
    update(dt) {
      marks.write(dt);
      air.write(dt, (o) => { const d = Math.exp(-(o.drag || 0) * dt); o.vx *= d; o.vz *= d; o.vy = o.vy * d - (o.g || 0) * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; });
    },
    meshes: [marks.mesh, air.mesh],
  };
}
