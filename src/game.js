// 화면 쪽 게임: 이벤트를 받아 공·캐릭터·소리·링을 그리고, 내 입력을 판정해 보낸다
import { simulate, findIdealHit, tossSegs, ballPos, segAt, posAt, velAt, judge, sideSign, HIT_Z, TY, HALF_L, WIN, WIN_LATE, winFor, rallyTier, TIER_RALLY, HOLD, G, cleanSpin } from './physics.js';
import { PADDLE_OFFSET, CHAR_Z } from './scene.js';
import { bakedFree } from './charBake.js';
import { dressMatchChar } from './motion/bend.js';
import { Recorder } from './replay.js';
import { Finale } from './ui/finale.js';
import { applyLook, smashFx } from './items.js';
import { computeShot, hitOrder, LET_LATE, SERVE_AUTO, SERVE_CD, WIN_SCORE } from './match.js';
import * as A from './audio.js';
import { smashLookId, SMASH_LOOKS } from './smashLook.js';
import { CUT_INFO } from './smashCut.js';
import { HITSTOP } from './smashAlert.js';
import { choosePose, endVictory, myPick, startVictory, tickVictory, victoryCam, victoryCamOn, victoryOwns } from './victory.js';
import { syncVictoryPick } from './ui/victoryPick.js';
import { blockGrade, learnSpeed, readFive, MAX_X } from './stroke.js';
import { chargeOf, cleanCharge } from './serveCharge.js';
import { SERVE_SHOW, ServeShow } from './serveShow.js';
import { walkX, walkZ, followX } from './matchWalk.js';
import { match } from './ui/state.js';
import { FORE_OFF, glide, rallyPose, restPose, startHit } from './motion/rally.js';
import { planSteps, stepNow } from './motion/steps.js';
import { sayNow } from './motion/sayMotion.js';
import { hurryLunge, lungeNow, planLunge } from './motion/lunge.js';
import { IS_MOBILE } from './ui/state.js';
import { matchCatStart, matchCatEvent, matchCatFrame, matchCatStop } from './games/cats/matchCat.js'; // 🐱 ♥5 고양이 응원 (내 화면만, cats.md)

// PC 스윙 동작은 클릭 전 PRE초 ~ 클릭 후 HOLD초 동안의 마우스 궤적으로, 모바일은 터치 대고-그리고-떼기 궤적으로 판단한다.
// 읽는 법은 stroke.js readFive: 11~1시로 밀면 직선(빠르면 팡!, 아니면 톡), 9시·3시로 밀면 스핀, 거의 안 움직이면 블록.
const PRE = 0.6; // 넉넉히 보고, 스윙이 시작된 곳은 findStroke가 찾는다
// 판정 글자: 공 이름 한 단어(색 = 판정) + 작은 타이밍 안내 (gameplay-spin.md 4장)
const shotWord = (grade, smash, spin, hard, serve) => (smash ? '스매시!' : grade === 'block' ? '블록' : grade === 'bad' ? '빗맞음' : serve ? '서브' : spin ? '스핀!' : hard ? '팡!' : '톡'); // 톡 = 느린 직선(작은 글자) · 팡! = 빠른 직선(큰 글자)
const shotTip = (grade, dt) => (grade === 'good' || grade === 'bad' ? `타이밍이 ${grade === 'good' ? '조금' : '많이'} ${dt < 0 ? '빨라요' : '느려요'}` : '');
// 타이밍 링이 화면 밖으로 나가지 않게: 카메라에서 최소 이만큼(m) 떨어뜨려 너무 커지지 않게 하고,
// 가운데 흰 링의 SAFE배 크기가 화면 안에 다 들어오도록 가장자리에서 띄운다
const RING_K = 1.35; // 타이밍 원 크기 배수 (보기만, 12/29 사용자 확정)
const RING_LATE = 0.52; // 공이 날아가는 시간의 이만큼이 지나면 타이밍 원이 뜬다 (네트를 넘은 뒤)
const RING_MIN = 0.36; // 원을 보는 시간은 적어도 이만큼(초): 빠른 팡!은 그만큼 일찍 뜬다 (톡과 같게, 1/2 사용자 확정)
const RING = { minDist: 1.1, safe: 3, pad: 0.03 };
// 찬스볼 신호음 간격(초): 칠 타이밍 3박 전부터 똑·똑·똑, 그 타이밍에 높은 '띵'
const CUE_GAP = 0.3;
// 몰입 연출(에코·어두워짐): 랠리 FOCUS.from회부터 서서히, FOCUS.to회에 최대. 점수가 나면 약 1초에 걸쳐 원래대로 
const FOCUS = { from: 6, to: 15, up: 0.6, down: 1 };
// 💥 스매시 연출 (docs/dev/smash.md 1단계 기본 효과, 보기만): 멈춤 동안 배경이 어두워지고(dark) 카메라가 당겨지고 공이 빛을 모음 → 출발 순간 '쾅'
// back = 출발 뒤 원래대로 돌아오는 시간(초)
const SMASH_FX = { dark: 0.85, back: 0.25, shake: 1.4, slow: 0.15 }; // slow = 멈춤 동안 세상 빠르기
// 🔍 받는 쪽(상대 편 선수) 화면 줌인 (smash.md 5단계, 사용자 확정 12/13 = 시안 b '확 당기기')
// fov = 화각을 몇 도 더 좁힐지 · look = 공 쪽으로 얼마나 볼지 · push = 카메라가 공 쪽으로 몇 m 다가갈지 · back = 출발 몇 초 전에 원래 자리(모두 0)
const SMASH_RECV = { fov: 18, look: 0.7, push: 0.4, back: 0.1 };
// 치는 순서: 방장이 보낸 order를 그대로 쓴다 (12/16, 서브할 사람이 화면마다 달라 멈추던 문제). 없거나 이상하면 점수로 계산
function orderOf(ev, mode) {
  const o = ev.order;
  const ok = Array.isArray(o) && o.length === (mode === '2v2' ? 4 : 2)
    && o.every((p) => p && (p.side === 0 || p.side === 1) && (p.slot === 0 || p.slot === 1));
  if (ok) return o.map((p) => ({ side: p.side, slot: p.slot }));
  const s = Array.isArray(ev.score) ? ev.score : [0, 0];
  return hitOrder(mode, (s[0] | 0) + (s[1] | 0));
}
const ease = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
// 받는 쪽 줌인 세기 0~1 (now·t·t0 = 방장 시계). 출발 전에 0으로 돌아와 날아오는 동안 카메라가 안 움직임
function recvZoomK(now, t, t0) {
  const OUT = 0.15, end = t0 - SMASH_RECV.back;
  return Math.min(ease((now - t) / 0.18), 1 - ease((now - (end - OUT)) / OUT)); // 0.18초 동안 들어감 · 끝에서 0.15초 동안 원래대로
}
// 찬스볼이 네트워크 너머 선수에게 갈 때: 칠 순간이 지나도 소식이 없으면 공을 그 자리에 잠깐 세워 두고 기다린다(최대 WAIT_MAX초).
// 스매시 소식이 늦게 와도 공이 상대를 지나쳤다가 되돌아오지 않고, 멈춤 연출로 끊김 없이 이어진다
const WAIT_MAX = 0.6;
// 김제빵이 이번 공을 실제로 칠 시각 (내 PC가 계산하는 경기만 앎. 판정에는 안 씀)
// 친 공의 종류(몸 동작용, rally.js KINDS) · 채로 쓰는 쪽(보는 쪽 기준 오른쪽 +1): 공은 민 쪽의 반대로 휘므로 휘는 쪽의 반대
const hitKind = (s) => (s.grade === 'block' ? 'block' : s.serve ? 'serve' : s.kind === 'spin' ? 'spin' : s.hard ? 'pang' : 'tok');
const spinSide = (s, side) => -Math.sign(s.ax || s.serveAx || 0) * sideSign(side);
const botHitAt = (side, slot) => { const e = match?.expect; return e?.ai && !e.ai.miss && e.side === side && (e.slot || 0) === slot ? e.t + e.ai.dt : null; };
const now0 = (g) => performance.now() / 1000 + g.offset; // 방장 시계
const STEP = { min: -0.2, max: 0.5, k: 0.85, cam: 0.7 }; // 공 깊이에 맞춰 앞뒤로 움직이는 한계(m) · 공이 깊은 만큼의 비율 · 내 카메라가 같이 물러나는 비율
// 랠리 단계(physics.js TIER_RALLY)가 오를 때 알림
// 랠리 단계 알림 — 숫자는 physics.js TIER_RALLY(10·20·30)에서 (예전 20·40·60 문구가 남아 있던 것 12/13 고침)
const TIER_TOAST = ['', `🔥 랠리 ${TIER_RALLY[0]}! 판정이 빡빡해져요`, `🔥🔥 랠리 ${TIER_RALLY[1]}! 판정이 더 빡빡해져요`, `🔥🔥🔥 랠리 ${TIER_RALLY[2]}! 최고 난이도`];

