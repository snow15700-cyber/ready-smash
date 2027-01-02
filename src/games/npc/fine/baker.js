// 🍞 김제빵 '제빵 명장' 새 옷 (docs/dev/npc-fine.md 3장). 재단 도구 = residents/tailor.js·fine/kit.js. 그리는 횟수: 옷 2(몸·목수건 끝) + 머리 1
// 머리와 옷은 따로 입는 보상이라 그림도 따로(옷 1024 · 머리 512)
import * as THREE from 'three';
import { addOutfit } from '../../../outfits.js';
import { addHat } from '../../../hats.js';
import { CLOTH, R0, ss, tailor, turn } from '../../residents/tailor.js';
import { BACK, ball, belt, both, folds, layer, legs, mir, swatch } from '../../residents/fine/kit.js';
import { legendFx } from './legendFx.js';
import { along, once } from './parts.js';
const { sin, cos, PI, max, min, abs } = Math;
const C = { coat: '#fbf8f0', line: '#d8a032', gold: '#f0bd48', red: '#d5353c', redD: '#a8222c', apron: '#7c2639', apronD: '#591827', wheat: '#e9bb58', towel: '#f4ead4' }, THREAD = 'rgba(150,126,92,.55)';

// 밀 이삭 한 줄기 (x, y에서 위로, 기울기 rot)
function wheat(c, x, y, s, rot) {
  c.save(); c.translate(x, y); c.rotate(rot); c.scale(s, s); c.strokeStyle = C.wheat; c.lineCap = 'round'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(3, -40, 0, -74); c.stroke();
  const ear = (px, py, a) => { c.save(); c.translate(px, py); c.rotate(a); c.fillStyle = C.wheat; c.beginPath(); c.ellipse(0, 0, 4.6, 10, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(110,60,10,.55)'; c.lineWidth = 1.2; for (const k of [-2, 0, 2]) { c.beginPath(); c.moveTo(k, -7); c.lineTo(k, 7); c.stroke(); } c.restore(); }; // 실이 지나간 결
  for (let i = 0; i < 5; i++) for (const q of [-1, 1]) ear(q * 7.5, -34 - i * 11.5, q * 0.55); ear(0, -94, 0); c.restore();
}

function buildBody() {
  const T = tailor({ seed: 21 });
  // 바지: 작은 체크 + 검은 조리화
  const P = legs(T, { pants: '#e6e0d6', cloth: 'plain', shoe: '#2c2724', sole: '#15110f', toe: 'rgba(255,240,220,.1)', crease: false, yShoe: 0.066, nv: 20 });
  P.zone(0.069, 0.42, (c, x, y, w, h) => { const n = 7; c.fillStyle = '#4b4650'; for (let j = 0; j * n < h; j++) for (let i = j % 2; i * n < w; i += 2) c.fillRect(x + i * n, y + j * n, n, n); });
  P.line([[0, 0.42], [0, 0.066]], 'rgba(0,0,0,.4)', 3).line([[BACK, 0.42], [BACK, 0.066]], 'rgba(0,0,0,.4)', 3).fade(0.3, 0.17, 0.3).fade(0.13, 0.066, 0.3);
  // 조리복 몸판
  const J = layer(T, { y0: 0.3, prof: [[0.28, 0.208], [0.4, 0.2], [0.5, 0.19], [0.6, 0.192], [0.7, 0.197], [0.8, 0.193]], color: C.coat, cloth: 'twill', w: 660, h: 400, nv: 12, hem: '#cfc6b4', amp: 0.007, fold: folds(0.48, 0.32, 6, 9, 0.53) });
  both((s) => { J.seam([[s * 0.3, 0.9], [s * 0.3, 0.3]], 0.006, 0.16); J.seam([[s * 0.115, 0.945], [s * 0.3, 0.862], [s * 0.45, 0.85], [BACK, 0.845]], 0, 0.14); }); J.seam([[BACK, 0.845], [BACK, 0.3]], 0.006, 0.16);
  both((s) => J.line([[BACK + s * 0.028, 0.84], [BACK + s * 0.012, 0.55]], 'rgba(90,76,60,.22)', 3)); J.row(0.316, THREAD).fade(0.4, 0.3, 0.16);
  const pan = (L) => (pts, q) => L.panel(pts, { thread: THREAD, ...q }), Q = pan(J);
  // 두 겹 앞섶: 한 장이 통째로 덮이고 가장자리에 금빛 파이핑
  const piping = (pts) => (c, px, py) => { for (const [w, col] of [[7, 'rgba(70,40,0,.25)'], [4.5, C.line], [1.3, '#ffe3a0']]) { c.strokeStyle = col; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](px(x), py(y))); c.stroke(); } };
  const spots = (c, px, py) => { c.fillStyle = 'rgba(70,45,20,.3)'; for (let i = 0; i < 4; i++) both((s) => { c.beginPath(); c.arc(px(s * (0.074 - i * 0.0055)), py(0.831 - i * 0.085), 11, 0, 7); c.fill(); }); }; // 단추 밑 그늘
  const F = [[-0.108, 0.93], [0.108, 0.93], [0.118, 0.845], [0.098, 0.68], [0.084, 0.47], [-0.084, 0.47], [-0.098, 0.68], [-0.118, 0.845]], inn = (k) => F.map(([x, y]) => [x - Math.sign(x) * k, y]);
  Q(F, { th: 0.006, out: 0.003, stitch: 0, shade: 0.55, cut: 0.08, draw(c, px, py) { spots(c, px, py); const I = inn(0.0045); piping([I[1], I[2], I[3], I[4]])(c, px, py); piping([I[0], I[7], I[6], I[5]])(c, px, py); c.setLineDash([4, 2.6]); c.lineWidth = 1.2; c.strokeStyle = THREAD; const S = inn(0.014); for (const K of [[1, 2, 3, 4], [0, 7, 6, 5]]) { c.beginPath(); K.forEach((k, i) => c[i ? 'lineTo' : 'moveTo'](px(S[k][0]), py(S[k][1]))); c.stroke(); } c.setLineDash([]); c.strokeStyle = 'rgba(90,76,60,.13)'; c.lineWidth = 5; for (const [y, d] of [[0.79, 1], [0.66, -1], [0.56, 1]]) { c.beginPath(); c.moveTo(px(-0.05 * d), py(y)); c.quadraticCurveTo(px(0), py(y - 0.016), px(0.045 * d), py(y - 0.004)); c.stroke(); } } });
  for (let i = 0; i < 4; i++) both((s) => { const x = s * (0.074 - i * 0.0055), y = 0.835 - i * 0.085, a = x / R0; T.solid(new THREE.SphereGeometry(0.0145, 10, 4, 0, 2 * PI, 0, PI / 2).rotateX(-PI / 2), C.gold, { p: turn(a, J.surf(a, y) + 0.011, y), r: [0, -a, 0], s: [1, 1, 0.62], gloss: 1, edge: 2 }); });
  // 왼쪽 가슴 주머니(나무 주걱·온도계) · 오른쪽 가슴 빵 자수
  const wood = '#b9824a', at = (x, y, q) => turn(x / R0, J.surf(x / R0, y) + q, y);
  T.solid(new THREE.CylinderGeometry(0.0055, 0.0055, 0.1, 7), wood, { p: at(-0.168, 0.78, 0.009), r: [0, 0, 0.05] }); T.solid(ball(0.0135, 10, 8), wood, { p: at(-0.172, 0.828, 0.01), s: [0.9, 1.35, 0.45], r: [0, 0.9, 0.05] });
  T.solid(new THREE.CylinderGeometry(0.0045, 0.0045, 0.09, 7), '#dfe5ea', { p: at(-0.196, 0.765, 0.009), gloss: 0.9 }); T.solid(ball(0.008, 8, 6), C.red, { p: at(-0.196, 0.811, 0.009), gloss: 0.9 });
  Q([[-0.145, 0.772], [-0.216, 0.772], [-0.214, 0.7], [-0.18, 0.688], [-0.147, 0.7]], { th: 0.005, out: 0.005, round: 0.006, stitch: 0.006, shade: 0.5, draw(c, px, py) { c.fillStyle = C.line; c.fillRect(px(-0.22), py(0.763), 60, 3); } });
  Q([...Array(10)].map((_, i) => [0.16 + cos(i * PI / 5) * 0.034, 0.742 + sin(i * PI / 5) * 0.034]), { color: C.apron, cloth: 'felt', th: 0.003, stitch: 0.0045, thread: C.wheat, shade: 0.4, round: 0.01, draw(c, px, py) { const x = px(0.16), y = py(0.742); c.fillStyle = C.wheat; c.beginPath(); c.ellipse(x, y, 13, 8.5, -0.25, 0, 7); c.fill(); c.strokeStyle = C.apronD; c.lineWidth = 2; for (const k of [-6, 0, 6]) { c.beginPath(); c.moveTo(x + k - 2, y - 5); c.lineTo(x + k + 2, y + 4); c.stroke(); } } });
  // 세운 깃 끝
  both((s) => Q(mir([[0.014, 0.935], [0.1, 0.958], [0.116, 0.9], [0.05, 0.876]], s), { th: 0.006, out: 0.011, round: 0.006, stitch: 0.006, shade: 0, cut: 0.12 }));
  T.after(() => both((s) => J.shadow(mir([[0.014, 0.93], [0.12, 0.95], [0.125, 0.89], [0.05, 0.866]], s).map(([x, y]) => [x / R0, y]), 0.3)));
  // 허리 앞치마: 뒤가 벌어진 긴 한 장 + 허리띠 + 뒤 리본
  const fo = (a, y) => ss(0.46, 0.22, y) * (sin(a * 8 + 0.9) * 0.6 + sin(a * 13 + 2) * 0.4), aS = (a, y) => 0.2035 + 0.012 * ss(0.48, 0.2, y) + fo(a, y) * 0.0065, W = 0.415, B = 0.172;
  T.panel([[-W, 0.492], [W, 0.492], [W + 0.008, B + 0.02], ...along([W - 0.03, B], [-W + 0.03, B], 12), [-W - 0.008, B + 0.02]], aS, { color: C.apron, cloth: 'twill', th: 0.006, out: 0.001, round: 0.004, stitch: 0.009, thread: 'rgba(240,190,110,.5)', cut: 0.07, dens: 600, under: { shadow(pts, k) { J.shadow(pts, k); P.shadow(pts, k); } }, shade: 0.6, draw(c, px, py, o) {
    for (let i = 0; i < 160; i++) for (let j = 0; j < 24; j++) { const x = -W + (2 * W * (i + 0.5)) / 160, y = B + (0.32 * (j + 0.5)) / 24, q = fo(x / R0, y); c.fillStyle = q < 0 ? `rgba(20,4,20,${-q * 0.38})` : `rgba(255,205,190,${q * 0.16})`; c.fillRect(px(x) - 1.7, py(y) - 4.2, 3.6, 8.6); } // 주름 그늘(모양과 같은 식)
    for (const [y, w] of [[B + 0.032, 5], [B + 0.021, 2]]) { c.fillStyle = C.wheat; c.fillRect(o.x, py(y), o.w, w); }
    wheat(c, px(0) - 7, py(0.222), 1.02, -0.44); wheat(c, px(0) + 7, py(0.222), 1.02, 0.44); wheat(c, px(0), py(0.226), 1.1, 0); c.strokeStyle = '#fff0cf'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(px(0) - 8, py(0.243)); c.lineTo(px(0) + 8, py(0.243)); c.stroke(); // 이삭 묶음
    for (const [x, y, q] of [[0.3, 0.36, 30], [0.33, 0.33, 20], [-0.2, 0.28, 26]]) { const d = c.createRadialGradient(px(x), py(y), 0, px(x), py(y), q); d.addColorStop(0, 'rgba(255,248,236,.34)'); d.addColorStop(0.55, 'rgba(255,248,236,.16)'); d.addColorStop(1, 'rgba(255,248,236,0)'); c.fillStyle = d; c.fillRect(px(x) - q, py(y) - q, q * 2, q * 2); } // 밀가루 손자국
    const d = c.createLinearGradient(0, py(0.492), 0, py(0.44)); d.addColorStop(0, 'rgba(20,4,16,.5)'); d.addColorStop(1, 'rgba(20,4,16,0)'); c.fillStyle = d; c.fillRect(o.x, py(0.492), o.w, py(0.44) - py(0.492));
  } });
  belt(T, J, { y: 0.49, h: 0.0175, r: 0.011, d: 0.009, color: C.apronD, shade: 0.6, stitch: false });
  for (const s of [-1, 1]) { T.solid(new THREE.TorusGeometry(0.028, 0.0105, 7, 14), C.apronD, { p: [s * 0.036, 0.494, 0.222], s: [1.25, 0.8, 0.8], r: [0, 0, s * 0.3] }); J.panel([[BACK + s * 0.006, 0.487], [BACK + s * 0.03, 0.487], [BACK + s * 0.062, 0.33], [BACK + s * 0.03, 0.322]], { color: C.apronD, out: 0.017, th: 0.004, stitch: 0.005, thread: 'rgba(240,190,110,.4)', shade: 0.45 }); } T.solid(ball(0.0155, 10, 8), C.apronD, { p: [0, 0.491, 0.225], s: [1, 1.1, 0.8] });
  // 허리띠에 꽂은 마른행주
  T.panel([[0.148, 0.507], [0.218, 0.507], [0.228, 0.315], [0.142, 0.3]], (a, y) => aS(a, y) + 0.004 * sin(a * 22), { color: C.towel, cloth: 'twill', th: 0.005, out: 0.009, bev: 0.003, round: 0.008, stitch: 0, cut: 0.05, draw(c, px, py, o) { for (const [y, w] of [[0.345, 7], [0.331, 3]]) { c.fillStyle = C.red; c.fillRect(o.x, py(y), o.w, w); } c.strokeStyle = 'rgba(90,70,40,.22)'; c.lineWidth = 5; for (const x of [0.168, 0.198]) { c.beginPath(); c.moveTo(px(x), py(0.5)); c.lineTo(px(x + 0.004), py(0.31)); c.stroke(); } } });
  // 목수건: 돌돌 만 띠(비스듬한 주름) + 매듭 + 흔들리는 두 끝
  const roll = (a, b) => 0.0265 + 0.0035 * sin(a * 9 + b * 2);
  T.grid(40, 8, (u, v) => { const a = u * 2 * PI - PI, b = v * 2 * PI - PI, q = roll(a, b); return turn(a, 0.117 + cos(b) * q * 1.12, 0.951 + sin(b) * q - 0.012 * cos(a)); }, { w: 300, h: 64, edge: 1.5, paint(c, o) { CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, C.red, T.r); for (let i = -2; i < 12; i++) for (const [d, w, k] of [[0, 9, 'rgba(70,0,14,.34)'], [9, 4, 'rgba(255,190,180,.24)']]) { c.strokeStyle = k; c.lineWidth = w; c.beginPath(); c.moveTo(o.x + i * 33 + d, o.y + o.h); c.lineTo(o.x + i * 33 + 22 + d, o.y); c.stroke(); } } });
  J.ring(0.928, 0.96, 0.4);
  T.solid(ball(0.026, 14, 10), C.red, { p: [0, 0.928, -0.153], s: [1.15, 0.95, 0.75] }); T.solid(new THREE.TorusGeometry(0.0195, 0.0055, 6, 12), C.redD, { p: [0, 0.928, -0.159], s: [1.1, 0.9, 1] });
  for (const s of [-1, 1]) T.panel(s > 0 ? [[-0.006, 0.925], [0.026, 0.925], [0.07, 0.815], [0.046, 0.782], [0.016, 0.818]] : [[0.006, 0.925], [-0.026, 0.925], [-0.064, 0.838], [-0.046, 0.806], [-0.014, 0.832]], (a, y) => J.surf(a, y) + 0.012 * ss(0.3, 0, abs(a)) * ss(0.8, 0.9, y), { to: 'tails', color: C.red, th: 0.006, out: s > 0 ? 0.02 : 0.015, bev: 0.0035, round: 0.006, stitch: 0.006, thread: 'rgba(255,220,200,.6)', under: J, shade: 0.35, draw(c, px, py) { c.strokeStyle = 'rgba(70,0,14,.3)'; c.lineWidth = 7; c.beginPath(); c.moveTo(px(s * 0.008), py(0.92)); c.lineTo(px(s * 0.04), py(0.83)); c.stroke(); } });
  return T.done();
}
function buildHead() {
  const T = tailor({ size: 512, seed: 5 }), H = { to: 'head' }, N = 18, W = '#fbf8f1', ease = (a, k) => Math.pow(abs(cos(a * N / 2)), k);
  // 띠: 머리에 맞는 두툼한 한 줄 + 금줄 둘
  const R = (y) => Math.sqrt(0.16 ** 2 - y * y), bp = [[0.018, 0.004], [0.022, 0.0125], [0.06, 0.0145], [0.1, 0.0155], [0.106, 0.008]];
  T.grid(40, 4, (u, v) => { const [y, d] = bp[Math.round(v * 4)], a = u * 2 * PI - PI; return turn(a, max(R(y), 0.1315) + d, y); }, { ...H, w: 300, h: 44, edge: 1, paint(c, o) { CLOTH.twill(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, '#f8f2e4', T.r); const q = c.createLinearGradient(0, o.y, 0, o.y + o.h); q.addColorStop(0, 'rgba(70,50,30,.3)'); q.addColorStop(0.25, 'rgba(70,50,30,0)'); c.fillStyle = q; c.fillRect(o.x - 1, o.y, o.w + 2, o.h); c.setLineDash([4, 2.6]); c.strokeStyle = THREAD; c.lineWidth = 1.2; c.beginPath(); c.moveTo(o.x, o.y + o.h * 0.5); c.lineTo(o.x + o.w, o.y + o.h * 0.5); c.stroke(); } });
  for (const y of [0.034, 0.094]) T.solid(new THREE.TorusGeometry(max(R(y), 0.1315) + 0.0145, 0.0052, 5, 32), C.gold, { ...H, p: [0, y, 0], r: [PI / 2, 0, 0], gloss: 0.9 });
  // 기둥: 진짜로 접힌 세로 주름
  const pr = (y) => 0.136 + 0.03 * ss(0.17, 0.32, y), lean = (y) => 0.014 * ss(0.12, 0.42, y); // 살짝 뒤로 넘어간 모양
  T.grid(N * 4, 4, (u, v) => { const y = 0.098 + v * 0.222, a = u * 2 * PI - PI, [x, , z] = turn(a, pr(y) + 0.0085 * (ease(a, 0.7) - 0.6) * ss(0.1, 0.15, y), y); return [x, y, z + lean(y)]; }, { ...H, w: 430, h: 96, edge: 1.4, paint(c, o) { CLOTH.plain(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, W); for (let i = 0; i < o.w; i++) { const k = 1 - ease(((i + 0.5) / o.w) * 2 * PI - PI, 0.7); c.fillStyle = `rgba(122,104,100,${k * 0.36})`; c.fillRect(o.x + i, o.y, 1, o.h); } for (const [a, b, k] of [[1, 0.7, 0.3], [0, 0.22, 0.34]]) { const q = c.createLinearGradient(0, o.y + o.h * a, 0, o.y + o.h * b); q.addColorStop(0, `rgba(80,66,84,${k})`); q.addColorStop(1, 'rgba(80,66,84,0)'); c.fillStyle = q; c.fillRect(o.x, o.y + o.h * min(a, b), o.w, o.h * abs(a - b)); } } });
  // 부푼 윗부분: 한 덩이로 이어진 볼록한 골
  const M = 9, lob = (a) => Math.pow(abs(cos((a * M) / 2 + 0.3)), 0.6), S = new THREE.CatmullRomCurve3([[0.15, 0.3], [0.187, 0.313], [0.209, 0.35], [0.196, 0.39], [0.142, 0.416], [0.07, 0.418], [0.001, 0.408]].map(([q, y]) => new THREE.Vector3(q, y, 0))), pt = new THREE.Vector3();
  T.grid(M * 6, 9, (u, v) => { S.getPoint(v, pt); const a = u * 2 * PI - PI, k = sin(min(1, v * 1.15) * PI) * (lob(a) - 0.7), q = pt.x * (1 + 0.16 * k), [x, , z] = turn(a, q, 0); return [x, pt.y + 0.022 * k + 0.012 * sin(a + 0.8) * v, z + lean(pt.y)]; }, { ...H, w: 430, h: 110, edge: 1.6, paint(c, o) { CLOTH.plain(c, o.x - 1, o.y - 1, o.w + 2, o.h + 2, W); for (let i = 0; i < o.w; i++) { const k = (1 - lob(((i + 0.5) / o.w) * 2 * PI - PI)) ** 1.4; const q = c.createLinearGradient(0, o.y, 0, o.y + o.h); q.addColorStop(0, `rgba(116,98,96,${k * 0.1})`); q.addColorStop(0.5, `rgba(116,98,96,${k * 0.34})`); q.addColorStop(1, `rgba(96,78,80,${0.16 + k * 0.3})`); c.fillStyle = q; c.fillRect(o.x + i, o.y, 1, o.h); } } });
  // 크루아상 배지: 겹겹이 말린 마디 + 구운 자국
  const crust = swatch(T, 'plain', '#dd9440', { w: 48, h: 48, draw(c, o) { const q = c.createLinearGradient(0, o.y, 0, o.y + o.h); q.addColorStop(0, '#a85a1c'); q.addColorStop(0.3, '#d98a35'); q.addColorStop(0.5, '#f3bd6c'); q.addColorStop(0.72, '#d98a35'); q.addColorStop(1, '#a85a1c'); c.fillStyle = q; c.fillRect(o.x - 1, o.y - 1, o.w + 2, o.h + 2); } });
  for (let i = -3; i <= 3; i++) { const a = i * 0.36, k = 1 - abs(i) * 0.15; crust(ball(0.021, 9, 7).rotateZ(PI / 2), { p: [sin(a) * 0.045, 0.066 + cos(a) * 0.032 - 0.026, -0.163 - 0.006 * k], r: [0, 0, -a], s: [0.68 * (0.6 + 0.4 * k), 1.12 * k, 0.78 * k] }); }
  return T.done();
}

