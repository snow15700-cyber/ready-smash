// ⛄ 눈사람 같이 만들기 (docs/dev/village.md 22장) — 눈덩이를 굴려(걷기) 키워서 받침에 올림 → 모이면 몸·머리 → 다 같이 꾸미기 → 완성(마당에 30분)
//  굴리는 모습은 걷기를 그대로 따라 그림(따로 보내는 자리 없음). 마을 채널 'sm':
//   { a:'ro', v } 굴리기 시작 · { a:'dr' } 내려놓음 · { a:'st', r, p, d, x, w, dn } 만드는 중인 눈사람 통째(올림·꾸밈 때마다 — 빠진 소식이 있어도 다음에 저절로 맞음) · { a:'fin', … } 완성
//  합치는 법(모든 PC 같음): 올린 눈 = 번호별로 모음(합집합) · 꾸미기 = 바꾼 횟수가 큰 쪽 · 완성 자리 3칸 = 나중 것
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { SPOTS, LAKE_R, ROAD, groundY, nearRoad, walkY } from './map.js';
import { Pile } from './build.js';
import { DECO } from './snowDeco.js';
import { playUI, playWhoosh } from '../../audio.js';

const Y = SPOTS.snow, CS = Math.cos(Y.rot), SN = Math.sin(Y.rot);
export const yardAt = (x, z) => [Y.x + x * CS + z * SN, Y.z - x * SN + z * CS]; // 마당 틀(+z = 앞) → 마을 좌표
export const STANDS = [[-3.6, -3.2], [0, -4.6], [3.6, -3.2]]; // 완성한 눈사람 자리
export const BASE_H = 0.14;
const NEED = 100, BODY = 60, FULL = 25, ROLL_M = 40, MIN = 5, FAR = 34, KEEP = 30 * 60000, MELT = 60000; // 다 모인 양 · 몸 몫 · 한 덩이 최대 · 다 커지는 거리(m) · 올릴 수 있는 최소 · 마당에서 이만큼 멀어지면 부서짐 · 남는 시간
const R1 = 0.74, R2 = 0.48; // 몸·머리 반지름
const K = { black: 0x2b303b, orange: 0xf08a3c, wood: 0x8a5a3c, red: 0xd8483f, blue: 0x3f74c8, green: 0x4c8a68, gold: 0xf2c14e, tin: 0xaab4c0, snow: 0xffffff, straw: 0xe0b45e };
const ball = (r, n = 10, m = 8) => new THREE.SphereGeometry(r, n, m);

