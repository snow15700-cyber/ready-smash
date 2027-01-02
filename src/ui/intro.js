import { playCountdown, playCrowd, playHit, playTable, playUI, setEcho } from '../audio.js';
import { equipped } from '../items.js';
import { G, HALF_L, R, TY, sideSign } from '../physics.js';
import { KIM_ID } from '../match.js';
import { CHAR_Z, PADDLE_OFFSET } from '../scene.js';
import { funLine } from './funLines.js';
import { crowd } from './cheer.js';
import { hud } from './hud.js';
import { account } from '../account.js';
import { BOOST, boostAt, breakBonusAt } from '../breaks.js';
import { ic } from '../icons.js';
import { TEAM_NAME, looks, myId, playerNames, room, roomTpill, streakOf } from './room.js';
import { holdPose } from './stage.js';
import { dressMatchChar } from '../motion/bend.js';
import { GREET, NOD_AT, greetCam, greetEnd, greetNod, greetPair } from '../motion/greet.js';
import { $, esc, game, lerp3, match, world } from './state.js';
import { smoothstep as ease } from '../util.js';
import { prepBusy } from '../matchPrep.js';

/* ───────── 경기 시작 전 연출 (약 10초, 1v1·2v2) ─────────
   ① 경기장(방장 배경)이 어둠 속에서 심장 소리 (1초) → ② VS 소개 5초: 상대 팀 → 우리 팀을 차례로 비추며
   각자 탁구채를 한 번 휘두르고 고개 인사 (그 탁구채 소리), 번쩍 하고 네트 옆에서 악수(motion/greet.js, match-show.md) + VS →
   ③ 3·2·1 카운트다운 (심장 소리가 빨라짐) → 정적 '준비하시고…' → '스매시!' + 함성.
   모든 PC가 'go'를 받은 순간부터 같은 시간표. 선수 모두가 오른쪽 아래 '건너뛰기'를 누르면
   정적(hush)으로 바로 넘어간다 (누른 사람 수는 초록 불). 방장은 연출이 끝나야 경기를 시작한다(match.start)
   🎒 모두 준비 끝 기다리기 (optimization.md 13번 4단계, 12/16 사용자 확정 최대 3초): 3·2·1 바로 앞에서 각자 준비물 가방(matchPrep.js)이
   비면 {k:'prep'} → 방장은 선수 모두가 끝내거나 3초가 지나면 {k:'cd'}를 보내고 3·2·1 · 참가자는 'cd'를 받으면 (못 받으면 4초 뒤 그냥).
   기다리는 동안 화면은 VS 그대로, 심장 소리 계속, 오른쪽 아래 '상대 준비 중…' */
const GATE_MAX = 3, GATE_GUEST_MAX = 4; // 기다리는 최대 시간 (초) — 참가자는 방장 신호가 늦게 올 수 있어 조금 더
export const INTRO = {
  vs: 1.0, p2: 2.7, p3: 4.4, cd: 6.0, hush: 9.0, smash: 9.6, len: 10.2, // 시간표 (초)
  beat: 0.85, beatFast: 0.5, // 심장 소리 간격 (카운트다운 중엔 빠르게)
  bounceH: 0.3, bounceZ: HALF_L - 0.12, // 첫 서브할 사람이 3·2·1마다 공을 탁구대에 '통' (손 높이 TY+bounceH, 탁구대 끝에서 조금 안쪽)
  // 카운트다운 카메라: 첫 서브하는 사람의 등 뒤·탁구채 쪽 어깨 너머 (1초 동안 옮겨 감)
  serveCam: { side: 0.9, back: 1.45, y: 1.65, lookY: TY + 0.05, lookZ: -0.7, move: 1.0 },
  swing: 0.2, gap: 0.22, far: 2.3, near: 1.85, y: 1.35, lookY: 1.0, fov: 45, wide: 5.2, wideY: 2.7, wideLook: 0.15,
};
export let intro = null;
// 경기 시작 물결 (plaza.md 19장 ⓑ, plazaBubble.js가 연결): 첫 1초 '어둠 속 심장 소리' 대신 광장 → 방장 경기장 물결(2초),
// 카메라는 광장 3인칭 자리에서 VS 소개 첫 자리로 날아감. 전체 길이(INTRO.len)는 그대로
export const introHooks = { waveStart: null, waveFrame: null, waveStop: null };

