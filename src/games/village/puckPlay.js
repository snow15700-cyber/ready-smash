// 🏒 퍽 놀이 화면 (docs/dev/village.md 23장 3단계): 몸으로 부딪쳐 골대에 넣으면 축포
//  내 몸이 닿았는지는 내 화면에서만 정하고 '친 뒤의 자리·속도' 1건만 보냄 → 모두 같은 규칙(puckSim.js)으로 굴림
import * as THREE from 'three';
import { LAKE_Y } from './map.js';
import { PUCK, GOAL, STEP, stepPuck, hitPuck, packPuck, cleanPuck, newer } from './puckSim.js';
import { playCrowd, playFloor, playTable, playWhoosh } from '../../audio.js';

const PARTY = 2600, GAP = 130, STUCK = 3000, SAVE = 450; // 축포 뒤 다시 가운데로 ms · 내가 다시 칠 수 있을 때까지 ms · 골 소식이 안 올 때 ms · 🧤 골대 앞에 누가 있으면 막았다는 소식을 기다리는 ms
const COLORS = [0xffc400, 0xff3b30, 0x1e88ff, 0x1fbf5b, 0xff3fa4, 0x8a4dff];

// 🎆 폭죽·색종이·얼음 가루: 움직임은 그래픽카드가 계산 · 그리기 1번 · 없을 땐 안 그림
export function createSparks(scene) {
  const N = 640, g = new THREE.BufferGeometry(), A = { position: 3, vel: 3, tint: 3, info: 4 }, a = {}; // info = 태어난 때 · 사는 초 · 크기 · 떨어지는 세기
  for (const [k, n] of Object.entries(A)) g.setAttribute(k, a[k] = new THREE.BufferAttribute(new Float32Array(N * n), n).setUsage(THREE.DynamicDrawUsage));
  a.info.array.fill(-99);
  const mat = new THREE.ShaderMaterial({
    uniforms: { now: { value: 0 }, px: { value: 600 } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec3 vel, tint; attribute vec4 info; uniform float now, px; varying vec3 c; varying float a; void main(){ float t = now - info.x, k = t / max(info.y, 0.01); a = t < 0.0 || k > 1.0 ? 0.0 : 1.0 - k * k * k * k; c = tint; vec3 p = position + vel * (1.0 - exp(-1.6 * t)) / 1.6 - vec3(0.0, info.w * t * t * 0.5, 0.0); vec4 m = modelViewMatrix * vec4(p, 1.0); gl_Position = a > 0.0 ? projectionMatrix * m : vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = clamp(info.z * px / max(0.5, -m.z), 1.5, 40.0); }',
    fragmentShader: 'varying vec3 c; varying float a; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5 || a <= 0.0) discard; gl_FragColor = vec4(c, a * smoothstep(0.5, 0.3, d)); }',
  });
  const mesh = new THREE.Points(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; scene.add(mesh);
  let at = 0, end = 0; const c = new THREE.Color();
  return {
    add(x, y, z, vx, vy, vz, color, t0, life, size, grav) {
      a.position.setXYZ(at, x, y, z); a.vel.setXYZ(at, vx, vy, vz); c.set(color).convertLinearToSRGB(); a.tint.setXYZ(at, c.r, c.g, c.b); a.info.setXYZW(at, t0, life, size, grav);
      at = (at + 1) % N; end = Math.max(end, t0 + life); for (const k in a) a[k].needsUpdate = true;
    },
    tick(now, h) { mesh.visible = now < end; mat.uniforms.now.value = now; mat.uniforms.px.value = h; },
    dispose() { mesh.removeFromParent(); g.dispose(); mat.dispose(); },
  };
}

// o = { scene, trails(), myId(), name(id), send(m), lead(), guard(x, z) → 그 둘레에 다른 사람이 있나, me() → { on(얼음 위), x, z, v }, height() → 화면 높이 px, onGoal(이름, km/h), onMine()(내가 넣음) }
export function createPuckPlay(o) {
  const p = { x: PUCK.start[0], z: PUCK.start[1], vx: 0, vz: 0 }, S = { n: 0, by: null, goal: 0 };
  let at = performance.now(), hitT = -1e9, back = 0, netT = 0, pend = null, ox = 0, oz = 0, was = null, bang = 0, roll = 0; const later = [];
  const near = () => { const m = o.me(); return Math.hypot(m.x - p.x, m.z - p.z) < 32; };
  // 모양: 까만 퍽 + 노란 띠 (멀리서도 보이게) + 그림자
  const g = new THREE.Group(), mats = [new THREE.MeshLambertMaterial({ color: 0x2b303b }), new THREE.MeshLambertMaterial({ color: 0xffc93c, emissive: 0x5a3c00 }), new THREE.MeshBasicMaterial({ color: 0x1f3350, transparent: true, opacity: 0.25, depthWrite: false })];
  const geos = [new THREE.CylinderGeometry(PUCK.r, PUCK.r, 0.17, 20), new THREE.CylinderGeometry(PUCK.r + 0.012, PUCK.r + 0.012, 0.055, 20, 1, true), new THREE.CircleGeometry(PUCK.r * 1.35, 18).rotateX(-Math.PI / 2)];
  geos.forEach((q, i) => { const m = new THREE.Mesh(q, mats[i]); m.position.y = i < 2 ? 0.115 : 0.028; g.add(m); });
  o.scene.add(g);
  const sparks = createSparks(o.scene);

  function ice(x, z, k, now) { for (let i = 0; i < 5 + k * 1.4; i++) { const a = Math.random() * 6.28, s = (0.6 + Math.random()) * (0.5 + k * 0.16); sparks.add(x, LAKE_Y + 0.12, z, Math.cos(a) * s, 0.8 + Math.random() * k * 0.2, Math.sin(a) * s, 0xffffff, now, 0.35 + Math.random() * 0.3, 0.07, 6); } }
  function party(side, now) {
    const R = Math.random, x = side * (GOAL.x + 0.5), z = GOAL.z;
    for (let i = 0; i < 110; i++) sparks.add(x, 0.7, z + (R() - 0.5) * GOAL.half * 2, -side * R() * 5 + (R() - 0.5) * 2, 3 + R() * 6, (R() - 0.5) * 5, COLORS[i % 6], now, 1.6 + R() * 0.9, 0.2, 4); // 색종이
    for (let b = 0; b < 3; b++) { // 폭죽 3발
      const t = now + 0.15 + b * 0.38, bx = x - side * (b === 1 ? 2.4 : 0.6), by = 3.6 + (b % 2) * 1.2, bz = z + (b - 1) * 2.4, col = COLORS[(b * 2 + ((R() * 2) | 0)) % 6];
      for (let i = 0; i < 10; i++) sparks.add(bx, LAKE_Y + 1, bz, 0, (by - 0.8) * 2.6 * (0.8 + i * 0.03), 0, 0xffe9a8, t - 0.28 + i * 0.015, 0.3, 0.09, 0);
      for (let i = 0; i < 80; i++) { const u = R() * 2 - 1, a = R() * 6.28, q = Math.sqrt(1 - u * u), s = 5 + R() * 1.6; sparks.add(bx, by, bz, Math.cos(a) * q * s, u * s, Math.sin(a) * q * s, i % 5 ? col : 0xffffff, t, 1.1 + R() * 0.6, 0.24, 2.4); }
      later.push([t, 'bang']);
    }
  }
  function score(side, by, speed, now) {
    S.goal = side; back = performance.now() + PARTY; netT = 0; p.vx *= 0.1; p.vz *= 0.1;
    if (!near()) return;
    party(side, now / 1000); playCrowd('roar', 1, null, 4); o.onGoal(o.name(by), Math.round(speed * 3.6));
  }
  const center = () => { [p.x, p.z] = PUCK.start; p.vx = p.vz = 0; S.goal = 0; back = netT = 0; pend = null; ox = oz = 0; };
  const declare = (side, speed, t) => { pend = null; S.n++; say({ g: side, s: Math.round(speed * 100), t: Math.round(t) }); score(side, S.by, speed, t); if (S.by === o.myId()) o.onMine?.(); };
  const say = (extra) => o.send({ k: 'pk', n: S.n, ...packPuck(p), ...extra });

  // 때(ms) t까지 굴림. me = 내 몸(있으면 부딪힘까지)
  function run(t, me) {
    let sec = Math.min(12, (t - at) / 1000); const all = sec; at = t;
    const steps = Math.floor(sec / STEP + (run.rest || 0)); run.rest = sec / STEP + (run.rest || 0) - steps;
    for (let i = 1; i <= steps; i++) {
      const left = (steps - i) * STEP * 1000;
      if (back) { if (t - left >= back) center(); continue; } // 축포 중
      if (netT || pend) continue;
      if (me && t - left - hitT > GAP) {
        const k = i / steps, pow = hitPuck(p, was.x + (me.x - was.x) * k, was.z + (me.z - was.z) * k, me.v);
        if (pow) {
          hitT = t - left; S.n++; S.by = o.myId();
          say({ t: Math.round(t - left) });
          ice(p.x, p.z, pow, t / 1000); if (pow > 1) playTable(1.5 + pow * 0.55); if (pow > 8.5) playWhoosh();
        }
      }
      const q = stepPuck(p);
      if (q.wall > 1.2 && all < 0.5 && t - bang > 90 && near()) { bang = t; playFloor(Math.min(6, q.wall * 0.6)); }
      if (q.goal && S.by) {
        if (S.by !== o.myId()) { netT = t; p.vx = p.vz = 0; continue; } // 넣은 사람이 알려 줄 때까지 그물 안에
        const speed = Math.hypot(p.vx, p.vz) || q.wall;
        if (o.guard?.(q.goal * GOAL.x, GOAL.z)) { pend = { at: t - left + SAVE, side: q.goal, speed }; p.vx = p.vz = 0; } else declare(q.goal, speed, t - left); // 🧤 막은 사람은 자기 화면에서 막으므로 잠깐 기다렸다 정함
      }
    }
    if (pend && t >= pend.at) declare(pend.side, pend.speed, t);
    if (netT && t - netT > STUCK && o.lead()) { S.n++; S.by = o.myId(); center(); say({ t: Math.round(t) }); } // 넣은 사람이 나가 버림
  }
  return {
    S, p,
    tick(dt) {
      const t = performance.now(), me = o.me(), ok = me.on && was && t - at < 1500 && Math.hypot(me.x - was.x, me.z - was.z) < 4;
      run(t, ok ? me : null); was = me.on ? { x: me.x, z: me.z } : null;
      const e = Math.exp(-dt * 9); ox *= e; oz *= e;
      const sp = Math.hypot(p.vx, p.vz); roll += sp * dt * 0.5;
      g.position.set(p.x + ox, LAKE_Y, p.z + oz); g.rotation.y = roll;
      if (sp > 2.5 && !back) o.trails()?.put('puck', p.x + ox, p.z + oz, Math.atan2(-p.vx, -p.vz), 0, t / 1000); else o.trails()?.lift('puck');
      while (later.length && later[0][0] <= t / 1000) { later.shift(); if (near()) { playFloor(6); playTable(6); } }
      sparks.tick(t / 1000, o.height());
    },
    // 다른 사람이 친 소식 (age = 늦은 ms)
    onMsg(id, m, age) {
      const q = cleanPuck(m); if (!q) return;
      const c = { ...q, by: q.by || id }; if (!newer(c, S)) return;
      const t = performance.now();
      const X = p.x + ox, Z = p.z + oz, party0 = !!back;
      S.n = c.n; S.by = c.by; S.goal = 0; back = netT = 0; pend = null; run.rest = 0;
      p.x = q.x; p.z = q.z; p.vx = q.vx; p.vz = q.vz;
      if (q.goal) score(q.goal, c.by, q.speed, t);
      else {
        const m0 = o.me(); at = t - age; hitT = Math.min(hitT, at - GAP); if (m0.on) was ||= { x: m0.x, z: m0.z }; run(t, m0.on ? m0 : null); // 🧤 앞으로 감는 동안에도 내 몸에 막힘
        const pow = Math.hypot(q.vx, q.vz); if (near() && !party0 && pow > 1) { ice(q.x, q.z, pow * 0.6, t / 1000); playTable(1.5 + pow * 0.35); } }
      ox = X - p.x; oz = Z - p.z; if (party0 || Math.hypot(ox, oz) > 9) ox = oz = 0;
    },
    joined() { S.n = 0; S.by = null; }, // 마을에 새로 붙음 → 먼저 있던 사람 것을 따름
    welcome() { if (!S.n) return; const q = back || netT || pend ? { x: PUCK.start[0], z: PUCK.start[1], vx: 0, vz: 0 } : p; o.send({ k: 'pk', n: S.n, ...packPuck(q), by: S.by || o.myId(), t: Math.round(performance.now()) }); },
    // 퍽을 누르면 그 너머까지 달려가서 치게 (누른 자리가 퍽 둘레면) → [x, z]
    aim(x, z, sx, sz) { if (back || Math.hypot(x - p.x, z - p.z) > 1.3) return [x, z]; const dx = p.x - sx, dz = p.z - sz, d = Math.hypot(dx, dz) || 1; let L = 5; while (L > 0 && Math.hypot(p.x + (dx / d) * L, p.z + (dz / d) * L) > PUCK.edge) L -= 0.5; return [p.x + (dx / d) * L, p.z + (dz / d) * L]; },
    dispose() { g.removeFromParent(); for (const q of [...geos, ...mats]) q.dispose(); sparks.dispose(); },
  };
}
