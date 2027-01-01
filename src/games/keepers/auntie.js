// 🚚 일하는 푸드트럭 이모님 — 굽기 → 꺼내기 → 꾸미기 → 음료 → 계산대 닦기 한 바퀴 60초 (docs/dev/shopkeepers.md 2장)
//  평소 = 붕어빵·핫도그·커피, 겨울 = 군고구마·진저브레드·핫초코. 손동작은 같이 쓰고 소품만 바뀜
//  root 기준: 발밑 (0,0,0) = 트럭 안 바닥, 앞(손님 쪽) = -z, +x = 이모님 오른손. 소품은 모두 한 덩어리(뼈대 메시) = 그리기 1번
import * as THREE from 'three';
import { PI, abs, add3, ball, box, bump, clamp, clockAt, cos, cyl, ease, floor, lampLit, makeBench, makeGlance, makeParts, makePuff, max, min, mix, mix3, runSteps, seg, sin, track } from './kit.js';
import { bakeChar } from '../../charBake.js';
import { pack, selfLit } from './weld.js';
import { makeAuntie } from './auntieLook.js';

export const TRUCK = { x: -0.27, y: 0.8, z: 0.32 }, AUNT_STEPS = { // 푸드트럭 모형(campusProps.js foodTruck) 안에서 서는 곳
  normal: [[11, '붕어빵 반죽 붓기'], [14, '뒤집고 꺼내기'], [12, '핫도그 소스 뿌리기'], [12, '커피 내리기'], [11, '계산대 닦기']],
  winter: [[11, '고구마 굽기'], [14, '군고구마 꺼내기'], [12, '진저브레드 꾸미기'], [12, '핫초코 만들기'], [11, '계산대 닦기']],
};
const T = 0.44, SHELF = 0.495, REST = [[-0.25, 0.68, -0.3], [0.25, 0.68, -0.3]]; // 안쪽 상판 · 손님 쪽 나무판 높이
const G = [0.44, T + 0.085, -0.45], RACK = [0.06, T + 0.03, -0.5], DRIP = [-0.62, T, -0.45], READY = [-0.5, SHELF, -0.86], mold = (i) => G[0] + (1 - i) * 0.125, rack = (i) => [RACK[0] + (1 - i) * 0.088, RACK[1] + 0.022, RACK[2]];
const SERVE = 2.1; // 간식 건네주는 시간
export const SERVE_AT = 0.95, GIVE = [0, 0.72, -0.86]; // 내민 순간 (이때 음식이 내 손으로)