export class Game {
  // authority: 이 PC가 경기를 계산하는지 (혼자 모드, 방장). 아니면 방장 이벤트를 받아 그리고 내 타격은 예측해서 먼저 보여준다
  // playerNames[side][slot]: 2v2 이름표용
  constructor(world, { mySide, mySlot = 0, mode, send, hud, authority = true, names = ['나', '상대'], playerNames = null, playerTitles = null, best = 0, onBest = null, onRally = null, looks = null, spectator = false, code = '', humans = [], myId = '' }) {
    // spectator: 관전(광장 경기장 거품) — 입력 없음, 모든 선수가 '남'(불투명·이름표)
    // view: 'free' 걸어 다니며 보기(카메라는 광장이 정함) | 'me' 관중석 내 자리 1인칭 (src/ui/plazaBubble.js가 바꿈)
    this.spectator = spectator;
    this.code = code; // 방(경기 채널) 코드 — 승리 포즈 고르기 (모든 화면에서 같게)
    this.looks = looks; // [side][slot] 꾸미기 (승리 포즈 = 감정표현 4칸 · 💥 스매시 연출)
    this.vic = null; // 경기 끝 승리 포즈 (src/victory.js)
    this.humans = humans; this.myId = myId; // 건너뛰기를 세는 사람 선수들 (김제빵 빼고)
    this.fin = null; // 🎬 오늘의 명장면 (ui/finale.js)
    this.rec = new Recorder(); // 🎬 다시 보기용 기록 (보기만)
    this.view = 'free';
    if (spectator) { authority = false; mySlot = -1; }
    this.authority = authority;
    this.names = names;
    this.playerNames = playerNames;
    this.playerTitles = playerTitles; // 칭호 글자 (이름표 위 알약)
    this.offset = 0; // 방장 시계 - 내 시계 (초)
    this.net = { seed: 0, nextIdx: 0, rally: 0, incoming: null };
    this.rallyTierShown = 0; // 이번 랠리에서 알린 단계
    this.focus = 0; // 몰입 정도 (0~1)
    this.focusRally = 0; // 몰입 연출 기준 랠리 수 (점수 나면 0)
    this.predicted = null;
    this.w = world;
    this.mySide = mySide;
    this.mySlot = mySlot;
    this.mode = mode;
    this.order = hitOrder(mode);
    this.turn = 0; // 다음에 칠 사람 (order의 번호)
    this.send = send; // { toss(side,t,x), swing(side,t,dir,isSwing,slot,spin) }
    this.hud = hud;
    this.segs = null;
    this.expect = null;
    this.phase = 'idle';
    this.server = 0;
    this.score = [0, 0];
    this.played = new Set();
    this.localHitT = -1;
    // 캐릭터 위치 [side][slot]
    this.charX = [[0, 0], [0, 0]];
    this.charZ = [[CHAR_Z, CHAR_Z], [CHAR_Z, CHAR_Z]];
    this.stepZ = [[0, 0], [0, 0]]; // 공 깊이에 맞춰 물러나거나 다가간 거리 (motion.md 5장)
    this.vel = [0, 1].map(() => [0, 1].map(() => ({ x: { v: 0 }, z: { v: 0 }, tilt: 0 })));
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2, hist: [] };
    // perfect3 = 퍼펙트 3연속 횟수, rally10 = 랠리 10회 이상 이어 간 횟수 (경기 끝나고 코인 정산용)
    this.stats = { rally: 0, best: 0, perfectStreak: 0, perfects: 0, perfect3: 0, rally10: 0 };
    // 업적용 경기 기록 (내 것만, 경기가 끝나면 서버로. supabase/11_ach_match.sql)
    this.ach = {
      hits: 0, perfects: 0, perfRun: 0, perfMax: 0, blocks: 0, centers: 0,
      dirLast: null, dirRun: 0, dirMax: 0, zigRun: 0, zig: 0,
      smashes: 0, smashPts: 0, smashBack: 0, chances: [], given: 0,
      rallyMax: 0, quickPts: 0, aces: 0, serves: 0, serveFaults: 0, tossRun: 0, tossMax: 0,
      myPts: 0, teamPts: 0, blockPts: 0, whiffLost: 0, maxDeficit: 0, led40: 0, deuce: 0,
      dtSum: 0, dtN: 0,
    };
    this.lastLocal = null; // 내가 방금 친 공의 방향·타이밍 { t, dir, dt }
    this.lastShot = null; // 마지막으로 친 사람 { mine, grade, kind }
    // 💬 경기 중 채팅 (docs/dev/chat.md 0-3): 점수 사이(경기 전 VS·점수 난 뒤 ~ 다음 토스 전)에만 켜짐. 보기만 — 판정과 따로
    this.chatGap = true;
    this.chatPt = null; // 방금 난 점수 { mine(우리 편 득점), rally, smash, deuce, mp(매치 포인트), n(지금까지 점수 수) }
    this.missMine = false;
    // 혼자 하기 최고 기록: 처음 값과 새 기록 저장은 main.js가 정한다(로그인 = 서버, 손님 = 브라우저)
    if (mode === 'ai') this.stats.best = best;
    this.onBest = onBest;
    this.onRally = onRally; // 혼자 하기: 랠리가 끝날 때 내가 친 횟수 (코인)
    this.lastNow = performance.now() / 1000;
    this.tossX = 0;
    this.charging = null; // 🏓 충전 서브 (serve.md): 내가 모으는 중 { t, id }
    this.otherCharge = null; // 남이 모으는 중 (시작 시각)
    this.heartAt = 0;
    this.serveShow = new ServeShow(); // 줌·소리 연출
    this.serveC = 0; // 이번 서브에 모은 만큼 (연출용)
    this.pendingHit = null; // 클릭 후 방향 판단을 기다리는 타격
    this.holdPos = null;
    this.smash = null; // 💥 스매시 멈춤 연출 중 { t, t0, side, slot, from, segs, launched }
    this.smashDark = 0;
    this.wait = null; // 찬스볼 결과를 기다리며 공을 세워 둔 중 { segs, at, side, slot }
    this.touchStroke = null; // 모바일 터치 대고-그리고-떼기 궤적 { id, pts }
    // 내 캐릭터는 반투명 (공과 상대가 가려지지 않게). 채 색: 나 빨강, 팀원, 상대 파랑
    for (const side of [0, 1]) for (const slot of [0, 1]) {
      const c = world.team[side][slot];
      const isMe = side === mySide && slot === mySlot;
      c.group.visible = slot === 0 || mode === '2v2';
      c.setOpacity(isMe ? 0.38 : 1, isMe ? 0.9 : 1);
      c.fade = isMe ? null : 1; // 카메라 바로 옆에 오면 흐리게 (2v2에서 뒤로 물러난 팀원)
      // 꾸미기: looks[side][slot] = 그 선수의 장착 정보 (없으면 기본)
      const solid = !isMe && mode !== '2v2'; // 1대1 상대: 늘 진하게만 보임
      if (!solid && bakedFree(c)) applyLook(c, {}); // 전에 상대로 쓰여 끝까지 합친 꾸미기는 새로 만든다 (반투명일 때 색이 달라지지 않게)
      applyLook(c, looks?.[side]?.[slot]);
      if (c.group.visible) dressMatchChar(c, solid); // 조각 합쳐 가볍게 (준비물 가방이 이미 했으면 건너뜀)
      world.smashCut?.preload?.(this.fxOf(side, slot)); // 🎬 전설 컷신 그림 미리 받기
      c.group.position.z = sideSign(side) * CHAR_Z;
      c.setTag(null);
      restPose(c);
    }
    if (mode === 'ai') world.team[1][0].setTag(names[1]); // AI 이름표

