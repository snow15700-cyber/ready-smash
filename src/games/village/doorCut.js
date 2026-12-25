// 🎬 문 열고 들어가기 (docs/dev/cutscene.md 4장) — 문이 열림 → 걸어 들어감 → 빛 → (막 뒤에서 장소 바꿈) → 두 걸음 걸어 들어와 평소 카메라로
//  · 건물의 문은 벽과 한 덩어리라 못 염 → 연출 동안만 똑같이 생긴 문짝과 '문 너머 그림'을 그 앞에 세움 (평소 무게 0)
//  · 보기만: 내 진짜 자리(st)는 안 바꾸고 그리는 자리·카메라만 덮어씀 → 남에게 보내는 소식 0건
//  · 틀: 문턱 가운데 = (0, 0, 0), +z = 바깥. 부르는 순서 = go(빛이 다 찰 때까지) → 장소 바꿈 → arrive → 저절로 끝 (끊기 = end)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { playDoor } from '../../audio.js';

const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const swing = (t) => { t = clamp(t, 0, 1) - 1; return 1 + 2.4 * t * t * t + 1.4 * t * t; }; // 활짝 → 살짝 더 → 제자리
const turn = (a, b, k) => { const d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)) * k; };
// 시간표(초, 문 앞에 닿은 뒤부터) · 빛 = 화면을 덮는 데 걸리는 시간 · 다 덮이는 때 = LIGHT + LIT
const OPEN = 0.45, WALK0 = 0.24, WALK = 0.58, LIGHT = 0.5, LIT = 0.3, ARRIVE = { in: 0.5, out: 0.65 };
const FRONT = 1.45, RUN = 5.5; // 문 앞에 서는 거리(m) · 거기까지 걷는 빠르기

function box(w, h, d, c, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d).translate(x, y, z), n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
function pic(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
// 문 너머: 따뜻한 가게 안 (마루가 안으로 모임 · 소파 · 책장 · 등)
const shopPic = () => pic(256, 336, (c, w, h) => {
  const wall = c.createLinearGradient(0, 0, 0, h); wall.addColorStop(0, '#ffe9b8'); wall.addColorStop(1, '#ffdc9a'); c.fillStyle = wall; c.fillRect(0, 0, w, h);
  c.fillStyle = '#d79a5e'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, 262); c.lineTo(48, 212); c.lineTo(208, 212); c.lineTo(w, 262); c.lineTo(w, h); c.fill();
  c.strokeStyle = 'rgba(140,82,40,.35)'; c.lineWidth = 2; for (let i = -4; i <= 4; i++) { c.beginPath(); c.moveTo(128 + i * 18, 212); c.lineTo(128 + i * 46, h); c.stroke(); }
  c.fillStyle = 'rgba(214,158,96,.4)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(48, 40); c.lineTo(48, 212); c.lineTo(0, 262); c.fill(); c.beginPath(); c.moveTo(w, 0); c.lineTo(208, 40); c.lineTo(208, 212); c.lineTo(w, 262); c.fill();
  c.fillStyle = '#e2705c'; c.beginPath(); c.roundRect(62, 168, 84, 34, 10); c.fill(); c.fillStyle = '#ef8068'; c.beginPath(); c.roundRect(56, 190, 96, 34, 10); c.fill();
  c.fillStyle = '#a8713f'; c.fillRect(164, 116, 38, 104); for (let y = 0; y < 3; y++) { c.fillStyle = '#6e4526'; c.fillRect(168, 122 + y * 32, 30, 26); ['#e0533c', '#4f86c6', '#f2c14e', '#7fbfa8'].forEach((q, i) => { c.fillStyle = q; c.fillRect(170 + i * 7, 128 + y * 32 + (i % 2) * 3, 5, 20 - (i % 2) * 3); }); }
  const glow = c.createRadialGradient(128, 74, 4, 128, 110, 190); glow.addColorStop(0, 'rgba(255,255,236,1)'); glow.addColorStop(0.16, 'rgba(255,246,206,.75)'); glow.addColorStop(1, 'rgba(255,236,180,0)'); c.fillStyle = glow; c.fillRect(0, 0, w, h);
});
// 문 너머: 눈 오는 푸른 저녁 마을
const snowPic = () => pic(256, 336, (c, w, h) => {
  const sky = c.createLinearGradient(0, 0, 0, 230); sky.addColorStop(0, '#5a78b8'); sky.addColorStop(1, '#c3d4f2'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
  c.fillStyle = '#93abd6'; c.beginPath(); c.moveTo(0, 196); c.lineTo(70, 128); c.lineTo(130, 184); c.lineTo(190, 140); c.lineTo(w, 190); c.lineTo(w, 240); c.lineTo(0, 240); c.fill();
  for (const [x, y, s] of [[38, 196, 1], [196, 190, 1.15], [112, 184, 0.7]]) { c.fillStyle = '#6d5f7c'; c.fillRect(x - 17 * s, y - 16 * s, 34 * s, 30 * s); c.fillStyle = '#f4f8ff'; c.beginPath(); c.moveTo(x - 24 * s, y - 14 * s); c.lineTo(x, y - 36 * s); c.lineTo(x + 24 * s, y - 14 * s); c.fill(); c.fillStyle = '#ffd98a'; c.fillRect(x - 7 * s, y - 8 * s, 14 * s, 12 * s); }
  const snow = c.createLinearGradient(0, 200, 0, h); snow.addColorStop(0, '#dfe9fb'); snow.addColorStop(1, '#f7faff'); c.fillStyle = snow; c.fillRect(0, 206, w, h);
  c.fillStyle = 'rgba(255,255,255,.9)'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc((i * 73) % w, (i * 131) % h, 1.4 + (i % 3), 0, 7); c.fill(); }
});
const spillPic = () => pic(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });

/* 문 한 벌. in = 가게 안쪽 유리문(store.js와 같은 크기·색) · out = 가게 바깥 민트 문(shops.js furnShop과 같은 크기·색) */
const SPEC = {
  out: { w: 0.86, h: 2.26, y: 0.12, z: 0.3, wall: 0.255, max: 1.75, pic: shopPic, spill: 0xffd48a, leaf: (s) => [box(0.84, 2.26, 0.08, 0x9cc1b8, -s * 0.43, 1.13, 0), box(0.05, 0.42, 0.12, 0xf2c14e, -s * 0.77, 1.08, 0.02)], pane: [0.58, 1.8, 1.22], glass: 0xffefb3, clear: 0.96,
    jamb: () => [box(0.14, 2.46, 0.2, 0xb07a4a, -0.95, 1.35, 0.16), box(0.14, 2.46, 0.2, 0xb07a4a, 0.95, 1.35, 0.16), box(2.04, 0.14, 0.2, 0xb07a4a, 0, 2.48, 0.16)] },
  in: { w: 0.74, h: 2.05, y: 0, z: 0, wall: 1.15, max: 1.5, pic: snowPic, spill: 0xbcd2ff, leaf: (s) => [[0.08, 2.05, 0.04, 1.03], [0.08, 2.05, 0.7, 1.03], [0.66, 0.1, 0.37, 2.0], [0.66, 0.5, 0.37, 0.26], [0.66, 0.06, 0.37, 1.15]].map(([w, h, x, y]) => box(w, h, 0.07, 0x3f8f86, s * (x - 0.74), y, 0)).concat(box(0.035, 0.42, 0.05, 0xf2c14e, s * (0.14 - 0.74), 1.15, -0.07)), pane: [0.62, 1.4, 1.25], glass: 0x9fb6e2, clear: 0.6, jamb: null },
};
function makeDoor(kind) {
  const S = SPEC[kind], g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ vertexColors: true }), glass = new THREE.MeshBasicMaterial({ color: S.glass, transparent: true, opacity: S.clear, side: THREE.DoubleSide }), leaves = [];
  g.name = 'door-cut'; g.visible = false;
  for (const s of [-1, 1]) {
    const h = new THREE.Group(), list = S.leaf(s), m = new THREE.Mesh(mergeGeometries(list), wood); list.forEach((q) => q.dispose()); h.position.set(s * S.w, S.y, S.z);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(S.pane[0], S.pane[1]), glass); p.position.set(-s * S.w / 2, S.pane[2], 0.045); h.add(m, p); g.add(h); leaves.push([h, s]);
  }
  if (S.jamb) { const list = S.jamb(); g.add(new THREE.Mesh(mergeGeometries(list), wood)); list.forEach((q) => q.dispose()); }
  const big = kind === 'in' ? 1.5 : 1, back = new THREE.Mesh(new THREE.PlaneGeometry(S.w * 2 * big, S.h * big), new THREE.MeshBasicMaterial({ map: S.pic(), side: kind === 'in' ? THREE.BackSide : THREE.FrontSide, fog: false }));
  back.position.set(0, S.y + S.h / 2, S.wall); g.add(back);
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(4, 4.4), new THREE.MeshBasicMaterial({ map: spillPic(), color: S.spill, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  spill.rotation.x = -Math.PI / 2; spill.position.set(0, kind === 'in' ? 0.08 : 0.24, kind === 'in' ? -1 : 1.3); g.add(spill);
  return {
    g, back,
    set(k) { for (const [h, s] of leaves) h.rotation.y = s * S.max * k; spill.material.opacity = 0.5 * clamp(k, 0, 1); }, // k = 0 닫힘 ~ 1 활짝 (바깥쪽으로 열림)
    dispose() { g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); },
  };
}

