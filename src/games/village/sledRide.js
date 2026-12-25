// 🛷 눈썰매 같이 타기 (docs/dev/village.md 19장) — 언덕 썰매 2대 · 한 대에 2명씩(앞·뒤) → 같은 썰매 = 같이 타기, 다른 썰매 = 경주
//  마을 채널로 알리는 것은 '몇 번 자리에 앉음 / 내림 / 몇 초 뒤 출발 / 출발 점수'뿐. 미끄러지는 자리는 모두 자기 화면에서 똑같이 계산(걷기 소식 0건)
//  메시지 'sl': { a:'sit', s:자리 0~3, in:출발까지 ms } · { a:'go', in } · { a:'push', q:0~100 } · { a:'off' }
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOON } from '../../outfits.js';
import { SPOTS, groundY } from './map.js';
import { playWhoosh, playCountdown, playUI } from '../../audio.js';

const S0 = SPOTS.sled, RY = (S0.run * Math.PI) / 180, CS = Math.cos(RY), SN = Math.sin(RY);
export const LANES = [-2, 2];
export const slopeAt = (x, z) => [S0.x + x * CS + z * SN, S0.z - x * SN + z * CS]; // 언덕 틀(z = 내려가는 쪽) → 마을 좌표
export const DOWN_YAW = Math.atan2(-SN, -CS);
const Z0 = -0.2, Z_BRAKE = 19, Z_END = 27.4, ACC = 3.1, V1 = Math.sqrt(2 * ACC * (Z_BRAKE - Z0)), VE = 3.5, DEC = (V1 * V1 - VE * VE) / (2 * (Z_END - Z_BRAKE));
const T1 = V1 / ACC, T2 = (V1 - VE) / DEC;
export const RIDE_T = T1 + T2; // 점수 0일 때 내려가는 시간(초)
const WAIT = 8000, SOLO = 3000, HOP = 1100, BACK = 1900, PUSH_FROM = -500, PUSH_TO = 600; // ms
export const along = (t) => (t <= 0 ? Z0 : t < T1 ? Z0 + (ACC * t * t) / 2 : t < RIDE_T ? Z_BRAKE + V1 * (t - T1) - (DEC * (t - T1) ** 2) / 2 : Z_END);
const laneOf = (s) => s % 2;
const surf = (x, z) => (z < 1.2 ? groundY(...slopeAt(0, -0.6)) + 0.18 : groundY(...slopeAt(x, z)) + 0.13); // 출발대 위 / 얼음 길

function sledGeo(color) {
  const L = [], put = (w, h, d, c, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), k = new THREE.Color(c), a = []; for (let i = 0; i < g.attributes.position.count; i++) a.push(k.r, k.g, k.b); g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); L.push(g); };
  put(0.8, 0.08, 1.9, color, 0, 0.26, 0); put(0.8, 0.42, 0.08, color, 0, 0.42, 0.98, 0.45); put(0.5, 0.06, 1.6, 0xfff3dc, 0, 0.32, -0.05);
  for (const s of [-0.31, 0.31]) { put(0.07, 0.09, 2.05, 0x3a4350, s, 0.045, 0.03); for (const q of [-0.65, 0, 0.65]) put(0.06, 0.2, 0.07, 0x3a4350, s, 0.16, q); }
  return mergeGeometries(L);
}