// spec: 관중(관전 6단계)이 보는 연출. 방(room)은 이미 경기 관전으로 넘겨줬으니 넘기기 전에 모아 둔 이름·꾸미기·칭호·연승을 쓴다
//   { names, looks, tpill(id), streak(id) }. 관중은 '나/상대' 대신 A팀/B팀, 건너뛰기 버튼 없음(선수들이 누른 건 보임)
export function startIntro(players, mySide, mode, spec = null) {
  const nm = spec ? spec.names : playerNames(), lk = spec ? spec.looks : looks();
  const tpOf = spec ? spec.tpill : roomTpill, stOf = spec ? spec.streak : streakOf;
  const seats = players.map((p) => ({ side: p.side, slot: p.slot || 0, id: p.id, name: nm[p.side][p.slot || 0], look: lk[p.side][p.slot || 0] }))
    .sort((a, b) => a.side - b.side || a.slot - b.slot);
  intro = { spec: !!spec, t0: performance.now() / 1000, mySide, mode, seats, seg: '', num: 0, beatAt: 0, skips: new Set(), swung: new Set(), fov: world.camera.fov,
    open: !!spec || !room, ready: new Set(), cdGot: performance.now() - gateEarly < 5000, holdAt: 0, holdBeat: 0, sentAt: -9, skipped: false }; // 관중은 안 기다림
  gateEarly = 0;
  $('vi-wait').classList.add('hidden');
  if (game) game.paused = true;
  intro.wave = !spec && room?.pt != null && !!introHooks.waveStart?.(room.pt);
  document.body.classList.add('intro');
  const card = (s) => {
    const st = stOf(s.id);
    const fire = st >= 2 ? `<div class="vi-streak">${ic('flame')}${st}연승 중</div>` : '';
    return `<div class="vi-card">${tpOf(s.id)}<div class="nm t${s.side}">${esc(s.name)}${s.id === myId ? '<small>나</small>' : ''}</div>${fire}</div>`;
  };
  const who = (side) => (spec ? '' : `${side === mySide ? (mode === '2v2' ? '우리 팀' : '나') : (mode === '2v2' ? '상대 팀' : '상대')} · `);
  const team = (side) => `<div class="vi-team">${who(side)}${TEAM_NAME[side]}</div>`
    + seats.filter((s) => s.side === side).map(card).join('');
  $('vi-opp').innerHTML = team(1 - mySide);
  $('vi-us').innerHTML = team(mySide);
  $('vi-num').innerHTML = '';
  $('vi-stake').innerHTML = (spec ? specStakes(seats, stOf) : stakes(seats, mySide, mode)).map((x, i) => `<div class="vs-chip" style="animation-delay:${0.9 + i * 0.18}s">${x}</div>`).join('')
    + '<div id="vi-eyes" class="vs-chip hidden"></div>'; // 관전자 수 (관중 목록이 늦게 올 수 있어 매 프레임 확인)
  intro.eyes = 0;
  $('vs-intro').className = 'vs-intro';
  $('vi-skip-btn').classList.toggle('hidden', !!spec); // 관중은 건너뛰기 못 함 (선수 모두가 누르면 같이 넘어감)
  renderSkip();
}