const HOLD = /^(Key[WASD]|Arrow|Space|Shift|Control|Alt|Meta)/; // 걷던 손은 건너뛰기가 아님
export function createDoorCut({ ren, camera }) {
  const doors = {}, inv = new THREE.Matrix4(), M = new THREE.Matrix4(), v = new THREE.Vector3(), w = new THREE.Vector3();
  let C = null, dead = false; // C = 지금 연출
  const local = (p) => v.set(p[0], p[1], p[2]).applyMatrix4(inv).toArray();
  function off(why) { // 기다리던 쪽에 알림 (한 번만)
    if (!C) return; clearTimeout(C.timer); removeEventListener('pointerdown', skip, true); removeEventListener('keydown', skip, true); const f = C.done; C.done = null; f?.(why);
  }
  function skip(e) {
    if (!C?.done || (e.type === 'keydown' && (e.repeat || HOLD.test(e.code))) || C.t < 0.12 || e.target?.closest?.('#qm, #rm')) return;
    e.preventDefault(); e.stopPropagation(); if (C.phase === 'go') { C.hold = true; off('skip'); } else end('skip');
  }
  function end(why = 'cut') { if (!C) return; off(why); C.door.g.visible = false; for (const s of C.tags || []) s.visible = true; C = null; }
  // f = { kind: 'out'|'in' 어느 쪽 문을 보나, scene, x, y, z, rot }
  function begin(f, phase, o) {
    if (C) end(); const door = prep(f.kind, f.scene); door.g.position.set(f.x, f.y, f.z); door.g.rotation.y = f.rot; door.g.updateMatrixWorld(true); M.copy(door.g.matrixWorld); inv.copy(M).invert();
    C = { f, door, phase, q: o.q || 1, t: 0, o, hold: false, sound: false, ph: 0, from: null, side: 1 }; door.g.visible = true; door.set(phase === 'go' ? 0 : 1);
    addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
    return new Promise((r) => { C.done = r; const me = C; C.timer = setTimeout(() => { if (C === me) (phase === 'go' ? off('late') : end('late')); }, 5000); }); // 탭이 뒤로 가서 화면이 멈춰도 갇히지 않게
  }
  function prep(kind, scene) { // 문 앞에 섰을 때 미리 (문짝 만들기·셰이더)
    const d = (doors[kind] ||= makeDoor(kind)); if (d.g.parent !== scene) { scene.add(d.g); ren.compileAsync?.(d.g, camera, scene).catch(() => {}); } return d;
  }
  const api = {
    get on() { return !!C; }, here: (scene) => C?.f.scene === scene, prep, end, // here = 지금 그리는 곳이 이 문이 있는 곳인가 (빛 속에서 장소가 바뀐 뒤엔 아님)
    /* 문으로 걸어 들어가기 (빛이 다 찼을 때 끝남). o = { q 빠르기 배수, light(ms) 빛을 켤 때 } → 'done' | 'skip' | 'cut' | 'late' */
    go: (f, o) => begin(f, 'go', o),
    /* 바뀐 곳에서 문을 막 지나온 모습 → 내 진짜 자리까지 */
    arrive: (f, o) => begin(f, 'arrive', o),
    // 캐릭터를 놓은 뒤: 그리는 자리만 덮어씀. st = 내 진짜 자리 · y0 = 발밑 높이 함수(바깥) · me = 캐릭터
    pose(dt, st, me, blob, yAt) {
      if (!C) return; if (!C.hold) C.t += Math.min(0.1, dt); const { t, q, phase, f } = C, s = phase === 'go' ? (f.kind === 'out' ? 1 : -1) : f.kind === 'out' ? -1 : 1; // s = 1 이면 안(−z)으로 가는 중
      const home = local([st.x, 0, st.z]), yaw0 = st.yaw - f.rot, face = s > 0 ? 0 : Math.PI; let x, z, yaw, walking = 1, open;
      if (phase === 'go') {
        const near = [0, s * FRONT], d = Math.hypot(home[0] - near[0], home[2] - near[1]); C.A ??= clamp(d / RUN, 0.16, 0.42); const A = C.A, u = t / q, a = ss(u / A), b = clamp((u - A - WALK0) / WALK, 0, 1);
        const short = Math.abs(home[2]) < FRONT, z1 = short ? home[2] : near[1]; // 이미 문에 바짝 서 있으면 뒤로 물러나지 않음
        x = mix(home[0], 0, a); z = mix(mix(home[2], z1, a), -s * 0.35, b * (0.35 + 0.65 * b)); yaw = turn(yaw0, face, ss(u / (A * 0.8))); walking = (u < A && d > 0.3) || b > 0 ? 1 : 0;
        open = swing((u - A) / OPEN); if (u < A) open = 0; if (u >= A && !C.sound) { C.sound = true; playDoor(true); }
        if (u >= A + LIGHT && !C.lit) { C.lit = true; C.o.light?.(LIT * 1000 * q); }
        if (u >= A + LIGHT + LIT && C.done) { C.hold = true; off('done'); }
      } else {
        const T = ARRIVE[f.kind] , u = t / q / T, b = clamp(u / 0.86, 0, 1), k = b * (2 - b); x = mix(0, home[0], k); z = mix(s * 0.35, home[2], k); yaw = turn(face, yaw0, ss((u - 0.6) / 0.4)); walking = b < 1 ? 1 : 0;
        open = f.kind === 'out' ? 1 - ss((u - 0.3) / 0.6) : 1 - ss((u - 0.45) / 0.5); if (u > 0.7 && !C.sound) { C.sound = true; playDoor(false); }
        if (u >= 1) { C.last = true; }
      }
      if (!C.tags) { C.tags = []; me.group.traverse((s) => { if (s.isSprite && s.visible && s.material.sizeAttenuation === false) { s.visible = false; C.tags.push(s); } }); } // 이름표는 문 뒤로 가도 비쳐 보여서 잠깐 숨김
      C.door.set(open); C.door.back.visible = !(f.kind === 'in' && C.side > 0); C.meL = [x, z];
      v.set(x, 0, z).applyMatrix4(M); const y = f.kind === 'out' ? mix(yAt(v.x, v.z), f.y + 0.2, ss((1.3 - z) / 0.4)) : st.y0 ?? 0.05; C.ph += dt * 11 * walking; C.meY = y;
      me.group.position.set(v.x, y, v.z); me.group.rotation.y = yaw + f.rot; me.body.position.y = walking * Math.abs(Math.sin(C.ph)) * 0.07; me.body.rotation.x = -0.13 * walking; me.body.rotation.z = walking * Math.sin(C.ph) * 0.05; me.hands?.sway(performance.now() / 1000, walking, C.ph);
      blob.position.set(v.x, y + 0.02, v.z);
    },
    // 평소 카메라를 정한 뒤: 카메라만 덮어씀. look = 평소에 보는 점 · fp = 1인칭인가
    cam(look, fp) {
      if (!C) return; const f = C.f, u = C.t / C.q, e = local(camera.position.toArray()), l = local(look.toArray()), [mx, mz] = C.meL || [0, 0], my = (C.meY ?? f.y) - f.y;
      let eye, aim;
      if (C.phase === 'go') {
        if (!C.from) { C.side = e[2] > 0 ? 1 : -1; C.from = { a: Math.atan2(e[0], C.side * e[2]), r: Math.hypot(e[0], e[2]), h: e[1], l }; }
        const F = C.from, A = C.A || 0.2, inward = f.kind === 'out', behind = inward || C.side < 0, k = ss(u / (A + 0.5)), n = ss((u - A - 0.2) / 0.62), dz = inward ? -3 : 3;
        if (fp) { const kk = ss(u / (A + 0.15)); eye = [mx, my + 1.3, inward ? Math.max(mz, 0.62) : Math.min(mz, 0.8)]; aim = [mix(l[0], 0, kk), mix(l[1], 1.3, kk), mix(l[2], dz, kk)]; }
        else { // 문을 가운데 두고 등 뒤로 돌아가 다가감 · 가게 안에서 밖의 카메라로 보고 있었으면(벽 투명) 그 자리에서 조금만 다가감
          const a = mix(F.a, F.a * (behind ? 0.08 : 0.8), k), r = mix(mix(F.r, behind ? Math.min(F.r, 4.3) : F.r * 0.85, k), behind ? 2.5 : F.r * 0.75, n), h = mix(mix(F.h, behind ? 2 : F.h * 0.9, k), behind ? 1.65 : F.h * 0.85, n);
          eye = [Math.sin(a) * r, h, C.side * Math.cos(a) * r]; aim = [mix(F.l[0], 0, k), mix(F.l[1], 1.2, k), mix(F.l[2], 0, k)];
        }
      } else {
        const T = ARRIVE[f.kind], k = ss(u / T); if (C.last) { end('done'); return; } // 다 옴 = 이 장부터 평소 카메라
        if (fp) { const st0 = C.meL; eye = [st0[0], my + 1.3, st0[1]]; aim = [l[0] + st0[0] - e[0], l[1], l[2] + st0[1] - e[2]]; }
        else { const s = f.kind === 'in' ? [0, 1.9, 1.9, 0, 1.15, -2.2] : [0.25, 1.75, 4.8, 0, 1.15, 0.2]; eye = [0, 1, 2].map((i) => mix(s[i], e[i], k)); aim = [0, 1, 2].map((i) => mix(s[i + 3], l[i], k)); }
      }
      v.set(...eye).applyMatrix4(M); w.set(...aim).applyMatrix4(M); camera.position.copy(v); camera.lookAt(w);
    },
    // 카메라와 나 사이에 서 있는 사람은 잠깐 안 그림
    clear(fig, blob) {
      if (!C?.meL || !fig.visible) return; const p = local(fig.position.toArray()), e = local(camera.position.toArray()), [mx, mz] = C.meL, dx = e[0] - mx, dz = e[2] - mz, L = dx * dx + dz * dz || 1, k = ((p[0] - mx) * dx + (p[2] - mz) * dz) / L;
      if (k > -0.1 && k < 1.1 && Math.hypot(p[0] - mx - dx * k, p[2] - mz - dz * k) < 0.75) { fig.visible = false; if (blob) blob.visible = false; }
    },
    dispose() { if (dead) return; dead = true; end(); for (const d of Object.values(doors)) d.dispose(); },
  };
  return api;
}