// 🍳 들고 서 있을 때의 프라이팬: 탁구채 아이템 '프라이팬'과 같은 모양을 그림 한 장으로(그리는 횟수 9~20 → 1). 경기·보상 아이템은 그대로
function panPart() {
  const T = tailor({ size: 256, seed: 8 }), H = { to: 'pan' }, iron = '#2f2f37', brass = '#d8a84a';
  const face = (bg, draw) => swatch(T, 'plain', bg, { to: 'pan', w: 100, h: 100, draw(c, o) { c.save(); c.translate(o.x + 50, o.y + 50); draw(c); c.restore(); } }), rings = (c, a, d, col, w) => { c.strokeStyle = col; c.lineWidth = w; for (let q = a; q < 50; q += d) { c.beginPath(); c.arc(0, 0, q, 0, 7); c.stroke(); } };
  const prof = [[0.076, -0.013], [0.089, -0.008], [0.099, 0.013], [0.1, 0.0165], [0.0955, 0.0145], [0.083, -0.0065], [0.072, -0.0085]].map((q) => new THREE.Vector2(...q));
  T.solid(new THREE.LatheGeometry(prof, 32).rotateX(PI / 2), iron, { ...H, p: [0, 0.01, 0], gloss: 0.75, edge: 1 });
  face('#26262c', (c) => { rings(c, 17, 6.5, '#41414c', 2); c.fillStyle = '#5a5a66'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -PI / 2 + (i / 10) * 2 * PI, q = i % 2 ? 5.5 : 12; c.lineTo(cos(a) * q, sin(a) * q); } c.fill(); const q = c.createRadialGradient(-16, -24, 2, -16, -24, 46); q.addColorStop(0, 'rgba(255,255,255,.3)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(-52, -52, 104, 104); })(new THREE.CircleGeometry(0.077, 28).rotateY(PI), { p: [0, 0.01, -0.0131] });
  face('#3a3a43', (c) => { rings(c, 8, 7, 'rgba(255,255,255,.08)', 1.4); const q = c.createRadialGradient(-8, -12, 2, 0, 0, 52); q.addColorStop(0, 'rgba(255,255,255,.22)'); q.addColorStop(1, 'rgba(0,0,0,.3)'); c.fillStyle = q; c.fillRect(-52, -52, 104, 104); })(new THREE.CircleGeometry(0.075, 28), { p: [0, 0.01, -0.0083] });
  const egg = new THREE.Shape([...Array(18)].map((_, i) => { const a = (i / 18) * 2 * PI, q = 0.043 + 0.005 * sin(a * 3 + 1) + 0.003 * sin(a * 5); return new THREE.Vector2(cos(a) * q, sin(a) * q); })), cut = (k, z, col) => T.solid(new THREE.ExtrudeGeometry(egg, { depth: 0.003, bevelEnabled: false }), col, { ...H, p: [-0.016, 0.026, z], s: [k, k, 1] });
  cut(1.04, -0.0075, '#cf9547'); cut(0.96, -0.006, '#fffaf0'); T.solid(ball(0.019, 14, 9), '#ffb02a', { ...H, p: [-0.012, 0.024, 0], s: [1, 1, 0.45], gloss: 0.6, edge: 2 });
  for (const [x, y, a] of [[0.03, -0.022, 0.75], [0.012, -0.04, 0.62]]) for (const [d, w, col] of [[0, 0.015, '#b5392f'], [0.0035, 0.004, '#f3c9a8'], [-0.0035, 0.003, '#f3c9a8']]) T.solid(new THREE.BoxGeometry(0.056, w, 0.003), col, { ...H, p: [x - sin(a) * d, y + cos(a) * d, -0.006 + (d ? 0.001 : 0)], r: [0, 0, a] });
  const cy = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n); T.solid(cy(0.0085, 0.012, 0.075), iron, { ...H, p: [0, -0.122, 0], s: [1, 1, 0.7], gloss: 0.75 }); T.solid(cy(0.0125, 0.0125, 0.012, 12), brass, { ...H, p: [0, -0.162, 0], s: [1, 1, 0.8], gloss: 0.9 });
  T.solid(new THREE.CapsuleGeometry(0.014, 0.078, 3, 12), '#8a5a32', { ...H, p: [0, -0.213, 0], s: [1, 1, 0.78], gloss: 0.4, edge: 2 }); for (const y of [-0.186, -0.24]) T.solid(cy(0.0147, 0.0147, 0.0026, 12), '#5e3a1e', { ...H, p: [0, y, 0], s: [1, 1, 0.8] }); T.solid(new THREE.TorusGeometry(0.0085, 0.0018, 5, 14), brass, { ...H, p: [0, -0.273, 0], gloss: 0.9 });
  return T.done();
}
export function lightPan() { const G = new THREE.Group(); G.add(once(panPart).mesh.pan); return G; }

addOutfit('npcf_baker', (root, char) => {
  const B = once(buildBody); root.add(B.mesh.body); const sway = new THREE.Group(), y = 0.925, z = -0.155, m = B.mesh.tails; sway.position.set(0, y, z); m.position.set(0, -y, -z); sway.add(m); root.add(sway);
  return legendFx(root, char, 'body', 'dust', (t) => { sway.rotation.set(-0.025 - max(0, sin(t * 1.7)) * 0.05, 0, sin(t * 1.3) * 0.045); }).update;
});
addHat('npcf_baker', (g, char) => { const m = once(buildHead).mesh.head, h = new THREE.Group(); h.position.z = 0.01; h.rotation.x = 0.3; h.add(m); g.add(h); return legendFx(g, char, 'head', 'steam'); });
export const PARTS0 = { baker: [buildBody, buildHead, panPart] };