// '이 판에 걸린 것' (내 쪽에서 본 것, PC마다 다름): 상대 전적 → 상대 연승 → 내 연승 → 쉬는 시간 코인. 최대 3개
// 상대 전적은 광장에서 미리 불러 둔 room.h2h (1v1, 둘 다 로그인), 연승은 streakOf (보여 주기만)
function stakes(seats, mySide, mode) {
  const out = [];
  const opps = seats.filter((s) => s.side !== mySide);
  const oppM = mode === '1v1' && room ? room.members.find((m) => m.id === opps[0]?.id) : null;
  const h = account.loggedIn && oppM?.pid ? room.h2h[oppM.pid] : null;
  if (h) {
    const rec = `상대 전적 ${h.wins}승 ${h.losses}패`;
    if (h.wins + h.losses === 0) out.push(`${ic('swords')}<b>첫 대결!</b>`);
    else if (h.losses > h.wins) out.push(`${ic('swords')}<b>복수전!</b> ${rec}`);
    else if (h.wins > h.losses) out.push(`${ic('trophy')}${rec} · <b>우세 지키기</b>`);
    else out.push(`${ic('swords')}${rec} · <b>이번 판이 승부처</b>`);
  }
  const oppSt = Math.max(0, ...opps.map((s) => streakOf(s.id)));
  if (oppSt >= 2) out.push(`${ic('flame')}<b>연승 저지 찬스!</b> ${mode === '2v2' ? '상대 팀' : '상대'} ${oppSt}연승 중`);
  const mine = streakOf(myId);
  if (mine >= 2) out.push(`${ic('flame')}이기면 <b>${mine + 1}연승</b>`);
  if (account.loggedIn && boostAt()) out.push(`${ic('gift')}이번 주 · <b>코인 +${BOOST.pct}%</b>`);
  else if (account.loggedIn && breakBonusAt()) out.push(`${ic('coffee')}쉬는 시간 · <b>코인 +50%</b>`);
  return out.slice(0, 3);
}

// 관중이 보는 '이 판에 걸린 것': 연승 중인 선수만 (2연승부터, 최대 2개)
function specStakes(seats, stOf) {
  return seats.map((s) => ({ s, st: stOf(s.id) })).filter((x) => x.st >= 2).sort((a, b) => b.st - a.st).slice(0, 2)
    .map(({ s, st }) => `${ic('flame')}<b>${esc(s.name)}</b> ${st}연승 중`);
}

// 건너뛰기: 선수 모두가 누르면 모든 PC가 각자 정적(hush)으로 넘어간다
function renderSkip() {
  if (!intro) return;
  const n = intro.seats.filter((s) => s.id !== KIM_ID).length, k = intro.skips.size, mine = intro.skips.has(myId); // 김제빵은 건너뛰기를 안 누름
  const btn = $('vi-skip-btn');
  btn.disabled = mine;
  btn.innerHTML = mine ? '다른 사람 기다리는 중' : '건너뛰기 <span class="ar">▶▶</span>';
  $('vi-skip-dots').innerHTML = Array.from({ length: n }, (_, i) => `<i class="${i < k ? 'on' : ''}"></i>`).join('');
}
export function addSkip(id) {
  if (!intro || intro.skips.has(id) || !intro.seats.some((s) => s.id === id && s.id !== KIM_ID)) return;
  intro.skips.add(id);
  renderSkip();
  if (intro.skips.size >= intro.seats.filter((s) => s.id !== KIM_ID).length) intro.skipNow = true; // 다음 프레임에 정적으로 (그 프레임 시각 기준)
}
$('vi-skip-btn').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!intro || intro.spec || intro.skips.has(myId)) return;
  playUI('click');
  if (room) room.link.send({ k: 'skip', from: myId });
  addSkip(myId);
});
$('vi-skip').addEventListener('pointerdown', (e) => e.stopPropagation());

// ───── 🎒 모두 준비 끝 기다리기 ─────
let gateEarly = 0; // 연출을 시작하기 전에 방장 'cd'가 먼저 옴 (소식 순서가 바뀜) — 그 시각
// 방장: 선수 한 명이 준비 끝 · 참가자: 방장이 3·2·1 시작 (room.js onRoomMsg)
export function gotPrep(id) { if (intro && !intro.spec) intro.ready.add(id); }
export function gotCd() { if (intro) intro.cdGot = true; else gateEarly = performance.now(); }
const GATE_T = INTRO.cd - 0.01; // 3·2·1 숫자가 나오기 바로 앞
// 매 프레임 (introFrame 처음): 내 준비가 끝났으면 알리고, 3·2·1 앞에서 모두 끝날 때까지(최대 3초) 시간표를 멈춤
function gate(now) {
  if (intro.open) return;
  const host = room.host;
  if (!prepBusy()) {
    if (host) intro.ready.add(myId);
    else if (now - intro.sentAt > 1) { intro.sentAt = now; room.link.send({ k: 'prep', from: myId, to: room.hostM?.id }); } // 1초마다 다시 (방장이 못 받았을 때)
  }
  if (now - intro.t0 < GATE_T) return;
  if (!intro.holdAt) intro.holdAt = now;
  const held = now - intro.holdAt;
  const all = intro.seats.every((s) => s.id === KIM_ID || intro.ready.has(s.id));
  if (host ? all || held >= GATE_MAX : intro.cdGot || held >= GATE_GUEST_MAX) {
    intro.open = true;
    if (host) room.link.send({ k: 'cd', from: myId });
    intro.t0 = now - (intro.skipped ? INTRO.hush : GATE_T); // 멈춘 동안만큼 미룸 (모두 건너뛰기를 눌렀으면 정적으로)
    $('vi-wait').classList.add('hidden');
    return;
  }
  intro.t0 = now - GATE_T; // 그대로 멈춤
  const w = $('vi-wait');
  if (held >= 0.3 && w.classList.contains('hidden')) { $('vi-fun').textContent = funLine('vs'); w.classList.remove('hidden'); } // 잠깐이면 안 보임
  if (now >= intro.holdBeat) { playUI('heart'); intro.holdBeat = now + INTRO.beat; } // 심장 소리는 계속
}

