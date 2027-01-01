// ⌨️ 광장 WASD 걷기 (docs/dev/plaza/basics.md 1-1, 12/13 사용자 확정: **화면 기준** — 요즘 3D 게임 방식)
//   마우스로 돌린 화면이 보는 쪽 = W 앞 · A/D = 화면 왼쪽·오른쪽으로 걸어감 · S = 화면 쪽(뒤)으로 돌아서 걸어옴 · 대각선(W+D)도.
//   몸은 걸어가는 쪽으로 돌고, 화면은 키보드로 걷는 동안 저절로 따라 돌지 않음(방향은 마우스 몫). 1인칭도 같음(A/D = 옆걸음). 방향키도 같음.
//   (12/12 처음엔 W = 캐릭터가 보는 앞·A/D = 몸 돌리기였는데, 몸과 화면이 같이 돌아서 몸이 안 도는 것처럼 보여 헷갈림 → 12/13 바꿈)
//   보내는 양: 클릭 걷기와 같은 '구간'({from, to, t})을 보내고, 받는 쪽이 알아서 걸어가는 모습을 그린다.
//   → 친구 화면의 내 자리(마지막으로 보낸 구간)가 진짜 자리와 어긋날 때만 새로 보냄 (12/23, 아래 share):
//     곧게 걸으면 3~4초에 1번 · 돌면서 걸으면 1초에 3번쯤 · 벽에 막혀 제자리면 0번 (예전엔 벽 앞에서 누르고만 있어도 1초에 2번).
//   매 프레임 전송 없음 (plaza.md 0장 '선수 부담 0', Supabase 무료 한도).
import { WALK_SPEED, clipWalk, posAt } from '../plazaView.js';

const AHEAD = 1.6; // 한 구간 = 앞으로 이 시간(초)만큼 걸어갈 길
const REFRESH = 0.6; // 남은 길이 이 시간(초)보다 짧아지면 다음 구간
const ANGLE = 0.12; // 걷는 방향이 이만큼(rad) 바뀌면 새 구간 (화면은 바로, 보내기는 아래 SEND_GAP)
const FAR = 4; // 보내는 구간은 앞으로 이 시간(초)만큼 길게 (떼면 바로 멈춤을 보내므로 더 걸어가지 않음)
const OFF = 0.35; // 친구 화면과 이만큼(m) 어긋나면 새로 보냄 (받는 쪽이 살살 맞춰서 티 안 남)
const SEND_GAP = 250; // 걷는 동안 보내는 최소 간격(ms). 누르기·떼기는 바로
const TRAIL = 200; // 벽을 따라 비비며 갈 때: 지난 이 시간(ms) 동안 실제로 간 방향·빠르기로 알림
const SLIDE = [0.6, -0.6, 1.2, -1.2]; // 앞이 막혔을 때 비스듬히 미끄러져 볼 각도 (벽을 따라 걷기)

const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };

const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// ctx: { pz, view, myId, myFig, sendInfo, canMove(), start(), bubbleClip(from, to), bubbleLeave(), speed() }
//   speed() = 걷는 빠르기 배수(0.15~1, 몇 단계로 끊어서 · 🏃 달리기 1.3) — ❄️ 눈덩이 모으는 동안 느려짐 (snowball.md 2-1). 바뀌면 새 구간에 v로 실어 바로 보냄
export function initKeys(ctx) {
  const { pz, view } = ctx;
  const down = new Set(); // 'f' 'b' 'l' 'r'
  const kb = { w: null, moving: false, out: null, outT: 0, slidT: -9e9, trail: [], leaveT: 0 }; // out = 친구들에게 보낸(보낼) 구간 · slidT = 마지막으로 벽을 따라 비스듬히 간 때

  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };
  addEventListener('keydown', (e) => {
    const k = KEYS[e.code];
    if (!k || e.ctrlKey || e.metaKey || e.altKey || typing(e) || !ctx.canMove()) return;
    if (e.code.startsWith('Arrow')) e.preventDefault(); // 방향키로 화면이 밀리지 않게
    down.add(k);
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) down.delete(k); });
  // 🏃 Shift 누르는 동안 달리기 (클릭 걷기도). 빠르기는 plaza.js walkMul이 정함. 글을 쓰는 중의 Shift는 아님
  let shift = false;
  for (const ev of ['keydown', 'keyup']) addEventListener(ev, (e) => { shift = e.shiftKey && !typing(e); });
  const clear = () => { down.clear(); shift = false; };
  addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { clear(); stop(Date.now()); } }); // 탭을 가리면 화면이 쉬므로 멈춤을 바로 알림

  // 앞으로 갈 수 있는 끝점 (건물·탁구대 앞에서 멈춤, 막히면 벽 따라 비스듬히)
  function aim(from, yaw, v) {
    const L = WALK_SPEED * v * AHEAD;
    const go = (a) => { const to = clipWalk(from, [from[0] - Math.sin(a) * L, from[1] - Math.cos(a) * L]); return [to, Math.hypot(to[0] - from[0], to[1] - from[1])]; };
    let [to, d] = go(yaw);
    if (d < 0.4) for (const s of SLIDE) { const [t2, d2] = go(yaw + s); if (d2 * Math.cos(s) > Math.max(0.3, d)) { to = t2; d = d2 * Math.cos(s); break; } }
    return to;
  }
  function setW(w) {
    pz.myW = w; kb.w = w;
    view.put(ctx.myFig());
  }
  // 친구 화면에 알리기: 마지막으로 보낸 구간대로 걸으면 지금 자리와 맞나 보고, 어긋날 때만 새 구간을 보냄. now = 바로(누르기·빠르기 바뀜)
  function share(me, nowMs, now) {
    const v = kb.w.v || 1, T = kb.trail;
    T.push([nowMs, me[0], me[1]]);
    while (T.length > 2 && nowMs - T[0][0] > TRAIL) T.shift();
    if (!now && nowMs - kb.outT < SEND_GAP) return;
    const o = kb.out, his = posAt(o, nowMs), rest = gap(o.to, his); // 친구 화면의 내 자리 · 거기서 남은 길
    const fits = gap(his, me) < OFF;
    if (!now && fits && rest > WALK_SPEED * (o.v || 1) * REFRESH) return;
    // 앞으로 갈 길: 보통은 지금 구간 쪽 · 벽을 따라 비비는 중이면 실제로 간 쪽·빠르기
    let dx = kb.w.to[0] - me[0], dz = kb.w.to[1] - me[1], d = Math.hypot(dx, dz), k = v;
    if (!now && nowMs - kb.slidT < TRAIL && nowMs - T[0][0] > 150) {
      dx = me[0] - T[0][1]; dz = me[1] - T[0][2]; d = Math.hypot(dx, dz);
      k = Math.min(v, d / ((nowMs - T[0][0]) / 1000) / WALK_SPEED);
    }
    let to = me;
    if (d > 0.03 && k >= 0.1) {
      const L = WALK_SPEED * k * FAR;
      to = ctx.bubbleClip(me, clipWalk(me, [me[0] + (dx / d) * L, me[1] + (dz / d) * L])).to;
    }
    if (!now && fits && gap(to, me) <= rest + 0.3) return; // 거기가 길 끝(벽 앞) → 그대로
    if (now && gap(his, me) < 0.02 && rest < 0.02 && gap(to, me) < 0.05) return; // 벽 앞에 서서 누르기만 함
    k = Math.round(k * 100) / 100;
    kb.out = { from: [me[0], me[1]], to: [to[0], to[1]], t: nowMs, ...(k !== 1 ? { v: Math.max(0.1, k) } : {}) };
    kb.outT = nowMs;
    ctx.sendInfo();
  }
  function stop(nowMs) {
    if (!kb.moving) return;
    kb.moving = false;
    const o = kb.out; kb.out = null; kb.trail.length = 0;
    if (pz.myW !== kb.w) return; // 그사이 클릭으로 다른 데 가는 중
    const p = posAt(pz.myW, nowMs);
    if (gap(o.to, p) < 0.02 && gap(posAt(o, nowMs), p) < 0.02) { setW(o); return; } // 친구들도 이미 거기 멈춘 것으로 앎(벽 앞) → 안 보냄
    setW({ from: p, to: p, t: nowMs });
    ctx.sendInfo();
  }

  // 매 프레임 (plazaFrame)
  function frame(nowMs) {
    if (!ctx.canMove()) { down.clear(); stop(nowMs); return; }
    const fwd = (down.has('f') ? 1 : 0) - (down.has('b') ? 1 : 0);
    const side = (down.has('r') ? 1 : 0) - (down.has('l') ? 1 : 0);
    if (!fwd && !side) { stop(nowMs); return; }
    if (!kb.moving) ctx.start(); // 탁구대 자리·관중석에서 일어나기 등 (클릭 걷기와 같은 준비)
    // 화면이 보는 방향 기준 (yaw 0 = -z 앞 · +π/2 = 왼쪽). 화면은 저절로 내 뒤로 따라오지 않게(따라오면 A/D로 빙글빙글 돎)
    view.cam.manual = true; pz.face = null;
    const yaw = view.cam.yaw + Math.atan2(-side, fwd);
    const v = ctx.speed?.() ?? 1;
    const from = posAt(pz.myW, nowMs);
    const w = pz.myW, dx = w.to[0] - w.from[0], dz = w.to[1] - w.from[1];
    const left = Math.hypot(w.to[0] - from[0], w.to[1] - from[1]);
    let dd = Math.atan2(-dx, -dz) - yaw; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
    const fresh = !kb.moving || pz.myW !== kb.w;
    const vChanged = (w.v || 1) !== v; // 빠르기 단계가 바뀜 → 다른 사람 화면도 같은 빠르기로 그리게 바로 보냄
    if (!fresh && !vChanged && left > WALK_SPEED * v * REFRESH && Math.abs(dd) < ANGLE) { share(from, nowMs); return; } // 지금 구간 그대로 걸음
    let to = aim(from, yaw, v);
    // 경기장 거품 안: 벽까지만, 벽에 닿아서도 계속 누르면 광장으로 나감
    const clip = ctx.bubbleClip(from, to);
    to = clip.to;
    if (clip.exit && Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.3 && nowMs - kb.leaveT > 1500) { kb.leaveT = nowMs; ctx.bubbleLeave(); }
    kb.moving = true;
    if (fresh) { kb.trail.length = 0; kb.slidT = -9e9; kb.out = { from: w.from, to: w.to, t: w.t, ...(w.v ? { v: w.v } : {}) }; } // 누르기 전까지 친구들이 알던 구간
    setW({ from: [from[0], from[1]], to: [to[0], to[1]], t: nowMs, ...(v !== 1 ? { v } : {}) });
    if (gap(from, to) > 0.05 && Math.abs(Math.sin((Math.atan2(from[0] - to[0], from[1] - to[1]) - yaw) / 2)) > 0.1) kb.slidT = nowMs; // 누르는 쪽이 아니라 비스듬히
    share(from, nowMs, fresh || vChanged);
  }
  return { frame, get shift() { return shift; }, get moving() { return kb.moving; },
    outW: () => (kb.moving && kb.out && pz.myW === kb.w ? kb.out : pz.myW) }; // 친구들에게 보낼 걷기 (plaza.js myState) — 키보드로 걷는 동안은 share가 정한 구간
}