function shapes(W) { // 소품 모양 [조각들, 쉬는 자리, 돌리기, 처음 보이나]
  const iron = '#2f2e33', wood = '#d49b5d', steel = '#c3c9d0', X = (r, l, c, p, rot = [0, 0, PI / 2]) => [cyl(r, r, l, 12), c, p, rot];
  const common = {
    base: [[[box(0.32, 0.012, 0.19), '#aab1ba', [RACK[0], RACK[1] - 0.012, RACK[2]]], ...[-1, 1].map((s) => [box(0.32, 0.03, 0.01), '#8f969f', [RACK[0], T + 0.018, RACK[2] + s * 0.09]]), ...Array.from({ length: 9 }, (_, i) => [box(0.006, 0.006, 0.19), '#e1e6eb', [RACK[0] + (i - 4) * 0.036, RACK[1] - 0.004, RACK[2]]])]],
    bag: [[[box(0.115, 0.004, 0.065), '#c9ad7d', [0, 0.002, 0]], ...[-1, 1].flatMap((s) => [[box(0.115, 0.15, 0.004), '#ead7b2', [0, 0.075, s * 0.032]], [box(0.004, 0.15, 0.065), '#dcc698', [s * 0.0565, 0.075, 0]]]), [box(0.05, 0.05, 0.002), '#d8343c', [0, 0.07, -0.035], [0, 0, PI / 4]]]],
    cloth: [[[box(0.15, 0.016, 0.11), '#f6f4ee', [0, 0, 0]], [box(0.151, 0.017, 0.016), '#e0565a', [0, 0, 0.03]], [box(0.151, 0.017, 0.016), '#e0565a', [0, 0, -0.03]]]],
  };
  if (!W) return { ...common,
    fixed: [[[box(0.44, 0.045, 0.3), '#55575f', [G[0], T + 0.0225, G[2]]], ...[-1, 1].map((s) => [cyl(0.014, 0.014, 0.02, 10), '#d8343c', [G[0] + s * 0.1, T + 0.022, G[2] - 0.155], [PI / 2, 0, 0]]), // 화로
      [cyl(0.05, 0.036, 0.04, 16), '#f4f1ea', [0.02, T + 0.02, -0.3]], [ball(0.042, 12, 8), '#6a2a26', [0.02, T + 0.033, -0.3], [0, 0, 0], [1, 0.35, 1]], // 팥 그릇
      [box(0.27, 0.045, 0.1), wood, [-0.33, T + 0.0225, -0.5]], ...[-0.09, 0.09].flatMap((d) => [[cyl(0.005, 0.005, 0.1, 6), '#e9cf9d', [-0.33 + d, T + 0.08, -0.5]], [new THREE.CapsuleGeometry(0.026, 0.09, 4, 10), '#c27a30', [-0.33 + d, T + 0.18, -0.5]]]), // 핫도그 꽂이
      [box(0.13, 0.012, 0.15), wood, [DRIP[0], T + 0.006, DRIP[2]]], ...[-1, 1].map((s) => [cyl(0.006, 0.006, 0.16, 8), iron, [DRIP[0] + s * 0.055, T + 0.09, DRIP[2] + 0.05]]), [new THREE.TorusGeometry(0.045, 0.007, 6, 18), iron, [DRIP[0], T + 0.165, DRIP[2]], [PI / 2, 0, 0]], [box(0.11, 0.008, 0.012), iron, [DRIP[0], T + 0.165, DRIP[2] + 0.05]], [cyl(0.052, 0.018, 0.06, 18), '#fbf8f1', [DRIP[0], T + 0.175, DRIP[2]]], [cyl(0.044, 0.044, 0.004, 16), '#4b2b1a', [DRIP[0], T + 0.205, DRIP[2]]]]],
    iron: [[[box(0.4, 0.03, 0.24), iron, [0, -0.012, 0]], ...[0, 1, 2].map((i) => [ball(1, 14, 8), '#18171b', [(1 - i) * 0.125, 0.0, 0], [0, 0, 0], [0.045, 0.008, 0.075]]), X(0.011, 0.1, '#8a5a34', [0.25, -0.01, 0])], G],
    lid: [[[box(0.4, 0.026, 0.24), iron, [0, 0.014, -0.12]], ...[0, 1, 2].map((i) => [ball(1, 14, 8), '#18171b', [(1 - i) * 0.125, 0.003, -0.12], [0, 0, 0], [0.045, 0.007, 0.075]]), ...[-1, 1].map((s) => [box(0.02, 0.012, 0.2), '#48474e', [s * 0.1, 0.03, -0.12]]), X(0.011, 0.1, '#8a5a34', [0.25, 0.014, -0.12])], G],
    ...Object.fromEntries([0, 1, 2].flatMap((i) => [
      ['raw' + i, [[[ball(1, 12, 8), '#f6e6b8', [0, 0, 0], [0, 0, 0], [0.043, 0.012, 0.073]]]]], ['dot' + i, [[[ball(0.022, 10, 8), '#6a2a26', [0, 0, 0], [0, 0, 0], [0.8, 0.6, 1.3]]]]],
      ['food' + i, [[[ball(1, 16, 10), '#dd9c40', [0, 0, -0.012], [0, 0, 0], [0.041, 0.022, 0.06]], [new THREE.ConeGeometry(0.046, 0.05, 4), '#c9832c', [0, 0, 0.062], [-PI / 2, 0, 0], [1, 1, 0.45]], [ball(1, 10, 6), '#efbb62', [0, 0.008, -0.008], [0, 0, 0], [0.03, 0.019, 0.042]], ...[-1, 1].map((s) => [ball(0.005, 6, 5), '#5a3212', [s * 0.022, 0.018, -0.048]]), ...[0, 1].map((k) => [box(0.05, 0.004, 0.004), '#b87324', [0, 0.0265, 0.002 + k * 0.018]])]]],
    ])),
    tool: [[[cyl(0.072, 0.08, 0.09, 20), '#e3b53c', [0, 0.05, 0]], [ball(0.07, 16, 8), '#efc858', [0, 0.095, 0], [0, 0, 0], [1, 0.35, 1]], [ball(0.012, 8, 6), '#3a2a1a', [0, 0.126, 0]], [cyl(0.011, 0.02, 0.1, 10), '#e3b53c', [-0.1, 0.07, 0], [0, 0, 0.75]], [new THREE.TorusGeometry(0.062, 0.007, 6, 18, PI), '#8a5a34', [0, 0.1, 0]]], [0.76, T, -0.42]],
    hang: [[[new THREE.CapsuleGeometry(0.028, 0.11, 5, 12), '#c27a30', [0, 0, 0], [0, 0, PI / 2]], X(0.0055, 0.11, '#e9cf9d', [-0.135, 0, 0])], [-0.33, T + 0.18, -0.5], [0, 0, PI / 2]],
    line1: [zig(0.1, 5, 0.018, '#d6262c')], line2: [zig(0.1, 5, 0.018, '#f2c12e', PI)],
    tube1: [bottle('#d6262c'), [-0.145, T, -0.4]], tube2: [bottle('#f2c12e'), [-0.145, T, -0.5]],
    jug: [[[cyl(0.04, 0.05, 0.085, 18), steel, [0, 0.0425, 0]], [cyl(0.03, 0.04, 0.012, 16), '#e5e9ee', [0, 0.09, 0]], [ball(0.009, 8, 6), iron, [0, 0.103, 0]], [cyl(0.006, 0.01, 0.07, 8), steel, [0.06, 0.05, 0], [0, 0, -0.7]], [cyl(0.005, 0.006, 0.04, 8), steel, [0.098, 0.085, 0], [0, 0, -1.3]], [new THREE.TorusGeometry(0.03, 0.006, 6, 14), iron, [-0.058, 0.05, 0]]], [-0.79, T, -0.42]],
    cup: [[[cyl(0.036, 0.027, 0.085, 18), '#fbf8f1', [0, 0.0425, 0]], [cyl(0.0345, 0.0305, 0.03, 18), '#b98a5a', [0, 0.042, 0], [0, 0, 0], 1.03], [cyl(0.033, 0.033, 0.003, 16), '#4a2815', [0, 0.085, 0]]], [DRIP[0], T + 0.012, DRIP[2]]],
    top: [[[cyl(0.038, 0.039, 0.008, 18), '#3a3336', [0, 0.004, 0]], [cyl(0.031, 0.033, 0.008, 18), '#4a4246', [0, 0.011, 0]]]],
    flow: [[[cyl(0.006, 0.005, 1, 7), '#f6e6b8', [0, -0.5, 0]]]], flow2: [[[cyl(0.0035, 0.003, 1, 6), '#bfe3f2', [0, -0.5, 0]]]],
  };
  const half = (r, l, c, up) => { const g = new THREE.CylinderGeometry(r, r, l, 20, 1, false, 0, PI); g.rotateZ(PI / 2); g.rotateX(up ? 0 : PI); return [g, c]; }, R = 0.12;
  const man = (c) => [[ball(0.03, 14, 8), c, [0.055, 0, 0], [0, 0, 0], [1, 1, 0.35]], [new THREE.CapsuleGeometry(0.023, 0.045, 4, 10), c, [0.005, 0, 0], [0, 0, PI / 2], [1, 1, 0.45]], [new THREE.CapsuleGeometry(0.012, 0.085, 4, 8), c, [0.018, 0, 0], [0, 0, 0], [1, 1, 0.7]], ...[-1, 1].map((s) => [new THREE.CapsuleGeometry(0.013, 0.04, 4, 8), c, [-0.042, s * 0.018, 0], [0, 0, PI / 2 - s * 0.3], [1, 1, 0.7]])];
  const face = () => [...[-1, 1].map((s) => [ball(0.004, 6, 5), '#fffaf0', [0.062, s * 0.01, -0.011]]), [box(0.004, 0.016, 0.003), '#fffaf0', [0.045, 0, -0.0115]]], lying = (x, y, z, k) => man('#b96d32').concat(face()).map(([g, c, p, r, s]) => { const o = new THREE.Object3D(); o.position.set(...p); if (r) o.rotation.set(...r); if (s) Array.isArray(s) ? o.scale.set(...s) : o.scale.setScalar(s); o.updateMatrix(); g.applyMatrix4(o.matrix); g.rotateX(PI / 2); g.rotateY(k); g.translate(x, y, z); return [g, c]; });
  return { ...common,
    fixed: [[...[-1, 1].flatMap((s) => [[box(0.03, 0.06, 0.2), iron, [G[0] + s * 0.15, T + 0.03, G[2]]]]), [cyl(0.02, 0.02, 0.16, 12), '#4a4d55', [G[0] + 0.15, T + 0.25, G[2] - 0.1]], [cyl(0.03, 0.022, 0.02, 12), '#4a4d55', [G[0] + 0.15, T + 0.335, G[2] - 0.1]], // 군고구마 통 다리·굴뚝
      [cyl(0.085, 0.065, 0.075, 18), '#c08a4e', [0.76, T + 0.0375, -0.44]], [new THREE.TorusGeometry(0.085, 0.008, 6, 20), '#9a6a38', [0.76, T + 0.075, -0.44], [PI / 2, 0, 0]], ...[0, 1, 2, 3].map((i) => [ball(1, 10, 8), i % 2 ? '#7a3350' : '#8c3d5c', [0.76 + cos(i * 1.7) * 0.035, T + 0.08, -0.44 + sin(i * 1.7) * 0.035], [0, i, 0.2], [0.05, 0.026, 0.026]]), // 고구마 바구니
      [cyl(0.16, 0.15, 0.014, 28), '#f4efe4', [-0.33, T + 0.007, -0.5], [0, 0, 0], [1, 1, 0.62]], ...lying(-0.425, T + 0.02, -0.49, 1.45), ...lying(-0.235, T + 0.02, -0.49, 1.7), // 쿠키 접시
      [cyl(0.055, 0.055, 0.012, 20), wood, [DRIP[0], T + 0.006, DRIP[2]]], [cyl(0.06, 0.07, 0.03, 18), '#55575f', [-0.79, T + 0.015, -0.42]], [cyl(0.045, 0.045, 0.006, 16), '#ff8a3a', [-0.79, T + 0.032, -0.42]], [cyl(0.026, 0.026, 0.06, 14), '#f4efe4', [-0.5, T + 0.03, -0.34]], [cyl(0.028, 0.028, 0.01, 14), '#a8324a', [-0.5, T + 0.064, -0.34]]]], // 작은 화로 · 마시멜로 통
    iron: [[half(R, 0.4, '#5d616b', false), [box(0.37, 0.004, 0.2), '#ff8436', [0, -0.03, 0]], [box(0.4, 0.014, 0.012), '#757a85', [0, 0, 0.12]], [box(0.4, 0.014, 0.012), '#757a85', [0, 0, -0.12]], ...[-1, 1].map((s) => [cyl(0.1, 0.1, 0.006, 18), '#4a4d55', [s * 0.2, -0.045, 0], [0, 0, PI / 2], [0.55, 1, 1]])], add3(G, 0, 0.06, 0)],
    lid: [(() => { const [g, c] = half(R, 0.4, '#6c717c', true); g.translate(0, 0, -0.12); const n = new THREE.CylinderGeometry(R - 0.006, R - 0.006, 0.39, 20, 1, true, 0, PI).toNonIndexed(), q = n.attributes; n.rotateZ(PI / 2); for (const at of [q.position, q.normal]) for (let i = 0; i < at.count; i += 3) { const a = [at.getX(i), at.getY(i), at.getZ(i)]; at.setXYZ(i, at.getX(i + 1), at.getY(i + 1), at.getZ(i + 1)); at.setXYZ(i + 1, ...a); } for (let i = 0; i < q.normal.count; i++) q.normal.setXYZ(i, -q.normal.getX(i), -q.normal.getY(i), -q.normal.getZ(i)); n.translate(0, 0, -0.12); return [[g, c], [n, '#3b3a40'], /* 안쪽 면 */ [box(0.1, 0.014, 0.02), '#8a5a34', [0, 0.085, -0.225]], ...[-1, 1].map((s) => [new THREE.TorusGeometry(R + 0.001, 0.006, 5, 16, PI), '#474a52', [s * 0.14, 0, -0.12], [0, PI / 2, 0]])]; })(), add3(G, 0, 0.07, 0.12)],
    crank: [[[box(0.012, 0.075, 0.014), '#8f969f', [0, 0.03, 0]], X(0.011, 0.05, '#8a5a34', [0.03, 0.062, 0]), X(0.01, 0.03, '#8f969f', [-0.01, 0, 0])], [G[0] + 0.225, G[1] + 0.05, G[2]]],
    ...Object.fromEntries([0, 1, 2].flatMap((i) => [['raw' + i, [[[ball(1, 14, 10), i % 2 ? '#7a3350' : '#8c3d5c', [0, 0, 0], [0, 0, 0], [0.032, 0.03, 0.068]], [new THREE.ConeGeometry(0.012, 0.03, 6), '#7a3350', [0, 0, 0.072], [PI / 2, 0, 0]]]]], ['dot' + i, [[[box(0.001, 0.001, 0.001), '#000000']]]],
      ['food' + i, [[[ball(1, 14, 10), '#6d2b42', [0, -0.002, 0], [0, 0, 0], [0.033, 0.028, 0.068]], [ball(1, 14, 8), '#f8c63c', [0, 0.013, 0], [0, 0, 0], [0.02, 0.02, 0.05]], [ball(1, 10, 6), '#ffe38a', [0.002, 0.021, -0.004], [0, 0, 0], [0.011, 0.015, 0.032]], [new THREE.ConeGeometry(0.012, 0.03, 6), '#5c2338', [0, 0, 0.072], [PI / 2, 0, 0]]]]]])),
    tool: [[[box(0.001, 0.001, 0.001), '#000000']], [0.76, T, -0.42]],
    hang: [[...man('#b96d32')], [-0.33, T + 0.026, -0.5], [PI / 2, 0, PI / 2]],
    line1: [[...face(), [box(0.004, 0.05, 0.003), '#fffaf0', [0.03, 0, -0.0115]], ...[-1, 1].flatMap((s) => [[box(0.004, 0.02, 0.003), '#fffaf0', [-0.055, s * 0.024, -0.01]], [box(0.02, 0.004, 0.003), '#fffaf0', [0.018, s * 0.045, -0.009]]])]],
    line2: [[[ball(0.0055, 8, 6), '#3f8f4a', [0.012, 0, -0.0115]], [ball(0.0055, 8, 6), '#3f8f4a', [-0.008, 0, -0.0115]], ...[-1, 1].map((s) => [new THREE.ConeGeometry(0.008, 0.014, 4), '#d6262c', [0.033, s * 0.008, -0.012], [0, 0, s * PI / 2]])]],
    tube1: [piping('#fbf8f1', '#c9a24a'), [-0.145, T + 0.01, -0.39]], tube2: [piping('#e05a5e', '#c9a24a'), [-0.145, T + 0.01, -0.5]],
    jug: [[[cyl(0.056, 0.05, 0.075, 20), '#b8643a', [0, 0.0375, 0]], [cyl(0.05, 0.05, 0.003, 18), '#4a2413', [0, 0.076, 0]], [new THREE.ConeGeometry(0.018, 0.03, 4), '#b8643a', [0.06, 0.068, 0], [0, 0, -1.9]], [cyl(0.008, 0.01, 0.12, 10), '#8a5a34', [-0.11, 0.055, 0], [0, 0, 1.35]]], [-0.79, T + 0.036, -0.42]],
    cup: [[[cyl(0.04, 0.036, 0.08, 18), '#94b4c1', [0, 0.04, 0]], [cyl(0.041, 0.0405, 0.012, 18), '#f4efe4', [0, 0.055, 0]], [cyl(0.036, 0.036, 0.003, 16), '#5a2e1a', [0, 0.08, 0]], [new THREE.TorusGeometry(0.022, 0.006, 6, 14), '#547792', [0.048, 0.04, 0]]], [DRIP[0], T + 0.012, DRIP[2]]],
    top: [[[ball(0.034, 14, 8), '#fffaf0', [0, 0.002, 0], [0, 0, 0], [1, 0.5, 1]], [ball(0.022, 12, 8), '#fffaf0', [0, 0.018, 0], [0, 0, 0], [1, 0.7, 1]], [new THREE.ConeGeometry(0.011, 0.02, 8), '#fffaf0', [0, 0.036, 0]], [cyl(0.009, 0.009, 0.014, 8), '#ffd3dc', [0.022, 0.016, -0.012], [0.4, 0, 0.5]], [cyl(0.009, 0.009, 0.014, 8), '#ffffff', [-0.02, 0.016, -0.015], [0.5, 0, -0.6]]]],
    flow: [[[box(0.001, 0.001, 0.001), '#000000']]], flow2: [[[cyl(0.006, 0.004, 1, 7), '#5a2e1a', [0, -0.5, 0]]]],
  };
}
function zig(l, n, a, c, off = 0) { const P = Array.from({ length: n * 4 + 1 }, (_, i) => new THREE.Vector3((i / (n * 4) - 0.5) * l, sin((i / 4) * PI * 2 * 0.5 * 2 + off) * a * 0.9 + 0.006, -0.0275 + abs(sin((i / 4) * PI * 2 + off)) * 0.006)); return [[new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 34, 0.0042, 5), c]]; }
const bottle = (c) => [[cyl(0.024, 0.026, 0.09, 14), c, [0, 0.045, 0]], [new THREE.ConeGeometry(0.018, 0.04, 12), '#fbf8f1', [0, 0.11, 0]]], piping = (c, tip) => [[new THREE.ConeGeometry(0.032, 0.11, 12), c, [0, 0.07, 0]], [new THREE.ConeGeometry(0.009, 0.024, 8), tip, [0, 0.125, 0]], [ball(0.02, 10, 8), c, [0, 0.014, 0]]];