// 지금 시각의 구간 이름 (vs-intro에 붙는 class)
function segOf(t) {
  const I = INTRO;
  if (t < I.vs) return 'dim';
  if (t < I.p2) return 'p1';
  if (t < I.p3) return 'p2';
  if (t < I.cd) return 'p3';
  if (t < I.hush) return 'p3 cd';
  if (t < I.smash) return 'p3 cd hush';
  return 'p3 cd hush go';
}

// 연출 중이면 true (그동안 game.update 대신 연출 화면을 그린다)
export function introFrame(now) {
  const I = INTRO;
  if (intro.skipNow) {
    intro.skipNow = false;
    if (!intro.open) { intro.skipped = true; if (now - intro.t0 < GATE_T) intro.t0 = now - GATE_T; } // 🎒 준비 기다리기를 거친 뒤 정적으로
    else if (now - intro.t0 < I.hush) intro.t0 = now - I.hush;
  }
  gate(now);
  const t = now - intro.t0;
  if (t >= I.len) { endIntro(); return false; }
  const el = $('vs-intro');
  const seg = segOf(t);
  if (seg !== intro.seg) {
    intro.seg = seg;
    const flash = seg === 'p2' || seg === 'p3' || seg === 'p3 cd' || seg.endsWith('go');
    intro.fb = !intro.fb; // 번쩍이 연달아 와도 다시 움직이게 이름을 번갈아 씀
    el.className = `vs-intro ${seg}${flash ? ` flash${intro.fb ? ' fb' : ''}` : ''}`;
    if (seg === 'p3') playUI('rare');
    if (seg === 'p3 cd') world.crowd.roar(now); // 관중석이 있으면 다 같이 들썩
    if (seg.endsWith('go')) { playUI('smash'); playCrowd('roar', 1, null, 8, false); world.crowd.roar(now); }
  }
  const eyes = crowd?.list.length || 0;
  if (eyes !== intro.eyes) {
    intro.eyes = eyes;
    const el = $('vi-eyes');
    el.classList.toggle('hidden', !eyes);
    el.innerHTML = `${ic('eye')}<span><b>${eyes}명</b>이 지켜보는 중</span>`;
  }
  // 카운트다운 숫자 (바뀔 때마다 새로 만들어 쾅 하고 커지는 움직임을 다시)
  const num = seg === 'p3 cd' ? 3 - Math.floor(t - I.cd) : 0;
  if (num !== intro.num) {
    intro.num = num;
    $('vi-num').innerHTML = num ? `<span>${num}</span>` : '';
    if (num) playCountdown('beep'); // 🔀 빠른 매치와 같은 레이싱 '삐' (12/8 사용자 요청 — GO 자리는 '스매시!' 그대로)
  }
  // 심장 소리: 정적이 오기 전까지, 카운트다운 중엔 빠르게
  if (t < I.hush && t >= intro.beatAt) {
    playUI('heart');
    intro.beatAt = t + (t >= I.cd ? I.beatFast : I.beat);
  }

  // ① 어두운 막 아래로 상대 팀을 비추기 시작하는 자리 (VS 소개 첫 장면 그대로)
  const ph = t < I.p2 ? 1 : t < I.p3 ? 2 : 3;
  world.setFocus(0);
  setEcho(0);
  world.setBall([0, -1, 0], false);
  world.ring.visible = false;
  world.aim.visible = false;

  // 선수: 실제 경기 자리에 서서 탁구채를 몸 옆에 들고, 자기 팀이 소개될 때 한 번 휘두른다
  const used = new Set();
  const shaking = t >= I.p3 && t < I.cd, u = t - I.p3 + (shaking && intro.holdAt && !intro.open ? now - intro.holdAt : 0); // 🤝 악수 (상대 준비를 기다리는 동안은 잡은 채로)
  intro.seats.forEach((s, i) => {
    const c = world.team[s.side][s.slot];
    used.add(c);
    const m = sideSign(s.side);
    const x = intro.mode === '2v2' ? (s.slot === 0 ? -0.45 : 0.45) * m : 0; // 1번이 (그 팀이 보기에) 왼쪽
    c.group.visible = true;
    c.setOpacity(1, 1);
    c.setTag(null);
    c.setHold(true);
    c.group.position.set(x, 0, m * CHAR_Z);
    c.group.rotation.y = s.side === 0 ? 0 : Math.PI;
    c.body.position.set(0, Math.sin(now * 2.6 + i) * 0.008, 0);
    if (!c.rig) dressMatchChar(c);
    c.arm.rotation.order = 'XYZ';
    greetEnd(c);
    if (shaking) return;
    const at = (s.side === intro.mySide ? I.p2 : I.vs) + I.swing + I.gap * s.slot;
    if (t >= at && !intro.swung.has(i)) {
      intro.swung.add(i);
      if (t < at + 0.5) { // 건너뛰어서 지나간 스윙은 하지 않음
        c.stSwing = now;
        c.stBlock = false;
        playHit('perfect', null, null, equipped(s.look, 'paddle').sound || null);
      }
    }
    holdPose(c, now, i);
    if (t < I.p3) greetNod(c, t - at - NOD_AT);
  });
  const sx = intro.mySide === 0 ? 1 : -1; // 카메라 쪽 = 우리 팀이 왼쪽에 보이는 쪽
  if (shaking) for (const slot of intro.mode === '2v2' ? [0, 1] : [0]) greetPair(world.team[0][slot], world.team[1][slot], u, { x: sx * GREET.x * (slot ? -1 : 1) }); // 2대2는 탁구대 양옆에서 한 쌍씩
  for (const side of world.team) for (const c of side) if (!used.has(c)) c.group.visible = false;
  serveRoutine(t, now);

  const tall = world.camera.aspect < 0.8; // 📱 세워 든 휴대폰: 옆에서 찍으면 두 사람이 화면 밖 → 악수는 물러나서, 그 뒤는 우리 쪽 뒤에서 비스듬히
  // 카메라: 1) 상대 팀 앞에서 천천히 다가가기 2) 우리 팀 3) 옆에서 크게 (우리 팀이 왼쪽)
  let pos, look;
  if (ph < 3) {
    const side = ph === 1 ? 1 - intro.mySide : intro.mySide;
    const k = ease(Math.max(0, ph === 1 ? (t - I.vs) / (I.p2 - I.vs) : (t - I.p2) / (I.p3 - I.p2)));
    const m = sideSign(side);
    const d = I.far + (I.near - I.far) * k;
    pos = [(0.3 - 0.6 * k) * m, I.y, m * (CHAR_Z - d)];
    look = [0, I.lookY, m * CHAR_Z];
  } else if (shaking) {
    ({ pos, look } = greetCam(u, sx, intro.mode === '2v2'));
    if (tall) pos = lerp3(look, pos, 1.45);
  } else {
    const k = ease(Math.min(1, (t - I.p3) / (I.smash - I.p3))); // 카운트다운 내내 천천히 다가감
    pos = [sx * (I.wide - 0.5 * k), I.wideY - 0.2 * k, 0];
    look = [0, I.wideLook, 0];
    if (tall) { const m = sideSign(intro.mySide); pos = [sx * (1.5 - 0.2 * k), 2.3 - 0.2 * k, m * (CHAR_Z + 2.4 - 0.3 * k)]; look = [0, 0.85, -m * 0.4]; }
    // 카운트다운: 첫 서브하는 사람(A팀 1번) 어깨 너머로 옮겨 가서 공 튀기기를 가까이
    const kc = ease(Math.min(1, Math.max(0, (t - I.cd) / I.serveCam.move)));
    if (kc > 0) {
      const C = I.serveCam, m = sideSign(0), x0 = world.team[0][0].group.position.x;
      pos = lerp3(pos, [x0 + C.side * m, C.y, m * (CHAR_Z + C.back)], kc);
      look = lerp3(look, [x0 * 0.5, C.lookY, m * C.lookZ], kc);
    }
  }
  let fov = tall && shaking ? 58 : I.fov;
  // 경기 시작 물결: 광장 카메라 자리 → VS 소개 첫 자리 (살짝 위로 떠오르며)
  const wc = intro.wave ? introHooks.waveFrame?.(t, now) : null;
  if (wc) {
    const k = ease(Math.min(1, t / I.vs));
    pos = lerp3(wc.pos, pos, k);
    pos[1] += Math.sin(Math.PI * k) * 0.9;
    look = lerp3(wc.look, look, k);
    fov = wc.fov + (I.fov - wc.fov) * k;
  }
  world.camera.fov = fov;
  world.camera.updateProjectionMatrix();
  world.camera.position.set(...pos);
  world.camera.lookAt(...look);
  return true;
}

