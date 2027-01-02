// 🏘️ AI 주민 한 사람 세우기: 우리 캐릭터 + 옷·머리 + 든 물건 + 동작 (docs/dev/residents.md). 서버·네트워크 없음
// 동작은 시각 t만 보고 정해짐(같은 t = 같은 자세) → 나중에 광장에서 모두에게 같게 보이게 할 수 있음. 바뀔 때만 부드럽게 이어 줌
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import './looks.js';
import { pack } from './looks.js';
import { RES } from './data.js';
import { makeCharacter } from '../../scene.js';
import { canvasTex, makeOutfit } from '../../outfits.js';
import { makeHat } from '../../hats.js';
import { makeFace } from '../../faces.js';
import { hidePaddle } from '../fishing/world.js';
import { makeBend } from '../../motion/bend.js';
import { FINE } from './fine/moves.js';
import { buildSleuth } from './fine/sleuth.js';
import { buildCaster, buildCourier, buildMaster } from './fine/plaza.js';
import { buildGranny, buildPoet, buildReporter, buildSinger } from './fine/village.js';

const SEW = { caster: buildCaster, master: buildMaster, sleuth: buildSleuth, courier: buildCourier, granny: buildGranny, singer: buildSinger, reporter: buildReporter, poet: buildPoet }; // 새 옷(0-2단계)

const { sin, cos, PI, abs, min, max, exp } = Math;
const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o }), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), box = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7));
const sm = (u) => { u = min(1, max(0, u)); return u * u * (3 - 2 * u); }, span = (t, a, b, e = 0.25) => sm((t - a) / e) * (1 - sm((t - b) / e)); // a~b 동안 1
const label = (w, h, draw) => canvasTex(w, h, draw);