// 꾸민 것 모양 (d = 칸마다 번호 | -1). base 높이 0 = 받침 위
function decoPile(d) {
  const P = new Pile(), k = 'm', hy = R1 * 1.62 + R2 * 0.86, top = hy + R2 * 0.86; // 머리 가운데 · 정수리
  const [hat, face, scarf, arm] = d;
  if (hat === 0) { P.cyl(k, 0.52, 0.52, 0.05, K.black, 0, top, 0, 14); P.cyl(k, 0.33, 0.35, 0.5, K.black, 0, top + 0.26, 0, 14); P.cyl(k, 0.355, 0.36, 0.1, K.red, 0, top + 0.09, 0, 14); }
  if (hat === 1) { P.put(k, new THREE.SphereGeometry(0.44, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.1, 1), K.blue, 0, top - 0.1, 0); P.cyl(k, 0.46, 0.46, 0.14, K.snow, 0, top - 0.06, 0, 14); P.put(k, ball(0.13, 7, 5), K.snow, 0, top + 0.44, 0); }
  if (hat === 2) { P.cyl(k, 0.28, 0.4, 0.46, K.tin, 0, top + 0.2, 0, 12); P.cyl(k, 0.42, 0.42, 0.05, 0x8b95a3, 0, top - 0.02, 0, 12); P.put(k, new THREE.TorusGeometry(0.34, 0.02, 4, 12, Math.PI), K.black, 0, top + 0.02, 0.2, 0, 0.9); }
  if (hat === 3) { P.cyl(k, 0.36, 0.33, 0.18, K.gold, 0, top + 0.05, 0, 12); for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283; P.put(k, new THREE.ConeGeometry(0.1, 0.24, 4), K.gold, Math.sin(a) * 0.3, top + 0.24, Math.cos(a) * 0.3); P.put(k, ball(0.045, 5, 4), i % 2 ? K.red : K.blue, Math.sin(a) * 0.35, top + 0.06, Math.cos(a) * 0.35); } }
  if (face >= 0) {
    const on = (x, y, r = R2) => [x, hy + y, Math.sqrt(Math.max(0, r * r - x * x - y * y)) + 0.01];
    P.put(k, new THREE.ConeGeometry(0.075, 0.42, 7).rotateX(Math.PI / 2), K.orange, 0, hy, R2 + 0.17);
    const eye = (q, s = 1) => P.put(k, ball(0.062 * s, 7, 6), K.black, ...on(q * 0.17, 0.13));
    if (face === 3) { for (const q of [-1, 1]) P.box(k, 0.27, 0.17, 0.05, K.black, q * 0.17, hy + 0.13, R2 - 0.02); P.box(k, 0.12, 0.04, 0.05, K.black, 0, hy + 0.16, R2 + 0.01); } else { eye(-1, face === 2 ? 1.25 : 1); if (face === 1) P.box(k, 0.16, 0.035, 0.05, K.black, ...on(0.17, 0.13), 0, 0, 0.2); else eye(1, face === 2 ? 1.25 : 1); }
    if (face === 2) P.put(k, new THREE.TorusGeometry(0.065, 0.026, 5, 10), K.black, 0, hy - 0.2, R2 - 0.04, 0, 0.3); else for (let i = -2; i <= 2; i++) P.put(k, ball(0.03, 5, 4), K.black, ...on(i * 0.085, -0.22 + i * i * 0.022));
    for (const y of [0.18, -0.02, -0.22]) P.put(k, ball(0.055, 6, 5), K.black, 0, R1 * 0.86 + y + 0.12, Math.sqrt(R1 * R1 - (y + 0.12) ** 2));
  }
  if (scarf >= 0) {
    const y = R1 * 1.62 + 0.03, col = [[K.red], [K.blue], [K.green], [K.red, K.orange, K.gold, K.green, K.blue, 0x8a5cc0]][scarf], n = 12;
    for (let i = 0; i < n; i++) P.put(k, new THREE.TorusGeometry(0.4, 0.1, 6, 3, (Math.PI * 2) / n + 0.02).rotateX(Math.PI / 2), col[i % col.length], 0, y, 0, (i / n) * Math.PI * 2);
    for (let i = 0; i < 4; i++) P.box(k, 0.2, 0.15, 0.07, col[i % col.length], 0.2 + i * 0.012, y - 0.13 - i * 0.14, 0.47 + i * 0.075, 0.15, -0.42);
  }
  if (arm >= 0) for (const q of [-1, 1]) {
    const x = q * R1 * 0.86, y = R1 * 1.2, up = q * 0.62; // 어깨에서 비스듬히 위로
    const at = (t) => [x + q * Math.cos(0.62) * t, y + Math.sin(0.62) * t, 0.05];
    P.box(k, 0.95, 0.055, 0.055, K.wood, ...at(0.4), 0, 0, up);
    if (arm === 0) for (const [t, r] of [[0.62, 0.75], [0.74, -0.65]]) { const p = at(t); P.box(k, 0.3, 0.035, 0.035, K.wood, p[0] + q * Math.cos(0.62 + r) * 0.14, p[1] + Math.sin(0.62 + r) * 0.14, 0.05, 0, 0, q * (0.62 + r)); }
    if (arm === 1) { P.put(k, ball(0.15, 8, 6), K.red, ...at(0.92)); const p = at(0.84); P.put(k, ball(0.07, 6, 4), K.red, p[0] - q * 0.03, p[1] + 0.13, 0.05); }
    if (arm === 2 && q > 0) { const p = at(1.12); P.put(k, new THREE.CylinderGeometry(0.25, 0.25, 0.05, 16).rotateX(Math.PI / 2), K.red, p[0], p[1] + 0.05, 0.08); P.put(k, new THREE.CylinderGeometry(0.25, 0.25, 0.04, 16).rotateX(Math.PI / 2), K.black, p[0], p[1] + 0.05, 0.03); }
    if (arm === 2 && q < 0) { const p = at(1.0); P.put(k, ball(0.09, 8, 6), 0xfff3dc, p[0], p[1] + 0.08, 0.06); }
    if (arm === 3 && q > 0) { const p = at(0.86); P.box(k, 0.05, 1.7, 0.05, K.wood, p[0], p[1] - 0.1, 0.08); P.put(k, new THREE.ConeGeometry(0.2, 0.46, 7), K.straw, p[0], p[1] + 0.86, 0.08, 0, Math.PI); }
  }
  return P.k.get(k) || null;
}

