// ⌨️ 광장 WASD 걷기 (docs/dev/plaza/basics.md 1-1, 12/12 사용자 확정: W = 캐릭터가 보는 앞쪽)
//   W 앞으로 · S 뒷걸음(앞을 본 채로) · A/D 왼쪽·오른쪽으로 돌기 (방향키도 같음). 클릭 걷기와 같이 씀.
//   보내는 양: 클릭 걷기와 같은 '구간'({from, to, t})을 보내고, 받는 쪽이 알아서 걸어가는 모습을 그린다.
//   → 누를 때·뗄 때·방향이 꽤 바뀔 때·앞 구간이 거의 끝날 때만 새로 보냄 (곧게 걸으면 1초에 1번쯤, 돌면서 걸어도 2번까지).
//   매 프레임 전송 없음 (plaza.md 0장 '선수 부담 0', Supabase 무료 한도).
import { WALK_SPEED, clipWalk, posAt } from '../plazaView.js';

const TURN = 2.4; // A/D로 도는 빠르기 (rad/s)
const AHEAD = 1.6; // 한 구간 = 앞으로 이 시간(초)만큼 걸어갈 길
const REFRESH = 0.6; // 남은 길이 이 시간(초)보다 짧아지면 다음 구간
const ANGLE = 0.12; // 걷는 방향이 이만큼(rad) 바뀌면 새 구간 (화면은 바로, 보내기는 아래 SEND_GAP)
const SEND_GAP = 500; // 돌면서 걸을 때 보내는 최소 간격(ms). 누르기·떼기·멈춤은 바로
const SLIDE = [0.6, -0.6, 1.2, -1.2]; // 앞이 막혔을 때 비스듬히 미끄러져 볼 각도 (벽을 따라 걷기)

const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };

// ctx: { pz, view, myId, myFig, sendInfo, canMove(), start(), bubbleClip(from, to), bubbleLeave(), speed() }
//   speed() = 걷는 빠르기 배수(0.3~1, 몇 단계로 끊어서) — ❄️ 눈덩이 모으는 동안 느려짐 (snowball.md 2-1). 바뀌면 새 구간에 v로 실어 바로 보냄
export function initKeys(ctx) {
  const { pz, view } = ctx;
  const down = new Set(); // 'f' 'b' 'l' 'r'
  const kb = { h: null, w: null, moving: false, bk: false, sentT: 0, lastT: 0, leaveT: 0 };

  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };
  addEventListener('keydown', (e) => {
    const k = KEYS[e.code];
    if (!k || e.ctrlKey || e.metaKey || e.altKey || typing(e) || !ctx.canMove()) return;
    if (e.code.startsWith('Arrow')) e.preventDefault(); // 방향키로 화면이 밀리지 않게
    down.add(k);
  });
  addEventListener('keyup', (e) => { const k = KEYS[e.code]; if (k) down.delete(k); });
  const clear = () => down.clear();
  addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });

  // 앞으로 갈 수 있는 끝점 (건물·탁구대 앞에서 멈춤, 막히면 벽 따라 비스듬히)
  function aim(from, yaw, v) {
    const L = WALK_SPEED * v * AHEAD;
    const go = (a) => { const to = clipWalk(from, [from[0] - Math.sin(a) * L, from[1] - Math.cos(a) * L]); return [to, Math.hypot(to[0] - from[0], to[1] - from[1])]; };
    let [to, d] = go(yaw);
    if (d < 0.4) for (const s of SLIDE) { const [t2, d2] = go(yaw + s); if (d2 * Math.cos(s) > Math.max(0.3, d)) { to = t2; d = d2 * Math.cos(s); break; } }
    return to;
  }
  function setW(w, force, nowMs) {
    pz.myW = w; kb.w = w;
    view.put(ctx.myFig());
    if (force || nowMs - kb.sentT > SEND_GAP) { kb.sentT = nowMs; ctx.sendInfo(); }
  }
  function stop(nowMs) {
    if (!kb.moving) return;
    kb.moving = false;
    if (pz.myW !== kb.w) return; // 그사이 클릭으로 다른 데 가는 중
    const p = posAt(pz.myW, nowMs);
    setW({ from: p, to: p, t: nowMs }, true, nowMs);
  }

  // 매 프레임 (plazaFrame)
  function frame(nowMs) {
    const dt = Math.min(0.1, (nowMs - (kb.lastT || nowMs)) / 1000);
    kb.lastT = nowMs;
    if (!ctx.canMove()) { down.clear(); stop(nowMs); return; }
    const fwd = (down.has('f') ? 1 : 0) - (down.has('b') ? 1 : 0);
    const turn = (down.has('r') ? 1 : 0) - (down.has('l') ? 1 : 0);
    if (!fwd && !turn) { stop(nowMs); return; }
    const fp = view.isFirstPerson();
    // 보는 방향: 1인칭은 카메라, 3인칭은 내 캐릭터 (클릭 걷기 등 다른 걸로 움직였으면 다시 읽음)
    if (fp) {
      if (turn) view.cam.yaw -= turn * TURN * dt;
      kb.h = view.cam.yaw;
    } else {
      if (kb.h == null || (pz.myW !== kb.w && pz.face !== kb.h)) kb.h = view.yawOf(ctx.myId) ?? 0;
      if (turn) kb.h -= turn * TURN * dt;
    }
    if (!fwd) { // 제자리에서 돌기
      stop(nowMs);
      if (!fp && !pz.seat) { pz.face = kb.h; view.put(ctx.myFig()); }
      return;
    }
    if (!kb.moving) ctx.start(); // 탁구대 자리·관중석에서 일어나기 등 (클릭 걷기와 같은 준비)
    if (!fp) { view.cam.manual = false; pz.face = null; }
    const bk = fwd < 0, yaw = kb.h + (bk ? Math.PI : 0);
    const v = ctx.speed?.() ?? 1;
    const from = posAt(pz.myW, nowMs);
    const w = pz.myW, dx = w.to[0] - w.from[0], dz = w.to[1] - w.from[1];
    const left = Math.hypot(w.to[0] - from[0], w.to[1] - from[1]);
    let dd = Math.atan2(-dx, -dz) - yaw; dd = Math.atan2(Math.sin(dd), Math.cos(dd));
    const fresh = !kb.moving || pz.myW !== kb.w || bk !== kb.bk;
    const vChanged = (w.v || 1) !== v; // 빠르기 단계가 바뀜 → 다른 사람 화면도 같은 빠르기로 그리게 바로 보냄
    if (!fresh && !vChanged && left > WALK_SPEED * v * REFRESH && Math.abs(dd) < ANGLE) return; // 지금 구간 그대로 걸음
    let to = aim(from, yaw, v);
    // 경기장 거품 안: 벽까지만, 벽에 닿아서도 계속 누르면 광장으로 나감
    const clip = ctx.bubbleClip(from, to);
    to = clip.to;
    if (clip.exit && Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.3 && nowMs - kb.leaveT > 1500) { kb.leaveT = nowMs; ctx.bubbleLeave(); }
    const changed = fresh || vChanged || Math.abs(dd) > 0.5; // 걷기 시작·방향 크게 바뀜·빠르기 바뀜은 바로 보냄
    kb.moving = true; kb.bk = bk;
    setW({ from: [from[0], from[1]], to: [to[0], to[1]], t: nowMs, ...(bk ? { bk: 1 } : {}), ...(v < 1 ? { v } : {}) }, changed, nowMs);
  }
  return { frame, get moving() { return kb.moving; } };
}