export function makeAuntieWork(char, { glow = null, winter = false } = {}) {
  const B = makeBench(char, { rest: REST, glow }), W = winter, D = shapes(W), K = makeParts(Object.fromEntries(Object.entries(D).map(([k, v]) => [k, v[0]])), B.mat); B.props.add(K.mesh);
  const steam = makePuff(14, { color: '#ffffff', size: 0.11, fall: -0.35 }); B.props.add(steam.m);
  const HOME = (k) => D[k][1] || [0, 0, 0], HROT = (k) => D[k][2] || [0, 0, 0], glance = makeGlance(), gift = new THREE.Group(); gift.userData.noBake = true; B.props.add(gift);
  const fg = char.parts().face?.group, fm = fg?.children[0]?.material, setFace = (i) => { const m = fg?.userData.maps[i]; if (!m || fm.map === m) return; fm.map = m; if (fm.emissiveMap) fm.emissiveMap = m; };
  let held1 = false, gone = false, calm = 0, lag = 0, sv = -99, last = ''; const S = {}, follow = { L: { off: [0, 0, 0], k: 0 }, R: { off: [0, 0, 0], k: 0 } };
  // 소품 놓기. 간식을 건네는 동안(calm)은 손에 든 것이 제자리(back)로 돌아가 있음
  const put = (k, p, r = HROT(k), s = 1, back = null) => { if (calm > 0 && back) { p = mix3(p, back[0], calm); r = mix3(r, back[1] || HROT(k), calm); } K.set(k, p, r, s); }, home = (k) => K.set(k, HOME(k), HROT(k), 1), hide = (k) => K.set(k, [0, -5, 0], [0, 0, 0], 0);
  const held = (k, p, r = [0, 0, 0]) => put(k, p, r, 1, [HOME(k), HROT(k)]);

  // 틀(통): open 0 닫힘 ~ 1 열림, flip = 통째로 돈 각도 (평소만)
  const irons = (open, flip = 0) => { const c = G, a = open * (W ? 1.5 : 1.75), h = W ? HOME('lid') : [c[0], c[1] + 0.005 * cos(flip) - 0.12 * sin(flip), c[2] + 0.005 * sin(flip) + 0.12 * cos(flip)], y = W ? 0 : (1 - cos(flip * 2)) * 0.06; K.set('iron', add3(HOME('iron'), 0, y, 0), [flip, 0, 0], 1); K.set('lid', add3(h, 0, y, 0), [flip + a, 0, 0], 1); S.grip = W ? [G[0], h[1] + sin(a) * 0.23 + cos(a) * 0.085, h[2] - cos(a) * 0.23 + sin(a) * 0.085] : [G[0] + 0.28, h[1] + y + sin(flip + a) * 0.12, h[2] - cos(flip + a) * 0.12]; },
    inMold = (i) => [mold(i), G[1] + (W ? 0.05 : 0.008), G[2]], crank = (a) => { if (!W) return [0, 0, 0]; const c = HOME('crank'); K.set('crank', c, [a, 0, 0], 1); return [c[0] + 0.035, c[1] + cos(a) * 0.062, c[2] + sin(a) * 0.062]; };
  const puffAt = (p, v, k = 1) => { if (v > 0 && v < 1.5) S.steam = [p, v, k]; };
  // 지금까지 만든 것 놓기
  const baked = (n) => { for (let i = 0; i < n; i++) K.set('food' + i, rack(i), [0, 0.12 * (i - 1), 0], 1); if (S.joke && n > 2) { hide('food2'); K.set('bag', add3(rack(2), 0, -0.02, 0), [0, 0.15, 0], 1); } }, drink = (p) => { K.set('cup', p, [0, 0, 0], 1); K.set('top', add3(p, 0, W ? 0.082 : 0.085, 0), [0, 0, 0], 1); };
  const raw = (n, k = 1) => { for (let i = 0; i < n; i++) K.set('raw' + i, inMold(i), [0, 0, 0], k); };
  const flow = (k, a, y) => K.set(k, a, [0, 0, 0], [1, max(0.001, a[1] - y), 1]);

  const decked = () => { for (const k of ['line1', 'line2']) K.set(k, HOME('hang'), HROT('hang'), 1); };

  const F = [
    (u, len, P) => { // 굽기: 평소 = 주전자로 반죽을 붓고 팥을 얹음 / 겨울 = 고구마 셋을 통에 넣고 손잡이를 돌림
      const x = W ? 6.3 : 8.3, shut = seg(u, x, x + 0.9); irons(1 - shut); const g = S.grip, top = W ? 0 : seg(u, 4.6, 5.3); P.twist = -0.38; P.fwd = 0.2; P.pitch = -0.3;
      if (!W) {
        const k = HOME('tool'), over = (i) => [mold(i) + 0.145, T + 0.24, G[2]], on = seg(u, 0.6, 1.3) * (1 - top), v = clamp((u - 1.35) / 3.1, 0, 0.9999) * 3, i = floor(v), f = v - i, at = u < 1.35 ? over(0) : mix3(over(i), over(min(i + 1, 2)), seg(f, 0.72, 1)), pour = u > 1.35 && u < 4.45 ? bump(f, 0.02, 0.76) ** 0.4 : 0;
        const p = mix3(k, at, on), tilt = (0.25 + pour * 0.45) * on; p[1] += bump(u, 0.5, 1.4) * 0.04; held('tool', p, [0, 0, tilt]); P.R = add3(p, -sin(tilt) * 0.16, 0.165 * cos(tilt), 0); if (u > 5.3) P.R = mix3(add3(k, 0, 0.165, 0), REST[1], seg(u, 5.3, 5.8));
        for (let j = 0; j < 3; j++) { const s = u < 1.35 ? 0 : clamp((v - j) / 0.7); if (s > 0 && u < x + 0.9) K.set('raw' + j, inMold(j), [0, 0, 0], [ease(s), ease(s) * (1 - shut * 0.9), ease(s)]); }
        if (pour > 0.5 && calm < 0.2) { flow('flow', [p[0] - 0.135 * cos(tilt) + 0.0, p[1] + 0.105 - 0.135 * sin(tilt) * 1.0, p[2]], T + 0.095); P.snd = ['pour', i]; }
        const w = u - 5.0; for (let j = 0; j < 3; j++) { const q = w - j * 0.95, from = [0.02, T + 0.07, -0.3], to = add3(inMold(j), 0, 0.05, 0); if (q > 0 && q < 0.95) { P.L = track(q, [[0, add3(from, 0, 0.08, 0)], [0.25, from], [0.55, add3(to, -0.01, 0.06, 0.01)], [0.68, add3(to, -0.01, 0.02, 0.01)], [0.95, add3(from, 0, 0.08, 0)]]); if (q > 0.25 && q < 0.68) put('dot' + j, add3(P.L, 0.01, -0.035, 0)); } if (q >= 0.68 && shut < 0.3) K.set('dot' + j, add3(inMold(j), 0, 0.009, 0), [0, 0, 0], 1); } if (w > 2.85) P.L = mix3([0.02, T + 0.15, -0.3], REST[0], seg(w, 2.85, 3.3)); P.yaw = -0.15 + bump(u, 5, 7.9) * 0.1;
      } else {
        for (let j = 0; j < 3; j++) { const q = u - 0.3 - j * 1.9, from = [0.76, T + 0.13, -0.44], to = add3(inMold(j), 0, 0.02, 0), hand = track(q, [[0, [0.5, 0.75, -0.35]], [0.5, from], [0.7, from], [1.1, add3(mix3(from, to, 0.5), 0, 0.13, 0)], [1.45, to], [1.9, [0.5, 0.75, -0.35]]]); if (q > 0 && q <= 1.9) { P.R = add3(hand, 0, 0.035, 0.01); if (q > 0.6 && q < 1.47) put('raw' + j, hand, [0, 0.5 * (1 - seg(q, 1, 1.45)), 0], 1, [inMold(j), [0, 0, 0]]); P.yaw = -0.3 + seg(q, 0.7, 1.4) * 0.2 - seg(q, 1.5, 1.9) * 0.1; } if (q >= 1.47) { if (u < x + 0.9) K.set('raw' + j, inMold(j), [0, 0, 0], 1); if (q < 1.7) P.snd = ['flop', j]; } }
        const a = max(0, u - 7.7) * 3.1 * seg(u, 7.7, 8.3), h = crank(u > 7.7 ? a : 0), t = seg(u, 7.2, 7.7); if (u > 7.2) { P.R = mix3(g, h, t); P.twist = -0.5; P.side = sin(a) * 0.05; if (u > 7.8 && u < 10.7) P.snd = ['crank', floor(a / PI)]; }
      }
      const c = seg(u, x - 0.45, x); if (c > 0 && u < x + (W ? 0.9 : 1.1)) P.R = mix3(P.R, g, c); if (u > x + 0.85 && u < x + 1.2) P.snd = ['clank', 0]; if (!W && u > x + 1.1) P.R = mix3(g, REST[1], seg(u, x + 1.1, x + 1.6)); if (W && u < 7.2) P.L = mix3(REST[0], [0.2, T + 0.13, -0.33], 0.7);
      P.side = (P.side || 0) - 0.03;
    },
    (u, len, P) => { // 꺼내기 (장난: 마지막 하나를 높이 던져 봉투로 받음)
      const open = seg(u, 4.4, 5.2), flip = W ? 0 : (seg(u, 0.7, 1.5) + seg(u, 2.9, 3.7)) * PI; irons(open, flip); const g = S.grip; P.twist = -0.38; P.fwd = 0.18; P.pitch = -0.28; P.yaw = -0.12;
      if (u < 4.0) { if (W) { const a = u * 3.1 * (1 - seg(u, 3.2, 3.8) * 0.2), h = crank(a); P.R = h; P.side = sin(a) * 0.05; P.twist = -0.5; if (u > 0.3 && u < 3.4) P.snd = ['crank', floor(a / PI)]; } else { P.R = g; const q = max(bump(u, 0.6, 1.6), bump(u, 2.8, 3.8)); P.side = -q * 0.08; P.squash = 1 - q * 0.03; if ((u > 1.45 && u < 1.8) || (u > 3.65 && u < 3.95)) P.snd = ['clank', floor(u)]; else if (u > 1.9 && u < 2.8) P.snd = ['sizzle', 0]; } }
      else if (u < 5.4) { P.R = mix3(W ? crank(0) : g, g, seg(u, 4, 4.4)); if (u > 4.5) P.snd = ['sizzle', 1]; }
      puffAt(add3(G, 0, 0.12, 0), u - 1.9, 0.5); puffAt(add3(G, 0, 0.14, 0), u - 4.75, 1.3); puffAt(add3(G, 0, 0.14, 0), u - 6.3, 0.8);
      const joke = S.joke, t0 = 5.4; for (let j = 0; j < 3; j++) { const q = u - t0 - j * 1.9, a = inMold(j), b = rack(j); if (q < 0) { if (open > 0.05) K.set('food' + j, a, [0, 0, 0], 1); continue; } const tossed = joke && j === 2;
        if (!tossed) { const p = track(q, [[0.5, a], [0.95, add3(mix3(a, b, 0.5), 0, 0.16, 0.02)], [1.35, b]]), k = seg(q, 0.6, 1.3); put('food' + j, p, [0, 0.12 * (j - 1) * k, bump(q, 0.5, 1.35) * 0.25], 1, [b, [0, 0.12 * (j - 1), 0]]); if (q < 1.9) { P.R = q < 0.5 ? mix3(j ? [0.34, 0.68, -0.4] : S.grip, add3(a, 0.0, 0.04, 0.0), seg(q, 0, 0.45)) : q < 1.4 ? add3(p, 0, 0.038, 0) : mix3(add3(b, 0, 0.038, 0), [0.34, 0.68, -0.4], seg(q, 1.4, 1.9)); P.twist = -0.38 + bump(q, 0.6, 1.9) * 0.35; if (q > 1.3 && q < 1.5) P.snd = ['flop', j]; } }
        else { const hold = [0.22, 0.86, -0.42], sack = [-0.17, 0.8, -0.44], f = clamp((q - 1.5) / 1.15), p = q < 1.5 ? track(q, [[0.5, a], [1.1, hold], [1.3, add3(hold, 0, -0.07, 0)], [1.5, add3(hold, 0, 0.05, 0)]]) : [mix(hold[0], sack[0], f), mix(hold[1] + 0.05, sack[1] + 0.1, f) + 4 * f * (1 - f) * 0.52, mix(hold[2], sack[2], f)];
          const inBag = f >= 1, drop = seg(q, 3.8, 4.35), home2 = add3(b, 0, -0.02, 0), low = [-0.25, 0.3, -0.3], s0 = mix3(mix3(low, sack, seg(q, 0.4, 1.1)), home2, drop); s0[1] += bump(q, 2.62, 2.95) * -0.06 + bump(q, 3.8, 4.35) * 0.06; if (q > 0.4) { put('bag', s0, [0, 0.15 * drop, 0], 1, [home2]); P.L = q < 4.35 ? add3(s0, -0.06, 0.06, 0) : mix3(add3(home2, -0.06, 0.06, 0), REST[0], seg(q, 4.35, 4.75)); }
          if (!inBag) put('food2', p, [f * PI * 4, 0, 0], 1, [home2]); P.R = q < 0.5 ? mix3([0.34, 0.68, -0.4], add3(a, 0, 0.03, 0), seg(q, 0, 0.45)) : q < 1.5 ? add3(p, 0.01, -0.035, 0.01) : mix3([hold[0], hold[1] + 0.02, hold[2]], REST[1], seg(q, 3.2, 3.9)); const up = bump(q, 1.45, 2.75); P.pitch = mix(-0.2, 0.5, up ** 0.5); P.fwd = 0.1 - up * 0.14; P.twist = -0.38 * (1 - seg(q, 0.6, 1.3)); P.yaw = mix(-0.12, 0.15, seg(q, 1.5, 2.4)) * (1 - seg(q, 3, 3.5)); S.grin = q > 2.65 && q < 4.2; if (q > 1.5 && q < 1.8) P.snd = ['toss', 0]; if (q > 2.65 && q < 3) P.snd = ['catch', 0]; if (q > 2.65) { P.squash = 1 - bump(q, 2.65, 3.1) * 0.07; P.pitch = mix(P.pitch, 0.08, seg(q, 2.9, 3.3) * (1 - seg(q, 3.9, 4.4))); } }
      }
      const q3 = u - t0 - 5.7; if (q3 > 0 && !joke) { P.R = mix3([0.34, 0.68, -0.4], REST[1], seg(q3, 0, 0.5)); P.twist *= 1 - seg(q3, 0, 0.7); P.L = mix3(REST[0], [-0.05, T + 0.07, -0.42], bump(q3, 0.4, 2.4)); P.yaw = 0.1 * bump(q3, 0.4, 2.4); }
      if (W && u >= 4.0) crank(0);
    },
    (u, len, P) => { // 꾸미기: 왼손에 들고 오른손으로 두 가지 색을 차례로
      irons(1); crank(0); baked(3); const h = HOME('hang'), hr = HROT('hang'), at = [-0.06, 0.8, -0.44], show = bump(u, 8.6, 10.3) ** 0.6, k = seg(u, 0.5, 1.2) * (1 - seg(u, 10.3, 11.1)), p = mix3(h, add3(at, 0.02 * show, 0.1 * show, -0.06 * show), k), r = mix3(hr, [W ? 0.7 - show * 0.6 : 0.6 - show * 0.5, 0, 0.06 + sin(u * 5) * 0.08 * show + (W ? 1.5 * show : 0)], k); p[1] += bump(u, 0.5, 1.2) * 0.06 + bump(u, 10.3, 11.1) * 0.08;
      const big = W ? 1.3 : 1.15; put('hang', p, r, big, [h, hr]); const off = W ? [-0.06 * (1 - show), -0.03 - 0.06 * show, 0.012] : [-0.15, 0, 0.012], grab = W ? [0, 0.03, 0] : [0, -0.1, 0]; P.L = mix3(mix3(REST[0], add3(h, ...grab), seg(u, 0, 0.5)), add3(p, ...off), seg(u, 0.55, 1.1)); if (u > 10.3) P.L = mix3(add3(p, ...off), add3(h, ...grab), seg(u, 10.3, 11)); if (u > 11.1) P.L = mix3(add3(h, ...grab), REST[0], seg(u, 11.1, 11.6));
      for (const [n, t0] of [['1', 1.2], ['2', 5.0]]) {
        const v = u - t0, b = HOME('tube' + n), g = clamp((v - 1.0) / 2.1), on = seg(v, 0.35, 0.9) * (1 - seg(v, 3.2, 3.75)), x = mix(-0.055, 0.055, g), w = [p[0] + x + 0.01, p[1] + 0.11 + sin(g * PI * 9) * 0.008, p[2] - 0.05 + cos(g * PI * 9) * 0.012]; if (v > 0 && v < 3.8) { const q = mix3(b, w, on); q[1] += bump(v, 0.35, 0.9) * 0.05; const rr = [0, 0, PI * 0.93 * on]; held('tube' + n, add3(q, 0, on * 0.06, 0), rr); P.R = v < 0.35 ? mix3(u < 3 ? REST[1] : [0.1, 0.75, -0.38], add3(b, 0, 0.06, 0), seg(v, 0, 0.35)) : add3(q, 0.012, 0.05 + on * 0.0, 0.01); if (v > 3.45) P.R = mix3(add3(b, 0, 0.06, 0), n === '1' ? [0.1, 0.75, -0.38] : REST[1], seg(v, 3.45, 3.8)); if (g > 0 && g < 1) P.snd = ['squeeze', n + floor(g * 3)]; }
        if (v > 1) put('line' + n, W ? p : add3(p, -0.0, 0, 0), r, W ? [big, big, big * max(0.001, ease(g))] : [big * max(0.01, g), big, big], [h, hr]); }
      P.fwd = 0.16 * (1 - show); P.pitch = mix(-0.34, 0.05, show); P.yaw = 0.08; P.twist = 0.1 * k; P.tilt = show * 0.12; P.squash = 1 - show * 0.02;
    },
    (u, len, P) => { // 음료: 왼손으로 천천히 붓고, 뚜껑(크림)을 얹어 손님 쪽 나무판에
      irons(1); crank(0); baked(3); decked(); const j = HOME('jug'), on = seg(u, 0.6, 1.3) * (1 - seg(u, 5.6, 6.4)), a = u * 3.3, c = add3(DRIP, -0.14 + (W ? 0.02 : cos(a) * 0.016), (W ? 0.2 + 0.05 * sin(u * 1.3) : 0.27), W ? 0 : sin(a) * 0.016), p = mix3(j, c, on), pour = seg(u, 1.4, 1.8) * (1 - seg(u, 5.1, 5.5)), tilt = -(W ? 0.95 : 0.5) * pour; held('jug', p, [0, 0, tilt]);
      const hx = W ? -0.15 : -0.075; P.L = u < 0.6 ? mix3(REST[0], add3(j, hx, 0.06, 0), seg(u, 0, 0.5)) : add3(p, hx * cos(tilt) - 0.06 * sin(tilt), 0.06 * cos(tilt) + hx * sin(tilt), 0); P.twist = 0.42; P.yaw = 0.14; P.fwd = 0.18; P.pitch = -0.3;
      if (pour > 0.6 && calm < 0.2) { const tip = W ? [0.07, 0.07] : [0.117, 0.092], s = [p[0] + tip[0] * cos(tilt) - tip[1] * sin(tilt), p[1] + tip[0] * sin(tilt) + tip[1] * cos(tilt), p[2]]; flow('flow2', s, W ? T + 0.05 : T + 0.2); P.snd = ['drip', floor(u * 1.6)]; }
      puffAt(add3(DRIP, 0, 0.22, 0), u - 2.4, 0.45); puffAt(add3(DRIP, 0, 0.22, 0), u - 4.3, 0.45);
      const home0 = HOME('cup'), m = seg(u, 8.7, 10.1), q = mix3(home0, READY, m); q[1] += bump(u, 8.7, 10.1) * 0.1; if (u > 8.7) put('cup', q, [0, 0, 0], 1, [u < 9.4 ? home0 : READY, [0, 0, 0]]); else home('cup');
      const v = u - 6.5, y = W ? 0.082 : 0.085, from = W ? [-0.5, T + 0.1, -0.34] : [-0.45, T + 0.06, -0.36], lidAt = track(v, [[0.5, from], [1.0, add3(home0, 0, y + 0.12, 0)], [1.5, add3(home0, 0, y, 0)]]); if (v > 0) { if (v > 0.5) put('top', u > 8.7 ? add3(q, 0, y, 0) : lidAt, [0, 0, 0], W ? mix(0.5, 1, seg(v, 0.5, 1.4)) : 1, [add3(u < 9.4 ? home0 : READY, 0, y, 0), [0, 0, 0]]); P.L = v < 0.5 ? mix3(add3(j, hx, 0.06, 0), add3(from, 0, 0.03, 0), seg(v, 0, 0.45)) : v < 1.6 ? add3(lidAt, 0, 0.04, 0) : mix3(add3(home0, 0, y + 0.04, 0), add3(home0, -0.05, 0.05, 0.01), seg(v, 1.6, 2.1)); if (v > 1.45 && v < 1.7) P.snd = ['pop', 0]; }
      if (u > 8.6) { P.L = add3(q, -0.052, 0.045, 0.01); P.R = mix3(REST[1], add3(q, 0.055, 0.05, 0.01), seg(u, 8.3, 8.9)); P.fwd = 0.18 + m * 0.14; P.twist = 0.42 - m * 0.12; if (u > 10.2) { const e = seg(u, 10.2, 11.2); P.L = mix3(P.L, REST[0], e); P.R = mix3(P.R, REST[1], e); P.fwd *= 1 - e; P.pitch = mix(-0.3, 0.02, e); } } else if (u > 8.3) P.R = mix3(REST[1], add3(home0, 0.055, 0.05, 0.01), seg(u, 8.3, 8.9));
    },
    (u, len, P) => { // 계산대 닦기 → 만든 것을 봉투에 담아 아래에 넣기
      irons(1); crank(0); const on = seg(u, 0.3, 0.9) * (1 - seg(u, 3.8, 4.5)), a = u * 4.6, c = [0.14 + cos(a) * 0.1 + sin(u * 1.1) * 0.2, SHELF + 0.01, -0.84 + sin(a) * 0.06], low = [0.3, 0.3, -0.3], r0 = add3(c, 0, 0.035, 0.02); if (on > 0.01) put('cloth', mix3(low, c, on), [0, sin(a) * 0.3, 0], 1, [low]);
      P.R = mix3(REST[1], r0, on); P.L = mix3(REST[0], [-0.22, SHELF + 0.04, -0.72], on); P.fwd = 0.4 * on; P.pitch = -0.1 * on; P.side = cos(a) * 0.05 * on; P.yaw = -0.1 * on; if (on > 0.7) P.snd = ['wipe', floor(a / PI)];
      const v = u - 4.5, up = [0.06, T + 0.1, -0.32], dn = [-0.1, 0.05, -0.28], J = S.joke, lift = seg(v, 0.5, 1.1), away = seg(v, 4.3, 4.9); let bag = mix3(J ? mix3(add3(rack(2), 0, -0.02, 0), up, seg(v, 0.3, 1)) : mix3(dn, up, lift), dn, away);
      if (v > (J ? -9 : 0.3) && away < 1) put('bag', v > 0 ? bag : add3(rack(2), 0, -0.02, 0), [0, 0.15 * (1 - lift), 0], 1, [J ? add3(rack(2), 0, -0.02, 0) : dn]);
      for (let j = 0; j < (J ? 2 : 3); j++) { const q = v - 1.2 - j * 0.62, b = rack(j), t = [up[0], up[1] + 0.13, up[2]]; if (q < 0.15) K.set('food' + j, b, [0, 0.12 * (j - 1), 0], 1); else if (q < 0.62) { const f = clamp((q - 0.15) / 0.45), p = mix3(b, t, f); p[1] += 4 * f * (1 - f) * 0.07; put('food' + j, p, [f * 1.2, 0, 0], 1, [b, [0, 0, 0]]); P.R = add3(p, 0, 0.035, 0); } if (q > 0 && q < 0.15) P.R = add3(b, 0, 0.035, 0); if (q > 0.5 && q < 0.62) P.snd = ['flop', j]; }
      { const n = J ? 2 : 3, q = v - 1.2 - n * 0.62, h = HOME('hang'), hr = HROT('hang'), t = [up[0], up[1] + 0.13, up[2]]; // 꾸민 것도 봉투에 담고, 아래에서 새것을 꺼내 놓음
        if (q < 0.15) decked(); else if (q < 0.62) { const f = clamp((q - 0.15) / 0.45), p = mix3(h, t, f); p[1] += 4 * f * (1 - f) * 0.1; for (const k of ['hang', 'line1', 'line2']) put(k, p, hr, 1, [h, hr]); P.R = add3(p, 0, 0.035, 0); } else if (v < 5.0) hide('hang'); else { const p = track(v, [[5.0, [-0.2, 0.2, -0.3]], [5.5, add3(h, 0, 0.14, 0.04)], [5.95, h]]); put('hang', p, hr); S.fresh = add3(p, 0, 0.035, 0); } if (q > 0 && q < 0.15) P.R = add3(h, 0, 0.035, 0); }
      const k0 = HOME('cup'), cu = v < 4.3 ? mix3(READY, [0.14, 0.62, -0.36], seg(v, 3.75, 4.3)) : mix3([0.14, 0.62, -0.36], [0.1, 0.05, -0.28], away); if (v < 4.9) { K.set('cup', cu, [0, 0, 0], 1); K.set('top', add3(cu, 0, W ? 0.082 : 0.085, 0), [0, 0, 0], 1); } else { const e = track(v, [[5.0, [-0.3, 0.1, -0.28]], [5.5, [-0.5, 0.64, -0.36]], [6.0, k0]]); K.set('cup', e, [0, 0, 0], 1); P.L = add3(e, 0, 0.1, 0.01); }
      if (v > 0 && v < 4.9) { const e = seg(v, 0, 0.5); P.L = mix3(P.L, add3(bag, -0.07, 0.07, 0), e); P.fwd = 0.16 * e; P.pitch = -0.25 * e; if (v < 1.2) P.R = mix3(REST[1], [0.16, 0.66, -0.4], seg(v, 0.5, 1.1)); if (v > (J ? 3.1 : 3.7)) P.R = add3(cu, 0.055, 0.05, 0.01); }
      const s = bump(v, 4.2, 5.4); P.squash = 1 - s * 0.2; P.fwd += s * 0.25; if (v > 4.9) { P.R = S.fresh && v < 6.05 ? S.fresh : mix3([0.15, 0.12, -0.28], REST[1], seg(v, 4.9, 5.2)); P.twist = 0.25 * bump(v, 5, 6.5); }
    },
  ], list = AUNT_STEPS[W ? 'winter' : 'normal'], steps = list.map(([l, n], i) => [l, n, F[i]]), SHIFT = [0.1, 0.06, -0.06, -0.16, 0.02];

  return { ...B, steps: list, gift,
    // 간식 건네주기 (내 화면에서만). food = 내밀 음식 모형. SERVE_AT초 뒤에 내 손으로 옮기면 됨
    // hold = true면 release()를 부를 때까지 들고 있음 (간식이 내 손으로 떠나는 순간에 맞추기)
    serve(food, now, hold = false) { held1 = hold; gone = false; gift.clear(); if (food) { const g = pack(food, glow); g.rotation.copy(food.rotation); gift.add(g); } sv = now; },
    release() { gone = true; gift.visible = false; },
    tick(sec, now, dt, o = {}) { // o = { me, lite, joke, snd }
      const v = now - sv, serving = v >= 0 && v < SERVE; if (serving) lag += dt; else lag = max(0, lag - dt * 0.25); if (lag > 20) lag = 0; calm = serving ? seg(v, 0, 0.3) * (1 - seg(v, 1.7, SERVE)) : 0;
      const { t, joke } = clockAt(sec - lag); Object.assign(S, { steam: null, grin: false, fresh: null, joke: o.joke ?? joke }); for (const k in D) if (D[k][1]) home(k); else hide(k); K.set('base', [0, 0, 0], [0, 0, 0], 1); K.set('fixed', [0, 0, 0], [0, 0, 0], 1);
      B.hold(true); const P = runSteps(steps, t, { L: [...REST[0]], R: [...REST[1]], fwd: 0, twist: 0, yaw: 0, pitch: 0, tilt: 0 }, REST), look = glance(now, dt, char.group, o.me, serving);
      let a = 0; for (let i = 0; i < P.step; i++) a += list[i][0]; P.x = mix(SHIFT[(P.step + 4) % 5], SHIFT[P.step], seg(t - a, -0.01, 1.0));
      if (serving) { // 아래에서 꺼내 → 두 손으로 나무판 너머로 내밈 → 거둠
        const d = bump(v, 0, 0.75), out = seg(v, 0.45, 0.9) * (1 - seg(v, 1.45, SERVE - 0.1)), p = mix3([0, 0.36, -0.28], GIVE, out); for (const q of ['fwd', 'side', 'twist', 'pitch', 'yaw', 'tilt']) P[q] = mix(P[q], 0, calm); P.squash = mix(P.squash, 1, calm) - d * 0.12; P.fwd += out * 0.34 + d * 0.15; P.x = mix(P.x, 0, calm); P.L = mix3(P.L, add3(p, -0.075, -0.01, 0.02), calm); P.R = mix3(P.R, add3(p, 0.075, -0.01, 0.02), calm);
        gift.visible = v > 0.35 && !gone && v < SERVE_AT + (held1 ? 0.5 : 0.05); gift.position.set(...p); S.grin = v > 0.6 && v < 1.8; P.snd = v > 0.8 && v < 1 ? ['pop', 'g'] : null;
      } else gift.visible = false;
      if (S.steam && !o.lite && calm < 0.5) steam.at(S.steam[0], S.steam[1], S.steam[2], 1.5); else steam.m.visible = false;
      for (const k of ['L', 'R']) { // 손 목표가 한 번에 멀리 바뀌면 0.3초에 걸쳐 따라감 (순간이동 안 하게)
        const h = follow[k], to = P[k]; if (h.at) { const d = h.at.map((v, i) => v - to[i]), gap = Math.hypot(...d); if (gap > 0.05 + dt * 2.5 && dt < 0.3) { h.off = add3(d, ...h.off); h.k = 1; } }
        h.at = to.slice(); h.k = max(0, h.k - dt / 0.3); const e = ease(h.k); if (!h.k) h.off = [0, 0, 0]; P[k] = add3(to, h.off[0] * e, h.off[1] * e + sin(e * PI) * 0.03, h.off[2] * e);
      }
      P.up = sin(now * 2.2) * 0.004; B.pose(P, look); char.tickOutfit(now, dt); setFace(S.grin ? 2 : now % 3.9 < 0.13 ? 1 : 0);
      const key = P.snd ? P.step + P.snd.join() : ''; if (key && key !== last) o.snd?.(P.snd[0]); last = key; return P;
    },
  };
}

// 소품이 제 색 그대로 등불을 받은 것처럼 (검은 틀은 검게). 밤에도 음식이 보이게
const LAMP = selfLit(0.42);
// 진짜 트럭에 세우는 이모님 (광장·시안). 트럭 안은 그늘이라 안쪽 등불을 받은 것처럼 밝힘
export function truckAuntie({ winter = false } = {}) { const c = makeAuntie(); bakeChar(c); lampLit(c, 0.26); return makeAuntieWork(c, { winter, glow: LAMP }); }