/* ── 든 물건: R = 오른손 것 · L = 왼손 것 · B = 몸 앞에 두 손으로 드는 것 (모두 물건 가운데가 손 자리) ── */
const PROPS = {
  caster(h) { const g = h.R; pack().put(cyl(0.018, 0.014, 0.13), [0, 0.0, 0]).done(lam('#2b2f3a'), g); pack().put(ball(0.036), [0, 0.1, 0]).done(lam('#4a5060'), g); const m = new THREE.Mesh(box(0.062, 0.05, 0.062), lam('#fff', { map: label(128, 104, (c, w, q) => { c.fillStyle = '#e2483d'; c.fillRect(0, 0, w, q); c.fillStyle = '#fff'; c.font = "800 54px 'Pretendard Variable', sans-serif"; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('중계', w / 2, q / 2 + 3); }) })); m.position.y = 0.052; m.castShadow = true; g.add(m); },
  master(h) { const g = h.R; pack().put(cyl(0.014, 0.016, 0.11), [0, 0.01, 0]).put(cyl(0.083, 0.083, 0.009, 28), [0, 0.13, 0], [PI / 2, 0, 0]).done(lam('#b98550'), g); pack().put(cyl(0.079, 0.079, 0.006, 28), [0, 0.134, -0.007], [PI / 2, 0, 0]).done(lam('#a33a32'), g);
    const b = new THREE.Mesh(ball(0.026), lam('#fff6e0', { emissive: '#ffb347', emissiveIntensity: 0.35 })); h.fx.add(b); h.orb = b; },
  sleuth(h) { const g = h.R; pack().put(cyl(0.013, 0.016, 0.12), [0, 0, 0]).done(lam('#6b4128'), g); pack().put(new THREE.TorusGeometry(0.068, 0.009, 8, 28), [0, 0.125, 0]).done(lam('#e0b04a'), g); const l = new THREE.Mesh(new THREE.CircleGeometry(0.064, 24), lam('#cfeaf7', { transparent: true, opacity: 0.45, side: THREE.DoubleSide, forceSinglePass: true })); l.position.y = 0.125; g.add(l);
    const leaf = pack(), b = h.B; for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 0.05 + (i % 5) * 0.042; leaf.put(new THREE.IcosahedronGeometry(0.085 + (i % 3) * 0.02, 0), [cos(a) * r * 1.5, sin(a) * r * 0.85 + 0.02, sin(a * 1.7) * 0.05], [a, a * 2, 0]); } leaf.done(lam('#5c9a4a', { flatShading: true }), b); const tw = pack(); for (const s of [-1, 1]) tw.put(cyl(0.012, 0.014, 0.3, 7), [s * 0.17, -0.12, 0.05], [0, 0, s * 0.25]); tw.done(lam('#7b5638'), b); },
  courier(h) { const g = h.B, card = label(256, 200, (c, w, q) => { c.fillStyle = '#c8935a'; c.fillRect(0, 0, w, q); c.fillStyle = 'rgba(90,50,10,.12)'; for (let y = 0; y < q; y += 12) c.fillRect(0, y, w, 4); c.fillStyle = '#ead2a4'; c.fillRect(w / 2 - 20, 0, 40, q); c.fillStyle = '#fffdf4'; c.fillRect(18, 96, 84, 80); c.fillStyle = '#4a3d38'; for (let i = 0; i < 9; i++) c.fillRect(26 + i * 8, 106, i % 3 ? 3 : 5, 28); c.fillRect(26, 144, 60, 6); c.fillRect(26, 158, 42, 6); c.fillStyle = '#d5453e'; c.font = "800 40px 'Pretendard Variable', sans-serif"; c.textAlign = 'center'; c.fillText('급함', 202, 150); });
    const big = new THREE.Mesh(box(0.4, 0.27, 0.27), lam('#fff', { map: card })), sml = new THREE.Mesh(box(0.25, 0.14, 0.2), lam('#fff', { map: card, color: '#ffe9c9' })); sml.position.set(0.03, 0.207, 0.01); sml.rotation.y = 0.25; for (const m of [big, sml]) { m.castShadow = true; g.add(m); } h.top = sml;
    const s = h.L; const p = new THREE.Mesh(box(0.12, 0.16, 0.008), lam('#fff', { map: label(96, 128, (c, w, q) => { c.fillStyle = '#fffdf4'; c.fillRect(0, 0, w, q); c.fillStyle = '#6a5a50'; for (let i = 0; i < 5; i++) c.fillRect(12, 46 + i * 15, i % 2 ? 46 : 70, 5); c.fillStyle = '#2c9c8f'; c.fillRect(0, 0, w, 24); c.fillStyle = '#d5453e'; c.font = '800 44px sans-serif'; c.fillText('?', 62, 112); }) })); p.castShadow = true; s.add(p); },
  granny(h) { const g = h.R; pack().put(new THREE.LatheGeometry([[0.0001, -0.055], [0.044, -0.055], [0.05, -0.02], [0.052, 0.05], [0.045, 0.05], [0.043, 0.02]].map((p) => new THREE.Vector2(...p)), 24)).put(new THREE.TorusGeometry(0.03, 0.009, 8, 16), [0.062, 0, 0]).done(lam('#d9534a', { side: THREE.DoubleSide }), g); pack().put(cyl(0.045, 0.045, 0.006, 20), [0, 0.032, 0]).done(lam('#6b3f26'), g); pack().put(box(0.026, 0.022, 0.026), [0.012, 0.045, 0.01], [0.2, 0.4, 0]).put(box(0.024, 0.02, 0.024), [-0.016, 0.043, -0.008], [0, 0.9, 0.2]).done(lam('#fffaf4'), g);
    const f = h.fire = new THREE.Group(); h.fx.add(f); f.position.set(0, 0, -0.78); const w = pack(); for (let i = 0; i < 4; i++) w.put(cyl(0.032, 0.036, 0.4, 8), [0, 0.06 + (i % 2) * 0.03, 0], [PI / 2, 0, i * 0.8], [1, 1, 1]); w.done(lam('#6b4630'), f); const st = pack(); for (let i = 0; i < 9; i++) st.put(new THREE.DodecahedronGeometry(0.062, 0), [cos(i * 0.7) * 0.26, 0.03, sin(i * 0.7) * 0.26], [i, i, 0]); st.done(lam('#9aa0a8'), f);
    h.fl = [['#ff7a2e', 0.1, 0.34], ['#ffb43c', 0.072, 0.25], ['#fff0a0', 0.042, 0.15]].map(([c, r, l]) => { const m = new THREE.Mesh(new THREE.ConeGeometry(r, l, 9).translate(0, l / 2, 0), new THREE.MeshBasicMaterial({ color: c, transparent: l > 0.2, opacity: l > 0.3 ? 0.6 : 0.8, depthWrite: false })); m.position.y = 0.08; f.add(m); return m; }); },
  singer(h) { const g = h.B, s = new THREE.Shape(); s.moveTo(-0.2, 0); s.bezierCurveTo(-0.22, 0.17, -0.06, 0.16, -0.03, 0.1); s.bezierCurveTo(0.02, 0.145, 0.13, 0.13, 0.13, 0); s.bezierCurveTo(0.13, -0.13, 0.02, -0.145, -0.03, -0.1); s.bezierCurveTo(-0.06, -0.16, -0.22, -0.17, -0.2, 0);
    const o = { depth: 0.06, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2, curveSegments: 14 }; pack().put(new THREE.ExtrudeGeometry(s, o), [0, 0, -0.03]).done(lam('#d98e3f'), g); // 앞 = -z. 통은 몸 왼쪽(-x)이 아니라 오른손 쪽에: 아래에서 좌우를 뒤집어 씀
    pack().put(box(0.34, 0.036, 0.022), [0.27, 0, -0.042]).put(box(0.09, 0.056, 0.02), [0.47, 0, -0.036], [0, -0.15, 0]).put(box(0.022, 0.085, 0.014), [-0.12, 0, -0.045]).done(lam('#5d3921'), g); pack().put(cyl(0.039, 0.039, 0.004, 22), [0.02, 0, -0.041], [PI / 2, 0, 0]).done(lam('#2e1c12'), g); pack().put(box(0.52, 0.002, 0.002), [0.14, 0.009, -0.056]).put(box(0.52, 0.002, 0.002), [0.14, 0, -0.056]).put(box(0.52, 0.002, 0.002), [0.14, -0.009, -0.056]).done(lam('#fff6e0'), g); },
  reporter(h) { const n = h.L; pack().put(box(0.13, 0.17, 0.012)).done(lam('#3d56a6'), n); pack().put(box(0.118, 0.155, 0.01), [0, 0, 0.009]).done(lam('#fffdf2'), n); const r = pack(); for (let i = 0; i < 6; i++) r.put(new THREE.TorusGeometry(0.008, 0.0022, 5, 10), [-0.05 + i * 0.02, 0.086, 0.004], [0, PI / 2, 0]); r.done(lam('#c9ced6'), n);
    pack().put(cyl(0.008, 0.008, 0.13, 7), [0, 0.01, 0]).done(lam('#f2b632'), h.R); pack().put(new THREE.ConeGeometry(0.008, 0.025, 7), [0, -0.067, 0], [PI, 0, 0]).put(cyl(0.0085, 0.0085, 0.018, 7), [0, 0.083, 0]).done(lam('#e77c6a'), h.R);
    const c = h.B; pack().put(box(0.17, 0.11, 0.065)).put(cyl(0.043, 0.047, 0.05, 20), [0, -0.004, -0.05], [PI / 2, 0, 0]).put(box(0.055, 0.03, 0.04), [0.045, 0.066, 0]).done(lam('#2f333d'), c); pack().put(box(0.172, 0.03, 0.067), [0, 0.03, 0]).put(new THREE.TorusGeometry(0.041, 0.006, 6, 20), [0, -0.004, -0.076]).done(lam('#c9ced6'), c); pack().put(cyl(0.034, 0.034, 0.004, 18), [0, -0.004, -0.074], [PI / 2, 0, 0]).done(lam('#6aa7d8'), c);
    const k = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.085, 0.72, -0.2], [-0.13, 0.87, -0.155], [-0.1, 0.985, -0.03], [0, 1.0, 0.09], [0.1, 0.985, -0.03], [0.13, 0.87, -0.155], [0.085, 0.72, -0.2]].map((p) => new THREE.Vector3(...p))), 30, 0.007, 6), lam('#5b4636')); h.body.add(k); h.strap = k; h.onCoat = () => { const Q = (a, y) => { const r = Math.sqrt(0.0404 - (y - 0.8) ** 2) + 0.008; return new THREE.Vector3(sin(a) * r, y, -cos(a) * r); }, A = [[0.42, 0.7], [0.55, 0.79], [0.75, 0.87], [1.2, 0.935], [2.1, 0.965]]; k.geometry.dispose(); k.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([...A.map(([a, y]) => Q(-a, y)), Q(PI, 0.97), ...A.map(([a, y]) => Q(a, y)).reverse()]), 30, 0.007, 5); }; }, // 새 옷: 끈을 옷 위에 붙임
  poet(h) { const n = h.L; for (const s of [-1, 1]) { pack().put(box(0.105, 0.15, 0.014), [s * 0.052, 0, 0], [0, s * 0.22, 0]).done(lam('#8e3b46'), n); pack().put(box(0.096, 0.138, 0.014), [s * 0.05, 0, 0.009], [0, s * 0.22, 0]).done(lam('#fdf5e0'), n); } pack().put(new THREE.ConeGeometry(0.022, 0.19, 5), [0, 0.06, 0], [0, 0, 0], [1, 1, 0.25]).put(cyl(0.003, 0.002, 0.08, 5), [0, -0.06, 0]).done(lam('#fffdf6'), h.R); },
};

