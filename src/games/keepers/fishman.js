// 🍣 일하는 횟집 사장님 — 수조에서 건지기 → 회 썰기 → 칼 갈기 한 바퀴 60초 (docs/dev/shopkeepers.md 2장)
//  root 기준: 발밑 (0,0,0) = 가게 안 바닥, 앞(문·손님 쪽) = -z. 자리 숫자는 횟집(campusPier.js)에 맞춤 → SHOP
import * as THREE from 'three';
import { bakeChar } from '../../charBake.js';
import { PIER, MARKET } from '../../campusLayout.js';
import { makeCharacter } from '../../scene.js';
import { dressBoss } from '../bigfish/boss.js';
import { hidePaddle } from '../fishing/world.js';
import { SHOP } from './shop.js';
import { PI, abs, add3, atan2, ball, box, bump, clamp, clockAt, cos, cyl, ease, exp, floor, hypot, makeBench, makeGlance, makePuff, min, mix, mix3, runSteps, seg, sin, track } from './kit.js';

export const TOP = SHOP.counter.h, BOSS_SCALE = 1.1; // 진열대 윗면 높이(가게 바닥에서)
const Z = -0.46, BY = TOP + 0.03, C = [0, BY, Z], STONE = [0.4, TOP, Z], PLATE = [-0.42, TOP + 0.002, Z], NET0 = [0.64, 0.62, -0.42];
const REST = [[-0.26, 0.95, -0.34], [0.26, 0.95, -0.34]], KN0 = [0.235, TOP + 0.02, Z + 0.03];
const PATH = [[0, 0], [0.82, 0.06], [0.87, -1.9], [1.62, -2.12]], TANK = [2.2, 0.72, -1.5], OUT = -SHOP.floor; // 걷는 길 · 수조 물속(가까운 쪽) · 문밖 바닥
const N = 12, FL = 0.25, CUTS = Array.from({ length: N }, (_, i) => 3.1 + floor(i / 4) * 4.3 + (i % 4) * 0.52); // 네 번씩 탁탁탁탁, 사이에 숨 고르기
export const BOSS_STEPS = [[14, '수조에서 물고기 건지기'], [4.5, '도마에 올리기'], [17, '회 썰기'], [8, '접시에 담기'], [9, '칼 갈기'], [7.5, '도마 닦기']];

const LEN = PATH.slice(1).map((p, i) => hypot(p[0] - PATH[i][0], p[1] - PATH[i][1])), ALL = LEN.reduce((a, b) => a + b, 0);
const along = (d) => { d = clamp(d, 0, ALL); for (let i = 0; i < LEN.length; i++) { if (d <= LEN[i] || i === LEN.length - 1) { const k = d / LEN[i]; return [mix(PATH[i][0], PATH[i + 1][0], k), mix(PATH[i][1], PATH[i + 1][1], k)]; } d -= LEN[i]; } };
const near = (a, b) => a - Math.round((a - b) / (PI * 2)) * PI * 2, // a를 b에 가장 가까운 바퀴로
  turnTo = (a, b, k) => a + (near(b, a) - a) * k;

