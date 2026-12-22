// ⌨️ 광장 WASD 걷기 (docs/dev/plaza/basics.md 1-1, 12/13 사용자 확정: **화면 기준** — 요즘 3D 게임 방식)
//   마우스로 돌린 화면이 보는 쪽 = W 앞 · A/D = 화면 왼쪽·오른쪽으로 걸어감 · S = 화면 쪽(뒤)으로 돌아서 걸어옴 · 대각선(W+D)도.
//   몸은 걸어가는 쪽으로 돌고, 화면은 키보드로 걷는 동안 저절로 따라 돌지 않음(방향은 마우스 몫). 1인칭도 같음(A/D = 옆걸음). 방향키도 같음.
//   (12/12 처음엔 W = 캐릭터가 보는 앞·A/D = 몸 돌리기였는데, 몸과 화면이 같이 돌아서 몸이 안 도는 것처럼 보여 헷갈림 → 12/13 바꿈)
//   보내는 양: 클릭 걷기와 같은 '구간'({from, to, t})을 보내고, 받는 쪽이 알아서 걸어가는 모습을 그린다.
//   → 누를 때·뗄 때·방향이 꽤 바뀔 때·앞 구간이 거의 끝날 때만 새로 보냄 (곧게 걸으면 1초에 1번쯤, 돌면서 걸어도 2번까지).
//   매 프레임 전송 없음 (plaza.md 0장 '선수 부담 0', Supabase 무료 한도).
import { WALK_SPEED, clipWalk, posAt } from '../plazaView.js';

const AHEAD = 1.6; // 한 구간 = 앞으로 이 시간(초)만큼 걸어갈 길
const REFRESH = 0.6; // 남은 길이 이 시간(초)보다 짧아지면 다음 구간
const ANGLE = 0.12; // 걷는 방향이 이만큼(rad) 바뀌면 새 구간 (화면은 바로, 보내기는 아래 SEND_GAP)
const SHARP = 0.3, SHARP_GAP = 250; // 마지막으로 알린 방향에서 이만큼(rad) 넘게 꺾었으면 더 빨리 (친구 화면이 옛 방향으로 1m 넘게 가지 않게)
const SEND_GAP = 500; // 돌면서 걸을 때 보내는 최소 간격(ms). 누르기·떼기·멈춤은 바로
const SLIDE = [0.6, -0.6, 1.2, -1.2]; // 앞이 막혔을 때 비스듬히 미끄러져 볼 각도 (벽을 따라 걷기)

const KEYS = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r' };

// ctx: { pz, view, myId, myFig, sendInfo, canMove(), start(), bubbleClip(from, to), bubbleLeave(), speed() }
//   speed() = 걷는 빠르기 배수(0.15~1, 몇 단계로 끊어서) — ❄️ 눈덩이 모으는 동안 느려짐 (snowball.md 2-1). 바뀌면 새 구간에 v로 실어 바로 보냄
export function initKeys(ctx) {
  const { pz, view } = ctx;
  const down = new Set(); // 'f' 'b' 'l' 'r'
  const kb = { w: null, moving: false, sentT: 0, dirty: false, sentA: 0, lastT: 0, leaveT: 0 };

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
    kb.dirty = true;
    if (force) flush(nowMs, true);
  }
  // 아직 안 보낸 방향이 있으면 간격이 찼을 때 꼭 보냄 (12/22: 예전엔 간격 안에 꺾은 것은 빠져서 친구 화면이 옛 방향으로 가다 튐)
  function flush(nowMs, force) {
    if (!kb.dirty || pz.myW !== kb.w) return;
    const w = kb.w, a = Math.atan2(-(w.to[0] - w.from[0]), -(w.to[1] - w.from[1])), da = a - kb.sentA;
    if (!force && nowMs - kb.sentT < (Math.abs(Math.atan2(Math.sin(da), Math.cos(da))) > SHARP ? SHARP_GAP : SEND_GAP)) return;
    kb.dirty = false; kb.sentA = a; kb.sentT = nowMs; ctx.sendInfo();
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
    kb.lastT = nowMs;
    flush(nowMs);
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
    if (!fresh && !vChanged && left > WALK_SPEED * v * REFRESH && Math.abs(dd) < ANGLE) return; // 지금 구간 그대로 걸음
    let to = aim(from, yaw, v);
    // 경기장 거품 안: 벽까지만, 벽에 닿아서도 계속 누르면 광장으로 나감
    const clip = ctx.bubbleClip(from, to);
    to = clip.to;
    if (clip.exit && Math.hypot(to[0] - from[0], to[1] - from[1]) < 0.3 && nowMs - kb.leaveT > 1500) { kb.leaveT = nowMs; ctx.bubbleLeave(); }
    const changed = fresh || vChanged || Math.abs(dd) > 0.5; // 걷기 시작·방향 크게 바뀜·빠르기 바뀜은 바로 보냄
    kb.moving = true;
    setW({ from: [from[0], from[1]], to: [to[0], to[1]], t: nowMs, ...(v < 1 ? { v } : {}) }, changed, nowMs);
    flush(nowMs);
  }
  return { frame, get moving() { return kb.moving; } };
}