/* ── 떠오르는 글자(음표·쿨쿨·느낌표·김): 한 사람에 셋까지 ── */
const GL = new Map(), glyph = (s, c) => { const k = s + c; if (!GL.has(k)) GL.set(k, canvasTex(128, 128, (g) => { if (s === '~') { const r = g.createRadialGradient(64, 64, 4, 64, 64, 60); r.addColorStop(0, 'rgba(255,255,255,.8)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return; } g.font = "800 92px 'Pretendard Variable', sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 15; g.strokeStyle = '#3a2c3f'; g.strokeText(s, 64, 68); g.fillStyle = c; g.fillText(s, 64, 68); })); return GL.get(k); };

/* ── 동작. o = 이번 자세(아래 REST에서 시작), t = 초, ph = 걸음 박자, h = 물건들
      몸 x·y·z, rx(+ 뒤로 젖힘)·ry(+ 왼쪽 봄)·rz(+ 왼쪽으로 기움) · 머리 hx(+ 위)·hy(+ 왼쪽)·hz · R·L·B = 손·물건 자리, pr·pl·pb = 물건 돌리기 · face · fx(글자, 색, 몇 개, 빠르기)
      v = 그 순간 걷는 빠르기 배수 (page가 씀) ── */
const REST = () => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, hx: 0, hy: 0, hz: 0, R: [0.27, 0.72, -0.14], L: [-0.27, 0.72, -0.14], B: [0, 0.7, -0.3], pr: [0, 0, 0], pl: [0, 0, 0], pb: [0, 0, 0], sR: 1, sL: 1, sB: 1, v: 1, face: '', fx: null, fwd: 0, side: 0, tw: 0, sq: 1, gz: 0 });
const beat = (u, n, l = 0.25) => { const k = (u % n) / l; return k < 1 ? sin(k * PI) : 0; };
const MOVES = {
  caster: {
    face: 'shout', hold(o, t) { o.R = [0.1, 1.0, -0.265]; o.pr = [0.35, 0, 0.25]; o.L = [-0.34, 0.84 + sin(t * 3.1) * 0.1, -0.16 + cos(t * 2.3) * 0.08]; },
    walk(o, t, ph) { o.y = abs(sin(ph)) * 0.05; o.rx = -0.06; o.rz = sin(ph) * 0.05; o.hy = sin(t * 1.1) * 0.5; },
    a(o, t) { const c = t % 8, goal = span(c, 5.6, 7.5, 0.2), q = sin(t * 3.6) * (1 - goal); o.ry = q * 0.34; o.hy = q * 0.42; o.rx = -0.08; o.L = [-0.33 + q * 0.06, 0.9 + abs(q) * 0.08, -0.22 + q * 0.1]; o.y = goal * abs(sin(t * 8)) * 0.12; if (goal > 0.1) { o.L = [-0.3, 1.38 + sin(t * 12) * 0.04, -0.06]; o.rx = 0.14; o.hx = 0.25; o.fx = ['!', '#ffd23f', 2, 1.1]; } },
    b(o, t) { o.ry = t * 2.4 % (PI * 2); o.y = abs(sin(t * 7)) * 0.16; o.rx = 0.1; o.R = [0.3, 1.34 + sin(t * 14) * 0.03, -0.04]; o.L = [-0.3, 1.36 - sin(t * 14) * 0.03, -0.04]; o.hx = 0.2; o.pr = [0, 0, -0.3]; o.fx = ['★', '#ffd23f', 3, 1]; },
  },
  master: {
    face: 'calm', hold(o) { o.L = [-0.06, 0.56, 0.27]; o.R = [0.07, 0.56, 0.28]; o.pr = [0.5, 0, 2.6]; o.rx = -0.05; },
    walk(o, t) { o.y = 0.012 + sin(t * 1.6) * 0.012; o.rx = -0.07; o.hx = -0.06; o.hy = sin(t * 0.5) * 0.25; }, // 발소리 없이 미끄러지듯
    a(o, t, ph, h) { o.y = 0.2 + sin(t * 1.3) * 0.045; o.rx = 0; o.R = [0.23, 0.44, -0.2]; o.L = [-0.23, 0.44, -0.2]; o.sR = 0; h.orbit = 1; o.hx = -0.1; },
    b(o, t) { // 천천히 겨누다 → 번개 같은 한 방 → 허리
      const u = t % 7.5, w = sm(u / 2.8) * (1 - sm((u - 2.9) / 0.14)), s = sm((u - 2.9) / 0.14) * (1 - sm((u - 3.7) / 0.3)), p = span(u, 3.9, 7, 0.35); o.L = [-0.26, 0.82, -0.24]; o.R = [0.3, 0.8, -0.2]; o.pr = [-0.4, 0, 0];
      o.ry = -w * 0.75 + s * 0.6; o.rx = w * 0.08 - s * 0.24 - p * 0.42; o.R = [0.3 + w * 0.06 - s * 0.38 - p * 0.14, 0.8 + w * 0.34 + s * 0.06 - p * 0.3, -0.2 + w * 0.3 - s * 0.2 + p * 0.05]; o.pr = [-0.4 + w * 0.9 - s * 0.7, 0, -w * 0.5 + s * 0.7 - p * 2]; if (p > 0.3) { o.L = [-0.07, 0.56, 0.25]; o.face = 'ache'; o.y = -0.02 + abs(sin(t * 9)) * 0.008; o.fx = ['!', '#ff8d7a', 1, 1]; o.hx = 0.25; } },
  },
  sleuth: {
    face: 'snoop', hold(o) { o.R = [0.2, 0.92, -0.3]; o.pr = [-0.15, 0, 0.1]; o.L = [-0.225, 1.2, -0.12]; },
    walk(o, t, ph) { const u = t % 4.4, go = 1 - span(u, 2.7, 4.2, 0.15); o.v = go; o.rx = -0.24 * go - 0.04; o.y = -0.03 * go + go * max(0, sin(ph)) * 0.05; o.rz = go * sin(ph) * 0.09; o.hy = (1 - go) * (u < 3.45 ? 0.85 : -0.85); o.hx = go * 0.16; o.L = [-0.25, 0.62 + go * 0.1, -0.2]; }, // 살금살금 → 멈춰서 홱홱
    a(o, t) { const u = t % 7, d = span(u, 0.3, 5.1, 0.5), s = sin(u * 1.5) * d; o.rx = -0.52 * d; o.y = -0.02 * d; o.x = s * 0.18; o.ry = -s * 0.3; o.R = [0.06, 0.92, -0.33]; o.pr = [-0.3, 0, 0.1]; o.hx = -0.14 * d; o.L = [-0.25, 0.6, 0.06]; if (u > 5.2) { o.R = [0.27, 0.72, -0.16]; o.L = [-0.09, 1.0, -0.2]; o.hx = sin(t * 7) * 0.1; o.fx = ['!', '#ffd23f', 1, 0.8]; } },
    b(o, t) { const u = t % 5, up = span(u, 2.2, 4.1, 0.28); o.y = -0.33 + up * 0.25; o.rx = -0.06; o.sR = 0; o.B = [0, 0.99 - up * 0.3, -0.34]; o.R = [0.19, 0.83 - up * 0.3, -0.3]; o.L = [-0.19, 0.83 - up * 0.3, -0.3]; o.pb = [0, 0, sin(t * 9) * 0.03]; o.hy = up * sin((u - 2.3) * 3.4) * 0.8; o.x = (1 - up) * sin(u * 1.4) * 0.05; },
    bush: 1,
  },
  courier: {
    face: 'rush', hold(o) { o.B = [0, 0.66, -0.345]; o.R = [0.225, 0.6, -0.34]; o.L = [-0.225, 0.6, -0.34]; o.sL = 0; },
    walk(o, t, ph) { o.y = abs(sin(ph)) * 0.095; o.rx = -0.24; o.rz = sin(ph) * 0.08; o.B[1] += sin(ph * 2 + 0.6) * 0.022; o.pb = [0.1, 0, sin(ph + 0.5) * 0.09]; o.hy = sin(t * 2.3) * 0.35; o.hx = 0.14; },
    a(o, t) { const u = t % 6, l = sin(t * 2.4); o.B = [0.5, 0.135, -0.02]; o.pb = [0, 0.35, 0]; o.sL = 1; o.L = [-0.11, 0.92, -0.31]; o.pl = [-0.25, PI, 0]; o.R = u > 3 ? [0.19, 1.2 + sin(t * 9) * 0.015, -0.12] : [0.3, 0.7, -0.1]; if (u < 3) { o.hx = -0.26; o.hy = 0.14 + sin(t * 5) * 0.08; } else { o.hy = l * 0.95; o.ry = l * 0.3; } },
    b(o, t) { const u = t % 5.5, j = u < 0.7 ? sin((u / 0.7) * PI) : 0, s = span(u, 0.7, 2.8, 0.15), d = span(u, 3, 5.2, 0.4); o.y = j * 0.22 - d * 0.03; o.B[1] += j * 0.08 - d * 0.1; o.R[1] -= d * 0.1; o.L[1] -= d * 0.1; o.hy = s * sin(t * 13) * 0.45; o.hx = -d * 0.35 + s * 0.1; o.rx = -d * 0.16 + j * 0.1; o.face = d > 0.4 ? 'ache' : 'panic'; if (u < 2.6) o.fx = ['?', '#ffd23f', 3, 1.1]; },
  },
  granny: {
    face: 'warm', hold(o) { o.R = [0.17, 0.77, -0.27]; o.L = [-0.07, 0.57, 0.27]; o.fx = ['~', '#fff', 3, 0.5]; o.rx = -0.06; o.fire = 0; },
    walk(o, t, ph) { o.y = abs(sin(ph)) * 0.018; o.rz = sin(ph) * 0.075; o.rx = -0.1; o.hx = 0.06; }, // 뒷짐 지고 종종
    a(o, t) { const u = t % 7, up = span(u, 0.5, 4.4, 0.5), sip = span(u, 2.6, 4.2, 0.35); o.L = [-0.09, 0.8 + up * 0.15, -0.28]; o.R = [0.06, 0.8 + up * 0.16, -0.28 + sip * 0.045]; o.R[1] += sip * 0.045; o.pr = [sip * 0.5, 0, 0]; o.rx = -0.06 + sip * 0.1; o.hx = up * (1 - sip) * -0.1; o.face = up > 0.5 && sip < 0.5 ? 'blow' : 'warm'; if (u > 4.8) o.y = sin((u - 4.8) * 1.4) * 0.02; },
    b(o, t) { const r = sin(t * 6) * span(t % 5, 2.4, 4.6, 0.3); o.sR = 0; o.R = [0.11 - abs(r) * 0.05, 0.62 + r * 0.02, -0.36]; o.L = [-0.11 + abs(r) * 0.05, 0.62 - r * 0.02, -0.36]; o.rx = -0.12; o.hx = -0.08; o.rz = sin(t * 1.1) * 0.03; o.fx = null; o.fire = 1; },
  },
  singer: {
    face: 'cool', hold(o, t, ph, h) { const s = sin(t * 6.4); o.B = [0.05, 0.55, -0.255]; o.pb = [0, 0, -0.34]; o.R = [0.15, 0.55 + s * 0.045, -0.345]; o.L = [-0.24, 0.65, -0.33]; },
    walk(o, t, ph) { o.y = abs(sin(ph)) * 0.035; o.rz = sin(ph) * 0.1; o.hz = sin(ph) * 0.1; o.hy = sin(t * 0.7) * 0.25; o.fx = ['♪', '#ffe3a1', 1, 0.6]; },
    a(o, t) { const s = sin(t * 3.2); o.rz = s * 0.11; o.y = abs(s) * 0.03; o.hx = 0.24 + sin(t * 0.9) * 0.1; o.hz = s * 0.12; o.rx = 0.08; o.face = 'sing'; o.fx = ['♪', '#ffe3a1', 3, 0.7]; },
    b(o, t) { const u = t % 6.5, k = span(u, 0.2, 4.4, 0.3); if (u < 4.6) { o.R = [0.17, 1.24 + sin(t * 10) * 0.022, -0.11]; o.hz = -0.2 * k; o.hy = -0.3 * k + sin(u * 1.2) * 0.2; o.hx = 0.16 * k; o.face = 'blank'; o.fx = ['?', '#e6dccb', 1, 0.5]; } else { o.hx = 0.1; o.y = beat(u - 4.6, 2, 0.35) * 0.1; o.face = 'sing'; o.fx = ['♪', '#ffe3a1', 2, 1]; } },
  },
  reporter: {
    face: 'scoop', hold(o, t) { o.L = [-0.1, 0.83, -0.33]; o.pl = [0.9, 0, 0.1]; o.R = [0.02 + sin(t * 17) * 0.024, 0.9 + cos(t * 13) * 0.012, -0.31]; o.pr = [-0.5, 0, -0.55]; o.B = [0, 0.67, -0.25]; },
    walk(o, t, ph) { o.y = abs(sin(ph)) * 0.055; o.rx = -0.16; o.rz = sin(ph) * 0.05; const u = t % 3; o.hx = u < 1.9 ? -0.2 : 0.06; o.hy = u < 1.9 ? 0 : sin((u - 1.9) * 5.7) * 0.6; },
    a(o, t) { const u = t % 5; if (u < 2) { o.R = [0.12, 0.93, -0.47]; o.pr = [1.3, 0, 0]; o.rx = -0.27; o.hx = 0.22; o.hz = 0.1; } else { o.rx = -0.1; o.hx = -0.22 + sin(t * 9) * 0.04; o.y = abs(sin(t * 9)) * 0.012; if (u > 2.1 && u < 3.4) o.fx = ['!', '#ffd23f', 1, 1.1]; } }, // 연필을 마이크처럼 내밀고 → 마구 적기
    b(o, t, ph, h) { const u = t % 3.6, up = span(u, 0.3, 2.7, 0.22); o.sL = o.sR = 0; o.B = [0, 0.67 + up * 0.475, -0.25]; o.R = [0.115, 0.66 + up * 0.48, -0.27]; o.L = [-0.115, 0.66 + up * 0.46, -0.27]; o.y = -0.06 * up; o.rz = up * sin(u * 2.4) * 0.13; o.rx = -0.05 - up * 0.07; h.flash = max(beat(u - 1.5 + 3.6, 3.6, 0.2), beat(u - 2.15 + 3.6, 3.6, 0.2)); },
  },
  poet: {
    face: 'woozy', hold(o) { o.L = [-0.17, 0.66, -0.27]; o.pl = [0.9, 0, 0.3]; o.R = [0.27, 0.58, -0.08]; o.pr = [0, 0, 0.4]; },
    walk(o, t, ph) { o.rz = sin(ph * 0.5) * 0.17; o.x = sin(ph * 0.5) * 0.05; o.y = abs(sin(ph * 0.5)) * 0.02; o.hx = -0.16 - sin(t * 0.8) * 0.08; o.hz = sin(ph * 0.5 - 0.6) * 0.2; o.v = 0.6 + 0.4 * abs(sin(ph * 0.5)); o.fx = ['z', '#bcd4f5', 1, 0.35]; },
    a(o, t) { const u = t % 7.5, k = sm(u / 5.4) ** 1.6; if (u < 5.5) { o.rz = k * 0.5 + sin(t * 1.3) * 0.03; o.x = -k * 0.06; o.hx = -0.3; o.hz = k * 0.25; o.face = 'doze'; o.fx = ['z', '#bcd4f5', 3, 0.45]; o.R = [0.27, 0.5, -0.04]; } else { o.y = beat(u - 5.5, 9, 0.3) * 0.12; o.face = 'panic'; o.hy = sin((u - 5.5) * 6) * 0.6; o.R = [0.3, 0.86, -0.12]; o.fx = u < 6.4 ? ['!', '#ffd23f', 1, 1.2] : null; } }, // 점점 기울다 → 화들짝
    b(o, t) { const u = t % 8, r = span(u, 0.3, 3.7, 0.5), z = span(u, 4.2, 7.5, 0.7); o.L = [-0.12, 0.86 - z * 0.2, -0.3]; o.pl = [-0.3 * r + z * 0.7, PI, 0]; o.R = [0.32, 0.7 + r * 0.55 - z * 0.15, -0.14]; o.pr = [0, 0, -r * 0.5]; o.hx = r * 0.14 - z * 0.45; o.rx = r * 0.07 - z * 0.3; o.face = z > 0.45 ? 'doze' : 'woozy'; if (z > 0.5) o.fx = ['z', '#bcd4f5', 3, 0.45]; },
  },
};
// 든 물건의 단색 조각들을 점 색으로 칠해 한 덩어리로(그리는 횟수 줄이기)
function oneProp(g) {
  const L = g.children.filter((m) => m.isMesh && m.material.isMeshLambertMaterial && !m.material.map && !m.material.transparent && !m.material.flatShading); if (L.length < 2) return; let two = false;
  const geo = mergeGeometries(L.map((m) => { m.updateMatrix(); const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix), n = q.attributes.position.count, c = m.material.color, C = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(C, i * 3); for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k); q.setAttribute('color', new THREE.BufferAttribute(C, 3)); two ||= m.material.side === THREE.DoubleSide; g.remove(m); m.geometry.dispose(); m.material.dispose(); return q; }));
  g.add(new THREE.Mesh(geo, lam('#fff', { vertexColors: true, side: two ? THREE.DoubleSide : THREE.FrontSide })));
}
const STEP = { caster: 6.6, master: 1, sleuth: 6, courier: 13, granny: 6.5, singer: 5, reporter: 9.5, poet: 3.4 }, NUM = ['x', 'y', 'z', 'rx', 'rz', 'hx', 'hy', 'hz', 'fwd', 'side', 'tw', 'sq', 'gz'], VEC = ['R', 'L', 'B', 'pr', 'pl', 'pb'];

export function createResident(id, color = RES[id].color, fine = !!SEW[id]) { // fine = 새 옷 + 허리가 휘는 몸
  const c = makeCharacter('#e0333c'), root = new THREE.Group(), body = c.body, rig = fine ? makeBend(c) : null, M = fine ? FINE[id] : MOVES[id], hd = c.hands; root.add(c.group); c.group.rotation.y = PI; root.scale.setScalar(id === 'granny' ? 0.9 : id === 'master' ? 0.96 : 1); hidePaddle(c); // root의 앞 = +z
  const h = { R: new THREE.Group(), L: new THREE.Group(), B: new THREE.Group(), fx: new THREE.Group(), orbit: 0, flash: 0, body: rig ? rig.chest : body }; h.body.add(h.R, h.L, h.B); c.group.add(h.fx); let down = false; PROPS[id](h);
  for (const k of ['reporter', 'poet', 'courier'].includes(id) ? h.L.children : []) k.position.y += 0.065; // 책·종이는 아래쪽을 쥠
  hd.gripPaddleIn(h.body, 0, 0, 0); hd.busy = true; if (id === 'singer') h.B.scale.x = -1; // 기타: 통은 오른손, 목은 왼손
  if (fine) h.onCoat?.();
  if (fine) for (const g of [h.R, h.L, h.B, h.fire]) if (g) oneProp(g);
  for (const k of ['R', 'L', 'B']) h[k].traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const hatId = ['caster', 'master', 'granny'].includes(id) ? () => 'res_' + id : (n) => `res_${id}${n}`, wear = (n) => { c.setOutfit(makeOutfit(`res_${id}${n}`, c)); c.setHat(makeHat(hatId(n), c)); }; if (fine) { const S = SEW[id](), plain = (m) => { const g = new THREE.Group(); g.add(m); return { group: g }; }; c.setOutfit(plain(S.mesh.body)); c.setHat(plain(S.mesh.head)); rig.refresh(); } else wear(color);
  const spr = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false })); s.visible = false; root.add(s); return s; });
  const flash = id === 'reporter' ? new THREE.Sprite(new THREE.SpriteMaterial({ map: glyph('~', '#fff'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })) : null; if (flash) { h.B.add(flash); flash.position.set(0.045, 0.07, -0.08); }
  let face = '', ph = 0, cur = null, last = ''; const setFace = (f) => { if (f !== face) { face = f; const F = makeFace('res_' + f); if (fine) F.group.traverse((o) => { const q = o.geometry?.parameters; if (o.geometry?.type !== 'SphereGeometry') return; o.geometry.dispose(); o.geometry = new THREE.SphereGeometry(q.radius, 24, 20, q.phiStart, q.phiLength, q.thetaStart, q.thetaLength); }); c.setFace(F); } };
  return {
    id, root, char: c, h: ({ master: 1.5, sleuth: 1.48, granny: 1.47 }[id] || 1.42) * root.scale.x, wear, speed: 1,
    // move = 'walk' | 'a' | 'b' | 'talk' | 'idle' · snap = 이어 주지 않고 바로 그 자세
    tick(t, dt, move = 'idle', snap = false) {
      const o = REST(); h.orbit = h.flash = 0; ph = snap ? t * STEP[id] : ph + dt * STEP[id] * (this.speed ?? 1); M.hold(o, t, ph, h); M[move]?.(o, t, ph, h); if (rig) o.face ||= M.face; else
      if (move === 'talk' || move === 'idle') { const k = move === 'talk' ? 1 : 0; o.y += k * abs(sin(t * 5)) * 0.018; o.hx += sin(t * 1.7) * 0.03 + k * sin(t * 5) * 0.05; o.hz += k * sin(t * 2.1) * 0.06; o.rz += sin(t * 1.2) * 0.02; o.face ||= M.face; }
      this.speed = move === 'walk' ? o.v : 1; setFace(o.face || M.face);
      const q = !cur || snap ? 1 : 1 - exp(-dt * (move === last ? 20 : 11)); if (!cur) cur = o; for (const k of NUM) cur[k] += (o[k] - cur[k]) * q; for (const k of VEC) for (let i = 0; i < 3; i++) cur[k][i] += (o[k][i] - cur[k][i]) * q; cur.ry += atan(o.ry - cur.ry) * q; last = move;
      body.position.set(cur.x, cur.y, cur.z); body.rotation.set(cur.rx, cur.ry, cur.rz); if (rig) { rig.set({ fwd: cur.fwd, side: cur.side, twist: cur.tw, squash: cur.sq, gaze: cur.gz }); rig.update(); } for (const g of [c.head, c.hatAt, c.faceAt, c.accAt]) g.rotation.set(cur.hx, cur.hy, cur.hz);
      hd.paddle.position.set(...cur.R); hd.off.position.set(...cur.L); h.R.position.set(...cur.R); h.R.rotation.set(...cur.pr); h.L.position.set(...cur.L); h.L.rotation.set(...cur.pl); if (rig && !!o.down !== down) { down = !!o.down; (down ? c.group : h.body).add(h.B); } /* 내려놓은 상자는 허리를 안 따라감 */ h.B.position.set(...cur.B); h.B.rotation.set(...cur.pb);
      h.R.visible = o.sR > 0; h.L.visible = o.sL > 0; h.B.visible = !M.bush || move === 'b';
      if (h.orb) { h.orb.visible = !!h.orbit; h.orb.position.set(cos(t * 1.9) * 0.36, 1.5 + sin(t * 1.1) * 0.1, sin(t * 1.9) * 0.36); } if (h.fire) { h.fire.visible = !!o.fire; h.fl.forEach((m, i) => { m.scale.set(1, 0.85 + 0.25 * sin(t * (9 + i * 3) + i), 1); m.rotation.y = t * (i + 1); }); } if (h.strap) h.strap.visible = move !== 'b';
      if (flash) { flash.visible = h.flash > 0.02; flash.scale.setScalar(0.9 * h.flash + 0.01); }
      spr.forEach((s, i) => { const f = o.fx; s.visible = !!f && i < f[2]; if (!s.visible) return; const steam = f[0] === '~', u = (t * f[3] + i / f[2]) % 1, map = glyph(f[0], f[1]); if (s.material.map !== map) { s.material.map = map; s.material.needsUpdate = true; } const side = i % 2 ? 1 : -1;
        if (steam) { s.position.set(-cur.R[0] + sin(u * 5 + i) * 0.02, cur.R[1] + 0.08 + u * 0.24, -cur.R[2]); s.scale.setScalar(0.07 + u * 0.11); s.material.opacity = sin(u * PI) * 0.6; } else { s.position.set(side * (0.24 + u * 0.1) + sin(u * 6 + i) * 0.03, 1.22 + u * 0.42, 0.1); s.scale.setScalar(0.13 + 0.06 * sin(min(1, u * 3) * PI * 0.5)); s.material.opacity = min(1, u * 6) * (1 - sm((u - 0.65) / 0.35)); } });
      c.tickOutfit(t, dt);
    },
  };
}
const atan = (d) => Math.atan2(sin(d), cos(d));
export const moveNames = (id) => ({ walk: '걷기', a: RES[id].acts[0], b: RES[id].acts[1], talk: '말하기' });