export function makeFishman(char, { glow = null } = {}) {
  const B = makeBench(char, { rest: REST, scale: BOSS_SCALE, glow }), { props } = B, M4 = new THREE.Object3D();
  B.prop([ // 안 움직이는 것: 도마 · 숫돌 받침 · 간장병
    [box(0.44, 0.03, 0.27), '#d9ab6d', [0, TOP + 0.015, Z]], [box(0.014, 0.031, 0.27), '#b98549', [0.214, TOP + 0.015, Z]], [box(0.014, 0.031, 0.27), '#b98549', [-0.214, TOP + 0.015, Z]],
    [box(0.13, 0.02, 0.3), '#7d5a3c', add3(STONE, 0, 0.01, 0)], [box(0.085, 0.035, 0.25), '#8b98a6', add3(STONE, 0, 0.036, 0)], [box(0.085, 0.012, 0.25), '#c9b48a', add3(STONE, 0, 0.058, 0)],
    [cyl(0.022, 0.026, 0.09, 14), '#3a2018', [0.52, TOP + 0.045, Z - 0.12]], [cyl(0.01, 0.016, 0.03, 12), '#d8343c', [0.52, TOP + 0.103, Z - 0.12]],
  ]);
  const knife = B.prop([[box(0.02, 0.026, 0.12), '#6b4226', [0, 0, 0.02]], [box(0.022, 0.028, 0.014), '#e4c26a', [0, 0, -0.045]], [box(0.005, 0.036, 0.25), '#e9eef3', [0, -0.006, -0.175]], [box(0.0035, 0.01, 0.25), '#ffffff', [0, -0.026, -0.175]], [box(0.005, 0.026, 0.03), '#e9eef3', [0, -0.004, -0.305], [0.5, 0, 0]]]);
  const net = B.prop([[cyl(0.011, 0.013, 0.66, 10), '#c08a4e', [0, 0, -0.22], [PI / 2, 0, 0]], [new THREE.TorusGeometry(0.14, 0.011, 8, 26), '#3f6fb0', [0, 0, -0.68], [PI / 2, 0, 0]],
    ...[0.13, 0.11, 0.075].map((r, i) => [new THREE.TorusGeometry(r, 0.004, 5, 20), '#f2f6fa', [0, -0.045 - i * 0.045, -0.68], [PI / 2, 0, 0]]),
    ...Array.from({ length: 10 }, (_, i) => { const a = i * PI / 5; return [cyl(0.0035, 0.0035, 0.17, 5), '#f2f6fa', [cos(a) * 0.1, -0.075, -0.68 + sin(a) * 0.1], [-sin(a) * 0.52, 0, cos(a) * 0.52 * -1]]; })]);
  const fish = B.prop([[ball(1, 22, 14), '#ef7d73', [0, 0, 0], [0, 0, 0], [0.145, 0.07, 0.036]], [ball(1, 18, 12), '#fbe3da', [0.005, -0.022, 0], [0, 0, 0], [0.125, 0.05, 0.034]], [new THREE.ConeGeometry(0.06, 0.085, 4), '#e2645c', [-0.165, 0, 0], [0, 0, -PI / 2], [1, 1, 0.18]],
    [new THREE.ConeGeometry(0.05, 0.05, 4), '#e2645c', [-0.015, 0.075, 0], [0, 0, 0.3], [1.5, 1, 0.16]], ...[-1, 1].flatMap((s) => [[ball(0.0135, 10, 8), '#ffffff', [0.095, 0.014, s * 0.027]], [ball(0.008, 8, 6), '#1c1a20', [0.1, 0.014, s * 0.036]]])]);
  const fillet = B.prop([[box(1, 0.05, 0.1), '#f9d9cf', [0.5, 0.025, 0]], [box(1, 0.014, 0.102), '#ee7468', [0.5, 0.052, 0]], ...[0.15, 0.35, 0.55, 0.75, 0.93].map((x) => [box(0.02, 0.051, 0.1012), '#fdf1ec', [x, 0.0252, 0], [0, 0, 0]])]);
  const slices = B.many([[box(0.011, 0.046, 0.094), '#fbe0d7', [0, 0.023, 0]], [box(0.0112, 0.014, 0.096), '#ee7468', [0, 0.05, 0]]], N);
  const plate = B.prop([[cyl(0.135, 0.085, 0.02, 30), '#3b5d8f', [0, 0.01, 0]], [cyl(0.122, 0.122, 0.004, 30), '#f6f4ee', [0, 0.021, 0]], [ball(0.022, 10, 8), '#8fc05a', [0.0, 0.033, -0.068]], [cyl(0.034, 0.03, 0.007, 7), '#3f8f4a', [0.045, 0.027, -0.07], [0.3, 0, 0.1]], [cyl(0.034, 0.03, 0.007, 7), '#52a558', [-0.04, 0.027, -0.075], [0.3, 0.5, -0.1]]]);
  const cloth = B.prop([[box(0.13, 0.016, 0.1), '#f4f6f8', [0, 0, 0]], [box(0.131, 0.017, 0.018), '#4d86c9', [0, 0, 0.025]]]);
  const drops = makePuff(22, { color: '#d6efff', size: 0.05, fall: 3.4 }); props.add(drops.m);
  // 장난: 칼날 '반짝' + 씩 웃는 얼굴 (지금 얼굴 그림에서 눈만 ^^로 바꾼 한 장)
  const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: star(), transparent: true, depthWrite: false })); glint.visible = false; glint.userData.noBake = true; props.add(glint);
  const fg = char.parts().face?.group, fm = fg?.children[0]?.material, faces = fg && [...fg.userData.maps, smileOf(fg.userData.maps[0])];
  const setFace = (i) => { if (!fm || fm.map === faces[i]) return; fm.map = faces[i]; if (fm.emissiveMap) fm.emissiveMap = faces[i]; }; // 가게 안 밝히기(glowUp)로 재질이 복사돼 원래 눈 깜빡임이 안 닿음 → 여기서

  const glance = makeGlance(); let last = '', stay = false, was = 99; const S = {};
  const loc = (P, v) => { const c = cos(P.turn || 0), s = sin(P.turn || 0); return [(P.x || 0) + v[0] * c + v[2] * s, (P.up || 0) + v[1], (P.z || 0) - v[0] * s + v[2] * c]; }; // 몸 기준 → 일터 기준
  const walk = (P, d, back) => { // d = 걸은 거리. 진행 방향을 보고 걸음마다 살짝 통통
    const p = along(d), a = along(d - 0.2), b = along(d + 0.2), s = back ? -1 : 1; P.x = p[0]; P.z = p[1]; P.turn = atan2(-(b[0] - a[0]) * s, -(b[1] - a[1]) * s);
    const out = p[1] < -1.12 ? 1 : p[1] < -0.98 ? (-0.98 - p[1]) / 0.14 : 0; P.up = OUT * ease(out) + abs(sin(d * 6.2)) * 0.028; P.side = sin(d * 6.2) * 0.05;
  };
  const netAt = (pos, yaw, pitch) => { S.net = [pos, yaw, pitch]; }; // 손잡이 자리 · 방향
  const hoop = () => { const [p, y, x] = S.net, l = 0.68; return [p[0] - sin(y) * cos(x) * l, p[1] + sin(x) * l, p[2] - cos(y) * cos(x) * l]; };
  const honing = (P, u) => { // 숫돌에 쓱싹: 두 손으로 칼을 눕혀 앞뒤로
    const q = u / 0.92, v = q % 1, z = (v < 0.55 ? mix(0.055, -0.07, ease(v / 0.55)) : mix(-0.07, 0.055, ease((v - 0.55) / 0.45))), k = [STONE[0] + 0.005, TOP + 0.078 + (v > 0.55 ? 0.006 : 0), Z + z + 0.13];
    S.knife = [k, [0, 0.35, 1.25]]; P.R = add3(k, 0, 0.012, 0.03); P.L = add3(k, -0.085, 0.02, -0.17); P.fwd = 0.26 - z * 0.9; P.twist = -0.42; P.yaw = -0.05; P.pitch = -0.28; if (v > 0.03) P.snd = ['hone', floor(q)];
  };
  const fishOn = (p, u, lively) => { const f = lively * abs(sin(u * 17)); S.fish = [add3(p, 0, 0.036 + f * 0.05, 0), [PI / 2 * 0.92, 0.12 + sin(u * 11) * 0.3 * lively, sin(u * 23) * 0.35 * lively]]; };

  const F = [
    (u, len, P) => {
      S.n = 0; S.plate = PLATE;
      if (stay) { // 문 앞에 손님이 있으면 안에서: 칼을 갈다가 상자에서 물고기를 꺼냄
        if (u < 10.6) { honing(P, u); const e = ease(u / 0.5) * ease((10.6 - u) / 0.5); S.knife = [mix3(KN0, S.knife[0], e), S.knife[1].map((x) => x * e)]; P.L = mix3(REST[0], P.L, e); P.R = mix3(REST[1], P.R, e); P.fwd *= e; P.twist *= e; return; }
        const v = u - 10.6, d = bump(v, 0, 2.2), p = track(v, [[0.9, [0.05, 0.4, -0.3]], [2, [0.02, BY + 0.2, Z + 0.06]], [3.4, [0.02, BY + 0.2, Z + 0.06]]]); P.squash = 1 - d * 0.22; P.fwd = 0.1 + d * 0.35; P.pitch = -0.25; const g = mix3([0, 0.95, -0.34], p, seg(v, 0, 0.8));
        P.L = add3(g, -0.13, 0, 0); P.R = add3(g, 0.11, 0, 0); if (v > 0.9) { S.fish = [p, [0.2, 0.1, sin(u * 19) * 0.25]]; } P.restL = P.L; P.restR = P.R; return;
      }
      const T0 = 0.9, T1 = 3.5, T2 = 9.4, T3 = 12.6, d = u < T1 ? (u - T0) / (T1 - T0) : 1 - (u - T2) / (T3 - T2), back = u > T2;
      walk(P, ALL * (d <= 0 ? 0 : d >= 1 ? 1 : d < 0.12 ? d * d / 0.24 * 1.06 + 0 : d), back); const face = atan2(-(TANK[0] - PATH[3][0]), -(TANK[2] - PATH[3][1]));
      if (u < T0) { P.turn = -1.25 * seg(u, 0, 0.5); P.x = 0; P.z = 0; P.up = 0; P.side = 0; } // 뜰채 쪽으로 돌기
      else if (u < T0 + 0.35) P.turn = turnTo(-1.25, P.turn, seg(u, T0, T0 + 0.35));
      if (u > T1 - 0.3 && u < T1) P.turn = turnTo(P.turn, face, seg(u, T1 - 0.3, T1)); if (u >= T1 && u <= T2) { P.turn = face; P.side = 0; P.up = OUT; }
      if (u > T2 - 1.5 && u <= T2 + 0.01) P.turn = turnTo(face, face + 1.9, seg(u, T2 - 1.5, T2 - 1.0)); // 잡은 것을 손님 쪽으로 보여 줌
      if (back && u < T2 + 0.35) P.turn = turnTo(face + 1.9, P.turn, seg(u, T2, T2 + 0.35)); if (u > T3) { P.x = P.z = P.up = P.side = 0; P.turn = mix(near(PI / 2, 0), 0, seg(u, T3, T3 + 0.45)); } else if (u > T3 - 0.3) P.up *= 1;
      const g = seg(u, 0.25, 0.8), cr = loc(P, [0.17, 0.82, -0.26]), cl = loc(P, [-0.1, 0.9, -0.36]); // 들고 걷는 자세: 뜰채를 비스듬히 앞으로
      let pos = cr, yaw = P.turn + 0.3, pitch = 0.62 + sin(u * 7) * 0.02;
      const v = u - T1; if (v > 0 && u < T2) { // 첫 번째는 놓치고, 두 번째에 쏙
        const dip = (a) => bump(v, a, a + 1.5), q = Math.max(dip(0.15), dip(1.95)), tx = TANK[0] - P.x, tz = TANK[2] - P.z, r = hypot(tx, tz), ty = atan2(-tx, -tz), sw = sin(v * 4.2) * 0.25 * q;
        const reach = seg(v, 0.1, 0.6) * (1 - seg(v, 3.5, 4.1)); pos = mix3(cr, [P.x + tx / r * 0.2, P.up + 1.28 - q * 0.02, P.z + tz / r * 0.2], reach); yaw = mix(yaw, near(ty + sw, yaw), reach); pitch = mix(pitch, mix(0.12, -0.66, ease(q)), reach); P.fwd = 0.08 + q * 0.26; P.pitch = -0.3 * reach + 0.1 * (1 - reach); P.squash = 1 - q * 0.05;
        for (const a of [0.42, 2.25]) if (v > a && v < a + 0.9) { S.drops = [[TANK[0] - 0.06, 0.93 - 0.02, TANK[2] - 0.05], v - a, a > 1 ? 1.7 : 1]; P.snd = ['splash', a]; }
      } else P.fwd = 0.06;
      if (u > 0.3) { pos = mix3(NET0, pos, g); yaw = mix(0, near(yaw, 0), g); pitch = mix(1.45, pitch, g); } else { pos = NET0; yaw = 0; pitch = 1.45; }
      const put = seg(u, 13.2, 13.9); if (u > T3) { pos = mix3(pos, NET0, put); yaw = mix(yaw, near(0, yaw), put); pitch = mix(pitch, 1.45, put); }
      netAt(pos, yaw, pitch); P.R = mix3(REST[1], pos, seg(u, 0.05, 0.3) * (1 - seg(u, 13.75, 14))); P.L = mix3(mix3(cl, add3(pos, -sin(yaw) * cos(pitch) * 0.2, sin(pitch) * 0.2, -cos(yaw) * cos(pitch) * 0.2), 0.999), REST[0], u < 0.8 ? 1 - seg(u, 0.3, 0.8) : 0);
      if (v > 2.75) { const h = hoop(), j = seg(u, 12.75, 13.35); S.fish = [mix3(add3(h, 0, -0.05 + abs(sin(u * 9)) * 0.03, 0), add3(C, 0.02, 0.036, 0), j), [mix(0.3, 1.44, j), mix(yaw, 0.12, j), sin(u * 21) * 0.4]]; if (j > 0 && j < 1) S.fish[0][1] += bump(u, 12.75, 13.35) * 0.16; if (u > 12.75) { P.L = mix3(P.L, add3(S.fish[0], -0.06, 0.07, 0.02), j); P.fwd = 0.2; } }
      if (v <= 0 || u > T2) if (u > T0 && u < T3) P.snd = ['step', floor((d * ALL * 6.2) / PI)]; if (u > 13.35) P.snd = ['flop', 0];
      P.restL = REST[0]; P.restR = REST[1];
    },
    // 도마에 올리기: 팔딱이는 물고기를 두 손으로 눌러 달램 → 칼을 듦
    (u, len, P) => {
      const k = 1 - seg(u, 1.1, 2.1); fishOn(add3(C, 0.02, 0, 0), u, k); const h = seg(u, 0.5, 0.9) * (1 - seg(u, 2.9, 3.3)), j = sin(u * 15) * 0.012 * k; if (k > 0.05) P.snd = ['flop', floor((u * 17) / PI / 2)];
      P.L = mix3([-0.16, BY + 0.2, Z + 0.1], add3(C, -0.1, 0.075 + j, 0.02), h); P.R = mix3([0.18, BY + 0.2, Z + 0.1], add3(C, 0.1, 0.075 - j, 0.02), h); P.fwd = 0.16 + h * 0.16; P.pitch = -0.28; P.side = j * 2;
      const t = seg(u, 3.2, 3.9); if (t > 0) { P.R = mix3(P.R, add3(KN0, 0, 0.02, 0.02), t); P.pitch = -0.3; }
      S.plate = PLATE; S.n = 0;
    },
    // 회 썰기: 칼을 길게 두 번 쓱 → 깔끔한 살 한 덩이 → 네 번씩 탁탁탁탁
    (u, len, P) => {
      S.plate = PLATE; const w = u < 2.3; let cut = 0, lift = 1; S.n = 0; for (const c of CUTS) { if (u >= c) S.n++; const q = (u - c) / 0.5; if (q > -0.45 && q < 0.45) { cut = 1; lift = min(lift, q < 0 ? ease(-q / 0.45) : ease(q / 0.45)); } }
      const x = -0.125 + FL * (1 - S.n / N), go = seg(u, 0, 0.6) * (1 - seg(u, len - 1, len - 0.35));
      if (w) { const v = clamp((u - 0.55) / 1.6), s = (v * 2) % 1, k = u < 0.55 || v >= 1 ? 0 : 1, kx = mix(0.12, -0.13, ease(s)); if (u < 1.95) fishOn(add3(C, 0.02, 0, 0), 0, 0); else S.fil = [-0.125, FL]; S.knife = [add3(C, k ? kx + 0.02 : 0.15, 0.07 + (k ? 0 : 0.08), 0.14), [0, 0.25, 0]]; P.L = add3(C, -0.12 + v * 0.05, 0.085, -0.02); if (k) P.snd = ['wipe', floor(v * 2)]; }
      else { const last = S.n ? CUTS[S.n - 1] : 2.3, sl = seg(u - last, 0.1, 0.45), cx = mix(x + FL / N, x, S.n ? sl : 1); S.fil = S.n < N ? [-0.125, FL * (1 - S.n / N)] : null; S.knife = [add3(C, min(cx, x + FL / N) + 0.004 - (S.n >= N ? 0 : FL / N) + 0.003, 0.035 + lift * 0.075, 0.125 + (1 - lift) * -0.02), [0.12 - lift * 0.3, 0, 0]]; P.L = add3(C, Math.max(-0.15, x - 0.085), 0.075, 0.01); if (S.n && u - last < 0.3) P.snd = ['chop', S.n]; }
      P.R = add3(S.knife[0], 0, 0.006, 0.03); S.knife = [mix3(KN0, S.knife[0], go), S.knife[1].map((q) => q * go)]; P.R = mix3(add3(KN0, 0, 0.02, 0.02), P.R, go);
      P.fwd = 0.24 + cut * (1 - lift) * 0.05; P.pitch = -0.3; P.side = 0.04; P.twist = 0.1; P.yaw = bump(u, 6.0, 7.3) * 0.25 - bump(u, 10.3, 11.6) * 0.2;
      if (w && u < 1.95) S.hideSlices = true;
    },
    // 네 점씩 세 번, 접시에 부채 모양으로
    (u, len, P) => {
      S.n = N; S.plate = PLATE; const g = min(2, floor(u / 2.35)), v = u - g * 2.35; S.done = g * 4; const from = add3(C, 0.1 - g * 0.085, 0.07, 0), to = add3(PLATE, 0, 0.1, 0.02), m = track(v, [[0, add3(from, 0, 0.1, 0.05)], [0.45, from], [0.65, from], [1.35, to], [1.6, to], [2.2, add3(from, -0.08, 0.1, 0.05)]]);
      S.carry = v > 0.55 && v < 1.5 ? [g, m, seg(v, 1.15, 1.5)] : null; if (v >= 1.5) S.done = g * 4 + 4; if (u > 7.05) { S.done = 12; S.carry = null; }
      P.R = add3(m, 0.055, 0.0, 0.02); P.L = add3(m, -0.06, -0.01, 0.03); const t = bump(v, 0.6, 2); P.twist = t * 0.4; P.yaw = t * 0.2; P.fwd = 0.2 + t * 0.08; P.pitch = -0.3; if (v > 1.5) P.snd = ['wipe', g];
      if (u > 7.05) { P.twist = 0; P.L = [...REST[0]]; P.R = [...REST[1]]; P.pitch = -0.1; }
    },
    // 칼 갈기 (장난: 칼날을 들어 비춰 보고 씩)
    (u, len, P) => {
      S.n = N; S.done = N; S.plate = PLATE; const end = S.joke ? 5.1 : len - 0.9, e = seg(u, 0.1, 0.6) * (1 - seg(u, end, end + 0.5)), b = u; honing(P, b); const K = S.knife; S.knife = [mix3(KN0, K[0], e), K[1].map((x) => x * e)]; for (const f of ['fwd', 'twist']) P[f] *= e; if (e < 0.9) P.snd = null;
      P.R = mix3(add3(KN0, 0, 0.02, 0.02), P.R, e); P.L = mix3(REST[0], P.L, e);
      const v = u - 5.1; if (S.joke && v > 0) { const r = seg(v, 0.1, 0.8) * (1 - seg(v, 3, 3.6)), p = [0.29, 1.08, -0.42]; S.knife = [mix3(S.knife[0], p, r), [1.2 * r, -0.5 * r, 0.9 * r]]; P.R = mix3(P.R, add3(p, 0, 0, 0), r); P.fwd = -0.08 * r; P.pitch = 0.1 * r; P.yaw = -0.3 * r; P.tilt = -0.14 * r; S.grin = v > 1 && v < 3.1; const q = bump(v, 1.05, 1.75); S.glint = q > 0 ? [add3(p, 0.02, 0.12 + 0.14 * seg(v, 1.05, 1.75), -0.07), q] : null; if (v > 1.05) P.snd = ['ting', 1]; }
    },
    // 도마 닦기 → 접시를 진열대 아래로 내고 새 접시
    (u, len, P) => {
      const v = u - 3.5, W = seg(u, 0.2, 0.6) * (1 - seg(u, 3.1, 3.5)), a = u * 5.2, c = add3(C, cos(a) * 0.13, 0.012, sin(a) * 0.065); S.cloth = W > 0.02 ? mix3([0.2, 0.8, -0.25], c, W) : null; P.R = mix3(REST[1], add3(c, 0, 0.035, 0.01), W); P.L = mix3(REST[0], [-0.28, TOP + 0.04, Z + 0.16], W); P.fwd = 0.24 * W + 0.04; P.side = cos(a) * 0.04 * W; P.pitch = -0.26; if (W > 0.6) P.snd = ['wipe', floor(a / PI)];
      S.plate = PLATE; S.n = S.done = v < 1.75 ? N : 0;
      if (v > 0) { const up = [-0.2, TOP + 0.13, -0.26], low = [0, 0.42, -0.25], e = seg(v, 0, 0.35) * (1 - seg(v, 3.2, 3.6)), s = bump(v, 0.8, 2.9); S.plate = track(v, [[0.35, PLATE], [0.95, up], [1.55, low], [2.0, low], [2.6, up], [3.2, PLATE]]); P.L = mix3(REST[0], add3(S.plate, -0.14, 0.03, 0.03), e); P.R = mix3(REST[1], add3(S.plate, 0.14, 0.03, 0.03), e); P.squash = 1 - s * 0.24; P.fwd = 0.1 + s * 0.32; P.twist = 0.35 * (bump(v, 0, 1.2) + bump(v, 2.3, 3.5)); }
    },
  ];
  const steps = BOSS_STEPS.map(([l, n], i) => [l, n, F[i]]);

  function draw() {
    const K = S.knife || [KN0, [0, 0, 0]]; knife.position.set(...K[0]); knife.rotation.order = 'YXZ'; knife.rotation.set(...K[1]);
    const Q = S.net || [NET0, 0, 1.45]; net.position.set(...Q[0]); net.rotation.order = 'YXZ'; net.rotation.set(Q[2], Q[1], 0);
    fish.visible = !!S.fish; if (S.fish) { fish.position.set(...S.fish[0]); fish.rotation.order = 'YXZ'; fish.rotation.set(...S.fish[1]); }
    fillet.visible = !!S.fil; if (S.fil) { fillet.position.set(S.fil[0], BY, Z); fillet.scale.set(S.fil[1], 1, 1); }
    const A = S.plate || PLATE; plate.position.set(...A); cloth.visible = !!S.cloth; if (S.cloth) { cloth.position.set(...S.cloth); cloth.rotation.y = sin(S.cloth[0] * 20) * 0.3; }
    slices.visible = S.n > 0; for (let i = 0; i < N; i++) {
      M4.scale.setScalar(i < S.n ? 1 : 0); M4.rotation.set(0, 0, -0.42); M4.position.set(-0.125 + FL * (1 - (i + 0.5) / N) + 0.012, BY, Z);
      const a = (i - 5.5) * 0.3, on = [A[0] + sin(a) * 0.082, A[1] + 0.026, A[2] + cos(a) * 0.062 - 0.008], g = floor(i / 4); // 접시 위 부채
      if (i < (S.done || 0)) { M4.position.set(...on); M4.rotation.set(0, a, -1.0); } else if (S.carry && g === S.carry[0]) { const [, m, k] = S.carry, j = i % 4; M4.position.set(mix(m[0] + (j - 1.5) * 0.02, on[0], k), mix(m[1] - 0.05, on[1], k), mix(m[2], on[2], k)); M4.rotation.set(0, a * k, -0.45); }
      M4.updateMatrix(); slices.setMatrixAt(i, M4.matrix);
    } slices.instanceMatrix.needsUpdate = true;
    if (S.drops && !S.lite) drops.at(...S.drops); else drops.m.visible = false;
    glint.visible = !!S.glint; if (S.glint) { glint.position.set(...S.glint[0]); glint.scale.setScalar(0.05 + S.glint[1] * 0.3); glint.material.rotation = S.glint[1] * 0.6; }
  }
  return {
    ...B, steps: BOSS_STEPS,
    // o = { me, block 문 앞에 손님이 있음 | 쉿 낚시 금지 중, lite, joke, snd }
    tick(sec, now, dt, o = {}) {
      const { t, joke } = clockAt(sec); if (t < was || t < 0.5 || t > was + 0.5) stay = !!o.block; was = t; // 나갈지 말지는 바퀴를 시작할 때(또는 멀리 있다 다시 볼 때)만 정함
      Object.assign(S, { knife: null, net: null, fish: null, fil: null, plate: null, cloth: null, n: 0, done: 0, carry: null, drops: null, glint: null, grin: false, joke: o.joke ?? joke, lite: o.lite });
      B.hold(true); const P = runSteps(steps, t, {}, REST), look = glance(now, dt, char.group, o.me); draw();
      P.up = (P.up || 0) + sin(now * 2.3) * 0.005; B.pose(P, look); char.tickOutfit(now, dt); setFace(S.grin ? 2 : now % 3.7 < 0.13 ? 1 : 0);
      const key = P.snd ? P.step + P.snd.join() : ''; if (key && key !== last) o.snd?.(P.snd[0]); last = key; P.stay = stay; return P;
    },
    // 중간 시각으로 건너뛸 때 (시안용)
    restart(block) { stay = !!block; },
  };
}
function star() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.translate(32, 32); g.fillStyle = '#fff';
  g.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 4 : 31, a = (i * PI) / 4; g.lineTo(cos(a) * r, sin(a) * r); } g.closePath(); g.fill(); return new THREE.CanvasTexture(c);
}
function smileOf(tex) { // 눈 자리(faces.js EL·ER + DOWN 45)를 지우고 ^^
  const s = tex.image, c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const g = c.getContext('2d'), k = s.width / 512; g.drawImage(s, 0, 0); g.scale(k, k);
  for (const x of [158, 354]) { g.clearRect(x - 30, 230, 60, 60); g.strokeStyle = '#2b2522'; g.lineWidth = 13; g.lineCap = 'round'; g.beginPath(); g.arc(x, 273, 24, PI * 1.12, PI * 1.88); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = tex.colorSpace; t.flipY = tex.flipY; return t;
}

// 진짜 횟집에 세우는 사장님 (광장·시안). 가게 안은 그늘이라 안쪽 등불을 받은 것처럼 밝히고, 문밖으로 나오면 밝힘을 줄임
const IN = 0.42, OUTSIDE = 0.1;
export function shopBoss() {
  const c = makeCharacter('#e0333c'); dressBoss(c, 'c'); hidePaddle(c); c.setTag?.(null); bakeChar(c);
  const lit = new Map(), up = (m) => { if (!m?.emissive) return m; if (!lit.has(m)) { const n = m.clone(); n.emissive.copy(n.color).lerp(new THREE.Color(0xffe2b8), 0.3); n.emissiveMap = n.map; n.emissiveIntensity = IN; lit.set(m, n); } return lit.get(m); };
  c.group.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.material = Array.isArray(o.material) ? o.material.map(up) : up(o.material); } });
  const b = makeFishman(c, { glow: { emissive: new THREE.Color(0x4a3f33) } }), mats = new Set(); c.group.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.emissiveIntensity === IN) mats.add(m); });
  b.root.position.set(MARKET.x + SHOP.x, PIER.y + SHOP.floor, MARKET.z + MARKET.d / 2 - SHOP.back); b.root.rotation.y = PI; let lv = IN;
  const tick = b.tick; b.tick = (...a) => { const P = tick(...a), v = mix(IN, OUTSIDE, ease((-0.9 - (P.z || 0)) / 0.6)); if (abs(v - lv) > 0.004) { lv = v; for (const m of mats) m.emissiveIntensity = v; b.mat.emissiveIntensity = v / IN; } return P; };
  return b;
}
