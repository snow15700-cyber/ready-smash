// 🚂 얼음 위 기차놀이 (docs/dev/village.md 23장 4단계): 친구 뒤에 붙으면 맨 앞이 달린 길을 줄줄이 따라감
//  보내는 것은 '누구 뒤에 붙음 / 손 놓음'뿐. 뒷사람 자리는 모두 자기 화면에서 '맨 앞이 지나간 길'로 계산 → 붙어 있는 동안 스케이트 소식 0건
//  손을 놓을지는 본인 화면만 정함 (앞사람이 얼음 밖으로 나감·접속 끊김이면 저절로). 붙은 사람에게서 걷기·스케이트 소식이 오면 = 이미 놓은 것
//  ❄️ 다른 기차(또는 혼자인 사람)의 눈덩이에 맞으면 모은 만큼 느려짐·끊김·해체 (28장, breakup) → 맞은 사람이 { f: 0, hit: 1~3, L: 맞을 때의 줄, by: 던진 사람, p } 1건
//  메시지 'tr': { f: 앞사람 id | 0(놓음) } · 새로 온 사람에게 { l: [[뒷사람, 앞사람], …] }
import { onIce } from './skate.js';
import { LAKE_Y } from './map.js';
import { createSparks } from './puckPlay.js';
import { playTrain, playUI } from '../../audio.js';

export const TRAIN_GAP = 0.85, REACH = 2.4; // 앞사람과 사이 m · 붙을 수 있는 거리 m
const SEG = 0.12; // 길을 이만큼마다 한 점

// 이어진 줄: link(뒤 → 앞), has(id) → 지금 있는 사람인가 → [[맨 앞, 둘째, …], …] (모두의 화면에서 같은 차례)
//  한 사람 뒤에 둘이 동시에 붙었으면 id 작은 쪽이 먼저 · 서로 붙어 고리가 됐으면 id 가장 작은 사람이 맨 앞
export function chainsOf(link, has) {
  const kids = new Map(), ids = new Set();
  for (const [a, f] of link) { if (!has(a) || !has(f) || a === f) continue; ids.add(a).add(f); (kids.get(f) || kids.set(f, []).get(f)).push(a); }
  for (const k of kids.values()) k.sort();
  const seen = new Set(), out = [];
  const grow = (root) => { const L = [], go = (id) => { if (seen.has(id)) return; seen.add(id); L.push(id); for (const q of kids.get(id) || []) go(q); }; go(root); out.push(L); };
  const all = [...ids].sort();
  for (const id of all) if (!has(link.get(id))) grow(id);
  for (const id of all) if (!seen.has(id)) grow(id); // 고리
  return out;
}
// 내 끈만 바로잡기 → 새 앞사람 id | 0(놓기) | null(그대로)
export function settle(me, link, has) {
  const f = link.get(me); if (!f) return null;
  if (!has(f)) return 0;
  const loop = [me]; let q = f; while (q && q !== me && loop.length < 60 && !loop.includes(q)) { loop.push(q); q = link.get(q); }
  if (q === me) return loop.every((i) => me <= i) ? 0 : null;
  for (const [a, b] of link) if (b === f && a < me && has(a)) { // 같은 사람 뒤에 먼저인 사람이 있음 → 그 줄 맨 뒤로
    let t = a; for (let n = 0; n < 60; n++) { const k = [...link].filter(([i, j]) => j === t && i !== me && has(i)).map(([i]) => i).sort()[0]; if (!k) break; t = k; }
    return t;
  }
  return null;
}
// 길 T(새것부터 [x, z])에서 머리(x, z)로부터 D m 뒤 → { x, z, hx, hz(가는 쪽) }
export function sample(T, x, z, D) {
  let px = x, pz = z, left = D, hx = 0, hz = 0;
  for (const [qx, qz] of T) {
    const L = Math.hypot(px - qx, pz - qz); if (L < 1e-6) continue;
    hx = (px - qx) / L; hz = (pz - qz) / L;
    if (left <= L) return { x: px - hx * left, z: pz - hz * left, hx, hz, short: 0 };
    left -= L; px = qx; pz = qz;
  }
  return { x: px, z: pz, hx, hz, short: left };
}