// o = { scene, me: { st, y, lean }, others: Map(id → f), myId(), send(m), count()(같이 있는 사람 수), nick(id), nearest(x, z), onUI(상태|null), onSeats(), onEnd(), onPush(점수 0~100), onRide()(도착) }
export function createSledRide(o) {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON });
  const sleds = [0xd8483f, 0x3f74c8].map((c, i) => { const g = new THREE.Group(), m = new THREE.Mesh(sledGeo(c), mat); m.castShadow = true; g.add(m); g.rotation.order = 'YXZ'; o.scene.add(g); return { g, back: 0, lane: i }; });
  // ❄️ 튀는 눈 (점 한 덩어리)
  const N = 90, pos = new Float32Array(N * 3).fill(-999), vel = new Float32Array(N * 3), life = new Float32Array(N), pg = new THREE.BufferGeometry(); let pi = 0;
  pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32; { const x = dot.getContext('2d'), g = x.createRadialGradient(16, 16, 4, 16, 16, 15); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); }
  const puff = new THREE.Points(pg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: 0xffffff, size: 0.34, transparent: true, opacity: 0.85, depthWrite: false })); puff.frustumCulled = false; puff.visible = false; o.scene.add(puff);
  const spray = (x, y, z, k) => { const i = pi++ % N; pos.set([x, y, z], i * 3); vel.set([(Math.random() - 0.5) * 3 * k, (1 + Math.random() * 2) * k, (Math.random() - 0.5) * 3 * k], i * 3); life[i] = 0.7; };

  let seats = [null, null, null, null], at = 0, push = {}, ran = null, mine = -1, tried = false, beep = 9, hit = [false, false], result = ''; // at = 출발 시각(내 시계 ms, 0 = 아무도 안 탐)
  const now = () => performance.now(), idOf = (k) => (k === 'me' ? o.myId() : k.slice(2));
  const going = () => at && now() >= at;
  const laneQ = (l) => { const p = seats.filter((k, s) => k && laneOf(s) === l); return p.length ? p.reduce((a, k) => a + (push[k] || 0), 0) / p.length / 100 + (p.length > 1 ? 0.15 : 0) : 0; };
  const rate = (l) => 1 + 0.12 * laneQ(l), timeOf = (l) => RIDE_T / rate(l);
  const freeIn = (l) => [l, l + 2].find((s) => !seats[s]) ?? -1;
  const changed = () => { o.onSeats(); ui(); };
  function clear(k) { const s = seats.indexOf(k); if (s >= 0) seats[s] = null; delete push[k]; if (!seats.some(Boolean)) at = 0; }
  function put(k, s, wait) { clear(k); seats[s] = k; if (!at) { at = now() + wait; ran = null; hit = [false, false]; beep = 9; } }

  function sit(l) {
    if (mine >= 0 || going()) return false;
    const s = freeIn(l) >= 0 ? freeIn(l) : freeIn(1 - l); if (s < 0) return false;
    put('me', s, o.count() ? WAIT : SOLO); mine = s; tried = false; result = '';
    o.send({ k: 'sl', a: 'sit', s, in: Math.max(0, Math.round(at - now())) }); playUI('click'); changed(); return true;
  }
  function stand(quiet = false) { // 출발 전에 내리기
    if (mine < 0) return;
    const [x, z] = o.nearest(...slopeAt(LANES[laneOf(mine)] * 0.45, -1.4)) || [o.me.st.x, o.me.st.z];
    clear('me'); mine = -1; o.me.st.x = x; o.me.st.z = z; if (!quiet) o.send({ k: 'sl', a: 'off' });
    changed(); o.onEnd();
  }
  // 한 단추: 기다리는 중 = 바로 출발(3초 뒤) · 출발 순간 = 힘껏 밀기
  function act() {
    if (mine < 0) return;
    const d = now() - at;
    if (d < -3200) { at = now() + 3000; o.send({ k: 'sl', a: 'go', in: 3000 }); ui(); return; }
    if (d < PUSH_FROM || d > PUSH_TO || tried) return;
    tried = true; const q = Math.round(100 * Math.max(0, 1 - Math.max(0, Math.abs(d) - 70) / 480));
    push.me = q; o.send({ k: 'sl', a: 'push', q }); playUI(q > 75 ? 'rare' : 'point'); result = q > 75 ? '✨ 완벽한 출발!' : q > 40 ? '👍 좋은 출발!' : '조금 빗나갔어요'; o.onPush?.(q); ui();
  }
  function onMsg(id, m) { // id = 'v:…'
    const ms = Number.isFinite(m.in) ? Math.max(0, Math.min(WAIT, m.in)) : null;
    if (m.a === 'sit' && [0, 1, 2, 3].includes(m.s) && ms !== null) {
      if (going()) return;
      const k = seats[m.s];
      if (k && k !== id && idOf(k) < id.slice(2)) return; // 같은 자리에 동시에 앉음 → id가 작은 사람이 임자
      const move = k === 'me'; if (move) { clear('me'); mine = -1; }
      const had = at; put(id, m.s, ms); if (had) at = Math.min(at, now() + ms);
      if (move) { const s = [(m.s + 2) % 4, 0, 1, 2, 3].find((q) => !seats[q]) ?? -1; if (s >= 0) { put('me', s, ms); mine = s; o.send({ k: 'sl', a: 'sit', s, in: Math.max(0, Math.round(at - now())) }); } else { mine = 0; stand(true); } }
      changed();
    } else if (m.a === 'go' && seats.includes(id) && ms !== null && !going()) { at = Math.min(at, now() + ms); ui(); }
    else if (m.a === 'push' && seats.includes(id) && Number.isInteger(m.q) && m.q >= 0 && m.q <= 100 && now() - at < 1500) push[id] = m.q;
    else if (m.a === 'off' && seats.includes(id) && !going()) { clear(id); changed(); }
  }
  // 화면 가운데 글: { big, sub, wait(기다리는 중 → [지금 출발]·[내리기]), pushNow }
  let uiKey = '';
  function ui() {
    let u = null;
    if (mine >= 0) {
      const d = now() - at, left = Math.ceil(-d / 1000), l = laneOf(mine), mate = seats[(mine + 2) % 4], foes = seats.filter((k, s) => k && laneOf(s) !== l);
      const who = [mate && `👫 ${o.nick(mate)}님과 같이`, foes.length && `🏁 ${foes.map((k) => o.nick(k)).join('·')}님과 경주`].filter(Boolean).join(' · ');
      if (d < 0) u = { big: left <= 3 ? String(left) : `${left}초 뒤 출발`, sub: left <= 3 ? '출발! 하는 순간에 누르세요' : who || '같이 탈 친구를 기다려요 · 뒤에 타거나 옆 썰매에 탈 수 있어요', wait: left > 3, push: left <= 3 };
      else if (d < 900) u = { big: '출발!', sub: result, push: !tried && d < PUSH_TO };
      else if (!ran) u = { big: '', sub: result };
      else u = { big: ran.big, sub: ran.sub };
    }
    const k = JSON.stringify(u); if (k !== uiKey) { uiKey = k; o.onUI(u); }
  }
  function finish() { // 두 썰매 다 도착 (탄 사람 없는 줄은 뺌)
    const L = [0, 1].filter((l) => seats.some((k, s) => k && laneOf(s) === l)), t = timeOf(laneOf(Math.max(0, mine))).toFixed(2);
    if (L.length < 2) return { big: '도착! 🎉', sub: `${t}초` };
    const d = timeOf(0) - timeOf(1), win = Math.abs(d) < 0.02 ? -1 : d < 0 ? 0 : 1;
    return { big: win < 0 ? '🤝 동시에 도착!' : win === laneOf(mine) ? '🏆 이겼어요!' : '🥈 아깝다!', sub: `${t}초${win < 0 ? '' : ` · ${Math.abs(d).toFixed(2)}초 차이`}` };
  }
  const tmp = { x: 0, y: 0, z: 0, tilt: 0 };
  function place(l, t) { // 썰매 l의 자리 (t = 출발 뒤 초)
    const x = LANES[l], u = t * rate(l), z = along(u), y = surf(x, z), y2 = surf(x, z + 0.5), y1 = surf(x, z - 0.5), after = Math.max(0, t - timeOf(l)), b = after ? Math.sin(Math.min(1, after / 0.5) * Math.PI) * 0.5 : 0;
    const [wx, wz] = slopeAt(x, z - b); tmp.x = wx; tmp.z = wz; tmp.y = y; tmp.tilt = z > 0.8 && z < 1.8 ? 0.15 : Math.atan2(y1 - y2, 1); return tmp;
  }
  function tick(dt) {
    if (at) for (const k of seats) if (k && k !== 'me' && !o.others.has(k)) { clear(k); changed(); } // 나간 사람
    const n = now(), t = at ? (n - at) / 1000 : -1, me = mine >= 0;
    if (me && t < 0) { const c = Math.ceil(-t); if (c <= 3 && c < beep) { beep = c; playCountdown('beep'); } } else if (me && beep > 0) { beep = 0; playCountdown('go'); playWhoosh(); }
    for (const l of [0, 1]) {
      const q = sleds[l], used = seats.some((k, s) => k && laneOf(s) === l), p = place(l, used ? t : -1), T = timeOf(l);
      q.g.position.set(p.x, p.y, p.z); q.g.rotation.set(p.tilt, RY, 0);
      if (used && t > 0 && t < T) { puff.visible = true; if (t > 0.5 && Math.random() < dt * 45) spray(p.x + (Math.random() - 0.5) * 0.9, p.y + 0.1, p.z, 0.6); }
      if (used && t >= T && !hit[l]) { hit[l] = true; puff.visible = true; for (let i = 0; i < 28; i++) spray(p.x + (Math.random() - 0.5) * 1.6, p.y + 0.3, p.z + (Math.random() - 0.5) * 1.6, 1.5); if (me && laneOf(mine) === l) playUI('point'); }
      seats.forEach((k, s) => {
        if (!k || laneOf(s) !== l) return;
        const seat = s < 2 ? 0.3 : -0.52, f = k === 'me' ? o.me : o.others.get(k); if (!f) return;
        const hop = t > T && t < T + 0.7 ? Math.sin(((t - T) / 0.7) * Math.PI) * 0.55 : 0, x = p.x + SN * seat, z = p.z + CS * seat, y = p.y + 0.26 - Math.sin(p.tilt) * seat + hop;
        if (k === 'me') { f.st.x = x; f.st.z = z; f.st.yaw = DOWN_YAW; f.y = y; }
        else { f.x = f.tx = x; f.z = f.tz = z; f.yaw = f.ty = DOWN_YAW; f.y = y; f.ox = f.oz = 0; f.walk = null; f.fresh = false; }
        f.lean = t < 0 ? 0 : t < T ? 0.22 * Math.min(1, t) + Math.sin(n / 90 + s) * 0.03 : -0.25;
      });
    }
    if (at && t > 0) {
      const end = Math.max(...[0, 1].filter((l) => seats.some((k, s) => k && laneOf(s) === l)).map(timeOf));
      if (!ran && t >= end) { ran = finish(); if (mine >= 0) { o.onRide?.(); if (!tried) o.onPush?.(0); } }
      if (t > end + (HOP + BACK) / 1000) { // 내려서 옆에 섬
        for (const [s, k] of seats.entries()) {
          if (!k) continue;
          const [x, z] = o.nearest(...slopeAt(LANES[laneOf(s)] * (s < 2 ? 0.45 : 1.6), 25.4)) || slopeAt(0, 24), f = k === 'me' ? null : o.others.get(k);
          if (k === 'me') { o.me.st.x = x; o.me.st.z = z; } else if (f) { f.x = f.tx = x; f.z = f.tz = z; f.lean = 0; }
        }
        seats = [null, null, null, null]; at = 0; push = {}; const was = mine; mine = -1; changed(); if (was >= 0) o.onEnd();
      }
    }
    if (puff.visible) { let live = 0; for (let i = 0; i < N; i++) if (life[i] > 0) { life[i] -= dt; live = 1; const j = i * 3; vel[j + 1] -= dt * 7; for (let a = 0; a < 3; a++) pos[j + a] += vel[j + a] * dt; if (life[i] <= 0) pos[j + 1] = -999; } pg.attributes.position.needsUpdate = true; if (!live) puff.visible = false; }
    ui();
  }
  return {
    sit, stand, act, onMsg, tick, me: o.me,
    get on() { return mine >= 0; }, riding: (k) => seats.includes(k),
    speed: () => { const t = at ? (now() - at) / 1000 : -1; return mine >= 0 && t > 0 && t < timeOf(laneOf(mine)) ? Math.min(1, (t * ACC) / V1) : 0; },
    // 출발대에서 가까운 썰매 → { l, mate(그 썰매 앞 사람), foe(옆 썰매 사람) } | null (다 찼거나 달리는 중이면 text만)
    near(x, z) { for (const l of [0, 1]) { const [a, b] = slopeAt(LANES[l], -0.4); if (Math.hypot(a - x, b - z) < 1.7) return l; } return -1; },
    atBottom: (x, z) => { const [a, b] = slopeAt(0, 25.4); return Math.hypot(a - x, b - z) < 5; },
    text(l) { if (going()) return { t: '🛷 썰매가 내려가는 중이에요', no: true }; const p = [l, l + 2].map((s) => seats[s]), foe = [1 - l, 3 - l].map((s) => seats[s]).find(Boolean); return p[0] && p[1] ? { t: '🛷 이 썰매는 꽉 찼어요', no: true } : { t: p[0] || p[1] ? `👫 ${o.nick(p[0] || p[1])}님과 같이 타기` : foe ? `🏁 ${o.nick(foe)}님과 경주하기` : '🛷 눈썰매 타기' }; },
    spot: (l) => slopeAt(LANES[l] * 0.62, -1.3),
    again() { if (mine >= 0 && !going()) o.send({ k: 'sl', a: 'sit', s: mine, in: Math.max(0, Math.round(at - now())) }); }, // 새로 온 사람에게 내 자리
    leave() { if (mine >= 0) { if (going()) { clear('me'); mine = -1; ui(); } else stand(); } }, // 집·광장으로 감
    drop(k) { if (seats.includes(k)) { clear(k); changed(); } },
    debug: { get seats() { return seats; }, get at() { return at; }, get push() { return push; }, get ran() { return ran; }, sleds, timeOf },
  };
}