// 첫 서브할 사람(항상 A팀 1번, match.js의 server 0·turn 0)이 3·2·1 숫자마다 공을 탁구대에 한 번씩 튀긴다.
// 숫자가 바뀌는 순간에 '통'이 나도록: 손에서 떨어지기 시작 → 숫자 순간 탁구대 → 다시 손. 보기만 (판정과 무관)
function serveRoutine(t, now) {
  const I = INTRO;
  const s = intro.seats.find((x) => x.side === 0 && x.slot === 0);
  const fall = Math.sqrt((2 * (I.bounceH - R)) / G); // 손 → 탁구대 걸리는 시간
  if (!s || t < I.cd || t >= I.hush) return; // 그 전은 네트 옆에서 악수 중
  const c = world.team[0][0];
  const m = sideSign(0);
  const x = c.group.position.x + PADDLE_OFFSET.right * m * 0.5;
  const hit = Math.min(2, Math.max(0, Math.round(t - I.cd))); // 가장 가까운 '통' (0=3, 1=2, 2=1)
  const d = t - (I.cd + hit); // 그 '통'에서 몇 초 지났나 (-fall ~ +fall 사이면 공중)
  const y = Math.abs(d) < fall ? TY + I.bounceH - 0.5 * G * (fall - Math.abs(d)) ** 2 : TY + I.bounceH; // 손에서 놓은 공처럼 (멈춤 → 낙하 → 튀어 올라 다시 멈춤)
  world.setBall([x, y, m * I.bounceZ], true);
  if (d >= 0 && intro.bounced !== hit) {
    intro.bounced = hit;
    if (d < 0.2) playTable(G * fall, [x, TY, m * I.bounceZ]);
  }
}