// ❄️ 눈덩이 세기 → 기차가 어떻게 되나 (28장): 0 = 잠깐 느려짐 · 1 = 맞은 사람 앞에서 줄이 끊김 · 2 = 맞은 사람부터 뒤가 모두 떨어짐 · 3 = 모두 해체
export const TIERS = [0.2, 0.5, 0.8];
export const tierOf = (p) => TIERS.filter((t) => p >= t).length;
// n명 줄에서 i번째가 맞음 → 앞사람 손을 놓는 자리 off · 튕겨 나가는 자리 toss (끈을 없애기만 함 → 소식이 어떤 차례로 와도 모두 같은 줄)
//  1단계: 맞은 사람이 뒤 기차의 새 운전자. 맨 앞이 맞으면 앞에서 끊을 데가 없어 바로 뒤에서 끊김(둘째가 운전)
export function breakup(n, i, tier) {
  const all = [...Array(n).keys()];
  if (tier === 1) return { off: [i || 1], toss: [i] };
  const toss = tier === 2 ? all.slice(i) : all;
  return { off: toss.filter((k) => k > 0), toss };
}
const FALL = { keep: 0.4, side: 3, more: 2, stun: 0.5, lead: 0.45 }; // 떨어질 때: 달리던 빠르기 남는 비율 · 옆으로 튕기는 m/초(꽉 모은 눈이면 + more) · 못 미는 초 · 뒤에 사람을 달고 끊긴 새 운전자는 옆으로 이만큼만
const SLOW = { cut: 0.65, sec: 1.5 }; // 느려질 때: 맞는 순간 빠르기 × cut · 그 뒤 이 초 동안 최고 빠르기 × SKATE.slowK

