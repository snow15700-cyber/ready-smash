// 🍞 챌린지 빵집의 장치 (docs/dev/kimch.md 4장): 하얀 빵 진열장 · 가게 뒷문 · 이름 접시 · 불 꺼짐 · 카메라 연출
// 빵집(look/rooms/bakery)은 안 건드리고 위에 따로 얹는다 (그늘 그림을 다시 굽지 않게). 보기만 — 판정·공과 상관없음
import * as THREE from 'three';
import { canvasTex, smoothstep } from '../../util.js';

const { sin, min, max, PI } = Math;
const SHELF = { x: 3.15, z: -4.7, ry: -0.42 }, PLATE = { x: -2.1, z: -3.7 }, DOOR = { x: 0.46, z: -8.36 };
const COLS = 5, ROWS = 3;
export const SHELF_MAX = COLS * ROWS;
const lam = (color, o) => new THREE.MeshLambertMaterial({ color, ...o });
const box = (w, h, d, m, x, y, z, p) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); p.add(o); return o; };

// 카메라 자리 { pos, look, fov }
export const SHOT = {
  shelf: { pos: [2.3, 1.3, -2.75], look: [3.15, 1.0, -4.7], fov: 46 },
  plate: { pos: [-1.52, 1.78, -2.55], look: [-2.08, 0.74, -3.62], fov: 40 },
  door: { pos: [0.5, 1.45, -4.6], look: [0.46, 1.1, -8.36], fov: 46 },
  kim: { pos: [0.3, 1.12, -0.35], look: [0, 0.86, -3.2], fov: 42 },
};

