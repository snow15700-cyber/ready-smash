// 🎬 문 열고 들어가기 (docs/dev/cutscene.md 4장) — 문이 열림 → 걸어 들어감 → 빛 → (막 뒤에서 장소 바꿈) → 두 걸음 걸어 들어와 평소 카메라로
//  · 건물의 문은 벽과 한 덩어리라 못 염 → 연출 동안만 똑같이 생긴 문짝과 '문 너머 그림'을 그 앞에 세움 (평소 무게 0)
//  · 보기만: 내 진짜 자리(st)는 안 바꾸고 그리는 자리·카메라만 덮어씀 → 남에게 보내는 소식 0건
//  · 문짝 만들기 = doorLeaf.js. 문 종류 = SPEC: 'out'·'in' 가구점 바깥·안쪽 · 'hout'·'hin' 내 집 바깥·안쪽 · 계단은 문 없이 stair()
//  · 틀: 문턱 가운데 = (0, 0, 0), +z = 바깥. 부르는 순서 = go(빛이 다 찰 때까지) → 장소 바꿈 → arrive → 저절로 끝 (끊기 = end)
import * as THREE from 'three';
import { playDoor, playStairs } from '../../audio.js';
import { makeDoor, swing } from './doorLeaf.js';

const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const turn = (a, b, k) => { const d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)) * k; };
// 시간표(초, 문 앞에 닿은 뒤부터) · 빛 = 화면을 덮는 데 걸리는 시간 · 다 덮이는 때 = LIGHT + LIT
const OPEN = 0.45, WALK0 = 0.24, WALK = 0.58, LIGHT = 0.5, LIT = 0.3, ARRIVE = { in: 0.5, out: 0.65, hin: 0.5, hout: 0.8 };
const STAIR = { light: 0.34, climb: 0.85, come: 0.6, follow: 0.85 }; // 🪜 계단: 빛을 켤 때 · 오르는 시간(빛에 덮이고도 조금 더) · 도착 · 카메라가 따라가는 만큼
const FRONT = 1.45, RUN = 5.5; // 문 앞에 서는 거리(m) · 거기까지 걷는 빠르기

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
  function end(why = 'cut') { if (!C) return; off(why); if (C.door) C.door.g.visible = false; for (const s of C.tags || []) s.visible = true; C = null; }
  // f = { kind: 'out'|'in' 어느 쪽 문을 보나, scene, x, y, z, rot }
  function begin(f, phase, o) {
    if (C) end(); const door = f.stair ? null : prep(f.kind, f.scene, f.opt);
    if (door) { door.g.position.set(f.x, f.y, f.z); door.g.rotation.y = f.rot; door.g.updateMatrixWorld(true); M.copy(door.g.matrixWorld); } else M.identity(); inv.copy(M).invert();
    C = { f, door, S: door?.S, phase, q: o.q || 1, t: 0, o, hold: false, sound: false, ph: 0, from: null, side: 1 }; if (door) { door.g.visible = true; door.set(phase === 'go' ? 0 : 1); door.fade(1); }
    addEventListener('pointerdown', skip, true); addEventListener('keydown', skip, true);
    return new Promise((r) => { C.done = r; const me = C; C.timer = setTimeout(() => { if (C === me) (phase === 'go' ? off('late') : end('late')); }, 5000); }); // 탭이 뒤로 가서 화면이 멈춰도 갇히지 않게
  }
  function prep(kind, scene, opt) { // 문 앞에 섰을 때 미리 (문짝 만들기·셰이더)
    const d = (doors[kind] ||= makeDoor(kind, opt)); if (d.g.parent !== scene) { scene.add(d.g); ren.compileAsync?.(d.g, camera, scene).catch(() => {}); } return d;
  }
  function noTag(me) { if (C.tags) return; C.tags = []; me.group.traverse((s) => { if (s.isSprite && s.visible && s.material.sizeAttenuation === false) { s.visible = false; C.tags.push(s); } }); } // 이름표는 문 뒤로 가도 비쳐 보여서 잠깐 숨김
  const body = (me, k) => { me.body.position.y = k * Math.abs(Math.sin(C.ph)) * 0.07; me.body.rotation.x = -0.13 * k; me.body.rotation.z = k * Math.sin(C.ph) * 0.05; me.hands?.sway(performance.now() / 1000, k, C.ph); };
  // 🪜 계단: f.stair = { from, to(z), y(z) } — 오르내리는 동안 몸은 계단 위에 그리고, 카메라는 평소 자리에서 그만큼 따라감
  function poseStair(st, me, blob) {
    const { t, q, phase, f } = C, R = f.stair, u = t / q, y0 = 0.05; let z, x, yaw, walk = 1; noTag(me);
    if (!C.sound) { C.sound = true; playStairs(q); }
    if (phase === 'go') {
      const A = C.A ??= clamp(Math.hypot(st.x, st.z - R.from) / RUN, 0.06, 0.3), a = ss(u / A), b = clamp((u - A) / STAIR.climb, 0, 1), face = R.to > R.from ? Math.PI : 0;
      x = mix(st.x, 0, a); z = mix(mix(st.z, R.from, a), R.to, b); yaw = turn(st.yaw, face, a);
      if (u >= A + STAIR.light && !C.lit) { C.lit = true; C.o.light?.(LIT * 1000 * q); }
      if (u >= A + STAIR.light + LIT && C.done) { C.hold = true; off('done'); }
    } else {
      const v1 = u / STAIR.come, b = clamp(v1 / 0.88, 0, 1), k = b * (2 - b), face = st.z > R.from ? Math.PI : 0;
      x = mix(0, st.x, k); z = mix(R.from, st.z, k); yaw = turn(face, st.yaw, ss((v1 - 0.6) / 0.4)); walk = b < 1 ? 1 : 0; if (v1 >= 1) C.last = true;
    }
    const y = R.y(z); C.d = [x - st.x, y - y0, z - st.z]; C.meL = [x, z]; me.group.position.set(x, y, z); me.group.rotation.y = yaw; body(me, walk); blob.position.set(x, y + 0.02, z);
  }
  function camStair(look, fp) {
    if (C.last) { end('done'); return; } const d = C.d || [0, 0, 0], R = C.f.stair;
    if (!fp) { v.set(...d).multiplyScalar(STAIR.follow); camera.position.add(v); w.copy(look).add(v); camera.lookAt(w); return; }
    const p = camera.position; w.copy(look).sub(p); // 1인칭: 갈 때는 계단 쪽으로 고개를 돌림 · 올 때는 끝나고 볼 쪽 그대로 (그쪽이 걷는 쪽과 다르면 높이만 — 뒷걸음처럼 안 보이게)
    if (C.phase === 'go') { const s = Math.sign(R.to - R.from), up = R.y(R.to) > R.y(R.from) ? 1 : -1, k = ss(C.t / C.q / ((C.A || 0.1) + 0.2)); w.normalize().lerp(v.set(0, up * 0.35, s), k); v.set(...d); }
    else { const s = Math.sign(p.z + 0 - R.from); v.set(...d); if (w.z * s < 0) { v.x = 0; v.z = 0; } }
    p.add(v); w.add(p); camera.lookAt(w);
  }
  const api = {
    get free() { return !!C && C.phase === 'arrive' && C.f.kind === 'hout'; }, // 집 밖으로 나온 뒤 = 진짜로 걸어 나감 (문과 카메라만 연출)
    /* 🪜 f = { scene, stair } · phase 'go' | 'arrive' */
    stair: (f, phase, o) => begin({ ...f, kind: 'stair' }, phase, o),
    get on() { return !!C; }, here: (scene) => C?.f.scene === scene, prep, end, // here = 지금 그리는 곳이 이 문이 있는 곳인가 (빛 속에서 장소가 바뀐 뒤엔 아님)
    /* 문으로 걸어 들어가기 (빛이 다 찼을 때 끝남). o = { q 빠르기 배수, light(ms) 빛을 켤 때 } → 'done' | 'skip' | 'cut' | 'late' */
    go: (f, o) => begin(f, 'go', o),
    /* 바뀐 곳에서 문을 막 지나온 모습 → 내 진짜 자리까지 */
    arrive: (f, o) => begin(f, 'arrive', o),
    // 캐릭터를 놓은 뒤: 그리는 자리만 덮어씀. st = 내 진짜 자리 · y0 = 발밑 높이 함수(바깥) · me = 캐릭터
    pose(dt, st, me, blob, yAt) {
      if (!C) return; if (!C.hold) C.t += Math.min(0.1, dt); if (C.f.stair) { poseStair(st, me, blob); return; }
      const { t, q, phase, f, S } = C, O = !!S.outside, s = (phase === 'go') === O ? 1 : -1; // s = 1 이면 안(−z)으로 가는 중
      const home = local([st.x, 0, st.z]), yaw0 = st.yaw - f.rot, face = s > 0 ? 0 : Math.PI; let x, z, yaw, walking = 1, open;
      if (phase === 'go') {
        const near = [0, s * FRONT], d = Math.hypot(home[0] - near[0], home[2] - near[1]); C.A ??= clamp(d / RUN, 0.16, 0.42); const A = C.A, u = t / q, a = ss(u / A), b = clamp((u - A - WALK0) / WALK, 0, 1);
        const short = Math.abs(home[2]) < FRONT, z1 = short ? home[2] : near[1]; // 이미 문에 바짝 서 있으면 뒤로 물러나지 않음
        x = mix(home[0], 0, a); z = mix(mix(home[2], z1, a), -s * 0.35, b * (0.35 + 0.65 * b)); yaw = turn(yaw0, face, ss(u / (A * 0.8))); walking = (u < A && d > 0.3) || b > 0 ? 1 : 0;
        open = swing((u - A) / OPEN); if (u < A) open = 0; if (u >= A && !C.sound) { C.sound = true; playDoor(true, S.bell); }
        if (u >= A + LIGHT && !C.lit) { C.lit = true; C.o.light?.(LIT * 1000 * q); }
        if (u >= A + LIGHT + LIT && C.done) { C.hold = true; off('done'); }
      } else if (api.free) { // 몸은 진짜로 걷는 중 → 문만
        const u = t / q / ARRIVE.hout; noTag(me); C.door.set(1); C.door.fade(1 - ss((u - 0.55) / 0.4)); C.door.back.visible = u < 0.95; const p = local(me.group.position.toArray()); C.meL = [p[0], p[2]];
        if (u > 0.6 && !C.sound) { C.sound = true; playDoor(false); } if (u >= 1) C.last = true; return;
      } else {
        const T = ARRIVE[f.kind], u = t / q / T, b = clamp(u / 0.86, 0, 1), k = b * (2 - b); x = mix(0, home[0], k); z = mix(s * 0.35, home[2], k); yaw = turn(face, yaw0, ss((u - 0.6) / 0.4)); walking = b < 1 ? 1 : 0;
        open = O ? 1 - ss((u - 0.3) / 0.6) : 1 - ss((u - 0.45) / 0.5); if (u > 0.7 && !C.sound) { C.sound = true; playDoor(false); }
        if (u >= 1) { C.last = true; }
      }
      noTag(me); C.door.set(open); if (C.door.back) C.door.back.visible = O || C.side < 0;
      if (!O) C.door.fade(C.side < 0 ? 1 : phase === 'go' ? ss(t / q / 0.16) : 1 - ss((t / q / ARRIVE[f.kind] - 0.75) / 0.25)); // 밖에서 투명한 앞벽 너머로 볼 때
      C.meL = [x, z];
      v.set(x, 0, z).applyMatrix4(M); const y = O ? mix(yAt(v.x, v.z), f.y + S.step, ss((S.edge - z) / (S.edge * 0.31))) : st.y0 ?? 0.05; C.ph += dt * 11 * walking; C.meY = y;
      me.group.position.set(v.x, y, v.z); me.group.rotation.y = yaw + f.rot; body(me, walking);
      blob.position.set(v.x, y + 0.02, v.z);
    },
    // 평소 카메라를 정한 뒤: 카메라만 덮어씀. look = 평소에 보는 점 · fp = 1인칭인가
    cam(look, fp) {
      if (!C) return; if (C.f.stair) { camStair(look, fp); return; } const f = C.f, O = !!C.S.outside, u = C.t / C.q, e = local(camera.position.toArray()), l = local(look.toArray()), [mx, mz] = C.meL || [0, 0], my = (C.meY ?? f.y) - f.y;
      let eye, aim;
      if (C.phase === 'go') {
        if (!C.from) { C.side = e[2] > 0 ? 1 : -1; C.from = { a: Math.atan2(e[0], C.side * e[2]), r: Math.hypot(e[0], e[2]), h: e[1], l, f: Math.atan2(e[0] - mx, e[2] - mz), fr: Math.hypot(e[0] - mx, e[2] - mz) }; if (O && !fp && Math.abs(C.from.f) > 1.75) { C.swing = true; C.A = Math.max(C.A, 0.46); } }
        const F = C.from, A = C.A || 0.2, inward = O, behind = inward || C.side < 0, k = ss(u / (A + 0.5)), n = ss((u - A - 0.2) / 0.62), dz = inward ? -3 : 3;
        if (fp) { const kk = ss(u / (A + 0.15)); eye = [mx, my + 1.3, inward ? Math.max(mz, 0.62) : Math.min(mz, 0.8)]; aim = [mix(l[0], 0, kk), mix(l[1], 1.3, kk), mix(l[2], dz, kk)]; }
        else if (C.swing) { // 카메라가 건물 쪽에서 나를 보고 있었으면(뒷걸음으로 옴): 내 둘레를 옆(문짝이 안 열리는 쪽)으로 돌아 등 뒤로
          const j = ss(u / (A + 0.12)), g = C.S.sides?.[0] > 0 ? -1 : 1, a = (F.f * g > 0 ? F.f : F.f + 2 * Math.PI * g) * (1 - j), r = mix(mix(F.fr, 3, j) + 0.5 * Math.sin(Math.PI * j), 2.3, n), b = ss(u / 0.2);
          eye = [mx + Math.sin(a) * r, mix(F.h, 1.9, j) + 0.3 * Math.sin(Math.PI * j), Math.max(mz + Math.cos(a) * r, 0.5)]; aim = [mix(F.l[0], mx, b), mix(F.l[1], 1.05, b), mix(F.l[2], mz, b)];
        } else { // 문을 가운데 두고 등 뒤로 돌아가 다가감 · 가게 안에서 밖의 카메라로 보고 있었으면(벽 투명) 그 자리에서 조금만 다가감
          const a = mix(F.a, F.a * (behind ? 0.08 : 0.8), k), r = mix(mix(F.r, behind ? Math.min(F.r, 4.3) : F.r * 0.85, k), behind ? 2.5 : F.r * 0.75, n), h = mix(mix(F.h, behind ? 2 : F.h * 0.9, k), behind ? 1.65 : F.h * 0.85, n);
          eye = [Math.sin(a) * r, h, C.side * Math.cos(a) * r]; aim = [mix(F.l[0], 0, k), mix(F.l[1], 1.2, k), mix(F.l[2], 0, k)];
        }
      } else {
        const T = ARRIVE[f.kind], k = ss(u / T); if (C.last) { end('done'); return; } // 다 옴 = 이 장부터 평소 카메라
        if (api.free) { if (fp) return; const p = ss(u / T); eye = [0, 1, 2].map((i) => mix([0.12, 1.85, 0.42][i], e[i], p)); aim = [0, 1, 2].map((i) => mix([0, 0.75, 4][i], l[i], p)); }
        else if (fp) { const st0 = C.meL; eye = [st0[0], my + 1.3, st0[1]]; aim = [l[0] + st0[0] - e[0], l[1], l[2] + st0[1] - e[2]]; }
        else { const s = !O ? [0, 1.9, 1.9, 0, 1.15, -2.2] : [0.25, 1.75, 4.8, 0, 1.15, 0.2]; eye = [0, 1, 2].map((i) => mix(s[i], e[i], k)); aim = [0, 1, 2].map((i) => mix(s[i + 3], l[i], k)); }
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