    this.onMove = (e) => {
      const t = e.timeStamp / 1000 + this.offset;
      this.mouse.x = e.clientX;
      this.mouse.y = e.clientY;
      this.mouse.hist.push({ t, x: e.clientX, y: e.clientY });
      while (this.mouse.hist.length && this.mouse.hist[0].t < t - 0.75) this.mouse.hist.shift();
      if (this.touchStroke && e.pointerId === this.touchStroke.id) {
        const pts = this.touchStroke.pts;
        pts.push({ t, x: e.clientX, y: e.clientY });
        while (pts.length > 2 && pts[0].t < t - 0.45) pts.shift();
      }
    };
    this.onDown = (e) => {
      if (e.button !== 0 || this.paused || this.spectator) return; // paused: 경기 시작 전 VS 소개 중
      if (e.target.closest && e.target.closest('button, input, .panel')) return;
      const t = e.timeStamp / 1000 + this.offset;
      const isTouch = e.pointerType === 'touch' || IS_MOBILE;
      if (isTouch) {
        if (this.phase === 'serve') {
          this.click(t, e.clientX, e.clientY, e.pointerId);
          return;
        }
        if (this.expect && this.isMe(this.expect.side, this.expect.slot) && !this.expect.whiffed && (this.phase === 'toss' || this.phase === 'rally')) {
          if (this.touchStroke && this.touchStroke.id !== e.pointerId) return;
          this.touchStroke = { id: e.pointerId, pts: [{ t, x: e.clientX, y: e.clientY }] };
          A.initAudio();
          return;
        }
        this.click(t, e.clientX, e.clientY);
        return;
      }
      this.click(t, e.clientX, e.clientY, e.pointerId);
    };
    this.onUp = (e) => {
      if (this.charging && e.pointerId === this.charging.id) { this.chargeEnd(e.timeStamp / 1000 + this.offset, e.type === 'pointercancel'); return; }
      if (!this.touchStroke || e.pointerId !== this.touchStroke.id) return;
      const st = this.touchStroke;
      this.touchStroke = null;
      if (e.type === 'pointercancel' || this.paused || this.spectator) return;
      const t = e.timeStamp / 1000 + this.offset;
      st.pts.push({ t, x: e.clientX, y: e.clientY });
      let activePts = st.pts.filter((p) => p.t >= t - 0.45);
      if (activePts.length < 2) activePts = st.pts.slice(-2);
      const { dir, up, spin, power } = (this.lastRead = readFive(activePts, t, innerHeight, true));
      const me = this.mySide;
      const ex = this.expect;
      const char = this.charOf(me, this.mySlot);
      if (!ex || !this.isMe(ex.side, ex.slot) || ex.whiffed || (this.phase !== 'toss' && this.phase !== 'rally')) {
        this.startSwing(char, t);
        return;
      }
      const grade = judge(t - ex.t, up, this.tier(), ex.charge);
      if (grade === 'early') {
        this.startSwing(char, t);
        return;
      }
      if (grade === 'miss') {
        this.startSwing(char, t);
        if (t < ex.t) {
          ex.whiffed = true;
          A.playWhoosh(ex.pos);
          this.hud.judge('miss', '헛스윙');
          this.stats.perfectStreak = 0;
          this.hud.stats(this.stats);
          this.send.swing(me, t, 0, true, this.mySlot, 0);
        }
        return;
      }
      this.commitHit(t, dir, up, spin, { immediate: true, power });
    };
    window.addEventListener('pointermove', this.onMove);
    window.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('pointercancel', this.onUp);
    this.onBlur = () => this.chargeEnd(0, true); // 다른 창으로 감: 서브 안 하고 처음부터
    window.addEventListener('blur', this.onBlur);
    if (!spectator) matchCatStart(world, mySide);
  }

  destroy() {
    this.serveCdStop();
    this.touchStroke = null;
    this.borderSt = '';
    { const el = document.getElementById('turn-border'); if (el) el.dataset.st = ''; }
    if (!this.spectator) matchCatStop();
    window.removeEventListener('pointermove', this.onMove);
    window.removeEventListener('pointerdown', this.onDown);
    window.removeEventListener('pointerup', this.onUp);
    window.removeEventListener('pointercancel', this.onUp);
    window.removeEventListener('blur', this.onBlur);
    this.charging = null;
    this.w.chargeRing.set(null);
    this.w.tossLook = false;
    this.w.serveCam = null;
    this.serveShow.hush();
    for (const side of [0, 1]) for (const slot of [0, 1]) { this.w.team[side][slot].setTag(null); restPose(this.w.team[side][slot]); }
    this.endSmash();
    this.smashFly = null;
    this.w.smashLook.clear();
    this.w.smashFinish.stop();
    this.fin?.stop();
    this.fin = null;
    endVictory(this.vic);
    this.vic = null;
    if (!this.spectator) syncVictoryPick(null);
  }

  // 2v2: 이제 내가 칠 차례면 크게 알려 준다 (서브는 '내 서브!')
  announceTurn(serve) {
    if (this.mode !== '2v2') return;
    this.hud.turn(serve ? '내 서브!' : '내 차례!');
    A.playUI('turn');
  }

  isMe(side, slot = 0) { return side === this.mySide && slot === this.mySlot; }
  charOf(side, slot = 0) { return this.w.team[side][slot]; }
  // 각 쪽에서 다음에 칠 사람 (그 쪽의 '앞에 나와 있는' 선수)
  activeSlot(side) {
    const n = this.order.length;
    const a = this.order[this.turn % n];
    return a.side === side ? a.slot : this.order[(this.turn + 1) % n].slot;
  }

  // PC 마우스 클릭 전 PRE ~ 클릭 후 HOLD초 궤적 → { dir, up, spin, power }
  readStroke(t, x, y) {
    const pts = this.mouse.hist.filter((s) => s.t >= t - PRE && s.t <= t + HOLD + 0.01);
    if (!pts.some((s) => s.t === t && s.x === x && s.y === y)) pts.push({ t, x, y });
    pts.sort((a, b) => a.t - b.t);
    return (this.lastRead = readFive(pts, t, innerHeight));
  }

  // 충전을 끝냄: 놓으면 그만큼 높이 토스, cancel이면 없던 일로
  chargeEnd(t, cancel = false) {
    const c = this.charging;
    this.charging = null;
    if (c && cancel) this.send.charge?.(this.mySide, c.t, false, this.mySlot);
    if (!c || cancel || this.paused || this.phase !== 'serve') return;
    this.tossNow(t, chargeOf(t - c.t));
  }

  // 한 점이면 경기가 끝나는 점수 (혼자 하기는 점수가 없음)
  matchPoint() { const [a, b] = this.score; return this.mode !== 'ai' && Math.max(a, b) >= WIN_SCORE - 1 && a !== b; }

  // 많이 모은 직선 서브 = 팡!처럼 빠른 공 꼬리 (보기만)
  fastServe(s, grade) { return !!s.sv && !s.serveAx && this.serveC >= SERVE_SHOW.trail && (grade === 'perfect' || grade === 'good'); }

  tossNow(t, charge) {
    const me = this.mySide;
    A.playToss(this.tossPos(me));
    this.serveShow.toss(charge);
    this.hud.hint('');
    if (!this.authority) this.onEvent({ type: 'toss', side: me, slot: this.mySlot, t, x: this.tossX, local: true, charge });
    this.send.toss(me, t, this.tossX, this.mySlot, charge);
  }

  click(t, x, y, id = 0) {
    A.initAudio();
    const me = this.mySide;
    if (this.pendingHit) return;
    const who = this.order[this.turn];
    if (this.phase === 'serve' && this.isMe(who.side, who.slot)) {
      this.charging = { t, id };
      this.send.charge?.(me, t, true, this.mySlot);
      return;
    }
    const ex = this.expect;
    const char = this.charOf(me, this.mySlot);
    if (!ex || !this.isMe(ex.side, ex.slot) || ex.whiffed || (this.phase !== 'toss' && this.phase !== 'rally')) {
      this.startSwing(char, t);
      return;
    }
    const grade = judge(t - ex.t, true, this.tier(), ex.charge);
    // 찬스볼을 퍼펙트 타이밍에 누름 = 거의 스매시: 평소 스윙 대신 뒤로 뺀 채 기다림 (스매시면 슬로모션 스윙, 아니면 decideHit에서 평소대로)
    const cand = this.phase === 'rally' && this.net.incoming === 'chance' && grade === 'perfect';
    if (!cand) this.startSwing(char, t);
    if (grade === 'early') return;
    if (grade === 'miss') {
      if (t < ex.t) {
        ex.whiffed = true;
        A.playWhoosh(ex.pos);
        this.hud.judge('miss', '헛스윙');
        this.stats.perfectStreak = 0;
        this.hud.stats(this.stats);
        this.send.swing(me, t, 0, true, this.mySlot, 0);
      }
      return;
    }
    const lastH = this.mouse.hist[this.mouse.hist.length - 1];
    if (!lastH || lastH.t !== t || lastH.x !== x || lastH.y !== y) this.mouse.hist.push({ t, x, y });
    // 서버를 기다리지 않고 클릭 즉시 타구음. 방향과 스핀은 클릭 직후 HOLD초 움직임까지 보고 정한다
    if (cand) A.playCue(undefined, false); // 스매시 후보: 작은 '틱'만 (진짜 타격음은 공이 출발할 때 '쾅')
    else {
      const bp = ballPos(this.segs, t);
      const pre = this.readStroke(t, x, y);
      const preSp = pre.up ? cleanSpin(pre.spin) : 0;
      const preHard = this.phase === 'rally' && pre.up && !preSp && pre.power === 1 && (grade === 'perfect' || grade === 'good');
      const preCurve = preSp && (grade === 'perfect' || grade === 'good') ? Math.abs(preSp) : 0;
      A.playHit(preHard ? 'hard' : grade, bp, undefined, char.sound, preCurve);
      this.w.hitFx(char, bp, grade);
      this.w.kick(preHard ? 1.15 : grade === 'perfect' ? 1 : grade === 'good' ? 0.6 : 0.3);
      if (this.phase === 'toss' && pre.up) this.serveShow.hit(this.w, ex.charge, grade);
    }
    this.localHitT = t;
    this.holdPos = ballPos(this.segs, t);
    this.pendingHit = { t, x, y, decideAt: t + HOLD, cand, grade };
  }

  // 클릭 후 HOLD초가 지나면 스윙/블록·코스·스핀을 확정해서 보낸다
  decideHit(now) {
    const h = this.pendingHit;
    if (!h || now < h.decideAt) return;
    this.pendingHit = null;
    if (!this.expect) return;
    const { dir, up, spin, power } = this.readStroke(h.t, h.x, h.y);
    this.commitHit(h.t, dir, up, spin, { deferHit: h.cand, power });
  }

  // PC(decideHit) · 모바일(onUp) 공통 타격 확정: 판정·HUD·통계·타구음·예측·전송을 100% 동일하게 처리
  commitHit(t, dir, up, spin, { immediate = false, deferHit = false, power } = {}) {
    const me = this.mySide;
    const ex = this.expect;
    if (!ex) return;
    const grade = judge(t - ex.t, up, this.tier(), ex.charge);
    const char = this.charOf(me, this.mySlot);
    if (!up) { char.swingBlock = true; if (char.hit) char.hit.k = 'block'; }
    const sp = up ? cleanSpin(spin) : 0;
    const smash = this.phase === 'rally' && this.net.incoming === 'chance' && grade === 'perfect';
    const clean = grade === 'perfect' || grade === 'good';
    const rally = this.phase === 'rally' && up && this.net.incoming !== 'chance';
    const hard = rally && !sp && power === 1 && clean; // 팡! = 내 평소보다 빠른 직선
    const isSpinShot = !smash && !!sp && clean;
    if (immediate) {
      this.localHitT = t;
      if (smash) A.playCue(undefined, false);
      else {
        const bp = ballPos(this.segs, t);
        this.startSwing(char, t, !up);
        A.playHit(hard ? 'hard' : grade, bp, undefined, char.sound, isSpinShot ? Math.abs(sp) : 0);
        this.w.hitFx(char, bp, grade);
        this.w.kick(grade === 'perfect' ? 1 : grade === 'good' ? 0.6 : 0.3);
        if (this.phase === 'toss') this.serveShow.hit(this.w, ex.charge, grade);
      }
    } else if (deferHit && !smash) { // 스매시 후보였는데 아님(블록 등): 미뤄 둔 스윙·타구음을 지금
      const p = ballPos(this.segs, t);
      this.startSwing(char, t, !up);
      A.playHit(grade, p, undefined, char.sound, isSpinShot ? Math.abs(sp) : 0);
      this.w.hitFx(char, p, grade);
      this.w.kick(0.6);
    }
    if (hard) this.w.kick(1.15);
    if (rally && !sp) learnSpeed(this.lastRead?.vel, this.lastRead?.touch); // 이번 속도를 배운다 (톡/팡!의 기준 = 내 평소)
    const bg = grade === 'block' && this.phase === 'rally' ? blockGrade(t - ex.t, winFor(t - ex.t, this.tier())) : grade; // 블록도 색·안내로 판정을 알림
    this.hud.judge(smash ? 'perfect' : bg, shotWord(grade, smash, isSpinShot, hard, this.phase !== 'rally'), shotTip(bg, t - ex.t));
    if (grade === 'perfect') {
      this.stats.perfectStreak++;
      this.stats.perfects++;
      if (this.stats.perfectStreak % 3 === 0) this.stats.perfect3++;
    } else this.stats.perfectStreak = 0;
    this.hud.stats(this.stats);
    this.lastLocal = { t, dir, dt: t - ex.t, up, spin: sp, power, read: this.lastRead };
    char.swipe = this.lastLocal.read; // 탁구채가 민 방향으로 움직이게
    if (!this.authority) this.predictHit(t, grade, dir, t - ex.t, sp, power);
    this.send.swing(me, t, dir, up, this.mySlot, sp, power);
  }

  // 다음 타격의 랠리 단계 (방장의 match.rally와 같은 값인 net.rally로 계산)
  tier() { return rallyTier(this.mode, this.net.rally); }

  // 상대 PC(방장 아님): 방장 응답을 기다리지 않고 내 타격 결과를 똑같은 공식으로 먼저 계산해 보여준다
  predictHit(t, grade, dir, dt = 0, spin = 0, power = 0.5) {
    const shot = computeShot({
      mode: this.mode, seed: this.net.seed, shotIdx: this.net.nextIdx, rally: this.net.rally,
      segs: this.segs, serve: this.phase === 'toss', side: this.mySide, t, grade, dir, hold: HOLD, charge: this.expect?.charge ?? null,
      incoming: this.net.incoming, dt, fx: this.fxOf(this.mySide, this.mySlot), score: this.score, spin, power, // 🎬 컷신 조건(점수)도 방장과 같게
    });
    if ((shot.hard || this.fastServe(shot, grade)) && shot.segs[0]) shot.segs[0].fast = true;
    if (shot.kind !== 'smash') this.launchHit(this.charOf(this.mySide, this.mySlot), t, shot.t0, shot.from, shot.v, hitKind({ ...shot, grade, serve: this.phase === 'toss' }), spinSide(shot, this.mySide));
    this.predicted = { t, prevSegs: this.segs, prevExpect: this.expect, prevTurn: this.turn, prevKind: this.ballKind };
    this.ballKind = shot.kind; // 🟥 테두리용: 지금 날아가는 공의 종류
    this.segs = shot.segs;
    this.markChance(shot.kind, shot.next);
    if (shot.kind === 'smash') this.startSmash(t, shot.t0, this.mySide, this.mySlot, shot.from, shot.fx, shot.cut);
    this.played = new Set([0]);
    this.turn = (this.turn + 1) % this.order.length;
    this.expect = shot.next ? { ...shot.next, slot: this.order[this.turn].slot, whiffed: false } : null;
    this.phase = 'rally';
    this.holdPos = null;
  }

  // 찬스볼 물결 잔상: 지금 공(this.segs)이 찬스볼이면 기억. 모든 화면(선수·팀원·관전)에 보임
  // tb = 물결이 끝나는 때: 공이 가장 높이 올라간 순간(정점). 그 전에 무언가에 닿으면 그때
  markChance(kind, next) {
    if (kind !== 'chance') { this.chance = null; return; }
    const s0 = this.segs[0];
    const apex = s0.t0 + Math.max(0, s0.v[1]) / G;
    this.chance = { segs: this.segs, tb: Math.min(apex, this.segs[1]?.t0 ?? Infinity), hitT: next?.t ?? null };
  }

  // 매 프레임: 물결 잔상 + '똑 똑 똑 띵'(playCue와 같은 박자)에 맞춘 반짝임. 마지막 '띵'이 가장 밝음
  chanceFrame(now) {
    const c = this.chance;
    if (!c || c.segs !== this.segs || this.holdPos) { this.w.chanceFx(null); return; }
    let flash = 0;
    if (c.hitT != null) {
      for (let i = 3; i >= 0; i--) {
        const d = now - (c.hitT - i * CUE_GAP);
        if (d >= 0 && d < 0.5) flash = Math.max(flash, (i === 0 ? 1 : 0.6) * Math.exp(-d / 0.1));
      }
    }
    this.w.chanceFx({ segs: c.segs, t0: c.segs[0].t0, tb: c.tb, now, flash });
  }

  // 몰입 연출: 랠리가 길어질수록 에코가 커지고 배경이 어두워진다. 천천히 따라가고, 점수가 나면 빠르게 돌아온다
  updateFocus(dt) {
    const r = this.focusRally;
    const target = Math.max(0, Math.min(1, (r - FOCUS.from) / (FOCUS.to - FOCUS.from)));
    const rate = target > this.focus ? FOCUS.up : FOCUS.down;
    this.focus += Math.sign(target - this.focus) * Math.min(Math.abs(target - this.focus), rate * dt);
    this.w.setFocus(Math.max(this.focus, this.smashDark || 0, this.serveShow.dark * SERVE_SHOW.dark), this.focus);
    A.setEcho(this.focus);
  }

  // 찬스볼: 칠 타이밍(방장 시계 tHit)에 맞춰 똑·똑·똑·띵. 이미 지나간 박자는 건너뜀
  playCue(tHit) {
    const now = performance.now() / 1000 + this.offset;
    const base = A.audioNow() + (tHit - now);
    for (let i = 3; i >= 0; i--) {
      const when = base - i * CUE_GAP;
      if (when < A.audioNow() - 0.01) continue;
      A.playCue(when, i === 0);
    }
  }

  // 공 소식이 정해짐: 채가 공에 닿는 자리·출발 시각·날아가는 쪽 (이미 치고 있던 내 스윙이면 이어서)
  launchHit(c, t, t0, p, v, k, sd) {
    if (c.hit && c.hit.p && Math.abs(c.hit.t - t) < 0.02) Object.assign(c.hit, { t0, v, k, sd });
    else startHit(c, { t, t0, p, v, k, sd });
  }

  startSwing(char, t, block = false) {
    char.swingT = performance.now() / 1000;
    char.swingBlock = block;
    // 채가 공에 닿는 자세 (헛스윙이면 p 없음)
    const ex = this.expect, mine = ex && this.segs && this.isMe(ex.side, ex.slot) && !ex.whiffed && !['early', 'miss'].includes(judge(t - ex.t, true, this.tier()));
    startHit(char, { t, p: mine ? ballPos(this.segs, t) : null, k: block ? 'block' : this.phase === 'toss' ? 'serve' : 'tok' });
    // 누르는 순간까지의 방향으로 먼저 움직이고, 확정되면(commitHit) 고친다
    if (char === this.charOf(this.mySide, this.mySlot) && !this.touchStroke) char.swipe = this.readStroke(t, this.mouse.x, this.mouse.y);
  }

  // ⏱️ 자동 서브 카운트다운: 마지막 SERVE_CD초에 3·2·1 (모든 화면, match.js SERVE_AUTO)
  serveCdFrame() {
    const cd = this.serveCd;
    if (!cd) return;
    if (this.phase !== 'serve') { this.serveCdStop(); return; }
    const left = cd.at - performance.now() / 1000;
    const n = left > SERVE_CD ? 0 : Math.max(1, Math.ceil(left));
    if (n === cd.n || (n === 0 && !cd.n)) return;
    cd.n = n;
    const el = document.getElementById('serve-cd');
    if (!el) return;
    const who = this.order[this.turn], mine = this.isMe(who.side, who.slot);
    el.innerHTML = `<b>${n}</b><small>${mine ? '자동 서브까지' : '자동 서브'}</small>`;
    el.className = '';
    void el.offsetWidth; // 숫자마다 애니메이션 다시
    el.className = 'show' + (mine ? ' mine' : '');
    A.playCountdown('beep');
  }
  // 🟨 내 차례 테두리(2대2) · 🟥 찬스볼 경고(1대1·2대2) — docs/dev/modes.md 1장
  // 상태: '' 꺼짐 · ready 준비(다음이 상대, 그다음이 나) · now 공이 나에게 · chance 우리 쪽 찬스볼(스매시 받을 사람) · smash 스매시가 나에게
  // 가장자리 띠만, 투명도만 바꿈(그래픽 부담 0). 상태가 바뀔 때만 글자 하나를 바꿈
  turnBorderState() {
    if (this.spectator || this.mode === 'ai' || this.paused) return '';
    const n = this.order.length, cur = this.order[this.turn % n], nxt = this.order[(this.turn + 1) % n];
    if (!cur) return '';
    const duo = this.mode === '2v2';
    if (this.phase === 'serve' || this.phase === 'toss') {
      // 상대가 서브 준비 · 받을 사람이 나 (내 서브 차례엔 안 켬)
      return duo && cur.side !== this.mySide && this.isMe(nxt.side, nxt.slot) ? 'ready' : '';
    }
    if (this.phase !== 'rally' || !this.expect) return '';
    const kind = this.ballKind;
    if (this.isMe(cur.side, cur.slot)) return kind === 'smash' ? 'smash' : duo ? 'now' : '';
    if (cur.side !== this.mySide && this.isMe(nxt.side, nxt.slot)) return kind === 'chance' ? 'chance' : duo ? 'ready' : '';
    return '';
  }
  turnBorderFrame() {
    const st = this.turnBorderState();
    if (st === this.borderSt) return;
    this.borderSt = st;
    const el = document.getElementById('turn-border');
    if (el) el.dataset.st = st;
  }

  serveCdStop() {
    this.serveCd = null;
    const el = document.getElementById('serve-cd');
    if (el) { el.className = ''; el.innerHTML = ''; }
  }

  tossPos(side) {
    return [this.tossX, TY + 0.1, sideSign(side) * HIT_Z];
  }

  // 업적용 기록 (이벤트를 받을 때마다, 화면 처리 전에. this.net.incoming은 아직 이전 공)
  trackAch(ev) {
    const a = this.ach;
    // ⏱️ 자동 서브는 내가 친 공으로 세지 않음 (서브·에이스 업적 등)
    const mine = (ev.slot !== undefined || ev.side !== undefined ? this.isMe(ev.side, ev.slot ?? 0) : false) && !ev.auto;
    if (ev.type === 'shot') {
      if (this.mode !== 'ai') a.rallyMax = Math.max(a.rallyMax, ev.rally);
      if (mine) {
        const inc = this.net.incoming;
        a.hits++;
        if (ev.grade === 'perfect') { a.perfects++; a.perfRun++; a.perfMax = Math.max(a.perfMax, a.perfRun); } else a.perfRun = 0;
        if (ev.grade === 'block') a.blocks++;
        if (ev.kind === 'smash') a.smashes++;
        if (ev.kind === 'chance') a.given++;
        if (inc === 'smash' && ev.kind !== 'out') a.smashBack++;
        if (inc === 'chance' && a.chances.length < 50) a.chances.push(ev.kind === 'smash' ? 1 : 0);
        if (ev.rally === 1) { a.serves++; a.tossRun = 0; }
        const L = this.lastLocal;
        if (L && Math.abs(L.t - ev.t) < 0.01) {
          if (L.dir === 0) a.centers++;
          a.dirRun = L.dir === a.dirLast ? a.dirRun + 1 : 1;
          a.dirMax = Math.max(a.dirMax, a.dirRun);
          // 좌우 번갈아: 왼쪽→오른쪽→왼쪽처럼 방향이 바뀌며 3번 (한 랠리 안에서)
          a.zigRun = L.dir !== 0 && a.dirLast !== null && L.dir === -a.dirLast ? a.zigRun + 1 : L.dir !== 0 ? 1 : 0;
          if (a.zigRun >= 3) a.zig = 1;
          a.dirLast = L.dir;
          if (ev.rally > 1) { a.dtSum += L.dt; a.dtN++; }
        }
      }
      this.lastShot = { mine, side: ev.side, grade: ev.grade, kind: ev.kind, rally: ev.rally };
    } else if (ev.type === 'serveReady') {
      this.lastShot = null; this.missMine = false; a.zigRun = 0; a.dirLast = null;
    } else if (ev.type === 'serveMiss' && mine) {
      a.tossRun++; a.tossMax = Math.max(a.tossMax, a.tossRun);
    } else if (ev.type === 'miss') {
      this.missMine = mine;
      if (mine) a.perfRun = 0;
    } else if (ev.type === 'point') {
      const me = this.mySide, ls = this.lastShot;
      const won = ev.winner === me;
      if (won) a.teamPts++;
      if (won && ls?.mine) {
        a.myPts++;
        if (ls.grade === 'block') a.blockPts++;
        if (ls.kind === 'smash') a.smashPts++;
        if (ls.rally <= 3) a.quickPts++;
        if (ls.rally === 1) a.aces++;
      }
      if (!won && ev.reason === 'fault' && ls?.mine && ls.rally === 1) a.serveFaults++;
      if (!won && ev.reason === 'miss' && this.missMine) a.whiffLost++;
      const [m, o] = [ev.score[me], ev.score[1 - me]];
      a.maxDeficit = Math.max(a.maxDeficit, o - m);
      if (m >= 4 && o === 0) a.led40 = 1;
      if (ev.deuce) a.deuce = 1;
    }
  }

  // 서버로 보낼 업적 기록 (숫자만)
  achSummary(score) {
    const a = this.ach, me = this.mySide;
    const { chances, dirLast, dirRun, zigRun, perfRun, tossRun, ...rest } = a;
    return { ...rest, chances, dtSum: Math.round(a.dtSum * 1000), scoreMe: score?.[me] ?? 0, scoreOpp: score?.[1 - me] ?? 0 };
  }

  onEvent(ev) {
    this.rec.event(ev, this);
    this.trackAch(ev);
    const me = this.mySide;
    if (!this.spectator) matchCatEvent(ev, me);
    switch (ev.type) {
      case 'start':
        this.net.seed = ev.seed;
        this.net.nextIdx = ev.shotIdx || 0;
        this.score = ev.score;
        this.order = orderOf(ev, this.mode);
        if (this.mode !== 'ai') this.hud.score(this.score);
        break;
      case 'serveReady':
        this.phase = 'serve';
        this.ballKind = null;
        this.lastSmashFx = null;
        this.smashWatch = null;
        this.hatched = null;
        this.endSmash();
        this.smashFly = null;
        this.w.smashLook.clear();
        this.wait = null;
        this.touchStroke = null;
        this.server = ev.server;
        if (ev.order || ev.score) this.order = orderOf(ev, this.mode); // 방장이 보낸 순서 그대로 (2v2는 1점마다 받는 짝이 바뀜)
        this.turn = ev.turn ?? 0;
        this.segs = null;
        this.expect = null;
        this.w.clearTrail();
        this.stats.rally = 0;
        this.speedLv = 0;
        this.net.rally = 0;
        this.rallyTierShown = 0;
        this.net.incoming = null;
        this.focusRally = 0;
        this.predicted = null;
        this.hud.stats(this.stats);
        // ⏱️ 자동 서브까지 남은 시간 (이 PC 시계로 셈, serveCdFrame)
        this.serveCd = ev.auto ? { at: performance.now() / 1000 + ev.auto, n: 0 } : null;
        {
          const who = this.order[this.turn];
          const mine = this.isMe(who.side, who.slot);
          if (!this.spectator) this.hud.hint(mine ? '꾹 눌러 모았다가 놓으면 공이 떠요 · 오래 누를수록 높고 빠른 서브' : who.side === me ? '팀원 서브를 기다리는 중…' : '상대 서브를 기다리는 중…');
          if (mine) this.announceTurn(true);
        }
        break;
      case 'charge': // 🏓 누가 서브를 모으기 시작·그만둠 (내 것은 이미 보여 주는 중)
        if (this.phase === 'serve' && !this.isMe(ev.side, ev.slot ?? 0)) this.otherCharge = ev.on ? ev.t : null;
        break;
      case 'toss': {
        this.chatGap = false;
        const slot = ev.slot ?? 0;
        if (this.isMe(ev.side, slot) && !ev.local && this.phase === 'toss') break; // 이미 예측해서 보여주는 중
        this.serveC = cleanCharge(ev.charge) || 0;
        this.otherCharge = null;
        if (!this.isMe(ev.side, slot)) this.serveShow.toss(this.serveC, true);
        const { segs, ideal } = tossSegs(ev.side, ev.t, ev.x, cleanCharge(ev.charge));
        this.phase = 'toss';
        this.segs = segs;
        this.played = new Set([0]);
        this.expect = { ...ideal, slot, whiffed: false };
        this.serveCdStop();
        if (ev.auto) { // ⏱️ 자동 서브: 방장이 대신 치므로 내 화면에선 칠 공이 아님
          const mineAuto = this.isMe(ev.side, slot);
          if (mineAuto) { this.expect = null; this.hud.hint(''); }
          if (!this.spectator) this.hud.toast(mineAuto ? `⏱️ ${SERVE_AUTO}초가 지나서 자동으로 서브했어요` : '⏱️ 자동 서브!', 2200);
        } else if (this.isMe(ev.side, slot)) this.hud.hint(IS_MOBILE ? '공이 떨어질 때 맞춰 위로 쓱 긋고 떼기 · 옆으로 그으면 스핀' : '공이 떨어질 때 위로 밀면서 클릭 · 옆으로 밀면 스핀');
        break;
      }
      case 'shot': {
        this.phase = 'rally';
        this.chatGap = false;
        this.net.nextIdx = (ev.idx ?? this.net.nextIdx) + 1;
        this.net.rally = ev.rally;
        this.focusRally = ev.rally;
        this.w.tableRally = ev.rally;
        this.net.incoming = ['chance', 'smash', 'spin'].includes(ev.kind) ? ev.kind : null;
        this.ballKind = ev.kind;
        this.lastSmashFx = ev.kind === 'smash' ? ev.fx || this.fxOf(ev.side, ev.slot ?? 0) : null; // 💫 못 받으면 마무리 장면
        const mine = this.isMe(ev.side, ev.slot ?? 0);
        const wasPredicted = this.predicted && mine && Math.abs(this.predicted.t - ev.t) < 1e-6;
        this.predicted = null;
        this.segs = simulate(ev.p, ev.v, ev.t0, 'hit', { side: ev.side, grade: ev.grade, smash: ev.kind === 'smash', ...(ev.sg ? { g: ev.sg } : null), ...(ev.ax ? { ax: ev.ax } : null), ...(ev.serveAx ? { serveAx: ev.serveAx } : null), ...(ev.hard || this.fastServe(ev, ev.grade) ? { fast: true } : null), ...(ev.hard ? { hard: true } : null), serve: ev.sv || null, sound: this.charOf(ev.side, ev.slot ?? 0).sound, by: this.charOf(ev.side, ev.slot ?? 0) });
        this.holdPos = null;
        if (!wasPredicted) this.played = new Set();
        if (mine && Math.abs(this.localHitT - ev.t) < 0.001) this.played.add(0);
        this.wait = null; // 기다리던 공 소식이 왔음
        if (ev.kind === 'smash') {
          // 예측해서 이미 연출 중이면 그대로 이어 감(같은 t0), 아니면 지금 시점부터 멈춤 연출 (소식이 늦게 왔으면 앞부분은 건너뜀)
          if (!(wasPredicted && this.smash && Math.abs(this.smash.t0 - ev.t0) < 1e-6)) this.startSmash(ev.t, ev.t0, ev.side, ev.slot ?? 0, ev.p, ev.fx || this.fxOf(ev.side, ev.slot ?? 0), !!ev.cut);
          if (this.smash) this.smash.segs = this.segs;
          else if (!mine) this.charOf(ev.side, ev.slot ?? 0).swingT = performance.now() / 1000; // 너무 늦게 온 소식: 연출 없이
        } else if (!mine || ev.auto) this.charOf(ev.side, ev.slot ?? 0).swingT = performance.now() / 1000; // ⏱️ 자동 서브는 내 것도 여기서 휘두름
        if (ev.kind !== 'smash' || !this.smash) this.launchHit(this.charOf(ev.side, ev.slot ?? 0), ev.t, ev.t0, ev.p, ev.v, hitKind({ ...ev, serve: !!ev.sv }), spinSide(ev, ev.side));
        this.turn = ev.turn ?? (this.turn + 1) % this.order.length;
        // 전설 머리·얼굴 반응 (보기만): 친 사람은 스매시·퍼펙트, 모두 랠리 횟수(불꽃이 커짐)
        const hitter = this.charOf(ev.side, ev.slot ?? 0);
        if (ev.kind === 'smash') hitter.react?.('smash');
        else if (ev.grade === 'perfect') hitter.react?.('perfect');
        for (const sd of [0, 1]) for (const sl of [0, 1]) this.w.team[sd][sl].react?.('rally', ev.rally);
        const next = findIdealHit(this.segs, 1 - ev.side, MAX_X);
        if (this.hatched) { this.w.clearHatch(); this.hatched = null; } // 알이 깨진 뒤에 받아쳤다는 결과가 옴 → 되돌림
        this.smashWatch = ev.kind === 'smash' && next ? { segs: this.segs, t: next.t } : null;
        this.markChance(ev.kind, next);
        this.expect = next ? { ...next, slot: this.order[this.turn].slot, whiffed: false } : null;
        const toMe = this.expect && this.isMe(this.expect.side, this.expect.slot);
        if (!mine && toMe) this.announceTurn(false);
        // 공 소식이 많이 늦게 도착(공이 이미 LET_LATE초 넘게 날아감): 방장에게 알려서, 놓치면 점수 없이 다시 서브 (match.js 네트워크 렛)
        if (!mine && toMe && !this.authority && this.send.late) {
          const lost = performance.now() / 1000 + this.offset - ev.t0;
          if (lost > LET_LATE) this.send.late(ev.idx, lost);
        }
        // 랠리 단계가 오르면 알림 (찬스볼 알림과 겹치면 한 줄로)
        const tier = rallyTier(this.mode, ev.rally);
        const tierMsg = tier > this.rallyTierShown ? TIER_TOAST[tier] : '';
        this.rallyTierShown = Math.max(this.rallyTierShown, tier);
        if (ev.kind === 'chance' && toMe) {
          this.hud.toast((tierMsg ? tierMsg + ' · ' : '') + '찬스볼! 소리에 맞춰 쳐 보세요', tierMsg ? 2600 : undefined);
          this.playCue(this.expect.t);
        } else if (ev.kind === 'smash' && !mine) this.hud.toast((tierMsg ? tierMsg + ' · ' : '') + '스매시!');
        else if (tierMsg) this.hud.toast(tierMsg, 2600);
        if (mine) this.hud.hint('');
        this.stats.rally = this.mode === 'ai' ? Math.ceil(ev.rally / 2) : ev.rally;
        if (ev.rally === 10 && this.mode !== 'ai') this.stats.rally10++;
        if (this.mode !== 'ai') this.stats.top = Math.max(this.stats.top || 0, ev.rally); // 🎂 도장판 '사람과 랠리 30번'(이 판 가장 긴 랠리)
        this.hud.stats(this.stats);
        if (ev.speedLv > (this.speedLv || 0)) this.hud.toast(`속도 UP! Lv.${ev.speedLv + 1}`);
        this.speedLv = ev.speedLv;
        break;
      }
      case 'whiff':
        if (this.expect && this.expect.side === ev.side && this.expect.slot === (ev.slot ?? 0)) this.expect.whiffed = true;
        if (!this.isMe(ev.side, ev.slot ?? 0)) { const c = this.charOf(ev.side, ev.slot ?? 0); c.swingT = performance.now() / 1000; startHit(c, { t: now0(this), t0: now0(this) + 0.05 }); }
        break;
      case 'miss':
        if (this.predicted && this.isMe(ev.side, ev.slot ?? 0)) {
          // 내 타격이 방장에게 너무 늦게 도착: 예측을 취소하고 원래 공 궤적으로
          this.segs = this.predicted.prevSegs;
          this.turn = this.predicted.prevTurn;
          this.ballKind = this.predicted.prevKind;
          this.predicted = null;
        }
        this.holdPos = null;
        this.pendingHit = null;
        this.touchStroke = null;
        this.expect = null;
        // 💫 전설 스매시를 못 받음: 그 사람에게 마무리 장면 (다음 서브 전까지, 보기만)
        if (this.lastSmashFx) this.w.smashFinish.start(this.lastSmashFx, { char: this.charOf(ev.side, ev.slot ?? 0), me: this.isMe(ev.side, ev.slot ?? 0), now: performance.now() / 1000 });
        this.lastSmashFx = null;
        if (this.isMe(ev.side, ev.slot ?? 0)) {
          this.hud.judge('miss');
          this.stats.perfectStreak = 0;
        }
        break;
      case 'let': { // 네트워크 렛: 연결이 늦어 못 본 공 → 점수 없이 다시 서브
        this.expect = null;
        this.pendingHit = null;
        this.touchStroke = null;
        this.holdPos = null;
        this.focusRally = 0;
        const who = this.isMe(ev.side, ev.slot ?? 0) ? '내 연결' : this.spectator ? '연결' : ev.side === me ? '팀원 연결' : '상대 연결';
        this.hud.toast(`📶 ${who}이 늦어서 다시 서브! (점수 없음)`, 2400);
        break;
      }
      case 'serveMiss':
        this.expect = null;
        this.touchStroke = null;
        if (this.isMe(ev.side, ev.slot ?? 0)) this.hud.hint('괜찮아요! 다시 토스해 보세요');
        break;
      case 'rallyEnd': {
        // 🌨️ 배경 득점 연출 (혼자 하기는 점수 대신 랠리 끝): 마지막으로 친 사람이 득점한 것으로
        if (this.lastShot) this.arenaScore(this.lastShot.side, false);
        const r = this.stats.rally;
        this.onRally?.(r);
        if (r > this.stats.best) {
          this.stats.best = r;
          this.onBest?.(r);
          if (r >= 3) this.hud.toast(`최고 기록! ${r}회 랠리`);
        }
        this.hud.stats(this.stats);
        break;
      }
      case 'point': {
        this.focusRally = 0;
        { const [a, b] = ev.score, mp = Math.max(a, b) >= WIN_SCORE - 1 && Math.abs(a - b) >= 1;
          this.chatGap = true;
          this.chatPt = { mine: ev.winner === me, rally: this.net.rally | 0, smash: this.lastShot?.kind === 'smash', deuce: !!ev.deuce, mp, n: a + b }; }
        // 전설 탁구대 득점 연출 (보기만): 공이 빠져나간 쪽 끝 = 진 쪽
        this.w.tableScore?.({ x: this.w.ball.position.x, z: sideSign(1 - ev.winner) * HALF_L, smash: this.lastShot?.kind === 'smash' });
        this.w.tableRally = 0;
        { const [a, b] = ev.score; this.arenaScore(ev.winner, (a >= WIN_SCORE || b >= WIN_SCORE) && Math.abs(a - b) >= 2); }
        // 전설 머리·얼굴 반응: 득점한 쪽 'score', 잃은 쪽 'miss', 그리고 랠리 끝
        for (const sd of [0, 1]) for (const sl of [0, 1]) { const c = this.w.team[sd][sl]; c.react?.(sd === ev.winner ? 'score' : 'miss'); c.react?.('end'); }
        this.score = ev.score;
        this.hud.score(this.score, ev.deuce);
        A.playUI(this.spectator || ev.winner === me ? 'point' : 'lose');
        break;
      }
      case 'gameOver':
        this.chatGap = false;
        this.focusRally = 0;
        this.touchStroke = null;
        this.phase = 'over';
        this.vic = startVictory(this, ev.winner, ev.score, Finale.ok(ev.best));
        this.fin = this.vic.held ? new Finale(this, ev.best) : null; // 🏆 이긴 사람 승리 포즈 (emotes.md 4단계)
        if (this.spectator) { A.playUI('win'); this.hud.watchOver(ev.winner, ev.score); break; }
        A.playUI(ev.winner === me ? 'win' : 'lose');
        this.hud.gameOver(ev.winner === me, ev.score); // 길이는 포즈가 정해지면 hud.resultTime (update)
        break;
    }
  }

  // 🙋 승리 포즈 고르기 (victory.js): 내가 단추를 누름 → 모두에게 알림
  pickMyPose(id) {
    const p = myPick(this.vic);
    if (p && choosePose(this.vic, p.slot, id)) this.send.pose?.(id);
  }
  // 경기 채널로 온 남의 포즈 (room.js·plazaBubble.js — 보낸 사람의 자리)
  onPose(side, slot, id) {
    if (this.vic && side === this.vic.winner) choosePose(this.vic, slot, id);
  }

  // 🌑 덜 된 반죽·웃는 접시: 점수를 잃은 만큼 얼굴이 무너짐 (보기만, games/kimch/darkLook.js level) · 새 판이면 말끔
  faceWear() { for (const sd of [0, 1]) for (const c of this.w.team[sd]) c.parts?.().acc?.group.userData.level?.(Math.min(4, this.score[1 - sd] || 0) / 4); }

  update(now) {
    const dt = Math.max(0, Math.min(0.05, now - this.lastNow));
    this.lastNow = now;
    const w = this.w;
    const me = this.mySide;

    this.faceWear();
    this.decideHit(now);
    if (this.charging && (this.phase !== 'serve' || this.paused)) this.charging = null;
    if (this.phase !== 'serve') this.otherCharge = null;
    const since = this.charging ? this.charging.t : this.otherCharge;
    w.serveCam = this.serveShow.frame(now, since, !this.charging);
    // 매치포인트 서브: 모으기 시작해서 칠 때까지 심장 소리
    if ((since != null || (this.phase === 'toss' && this.serveC > 0)) && now >= this.heartAt && this.matchPoint()) { this.heartAt = now + 0.6; A.playUI('heart'); }
    this.waitFrame(now);
    this.serveCdFrame();
    this.turnBorderFrame();
    this.smashFrame(now);
    if (this.smashFly) { // 💥 스매시 꼬리: 받아치거나 점수가 나면 그 자리에서 사라짐
      if (this.smashFly.segs !== this.segs) { w.smashLook.flyEnd(); this.smashFly = null; }
      else w.smashLook.flyNow(now);
    }
    this.updateFocus(dt);
    if (!this.spectator) matchCatFrame(w.ball.position);
    // 공
    if (!this.segs || this.holdPos) w.chanceFx(null);
    if (this.holdPos) {
      w.setBall(this.holdPos);
    } else if (this.segs) {
      this.checkHatch(now);
      const tv = this.wait ? this.wait.at : now; // 공 소식을 기다리는 중이면 그 자리에 세워 둠
      const p = ballPos(this.segs, tv);
      const sc = w.smashCharge; // 💥 멈춤 동안 공이 힘을 모으며 떨림 (보기만)
      if (sc > 0) { p[0] += Math.sin(now * 97) * 0.004 * sc; p[1] += Math.sin(now * 83 + 1) * 0.004 * sc; }
      const spinAx = segAt(this.segs, tv)?.ax || 0;
      const isFast = !!this.segs[0]?.fast;
      w.setBall(p, this.hatched !== this.segs, !!this.segs[0]?.smash, spinAx, isFast);
      this.chanceFrame(now);
      this.scheduleSounds(tv);
    } else if (this.phase === 'serve') {
      const p = this.tossPos(this.server);
      const q = this.serveShow.tremble; // 🏓 가득 모음: 공이 살짝 떨림
      w.setBall([p[0] + Math.sin(now * 97) * q, p[1] + (since != null ? 0 : Math.sin(now * 3) * 0.01) + Math.sin(now * 83 + 1) * q, p[2]]);
    } else w.setBall([0, -1, 0], false);
    // 🏓 충전 서브: 공 둘레에 차오르는 원 + 높이 뜬 공이 화면 밖으로 나가지 않게 올려다보기
    w.chargeRing.set(since != null ? chargeOf(now - since) : null, since != null && w.ball.position.toArray(), w.camera);
    w.tossLook = this.phase === 'toss' && this.expect?.charge != null && this.isMe(this.expect.side, this.expect.slot);

    // 캐릭터 자동 이동 + 팔
    // 2v2: 각 쪽에서 다음에 칠 사람만 앞에 나와 공을 따라가고, 팀원은 자기 자리(좌우)에서 한 걸음 뒤로 물러난다
    const two = this.mode === '2v2';
    const k = 1 - Math.exp(-dt * 7);
    const ex = this.expect;
    for (let s = 0; s < 2; s++) {
      const m = sideSign(s);
      const act = this.activeSlot(s);
      for (let sl = 0; sl < (two ? 2 : 1); sl++) {
        const c = this.charOf(s, sl);
        if (victoryOwns(this.vic, c)) { if (c.mo) restPose(c); continue; } // 경기 끝: 이긴 사람은 승리 화면이 움직임 (도열 → 포즈)
        const mineNow = sl === act && ex && ex.side === s && ex.slot === sl;
        if (mineNow && c.foreEx !== ex) { c.foreEx = ex; c.fore = ex.pos[0] * m > 0.12; } // 오른쪽 공 = 짧은 포핸드, 몸 앞·왼쪽 = 백핸드
        const vz = this.vel[s][sl], side = PADDLE_OFFSET.right * (1 - (c.stance || 0)), off = side + (c.fore ? FORE_OFF * (c.stance || 0) : 0); // 공에서 옆으로 비켜 서는 거리
        let tx = -side * m * 0.5;
        let tz = CHAR_Z;
        let step = 0; // 공이 깊으면(팡!) 뒤로 물러나고, 짧으면 다가감
        const who = this.order[this.turn];
        const serving = sl === act && this.phase === 'serve' && who.side === s && who.slot === sl;
        const stepTo = (z) => Math.max(STEP.min, Math.min(STEP.max, (Math.abs(z) - HIT_Z) * STEP.k));
        if (sl === act) {
          if (serving) tx = this.tossX - side * m;
          if (mineNow) { tx = ex.pos[0] - off * m; step = stepTo(ex.pos[2]); }
        } else {
          // 1번은 왼쪽, 2번은 오른쪽 (그 선수가 보는 방향 기준)
          tx = (sl === 0 ? -0.55 : 0.55) * m;
          tz = CHAR_Z + 0.6;
        }
        // 공이 채에 머무는 동안은 그 자리에서 (공이 떠난 뒤 돌아감)
        const h = c.hit, hold = h?.p && now < h.t0 + 0.04;
        if (hold) { tx = h.p[0] - (h.smash ? PADDLE_OFFSET.right : off) * m; tz = CHAR_Z; step = stepTo(h.p[2]); }
        // 🎬 컷신 동안은 몸을 날리지 않음 (무대 위 몸동작은 smashCut.js → motion/cutPose.js가 이 다음에 덮어씀)
        const cut = !!(this.smash?.cut && w.smashCut.active && this.smash.side === s && this.smash.slot === sl);
        const dtc = hold || w.timeScale >= 1 ? dt : dt * w.timeScale; // 💥 멈춤 동안 친 사람 말고는 느리게
        const ox = this.charX[s][sl], oz = this.stepZ[s][sl];
        const walk = !hold && this.phase === 'rally' && mineNow && !ex.whiffed && this.ballKind !== 'smash';
        // 👟 스텝: 새 공이 오면 두 번(팡!은 한 번) 딛고, 치고 나면 두 번에 돌아옴
        const goal = tx;
        if (walk && c.stepEx !== ex) { c.stepEx = ex; c.stepTo = goal; c.stepNew = true; }
        else if (!walk && !hold && this.phase !== 'over' && Math.abs(goal - (c.stepTo ?? goal)) > 0.15) { c.stepTo = goal; planSteps(c, { t0: now, t1: now + 0.55, dx: goal - ox, dz: step - oz }); }
        c.stepTo ??= goal;
        if (walk) {
          this.charX[s][sl] = walkX(c, ex, this.ballKind, this.segs, now, ox, tx, off * m);
          this.stepZ[s][sl] = walkZ(c, now, oz, step);
          if (c.stepNew) { c.stepNew = false; const fast = !!this.segs?.[0]?.fast; planSteps(c, { t0: c.walk.t0, t1: c.walk.t1, dx: tx - ox, dz: step - oz, n: fast ? 1 : 2, ready: !fast, split: c.walk.fake == null }); }
          if (dt > 0) { vz.x.v += ((this.charX[s][sl] - ox) / dt - vz.x.v) * (1 - Math.exp(-dt * 20)); vz.z.v = 0; }
        } else {
          c.walk = null;
          const time = hold || (mineNow && this.ballKind === 'smash') ? 0.14 : 0.26; // 돌아갈 땐 부드럽게 출발·멈춤
          this.charX[s][sl] = glide(vz.x, ox, tx, time, dtc);
          this.stepZ[s][sl] = glide(vz.z, oz, step, time, dtc);
        }
        this.charZ[s][sl] += (tz - this.charZ[s][sl]) * (1 - Math.exp(-dtc * 7));
        // 🤿 멀리 빠지는 공이면 몸을 날림 (보이는 몸만, lunge.js). 다음에 내가 칠 공 전에 일어남
        const hop = stepNow(c, now);
        if (walk && c.lungeEx !== ex && !c.lunge) { c.lungeEx = ex; if (this.ballKind !== 'chance') planLunge(c, ex, c.group.position.x, m, now, c.runV); }
        if (c.lunge && c.lunge.ex !== ex && ex) hurryLunge(c, mineNow ? ex.t - 0.2 : ex.t + (c.lunge.kind === 'dive' ? 0.35 : 0.1));
        const lg = cut ? (c.lunge = null) : lungeNow(c, now, this.charX[s][sl] + hop.x, h?.p && Math.abs(h.t - (c.lunge?.ex.t ?? 0)) < 0.3), calm = 1 - (lg?.k || 0);
        if (lg?.steps) planSteps(c, { t0: now, t1: now + lg.steps, dx: 0.5, n: lg.hops, split: false });
        const gx = lg ? lg.x : this.charX[s][sl] + hop.x;
        if (dt > 0) c.runV = (gx - c.group.position.x) / dt; // 지금 달리는 빠르기 (몸을 날릴 때 이어 감)
        c.group.position.x = gx;
        if (this.isMe(s, sl)) this.lungeCam = lg?.cam || 0;
        c.group.position.z = m * (this.charZ[s][sl] + this.stepZ[s][sl]);
        vz.tilt += (-Math.max(-0.16, Math.min(0.16, vz.x.v * 0.05)) * m - vz.tilt) * (1 - Math.exp(-dtc * 10));
        const clear = this.spectator || s !== this.mySide, say = c.say && sayNow(c, { dt, on: this.chatGap, calm: !clear }); // 💬 채팅 동작: 점수 사이에만
        c.body.position.y = Math.sin(now * 2.6 + s + sl * 1.7) * 0.006 + hop.up * calm + (lg ? lg.p.up * lg.k : 0) + (say ? say.p.up * say.k : 0);
        c.body.rotation.set(0, 0, vz.tilt * calm - (lg ? lg.p.roll * lg.k : 0));
        const botAt = mineNow && this.authority ? botHitAt(s, sl) : null;
        rallyPose(c, {
          now, dt: dtc, me: this.isMe(s, sl), ball: this.segs && !this.holdPos ? w.ball.position.toArray() : this.holdPos,
          squash: hop.squash * calm, lunge: lg, say, clear, serve: serving || (sl === act && this.phase === 'toss' && who.side === s && who.slot === sl),
          front: this.phase === 'rally' && !h?.smash && !(mineNow && (this.isMe(s, sl) ? this.net.incoming : this.ballKind) === 'chance'), // 랠리는 채를 몸 앞에 (서브·찬스볼·스매시만 옆 자세)
          ex: mineNow ? ex : null, at: botAt, hitPos: botAt && this.segs ? ballPos(this.segs, botAt) : null, wait: !!this.wait && this.wait.side === s && this.wait.slot === sl, serveBall: serving ? this.tossPos(s) : null,
        });
        // 다른 캐릭터가 카메라 가까이(1.3m 안) 오면 흐리게: 화면을 가리지 않게
        if (two && c.fade != null) {
          const cp = w.camera.position;
          const d = Math.hypot(c.group.position.x - cp.x, c.group.position.z - cp.z);
          const op = d < 1.3 ? 0.45 : 1;
          c.fade += (op - c.fade) * k;
          const q = Math.round(c.fade * 20) / 20; // 너무 자주 재질을 바꾸지 않게
          c.setOpacity(q, Math.max(q, 0.9));
        }
        // 이름표: 상대 팀만 (팀원은 가까워서 이름표가 엉뚱한 곳에 뜸). 다음에 칠 사람은 노랗게
        if ((two || this.spectator) && this.playerNames && (this.spectator || s !== me)) {
          const nx = this.order[this.turn];
          const next = this.phase !== 'point' && this.phase !== 'over' && nx.side === s && nx.slot === sl;
          c.setTag(this.playerNames[s][sl], next && 'next', this.playerTitles?.[s]?.[sl] || '');
        }
      }
    }

    if (this.vic) {
      tickVictory(this, this.vic, now); // 승리 포즈는 걷기·팔 움직임 다음에 덮어씀
      if (this.vic.dur != null && !this.vic.told && !this.vic.held) { this.vic.told = true; if (!this.spectator) { const v = this.vic, o = v.off; this.hud.resultTime(o + v.dur, v.line == null ? null : o + v.line + (o ? 1.2 : 0), v.hideResult ? { myth: true, showAt: o + v.resultShowAt } : null); } }
    }
    if (!this.spectator) syncVictoryPick(this); // 🙋 이긴 사람: 포즈 고르기 단추

    // 카메라 / 소리 위치
    const cam = w.camera;
    if (victoryCamOn(this.vic, now)) {
      victoryCam(this, this.vic, dt); // 승리 포즈: 모든 화면(선수·관전)이 이긴 팀 탁구대 뒤쪽 시점 (관전 거품은 plazaBubble이 광장 카메라를 잠깐 끔)
      if (!this.spectator) A.setListener([cam.position.x, cam.position.y, cam.position.z], me === 0 ? [1, 0, 0] : [-1, 0, 0]);
    } else if (this.spectator) {
      // 관전(광장 경기장 거품, src/ui/plazaBubble.js): 'free'면 카메라·소리 위치는 걸어 다니는 3인칭 카메라가 정한다
      if (this.view === 'me') {
        // 관중석에 앉기: 내 자리에서 (관중석 내 캐릭터 눈높이, 1인칭)
        w.crowd.setFirstPerson(true);
        const b = this.segs ? w.ball.position : null;
        w.updateSeatCamera(dt, w.crowd.mySpot(), b ? b.x : 0, b ? b.z : 0, this.mode === '2v2' ? 3.0 : undefined);
        A.setListener([cam.position.x, cam.position.y, cam.position.z], [1, 0, 0]);
      }
    } else {
      w.updateCamera(me, followX(this, me, dt, now), dt, this.segs ? w.ball.position.x : 0, this.charZ[me][this.mySlot], Math.max(0, this.stepZ[me][this.mySlot]) * STEP.cam, this.lungeCam || 0);
      A.setListener([cam.position.x, cam.position.y, cam.position.z], me === 0 ? [1, 0, 0] : [-1, 0, 0]);
    }

    if (this.cutOpaque && (now > this.cutOpaque.until || !this.smash)) { this.cutOpaque.c.setOpacity(0.38, 0.9); this.cutOpaque = null; } // 다시 반투명 (탁구대를 가리지 않게)
    // 🎬 전설 컷신 (카메라는 선수 화면과 관중석 1인칭에서만, 관전 자유 시점은 그대로)
    const camOk = !victoryCamOn(this.vic, now) && (!this.spectator || this.view === 'me');
    w.smashCut.frame(now, dt, w.ball, camOk);
    w.smashFinish.frame(performance.now() / 1000, dt, camOk);
    w.smashAlert.frame(now);

    // 타이밍 링
    const showRing = ex && this.isMe(ex.side, ex.slot) && !ex.whiffed && (this.phase === 'toss' || this.phase === 'rally');
    const remain = ex ? ex.t - now : 9;
    // 💥 받는 스매시: 출발 뒤에야 원이 생기고 날아오는 시간 동안 줄어듦.
    // 🌀 일반 랠리: 공이 네트를 넘은 뒤(RING_LATE, 빠른 공은 RING_MIN만큼 먼저) 원이 떠서 남은 비행 시간 동안 줄어듦
    const sm0 = this.net.incoming === 'smash' && this.segs?.[0]?.smash ? this.segs[0].t0 : null;
    let ringSpan = 0.95, ringReady = true;
    if (sm0 != null && ex) {
      ringSpan = Math.max(0.1, ex.t - sm0);
      ringReady = now >= sm0;
    } else if (this.phase === 'rally' && this.segs && ex) {
      const tLaunch = this.segs[0].t0;
      const totalFly = Math.max(0.30, ex.t - tLaunch);
      const tAppear = Math.min(ex.t - RING_MIN, tLaunch + totalFly * RING_LATE);
      ringSpan = Math.max(RING_MIN, Math.min(1.10, ex.t - tAppear));
      ringReady = now >= tAppear;
    }
    if (showRing && remain <= ringSpan + 1e-4 && remain > -winFor(1, this.tier()).bad && ringReady) {
      w.ring.visible = true;
      w.ring.scale.setScalar(RING_K);
      // 칠 자리가 화면 밖(사이드)이어도 링은 화면 안 가장자리에 붙여서 보이게 한다 (스핀 공이어도 ex.pos에 고정)
      const p = w.ring.position.set(ex.pos[0], ex.pos[1], ex.pos[2]);
      cam.updateMatrixWorld();
      cam.worldToLocal(p);
      const depth = Math.max(RING.minDist, -p.z);
      const th = Math.tan((cam.fov * Math.PI) / 360), tw = th * cam.aspect;
      const r = (0.072 * RING_K * RING.safe) / (depth * th); // 화면 높이 기준 링 반지름
      const ey = Math.max(0.3, 1 - r - RING.pad), ex2 = Math.max(0.3, 1 - r / cam.aspect - RING.pad);
      const nx = p.z < 0 ? p.x / (-p.z * tw) : Math.sign(p.x) * 9; // 화면 가로 위치 (-1~1이 화면 안)
      const ny = p.z < 0 ? p.y / (-p.z * th) : Math.sign(p.y) * 9;
      p.set(Math.max(-ex2, Math.min(ex2, nx)) * depth * tw, Math.max(-ey, Math.min(ey, ny)) * depth * th, -depth);
      cam.localToWorld(p);
      w.ring.quaternion.copy(cam.quaternion); // 화면을 정면으로 보게 (가장자리에서도 동그랗게)
      const k = 1 + Math.max(0, remain) * (0.95 / ringSpan) * 3.4;
      w.ringMove.scale.setScalar(k);
      const rw = winFor(-remain, this.tier(), ex.charge);
      const col = Math.abs(remain) <= rw.perfect ? '#5dff8a' : Math.abs(remain) <= rw.good ? '#ffe24d' : '#ffb347';
      w.ringMove.material.color.set(col);
    } else w.ring.visible = false;

    w.aim.visible = false;
    this.rec.frame(this, now);
  }

  scheduleSounds(now) {
    const segs = this.segs;
    for (let i = 0; i < segs.length; i++) {
      if (this.played.has(i)) continue;
      const s = segs[i];
      const ahead = s.t0 - now;
      if (ahead > 0.06) break;
      this.played.add(i);
      if (ahead < -0.25) continue; // 너무 지난 소리는 생략 (네트워크로 늦게 온 소리는 0.25초까지 바로 재생)
      const when = A.audioNow() + Math.max(0, ahead);
      if (s.ev === 'hit') {
        const sCurve = s.ax || s.serveAx ? Math.min(1, Math.abs(s.ax || s.serveAx) / 4.2) : 0;
        A.playHit(s.hard ? 'hard' : s.grade, s.p, when, s.sound, sCurve);
        if (s.by) this.w.hitFx(s.by, s.p, s.grade);
        if (s.serve) this.serveShow.otherHit(this.serveC, when, s.grade);
      }
      else if (s.ev === 'table' || s.ev === 'floor') {
        const skin = this.w.ballSound; // 방장(또는 내)이 장착한 탁구공의 바운드음
        if (s.ev === 'table') A.playTable(s.speed, s.p, when, skin);
        if (s.ev === 'table' && segs[0]?.smash && this.smashFly?.segs === segs && !this.smashFly.bounced) { this.smashFly.bounced = true; A.playSmashBounce(s.p, when, this.smashFly.look); }
        else A.playFloor(s.speed, s.p, when, skin);
        this.w.ballBounce(Math.max(0, ahead), s.p, !!segs[0]?.smash, s.ev === 'floor', !!segs[0]?.fast);
      }
      else if (s.ev === 'net') A.playNet(s.p, when);
    }
  }

  // 💥 이 선수의 스매시 연출 키 (장착 정보 looks → items.js smashFx, 테스트 주소가 있으면 그것)
  fxOf(side, slot) { return smashLookId(smashFx(this.looks?.[side]?.[slot])); }

  // 💥 스매시 멈춤 연출 시작 (t = 친 시각, t0 = 공이 출발하는 시각, 모두 방장 시계). 내 화면에서 지금부터 보이는 부분만
  startSmash(t, t0, side, slot, from, fx = 'basic', cut = false) {
    const now = performance.now() / 1000 + this.offset;
    this.endSmash();
    if (now > t0 + 0.05) return; // 너무 늦게 왔으면 연출 없이 바로 날아감
    const look = smashLookId(fx); // 친 사람이 장착한 스매시 연출
    this.smash = { t, t0, side, slot, from, segs: this.segs, launched: false, look };
    this.w.smashLook.start(look);
    if (SMASH_LOOKS[look]?.legend) { // ❗ 전설 예고: 머리 위 '!' + 히트스톱 (멈춤 시간 안, 보기만)
      this.smash.hs = t + HITSTOP;
      this.w.smashAlert.start({ t, char: this.charOf(side, slot), me: this.isMe(side, slot), f: -sideSign(side), now });
    }
    this.charOf(side, slot).swingT = 0;
    startHit(this.charOf(side, slot), { t, t0, p: from, smash: true, hs: this.smash.hs || 0 });
    if (cut && CUT_INFO[look]) { // 🎬 전설 컷신 (4점+·랠리 30+, match.js smashCut)
      const nm = this.playerNames?.[side]?.[slot] || this.names?.[side] || '', tl = this.playerTitles?.[side]?.[slot] || '';
      this.smash.cut = true;
      const hc = this.charOf(side, slot);
      const mate = this.mode === '2v2' ? this.charOf(side, 1 - slot) : null;
      if (this.isMe(side, slot)) { hc.setOpacity(1, 1); this.cutOpaque = { c: hc, until: t0 - 0.55 }; } // 컷신 동안 내 캐릭터도 진하게
      this.w.smashCut.start(look, { t, t0, from, side, char: hc, mate, label: [nm, tl].filter(Boolean).join(' · '), now });
    } else A.playSmashCharge(from, t0 - now, look);
    A.playSmashLaunch(from, A.audioNow() + Math.max(0, t0 - now), look); // 출발 순간에 정확히 맞춰 예약
  }

  // 🌨️ 배경 득점 연출 (보기만, 각자 화면에서): 스매시로 득점했는지·이긴 점수인지·이번 경기 첫 스매시 득점인지
  arenaScore(side, win) {
    const smash = this.lastShot?.kind === 'smash';
    const first = smash && !this.arenaSmashN;
    if (smash) this.arenaSmashN = (this.arenaSmashN || 0) + 1;
    this.w.arenaFx?.('score', { side, z: sideSign(side), smash, big: smash && (win || first) });
  }

  endSmash() {
    this.smash = null;
    this.smashDark = 0;
    this.w.timeScale = 1;
    this.w.smashLook.chargeOff();
    this.w.smashCut.stop();
    this.w.smashAlert.stop();
    this.w.smashCharge = 0;
    this.w.smashZoom = 0;
    this.w.smashRecv = null;
  }

  // 매 프레임: 멈춤(어두워짐·당김·빛 모으기) → 출발(쾅·흔들림·불꽃) → 원래대로
  smashFrame(now) {
    const s = this.smash;
    if (!s) return;
    if (s.segs !== this.segs) { this.endSmash(); return; } // 받아쳤거나 점수가 남
    const w = this.w;
    if (now < s.t0) {
      const u = Math.max(0, Math.min(1, (now - s.t) / Math.max(0.01, s.t0 - s.t)));
      const inK = Math.min(1, (now - s.t) / 0.15); // 처음 0.15초 동안 빠르게 들어감
      w.smashCharge = u;
      w.smashZoom = inK;
      // 🔍 받는 쪽(상대 편 선수) 화면만 더 당김 — 친 사람·관전은 그대로
      if (!this.spectator && this.mySide !== s.side) {
        const P = SMASH_RECV, r = recvZoomK(now, s.t, s.t0);
        w.smashZoom = 0;
        w.smashRecv = { fov: P.fov * r, look: P.look * r, push: P.push * r };
      }
      this.smashDark = SMASH_FX.dark * inK * (s.cut ? 0.4 : 1); // 컷신은 밝게 (대원칙: 어둡게 덮지 않기)
      w.timeScale = 1 - (1 - SMASH_FX.slow) * inK; // 세상이 느려짐 (친 사람 스윙·공은 그대로)
      if (s.hs && now < s.hs) w.timeScale = 0.001; // ❗ 히트스톱: 세상이 딱 멈춤
      w.arenaFx?.('charge', { k: Math.min(1, inK * 0.35 + u * 0.75) }); // 🌨️ 배경: 마을 불이 하나둘 꺼짐
      return;
    }
    if (!s.launched) {
      s.launched = true;
      w.timeScale = 1;
      w.kick(SMASH_FX.shake);
      w.smashLook.launch(s.from, -sideSign(s.side));
      w.smashLook.fly(s.segs, s.t0);
      w.arenaFx?.('launch', { side: s.side });
      this.smashFly = { segs: s.segs, look: s.look, bounced: false };
    }
    const k = Math.max(0, 1 - (now - s.t0) / SMASH_FX.back);
    w.smashCharge = 0;
    w.smashZoom = k * k;
    if (w.smashRecv) { w.smashRecv = null; w.smashZoom = 0; } // 받는 쪽 줌인: 이미 원래 자리 (날아오는 동안 카메라 그대로)
    this.smashDark = SMASH_FX.dark * k;
    if (k <= 0) { this.smash = null; this.smashDark = 0; w.smashZoom = 0; }
  }

  // 찬스볼이 네트워크 너머 선수(또는 김제빵)에게 갈 때: 칠 순간이 지나도 결과가 안 왔으면 공을 그 자리에 세워 둔다 (WAIT_MAX 참고)
  waitFrame(now) {
    const ex = this.expect, segs = this.segs;
    const ok = segs && ex && this.phase === 'rally' && this.net.incoming === 'chance' && !ex.whiffed && !this.holdPos
      && !this.isMe(ex.side, ex.slot) && now > ex.t && now < ex.t + WAIT_MAX;
    if (ok) {
      if (!this.wait || this.wait.segs !== segs) this.wait = { segs, at: ex.t, side: ex.side, slot: ex.slot ?? 0 };
      return;
    }
    const wt = this.wait;
    if (!wt) return;
    this.wait = null;
    // 결과 없이 기다림이 끝남(놓침·헛스윙·너무 늦음): 세워 둔 자리에서 원래 움직임 그대로 다시 날아감 (순간 이동 없이)
    if (this.segs === wt.segs) {
      const sg = segAt(segs, wt.at);
      this.segs = simulate(posAt(sg, wt.at), velAt(sg, wt.at), now, 'resume', { side: segs[0].side, grade: segs[0].grade });
      this.played = new Set([0]);
    }
  }

  // 스매시로 득점: 받는 사람이 놓쳐 공이 몸을 지나가면(받을 수 있는 마지막 순간 뒤) 알 공은 깨진다 (보기만, 판정과 무관)
  // 방장 결과보다 먼저 보여 주므로, 늦게 '받아쳤다'는 결과가 오면 'shot'에서 되돌린다
  checkHatch(now) {
    const h = this.smashWatch;
    if (!h || h.done || this.segs !== h.segs || now < h.t + WIN_LATE.bad + HOLD + 0.03) return;
    h.done = true;
    if (this.predicted || this.pendingHit) return; // 누군가 받아치는 중
    const p = ballPos(this.segs, now);
    const v = ballPos(this.segs, now + 0.01);
    const dir = Math.sign(v[2] - p[2]) || 1;
    if (this.w.hatch(p, dir)) this.hatched = this.segs;
  }
}