export function createBackroom(world) {
  const root = new THREE.Group(); root.visible = false; world.scene.add(root);
  const wood = lam('#a86f40'), dark = lam('#6d4326'), white = lam('#f6f1e6');
  const dimmed = [wood, dark]; // 불이 꺼지면 같이 어두워지는 것 (빵·접시는 조금만)

  // ── 하얀 빵 진열장 ──
  const shelf = new THREE.Group(); shelf.position.set(SHELF.x, 0, SHELF.z); shelf.rotation.y = SHELF.ry; root.add(shelf);
  box(1.7, 0.09, 0.5, wood, 0, 0.045, 0, shelf); box(1.7, 1.55, 0.04, dark, 0, 0.8, -0.23, shelf);
  for (const s of [-1, 1]) box(0.05, 1.6, 0.5, wood, s * 0.84, 0.8, 0, shelf);
  const LY = [0.42, 0.84, 1.26];
  for (const y of LY) { box(1.64, 0.035, 0.44, wood, 0, y - 0.02, 0, shelf); box(1.64, 0.05, 0.02, dark, 0, y - 0.012, 0.225, shelf); }
  box(1.74, 0.06, 0.54, wood, 0, 1.62, 0, shelf);
  const breadG = new THREE.SphereGeometry(0.115, 20, 14);
  const faceTex = canvasTex(128, 128, (g) => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#2a1d1a'; for (const x of [42, 86]) { g.beginPath(); g.ellipse(x, 52, 8, 11, 0, 0, 7); g.fill(); } g.strokeStyle = '#2a1d1a'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(48, 88); g.quadraticCurveTo(64, 82, 80, 88); g.stroke(); });
  const faceM = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, depthWrite: false });
  const faceG = new THREE.SphereGeometry(0.1165, 16, 12, PI / 2 - 0.75, 1.5, PI / 2 - 0.75, 1.5);
  const breadM = lam('#fbf6ea', { emissive: '#fbf6ea', emissiveIntensity: 0 });
  const mkBread = (p, x, y, z) => {
    const b = new THREE.Group(); b.position.set(x, y + 0.08, z); p.add(b);
    const m = new THREE.Mesh(breadG, breadM); m.scale.y = 0.74; b.add(m);
    const f = new THREE.Mesh(faceG, faceM); f.scale.y = 0.74; f.renderOrder = 2; f.visible = false; b.add(f);
    b.visible = false; b.userData = { f, ry: 0, to: 0 };
    return b;
  };
  const breads = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) breads.push(mkBread(shelf, -0.62 + c * 0.31, LY[r], 0.03));
  const order = [7, 5, 9, 2, 12, 6, 8, 10, 0, 4, 14, 11, 3, 13, 1]; // 채워지는 차례 (가운데부터 띄엄띄엄)

  // ── 뒷문 ──
  const door = new THREE.Group(); door.position.set(DOOR.x, 0, DOOR.z); root.add(door);
  for (const s of [-1, 1]) box(0.07, 2.12, 0.1, dark, s * 0.41, 1.06, 0, door);
  box(0.89, 0.08, 0.1, dark, 0, 2.14, 0, door);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 2.08), new THREE.MeshBasicMaterial({ color: '#050306' })); hole.position.set(0, 1.05, -0.01); door.add(hole);
  const peek = new THREE.Group(); peek.position.set(0.06, 1.28, 0.01); peek.visible = false; door.add(peek);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.CircleGeometry(0.02, 16), new THREE.MeshBasicMaterial({ color: '#ff2733' })); e.position.x = s * 0.06; peek.add(e); }
  const hinge = new THREE.Group(); hinge.position.set(-0.375, 0, 0.02); door.add(hinge);
  const leaf = lam('#4b3a34'); dimmed.push(leaf);
  box(0.75, 2.08, 0.05, leaf, 0.375, 1.05, 0.02, hinge); box(0.55, 0.75, 0.012, dark, 0.375, 1.5, 0.048, hinge); box(0.55, 0.75, 0.012, dark, 0.375, 0.6, 0.048, hinge);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 8), lam('#c9a24a')); knob.position.set(0.67, 1.02, 0.08); hinge.add(knob);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.2), new THREE.MeshBasicMaterial({ map: canvasTex(256, 116, (g, w, h) => { g.fillStyle = '#efe6d2'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b2020'; g.font = '700 40px Pretendard, sans-serif'; g.textAlign = 'center'; g.fillText('열지 마세요', w / 2, 72); }), color: '#d8cdb8' }));
  sign.position.set(0.375, 1.55, 0.057); hinge.add(sign); dimmed.push(sign.material);

  // ── 이름 접시 (10단계) ──
  const plate = new THREE.Group(); plate.position.set(PLATE.x, 0, PLATE.z); plate.rotation.y = 0.45; plate.visible = false; root.add(plate);
  const cloth = lam('#2a1216'); const cyl = (r0, r1, h, m, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 36), m); o.position.y = y; plate.add(o); return o; };
  cyl(0.42, 0.42, 0.03, cloth, 0.76); cyl(0.42, 0.36, 0.3, cloth, 0.6); cyl(0.05, 0.07, 0.5, dark, 0.25);
  const china = lam('#f7f3ea', { emissive: '#f7f3ea', emissiveIntensity: 0.12, side: THREE.DoubleSide });
  const dish = new THREE.Group(); dish.position.set(0, 0.822, -0.03); dish.rotation.x = 0.16; plate.add(dish);
  const shards = [];
  for (let i = 0; i < 7; i++) { // 조각 일곱을 붙여 둔 접시: 깨질 때 흩어짐
    const m = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.13, 0.004], [0.15, 0.012], [0.215, 0.034], [0.218, 0.04]].map((p) => new THREE.Vector2(...p)), 5, (i / 7) * PI * 2, (PI * 2) / 7), china);
    dish.add(m); const a = ((i + 0.5) / 7) * PI * 2; shards.push({ m, vx: sin(a), vz: Math.cos(a), k: 0.7 + ((i * 37) % 10) / 14 });
  }
  const myBread = mkBread(dish, 0, 0.01, 0); myBread.scale.setScalar(1.05);
  const nameC = document.createElement('canvas'); nameC.width = 512; nameC.height = 150; const nameT = new THREE.CanvasTexture(nameC); nameT.colorSpace = THREE.SRGBColorSpace;
  const card = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.106), new THREE.MeshBasicMaterial({ map: nameT, side: THREE.DoubleSide })); card.position.set(0, 0.82, 0.34); card.rotation.x = -0.55; plate.add(card);
  const setName = (nick) => { const g = nameC.getContext('2d'); g.fillStyle = '#efe6d2'; g.fillRect(0, 0, 512, 150); g.strokeStyle = '#8a2028'; g.lineWidth = 6; g.strokeRect(12, 12, 488, 126); g.fillStyle = '#2b1414'; g.textAlign = 'center'; let s = 72; do g.font = `700 ${s}px 'Gowun Batang', serif`; while (g.measureText(nick).width > 440 && (s -= 4) > 24); g.fillText(nick, 256, 75 + s * 0.34); nameT.needsUpdate = true; };

  // ── 화덕의 붉은 빛 (불이 꺼지면 이것만) ──
  const glowT = canvasTex(128, 128, (g) => { const q = g.createRadialGradient(64, 64, 2, 64, 64, 64); q.addColorStop(0, 'rgba(255,120,60,1)'); q.addColorStop(0.35, 'rgba(210,40,20,.45)'); q.addColorStop(1, 'rgba(120,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowT, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); glow.position.set(-1.5, 1.4, -6.6); glow.scale.setScalar(5.5); root.add(glow);
  const base = new Map(dimmed.map((m) => [m, m.color.clone()]));

  const hemi = world.scene.children.find((o) => o.isHemisphereLight), sun = world.scene.children.find((o) => o.isDirectionalLight && o.castShadow) || world.scene.children.find((o) => o.isDirectionalLight);
  const C = new THREE.Color(), R1 = new THREE.Color('#ff8a70');
  const st = { on: false, dark: 0, want: 0, doorT: 0, doorWant: 0, peek: 0, breakT: -1, shot: null, k: 0, from: null, lit: false, flick: 0 };

  const api = {
    st, root, breads,
    show(on) { st.on = on; root.visible = on; if (!on) { api.light(0, true); st.shot = null; st.k = 0; st.doorT = st.doorWant = 0; st.breakT = -1; world.baseFocus = 0; } },
    // 진열장의 하얀 빵 수. face: 얼굴이 드러남
    setBreads(n, faces = false) { order.forEach((i, k) => { const b = breads[i]; b.visible = k < n; b.userData.f.visible = faces; if (!faces) b.rotation.y = b.userData.to = 0; else { b.rotation.y = b.userData.to = PI + (k % 3 - 1) * 0.5; } }); },
    // 등을 돌리고 있던 빵 n개가 이쪽을 봄 (얼굴은 카메라 쪽으로)
    turnBreads(n, now = false) { let k = 0; for (const i of order) { const b = breads[i], u = b.userData; if (!b.visible || u.look || k >= n) continue; k++; u.look = true; u.to = -SHELF.ry - 0.62; if (now) b.rotation.y = u.to; } },
    resetTurn() { for (const b of breads) b.userData.look = false; },
    door(open) { st.doorWant = open ? 1 : 0; }, peek(on) { peek.visible = on; },
    plate(on, nick) { plate.visible = on; st.breakT = -1; myBread.visible = false; for (const s of shards) { s.m.position.set(0, 0, 0); s.m.rotation.set(0, 0, 0); } if (on) setName(nick); },
    breadOnPlate() { myBread.visible = true; myBread.userData.f.visible = true; myBread.rotation.set(-0.6, 0, 0); },
    breakPlate() { st.breakT = 0; },
    // 0 = 불 켜짐 ~ 1 = 화덕 불빛만. now = 한 번에
    light(k, now = false) { st.want = k; if (now) { st.dark = k; apply(); } },
    flicker(sec = 0.5) { st.flick = sec; },
    shot(s, now = false) { st.shot = s ? { ...s } : null; if (now) { st.k = 1; st.pos = st.look = null; } }, // 카메라 연출 (null = 경기 카메라로, now = 처음부터 그 자리)
    get dark() { return st.dark; },
    tick(dt, now) {
      if (!st.on) return;
      if (st.flick > 0) st.flick -= dt;
      st.dark += Math.sign(st.want - st.dark) * min(Math.abs(st.want - st.dark), dt * 1.6);
      apply(st.flick > 0 && sin(now * 47) > 0.1 ? 0.35 : 0);
      st.doorT += (st.doorWant - st.doorT) * min(1, dt * 0.9); hinge.rotation.y = smoothstep(min(1, st.doorT * 1.05)) * 1.75; // 안쪽(내 쪽)으로 끼익
      for (const b of breads) if (b.visible) { const d = b.userData.to - b.rotation.y; if (Math.abs(d) > 0.002) b.rotation.y += d * min(1, dt * 2.2); }
      if (st.breakT >= 0) { st.breakT += dt; const t = st.breakT; for (const s of shards) { s.m.position.set(s.vx * t * s.k * 0.9, max(-0.76, 1.5 * t * s.k - 4.9 * t * t), s.vz * t * s.k * 0.9); s.m.rotation.set(t * 5 * s.k, 0, t * 4 * s.vx); } }
      glow.material.opacity = st.dark * (0.72 + sin(now * 9) * 0.07 + sin(now * 5.3) * 0.08); glow.visible = st.dark > 0.01;
    },
    // 경기 카메라를 그린 다음에 불림 (main.js): 연출 자리로 부드럽게
    cam(dt) {
      if (!st.on || (!st.shot && st.k <= 0)) return;
      if (st.shot) st.last = st.shot;
      st.k = max(0, min(1, st.k + (st.shot ? dt : -dt) / 0.9));
      const c = world.camera, k = smoothstep(st.k), s = st.last;
      st.pos ||= new THREE.Vector3(...s.pos); st.look ||= new THREE.Vector3(...s.look);
      if (st.k < 0.03) { st.pos.set(...s.pos); st.look.set(...s.look); }
      st.pos.lerp(C3.set(...s.pos), min(1, dt * 3.2)); st.look.lerp(C3.set(...s.look), min(1, dt * 3.2));
      const e = c.position.clone(), f = new THREE.Vector3(0, 0, -1).applyQuaternion(c.quaternion).multiplyScalar(5).add(e);
      const wide = max(1, 1.2 / c.aspect); // 세로 화면: 더 넓게
      const fov = c.fov; st.fov0 = fov;
      c.position.lerpVectors(e, st.pos, k); c.lookAt(f.lerp(st.look, k)); c.fov = fov + (min(92, s.fov * wide) - fov) * k; c.updateProjectionMatrix(); st.fovSet = true;
    },
    // 다음 프레임 경기 카메라 전에 화각을 되돌림
    camReset() { if (st.fovSet) { world.camera.fov = st.fov0; world.camera.updateProjectionMatrix(); st.fovSet = false; } },
  };
  const C3 = new THREE.Vector3();
  function apply(cut = 0) {
    const d = max(0, st.dark - cut), a = world.arena;
    world.baseFocus = d * 0.8;
    const f = Math.pow(1 - 0.72 * d, 2.2);
    for (const [m, c] of base) m.color.copy(c).multiplyScalar(f);
    breadM.color.set('#fbf6ea').multiplyScalar(1 - d * 0.55);
    if (d > 0.001 || st.lit) { // 선수·탁구대에 닿는 빛도 붉고 어둡게 (공은 흰색 그대로 보이게 바닥값을 둠)
      const L = a?.light; if (L) { hemi.intensity = L.hemi[2] * (1 - d * 0.5); sun.intensity = L.sun[1] * (1 - d * 0.55); sun.color.copy(C.set(L.sun[0])).lerp(R1, d * 0.75); }
      st.lit = d > 0.001;
    }
  }
  return api;
}