const fin = Number.isFinite, clampN = (v, a, b) => Math.max(a, Math.min(b, v));
const okKey = (k) => typeof k === 'string' && k.length > 0 && k.length <= 40;
const nm = (s) => (typeof s === 'string' ? s.slice(0, 12) : '');
const whoText = (w) => (w.length > 3 ? `${w.slice(0, 2).join(' · ')} 외 ${w.length - 2}명` : w.join(' · '));

// o = { scene, st(내 자리), others: Map('v:id' → f), myId(), nick(), send(m), lead()(마을에서 내가 답할 차례인가), store(마을 번호 열쇠), plate(글) → 이름표, onUI(상태|null), onSay(글), onMade()(내가 거든 눈사람 완성) }
export function createSnowPlay(o) {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON }), white = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: TOON });
  const root = new THREE.Group(); o.scene.add(root);
  const rough = (r, n, m) => { const g = ball(r, n, m), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.035 * Math.sin(x * 9 + y * 7) * Math.cos(z * 8 - y * 5); p.setXYZ(i, x * k, y * k, z * k); } g.computeVertexNormals(); return g; }; // 손으로 뭉친 듯 울퉁불퉁
  const G = rough(1, 18, 12), mesh = (g, m = white) => { const q = new THREE.Mesh(g, m); q.castShadow = true; return q; };
  // 만드는 중
  const wip = new THREE.Group(), body = mesh(G), head = mesh(G); let deco = null, decoKey = '';
  wip.position.set(Y.x, groundY(Y.x, Y.z) + BASE_H, Y.z); wip.rotation.y = Y.rot; wip.add(body, head); root.add(wip);
  // ❄️ 튀는 눈
  const N = 80, pos = new Float32Array(N * 3).fill(-999), vel = new Float32Array(N * 3), life = new Float32Array(N), pg = new THREE.BufferGeometry(); let pi = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const puff = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.16, transparent: true, opacity: 0.9, depthWrite: false })); puff.frustumCulled = false; puff.visible = false; root.add(puff);
  const spray = (x, y, z, n, k = 1) => { puff.visible = true; for (let j = 0; j < n; j++) { const i = pi++ % N; pos.set([x, y, z], i * 3); vel.set([(Math.random() - 0.5) * 4 * k, (1 + Math.random() * 2.5) * k, (Math.random() - 0.5) * 4 * k], i * 3); life[i] = 0.8; } };

  let S = fresh(1), slots = [null, null, null], newbie = -9e9, seq = 0, pop = 0, toldAt = -9e9;
  const rolls = new Map(); // 'me' | 'v:id' → { v, g, x, z, spin }
  function fresh(r) { return { r, p: new Map(), d: [null, null, null, null] }; } // p: 열쇠 → [양, 이름] · d: 칸 → [번호, 바꾼 횟수, 사람 id]
  const sum = () => { let t = 0; for (const [v] of S.p.values()) t += v; return Math.min(NEED, t); };
  const vals = () => S.d.map((e) => (e ? e[0] : -1)), full = () => sum() >= NEED, ready = () => full() && S.d.every(Boolean);
  const names = () => [...new Set([...S.p.values()].map((e) => e[1]).filter(Boolean))].slice(0, 6);
  const ballR = (v) => 0.16 + 0.42 * Math.sqrt(v / FULL);

  // ── 이 브라우저에 잠깐 기억 (집에 들어갔다 나오거나 새로고침해도 30분 안이면 남음)
  const save = () => { try { localStorage[o.store] = JSON.stringify({ t: Date.now(), s: pack(), dn: packDone(true) }); } catch { /* 무시 */ } };
  const pack = () => ({ r: S.r, p: [...S.p].map(([k, [v, n]]) => [k, v, n]), d: S.d.map((e) => e || 0) });
  const packDone = (abs = false) => slots.map((q, i) => (q ? [i, q.key, q.d, q.w, abs ? q.born : Math.round((Date.now() - q.born) / 1000)] : 0)).filter(Boolean);
  // ── 소식 확인 (다른 사람 PC가 보낸 것은 믿지 않고 모양·크기를 자름)
  function readState(m) {
    if (!Number.isInteger(m.r) || m.r < 1 || m.r > 1e6 || !Array.isArray(m.p) || !Array.isArray(m.d)) return null;
    const s = fresh(m.r);
    for (const e of m.p.slice(0, 30)) if (Array.isArray(e) && okKey(e[0]) && fin(e[1]) && e[1] >= MIN) s.p.set(e[0], [Math.min(FULL, Math.round(e[1])), nm(e[2])]);
    for (let i = 0; i < 4; i++) { const e = m.d[i]; if (Array.isArray(e) && DECO[i][1][e[0]] && Number.isInteger(e[1]) && e[1] > 0 && e[1] < 1e5 && okKey(e[2])) s.d[i] = [e[0], e[1], e[2]]; }
    return s;
  }
  function takeDone(list, abs = false) { // → 새로 들어온 것이 있나
    let any = false;
    for (const e of Array.isArray(list) ? list.slice(0, 3) : []) {
      if (!Array.isArray(e) || !STANDS[e[0]] || !okKey(e[1]) || !Array.isArray(e[2]) || !Array.isArray(e[3]) || !fin(e[4])) continue;
      const d = [0, 1, 2, 3].map((i) => (DECO[i][1][e[2][i]] ? e[2][i] : 0)), born = abs ? e[4] : Date.now() - Math.max(0, e[4]) * 1000;
      if (Date.now() - born < KEEP) any = stand(e[0], { key: e[1], d, w: e[3].slice(0, 6).map(nm).filter(Boolean), born }) || any;
    }
    return any;
  }
  // ── 완성한 눈사람 세우기
  function stand(i, q, hop = false) {
    const old = slots[i];
    if (old && (old.key === q.key || old.born > q.born + 1500 || (Math.abs(old.born - q.born) <= 1500 && old.key < q.key))) return false;
    if (old) drop(i);
    const P = decoPile(q.d), colored = (g) => { const h = g.toNonIndexed(), n = h.attributes.position.count; h.deleteAttribute('uv'); h.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return h; };
    const g = new THREE.Group(), m = mesh(mergeGeometries([colored(G.clone().scale(R1, R1 * 0.95, R1).translate(0, R1 * 0.86, 0)), colored(G.clone().scale(R2, R2, R2).translate(0, R1 * 1.62 + R2 * 0.86, 0)), ...(P || [])]), mat);
    const [x, z] = yardAt(...STANDS[i]); g.add(m); g.position.set(x, groundY(x, z) + BASE_H, z); g.rotation.y = Y.rot; root.add(g);
    const tag = q.w.length ? o.plate(`⛄ ${whoText(q.w)}`) : null; if (tag) { tag.position.set(x, g.position.y + 2.75, z); tag.visible = false; root.add(tag); }
    slots[i] = { ...q, g, m, tag, hop: hop ? performance.now() : 0, y: g.position.y, to: [x, z] };
    return true;
  }
  function drop(i) { const q = slots[i]; if (!q) return; root.remove(q.g); q.m.geometry.dispose(); if (q.tag) { root.remove(q.tag); q.tag.material.map.dispose(); q.tag.material.dispose(); } slots[i] = null; }

  function redraw() { // 만드는 중인 모양 맞추기
    const t = sum(), b = Math.min(1, t / BODY), h = clampN((t - BODY) / (NEED - BODY), 0, 1), r = R1 * Math.cbrt(b), r2 = R2 * Math.cbrt(h);
    body.visible = b > 0; body.scale.set(r, r * 0.95, r); body.position.y = r * 0.86; head.visible = h > 0; head.scale.setScalar(r2 || 0.01); head.position.y = R1 * 1.62 + r2 * 0.86;
    const k = full() ? vals().join() : '';
    if (k !== decoKey) { decoKey = k; if (deco) { wip.remove(deco); deco.geometry.dispose(); deco = null; } const P = k && decoPile(vals()); if (P) { deco = mesh(mergeGeometries(P), mat); wip.add(deco); } }
  }
  const sendState = (more = {}) => o.send({ k: 'sm', a: 'st', ...pack(), ...more });
  const changed = () => { redraw(); save(); ui(); };

  function start(k = 'me', v = 0) { const f = rolls.get(k); if (f) root.remove(f.g); const g = mesh(G); root.add(g); rolls.set(k, { v, g, x: null, z: null, m: 0 }); }
  function stopRoll(k, burst = true) { const f = rolls.get(k); if (!f) return; if (burst && f.g.visible) spray(f.g.position.x, f.g.position.y, f.g.position.z, 10); root.remove(f.g); rolls.delete(k); }

  // ── 내가 하는 것
  function roll() { if (rolls.has('me') || full()) return; start(); o.send({ k: 'sm', a: 'ro', v: 0 }); playUI('click'); ui(); }
  function letGo(msg = '') { if (!rolls.has('me')) return; stopRoll('me'); o.send({ k: 'sm', a: 'dr' }); if (msg) o.onSay(msg); ui(); }
  function put() {
    const f = rolls.get('me'); if (!f || f.v < MIN) return;
    if (full()) { letGo('몸과 머리가 벌써 다 됐어요 · 이제 꾸며 주세요!'); return; }
    S.p.set(`${o.myId()}:${Date.now().toString(36)}${seq++}`, [Math.round(f.v), nm(o.nick())]);
    stopRoll('me', false); sendState({ x: 1 }); plop(); changed();
  }
  const plop = () => { pop = performance.now(); spray(Y.x, wip.position.y + 0.9, Y.z, 22); playUI('point'); if (full()) o.onSay('⛄ 몸과 머리 완성! 이제 다 같이 꾸며요'); };
  function pick(i, v) {
    if (!full() || !DECO[i]?.[1][v] || (S.d[i] && S.d[i][0] === v)) return;
    S.d[i] = [v, (S.d[i]?.[1] || 0) + 1, o.myId()]; pop = performance.now(); playUI('click'); sendState(); changed();
  }
  function finish() {
    if (!ready()) return;
    let i = slots.findIndex((q) => !q); if (i < 0) i = slots.reduce((b, q, j) => (q.born < slots[b].born ? j : b), 0); // 빈 자리, 없으면 제일 오래된 것 자리
    const q = { key: `${o.myId()}:${Date.now().toString(36)}`, d: vals(), w: names(), born: Date.now() };
    o.send({ k: 'sm', a: 'fin', r: S.r, q: [i, q.key, q.d, q.w, 0] });
    done(i, q, S.r);
  }
  function done(i, q, r) {
    if (!stand(i, q, true)) return;
    if (r === S.r && (q.key.startsWith(`${o.myId()}:`) || [...S.p.keys()].some((k) => k.startsWith(`${o.myId()}:`)))) o.onMade?.(); // 🧭 내가 눈을 올렸거나 완성을 누른 눈사람
    if (r >= S.r) S = fresh(r + 1);
    spray(Y.x, wip.position.y + 1.4, Y.z, 60, 1.6); playUI('rare'); playWhoosh(); o.onSay(`⛄ 완성! ${whoText(q.w)}${q.w.length ? '의 눈사람' : ''} · 30분 동안 마당에 서 있어요`); changed();
  }

  // ── 받은 소식 (id = 'v:…')
  function onMsg(id, m) {
    if (m.a === 'ro') { start(id, fin(m.v) ? clampN(m.v, 0, FULL) : 0); return; }
    if (m.a === 'dr') { stopRoll(id); return; }
    if (m.a === 'fin') {
      const e = m.q; if (!Number.isInteger(m.r) || m.r < 1 || m.r > 1e6 || !Array.isArray(e) || !STANDS[e[0]] || !okKey(e[1]) || !Array.isArray(e[2]) || !Array.isArray(e[3])) return;
      done(e[0], { key: e[1], d: [0, 1, 2, 3].map((i) => (DECO[i][1][e[2][i]] ? e[2][i] : 0)), w: e[3].slice(0, 6).map(nm).filter(Boolean), born: Date.now() }, m.r); return;
    }
    if (m.a !== 'st') return;
    const s = readState(m); if (!s) return;
    if (m.x) stopRoll(id, false);
    const was = sum();
    if (performance.now() - newbie < 8000 && m.w) { // 막 왔음 → 여기 있던 사람들 것이 맞음. 내가 기억하던 완성 눈사람만 보탬
      newbie = -9e9; S = s; const had = new Set(slots.filter(Boolean).map((q) => q.key)); takeDone(m.dn);
      const theirs = new Set((Array.isArray(m.dn) ? m.dn : []).map((e) => e?.[1])); if (slots.some((q) => q && had.has(q.key) && !theirs.has(q.key))) sendState({ dn: packDone() });
    } else {
      if (m.dn) takeDone(m.dn);
      if (s.r < S.r) { if (o.lead() && performance.now() - toldAt > 3000) { toldAt = performance.now(); sendState({ dn: packDone() }); } return; } // 완성 소식을 놓친 사람 → 한 명만 알려 줌
      if (s.r > S.r) S = s;
      else { for (const [k, e] of s.p) if (!S.p.has(k)) S.p.set(k, e); s.d.forEach((e, i) => { const c = S.d[i]; if (e && (!c || e[1] > c[1] || (e[1] === c[1] && e[2] < c[2]))) S.d[i] = e; }); }
      if (sum() > was) plop();
    }
    changed();
  }
  // ── 화면 상태: 굴리는 중 { roll: 0~100, team, both } · 받침 앞 { deco: [번호], ready, who } · 마당에 있음 { team }
  let uiKey = '', dist = 99;
  function ui() {
    let u = null; const f = rolls.get('me');
    if (f) u = { roll: Math.floor((f.v / FULL) * 100), team: sum(), both: rolls.size > 1 };
    else if (full() && dist < 3.4) u = { deco: vals(), ready: ready() };
    else if (dist < 9 && !full()) u = { team: sum() };
    const k = JSON.stringify(u); if (k !== uiKey) { uiKey = k; o.onUI(u); }
  }
  const snowy = (x, z) => { const n = nearRoad(x, z); return Math.hypot(x, z) > LAKE_R + 2 && (!n || n.d > ROAD.half + ROAD.walk); };
  function tick(dt) {
    const now = performance.now(); dist = Math.hypot(o.st.x - Y.x, o.st.z - Y.z);
    for (const [k, f] of rolls) {
      const p = k === 'me' ? o.st : o.others.get(k); if (!p) { stopRoll(k); continue; }
      if (p.fresh) { f.g.visible = false; continue; }
      f.g.visible = true;
      const s = f.x === null ? 0 : Math.hypot(p.x - f.x, p.z - f.z); f.x = p.x; f.z = p.z;
      const r = ballR(f.v), L = 0.42 + r, x = p.x - Math.sin(p.yaw) * L, z = p.z - Math.cos(p.yaw) * L;
      if (s > 0 && s < 1.5 && snowy(x, z)) { f.v = Math.min(FULL, f.v + (s / ROLL_M) * FULL * (rolls.size > 1 ? 1.5 : 1)); f.m += s; if (f.m > 0.9) { f.m = 0; spray(x, walkY(x, z) + 0.08, z, 2, 0.5); } } // 같이 굴리면 1.5배
      f.g.scale.setScalar(r); f.g.position.set(x, walkY(x, z) + r * 0.94, z); f.g.rotation.order = 'YXZ'; f.g.rotation.y = p.yaw; f.g.rotation.x -= s / r;
    }
    if (rolls.has('me') && dist > FAR) letGo('눈덩이가 부서졌어요 · 눈사람 마당 가까이에서 굴려 주세요');
    const e = (now - pop) / 420, q = e < 1 ? Math.sin(e * Math.PI * 2) * (1 - e) * 0.13 : 0; wip.scale.set(1 + q, 1 - q, 1 + q); // 올리면 말랑
    for (let i = 0; i < 3; i++) {
      const c = slots[i]; if (!c) continue;
      const left = KEEP - (Date.now() - c.born); if (left <= 0) { drop(i); save(); continue; }
      const h = c.hop ? Math.min(1, (now - c.hop) / 1100) : 1, E = h * h * (3 - 2 * h);
      c.g.position.set(Y.x + (c.to[0] - Y.x) * E, c.y + Math.sin(E * Math.PI) * 1.6, Y.z + (c.to[1] - Y.z) * E);
      const m = Math.min(1, left / MELT); c.g.scale.set(1.25 - 0.25 * m, 0.12 + 0.88 * m, 1.25 - 0.25 * m); // 마지막 1분은 녹음
      if (c.tag) c.tag.visible = h >= 1 && Math.hypot(o.st.x - c.to[0], o.st.z - c.to[1]) < 13;
    }
    if (puff.visible) { let live = 0; for (let i = 0; i < N; i++) if (life[i] > 0) { life[i] -= dt; live = 1; const j = i * 3; vel[j + 1] -= dt * 8; for (let a = 0; a < 3; a++) pos[j + a] += vel[j + a] * dt; if (life[i] <= 0) pos[j + 1] = -999; } pg.attributes.position.needsUpdate = true; if (!live) puff.visible = false; }
    ui();
  }
  try { const m = JSON.parse(localStorage[o.store] || 'null'); if (m && Date.now() - m.t < KEEP) S = readState(m.s) || S; takeDone(m?.dn, true); } catch { /* 무시 */ }
  redraw();
  return {
    roll, put, pick, finish, letGo, onMsg, tick,
    near() { const f = rolls.get('me'); if (f) return dist < 2.8 ? (f.v < MIN ? 'small' : 'put') : null; return full() ? (dist < 9 && dist >= 3.4 ? 'look' : null) : dist < 9 ? 'roll' : null; },
    get rolling() { return rolls.has('me'); }, rolls: (k) => rolls.has(k),
    joined() { newbie = performance.now(); }, // 마을 채널에 막 붙음
    welcome() { sendState({ w: 1, dn: packDone() }); }, // 새로 온 사람에게 (한 명만 보냄)
    again() { const f = rolls.get('me'); if (f) o.send({ k: 'sm', a: 'ro', v: Math.round(f.v * 10) / 10 }); },
    spot: () => yardAt(0, 2.3),
    leave() { letGo(); for (const k of [...rolls.keys()]) stopRoll(k, false); dist = 99; uiKey = ''; o.onUI(null); },
    debug: { get S() { return S; }, get slots() { return slots; }, rolls, sum, vals },
  };
}