// 소개를 끝내고 경기로 (start=false: 경기가 중간에 취소됨)
export function endIntro(start = true) {
  if (!intro) return;
  introHooks.waveStop?.();
  const { mode, fov } = intro;
  intro = null;
  document.body.classList.remove('intro');
  $('vs-intro').className = 'vs-intro hidden';
  for (const side of world.team) for (const c of side) { if (c.rig) greetEnd(c); c.body.position.set(0, 0, 0); c.setHold(false); }
  world.camera.fov = fov;
  world.camera.updateProjectionMatrix();
  if (!start || !game) return;
  game.paused = false;
  // 경기 화면 모습으로 되돌리기 (Game 생성 때와 같게: 내 캐릭터는 반투명)
  for (const side of [0, 1]) for (const slot of [0, 1]) {
    const c = world.team[side][slot];
    const isMe = side === game.mySide && slot === game.mySlot;
    c.group.visible = slot === 0 || mode === '2v2';
    c.setOpacity(isMe ? 0.38 : 1, isMe ? 0.9 : 1);
  }
  hud.toast(mode === '2v2' ? '2v2 시작! 팀원과 번갈아 치고, 받는 짝은 1점마다 바뀌어요' : '경기 시작! 5점 먼저 내면 승리', 2000);
  if (match && room && room.host) match.start(performance.now() / 1000);
}