// 팔(탁구채) 자세: 공이 오기 전 뒤로 빼고, swingT부터 휘두른 뒤 제자리로. 로비 배경 랠리·컷신에서 씀 (경기 중은 motion/rally.js)
export function armPose(c, now, remain, ballY) {
  const READY = -0.35, BACK = -1.0, FOLLOW = 0.85;
  let yaw = READY;
  if (remain < 0.4 && remain > -0.2) yaw = READY + (BACK - READY) * Math.min(1, (0.4 - remain) / 0.25);
  const st = performance.now() / 1000 - c.swingT;
  if (c.swingT > 0 && st < 0.45) {
    if (c.swingBlock) {
      yaw = READY + Math.sin(Math.min(1, st / 0.3) * Math.PI) * 0.3;
    } else if (st < 0.12) {
      const u = st / 0.12;
      yaw = BACK + (FOLLOW - BACK) * (1 - (1 - u) * (1 - u));
    } else {
      const u = (st - 0.12) / 0.33;
      yaw = FOLLOW + (READY - FOLLOW) * u * u * (3 - 2 * u);
    }
  }
  const dy = Math.max(-0.4, Math.min(0.4, ballY - 0.98));
  const pitch = Math.asin(dy / 0.427) - 0.359;
  c.arm.rotation.order = 'YXZ';
  c.arm.rotation.y += (yaw - c.arm.rotation.y) * 0.6;
  c.arm.rotation.x += (pitch - c.arm.rotation.x) * 0.2;
  c.body.rotation.y = (yaw - READY) * 0.25;
}