// o = { scene, me: { st, sk }, others: Map('v:'+id → f), myId(), name(id), send(m), count(), ok(x, z), height(), onChange(), say(글) }
export function createTrain(o) {
  const link = new Map(), trails = new Map(), info = new Map(); // 뒤 → 앞 · 맨 앞 id → 지나간 길 · 뒷사람 id → { v, head, phase, push, ox, oz, key }
  const sparks = createSparks(o.scene); let puffT = 0, mine = [], hintT = -1e9, offT = 0, healT = 0;
  const my = () => o.myId(), get = (id) => (id === my() ? o.me.st : o.others.get('v:' + id));
  const has = (id) => { if (!id) return false; if (id === my()) return true; const f = o.others.get('v:' + id); return !!f && f.out && !f.fresh; };
  const chains = () => chainsOf(link, has), chainOf = (id) => chains().find((L) => L.includes(id)) || [id];
  const tell = (f) => o.send({ k: 'tr', f });
  function hold(f) { link.set(my(), f); tell(f); o.onChange?.(); }
  function free() { if (!link.delete(my())) return; info.delete(my()); tell(0); o.me.st.path = []; o.onChange?.(); }

  const slow = () => { const sk = o.me.sk; if (!onIce(o.me.st.x, o.me.st.z)) return; sk.v = sk.v.map((q) => q * SLOW.cut); sk.slow = SLOW.sec; sk.kick = (sk.kick || 0) + 1; };
  // 옆으로 튕겨 나감 (side = 어느 옆 · k = 얼마나)
  function toss(side, k) {
    const st = o.me.st, sk = o.me.sk, v = Math.hypot(...sk.v), [ax, az] = v > 0.5 ? [-sk.v[1] / v, sk.v[0] / v] : [Math.cos(st.head), -Math.sin(st.head)];
    sk.v = [sk.v[0] * FALL.keep + ax * side * k, sk.v[1] * FALL.keep + az * side * k]; sk.stun = FALL.stun; sk.kick = (sk.kick || 0) + 1; st.path = [];
  }
  // ❄️ 눈덩이 하나에 맞은 사람들 ids (겨눈 사람·가까운 사람 먼저). 모두의 화면에서 불림 → 느려짐은 맨 앞이, 끊김은 맞은 사람이 정해서 알림
  function struck(ids, p, by) {
    const L = chainOf(my()), hit = ids.find((i) => L.includes(i)); if (!hit) return; // 한 기차에 여럿이 맞아도 첫 사람 하나로
    if (L.length < 2) { slow(); return; }
    if (L.includes(by)) return; // 🤝 같은 기차끼리는 맞아도 그대로
    const tier = tierOf(p);
    if (!tier) { if (L[0] === my()) slow(); if (L[0] === my() || hit === my()) o.say('🐌 눈덩이에 맞아 기차가 잠깐 느려졌어요'); return; }
    if (hit !== my()) return;
    const m = { k: 'tr', f: 0, hit: tier, L, by, p: Math.round(p * 100) / 100 };
    o.send(m); broke(my(), m);
  }
  function broke(id, m) {
    const L = m.L, i = L.indexOf(id), me = L.indexOf(my()), { off, toss: out } = breakup(L.length, i, m.hit), was = mine;
    for (const k of off) if (k !== me && link.get(L[k]) === L[k - 1]) link.delete(L[k]); // 그사이 다른 기차에 붙었으면 그대로
    if (off.includes(me)) { free(); healT = 1; } // 놓았다고 나도 알림
    mine = chainOf(my());
    if (out.includes(me)) toss(me % 2 ? 1 : -1, (FALL.side + FALL.more * (m.p || 0)) * (mine[0] === my() && mine.length > 1 ? FALL.lead : 1));
    const n = o.name(id), what = ['', '✂️ 기차가 끊어졌어요', '💥 뒤쪽이 모두 떨어졌어요', '🌪️ 기차가 모두 해체됐어요'][i ? m.hit : m.hit > 1 ? 3 : 1];
    if (m.by === my()) o.say(`${n}님 명중! ${what}`);
    else if (me >= 0 && was.length > 1) o.say(`${what}!${mine.length < 2 ? '' : mine[0] === my() ? ` 이제 내가 운전해요 · ${mine.length}명` : ` ${o.name(mine[0])}님이 운전해요 · ${mine.length}명`}`);
    o.onChange?.();
  }

  function tick(dt, now) {
    const me = my(), st = o.me.st, sk = o.me.sk;
    if (healT > 0 && (healT -= dt) <= 0 && link.has(me)) tell(link.get(me)); // 끊기자마자 다시 붙었으면 한 번 더 알림 (두 소식이 엇갈려 온 화면도 같은 줄이 되게)
    let s = settle(me, link, has);
    if (s === null && link.has(me)) { const f = get(link.get(me)); if (onIce(f.x, f.z)) offT = 0; else if ((offT += dt) > 0.35) s = 0; } // 앞사람이 얼음 밖으로 (끝을 잠깐 스친 것은 봐줌)
    if (s === 0) free(); else if (s) hold(s);
    const live = new Set(), cs = chains();
    for (const L of cs) {
      const root = get(L[0]), isMe = L[0] === me, R = L[0];
      let T = trails.get(R);
      if (!T) trails.set(R, T = L.map((id) => { const f = get(id); return [f.x, f.z]; }));
      live.add(R);
      const dx = root.x - T[0][0], dz = root.z - T[0][1], d = Math.hypot(dx, dz);
      if (d > 3) for (const q of T) { q[0] += dx; q[1] += dz; } // 순간이동 → 줄째로
      else if (d > SEG) T.unshift([root.x, root.z]);
      const v = isMe ? (sk.on ? Math.hypot(...sk.v) : 0) : root.sk ? Math.hypot(...root.sk.v) : 0, phase = root.phase || 0, push = isMe ? sk.push : !!root.sk?.push;
      let len = 0, px = root.x, pz = root.z, n = 0; const need = (L.length - 1) * TRAIN_GAP;
      for (; n < T.length && len < need + 1; n++) { len += Math.hypot(px - T[n][0], pz - T[n][1]); [px, pz] = T[n]; }
      T.length = Math.min(T.length, n + 1);
      for (let i = 1; i < L.length; i++) {
        const id = L[i], f = get(id), key = R + i; let q = sample(T, root.x, root.z, i * TRAIN_GAP);
        if (q.short > 0.01) { // 길이 짧음(막 붙음) → 그 사람이 있던 자리까지 잇고, 그래도 모자라면 뒤로 조금
          const e = T.at(-1), ex = f.x - e[0], ez = f.z - e[1], el = Math.hypot(ex, ez);
          if (el > 0.05) T.push([f.x, f.z]);
          q = sample(T, root.x, root.z, i * TRAIN_GAP);
          if (q.short > 0.01) { const l = T.at(-1), bx = l[0] - q.hx * (q.short + 0.05), bz = l[1] - q.hz * (q.short + 0.05); if ((q.hx || q.hz) && onIce(bx, bz) && o.ok(bx, bz)) { T.push([bx, bz]); q = sample(T, root.x, root.z, i * TRAIN_GAP); } }
        }
        let p = info.get(id); if (!p) info.set(id, p = { ox: 0, oz: 0, key: '' });
        if (p.key !== key) { p.key = key; p.ox = f.x - q.x; p.oz = f.z - q.z; if (Math.hypot(p.ox, p.oz) > 9) p.ox = p.oz = 0; } // 막 붙음·차례 바뀜: 살살 제자리로
        const k = Math.exp(-dt * 5); p.ox *= k; p.oz *= k;
        const head = q.hx || q.hz ? Math.atan2(-q.hx, -q.hz) : id === me ? st.yaw : f.ty;
        Object.assign(p, { v, head, phase, push, root: R });
        if (id === me) {
          sk.on = true; sk.push = push; sk.v = [q.hx * v, q.hz * v]; // 손을 놓으면 이 빠르기로 미끄러져 나감
          st.x = q.x + p.ox; st.z = q.z + p.oz; st.head = head; st.phase = phase; st.moving = v > 0.15; st.path = [];
          const a = Math.atan2(Math.sin(head - st.yaw), Math.cos(head - st.yaw)); st.yaw += a * (1 - Math.exp(-dt * 9));
        } else { f.tx = q.x + p.ox; f.tz = q.z + p.oz; f.ox = f.oz = 0; f.ty = head; f.walk = f.sk = null; }
      }
      if (L.length > 1 && v > 1.2 && now > puffT && Math.hypot(root.x - st.x, root.z - st.z) < 40) { // 칙칙폭폭: 맨 앞 머리 위로 하얀 김
        puffT = now + 0.55 / (0.6 + v * 0.16); const y = LAKE_Y + 1.6;
        for (let i = 0; i < 5; i++) sparks.add(root.x + (Math.random() - 0.5) * 0.15, y, root.z + (Math.random() - 0.5) * 0.15, (Math.random() - 0.5) * 0.7, 0.9 + Math.random() * 0.8, (Math.random() - 0.5) * 0.7, 0xffffff, now, 0.8 + Math.random() * 0.4, 0.22 + Math.random() * 0.14, -0.4);
      }
    }
    for (const R of [...trails.keys()]) if (!live.has(R)) trails.delete(R);
    for (const id of [...info.keys()]) if (!cs.some((L) => L.indexOf(id) > 0)) info.delete(id);
    // 내 기차가 길어지거나 짧아지면 한 줄 알림
    const L = cs.find((q) => q.includes(me)) || [me];
    if (L.length !== mine.length && mine.length) {
      const add = L.filter((i) => !mine.includes(i)), gone = mine.filter((i) => !L.includes(i));
      if (add.length) { playTrain(); o.say(L[0] !== me && mine.length === 1 ? `🚂 ${L.length}명 기차! ${o.name(L[0])}님이 운전해요` : `🚂 ${o.name(add[0])}님이 붙었어요 · ${L.length}명 기차!`); }
      else if (gone.length && L.length > 1) o.say(`🚂 ${L.length}명 기차`);
    }
    mine = L;
    sparks.tick(now, o.height());
  }
  return {
    tick, free, struck, hold: (f) => { playUI('click'); hold(f); },
    get on() { return link.has(my()) && has(link.get(my())); }, // 내가 누구 뒤에 붙어 있음
    of: (key) => info.get(key.slice(2)) || null, mine: () => info.get(my()) || null, size: () => mine.length,
    // 얼음 위에서 가까운 친구 → 그 줄 맨 뒤 사람 id | 'off'(붙어 있음) | null
    near() {
      if (this.on) return 'off';
      const st = o.me.st; let best = null, bd = Infinity;
      for (const [k, f] of o.others) { if (!f.out || f.fresh || !onIce(f.x, f.z)) continue; const dx = f.x - st.x, dz = f.z - st.z, d = Math.hypot(dx, dz); if (d > REACH) continue; const w = d + 1.2 * (Math.sin(st.yaw) * dx + Math.cos(st.yaw) * dz) / (d || 1); if (w < bd) { bd = w; best = k.slice(2); } } // 보고 있는 쪽 친구 먼저
      if (!best) return null;
      const L = chainOf(best); return L.includes(my()) ? null : L.at(-1);
    },
    hint() { const t = performance.now(); if (t - hintT > 6000) { hintT = t; o.say(`🚂 맨 앞 ${o.name(mine[0])}님이 운전해요 · 손을 놓으면 혼자 탈 수 있어요`); } }, // 붙은 채 움직이려 할 때
    onMsg(id, m) {
      const good = (s) => typeof s === 'string' && s.length > 0 && s.length <= 64;
      if (Array.isArray(m.l)) { for (const e of m.l.slice(0, 40)) if (Array.isArray(e) && good(e[0]) && good(e[1]) && e[0] !== e[1] && e[0] !== my() && !link.has(e[0])) link.set(e[0], e[1]); }
      else if (m.f === 0 && [1, 2, 3].includes(m.hit)) { // 💥 눈에 맞아 끊김 (맞은 사람 id가 본 줄 L)
        if (Array.isArray(m.L) && m.L.length > 1 && m.L.length <= 40 && m.L.every(good) && new Set(m.L).size === m.L.length && m.L.includes(id)) broke(id, { ...m, p: Math.max(0, Math.min(1, Number(m.p) || 0)) });
        return;
      } else if (m.f === 0) link.delete(id); else if (good(m.f) && m.f !== id) link.set(id, m.f);
      o.onChange?.();
    },
    moved(id) { if (link.delete(id)) o.onChange?.(); }, // 스스로 움직인다는 소식 = 손을 놓음
    again() { if (link.has(my())) tell(link.get(my())); },
    joined() { link.clear(); info.clear(); },
    welcome() { const l = [...link].filter(([a, b]) => has(a) && has(b)).slice(0, 40); if (l.length) o.send({ k: 'tr', l }); },
    dispose() { sparks.dispose(); }, debug: { link, trails, info, chains },
  };
}
